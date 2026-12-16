'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireRole } from '@/lib/auth/guard';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { toEmail } from '@/lib/auth/username';
import { jadwalSchema, tambahJadwalBatchSchema, tambahJadwalSchema } from '@/lib/validation/jadwal';
import { tpsSchema } from '@/lib/validation/tps';
import { hitungPengangkutanMingguan } from '@/lib/jadwal';
import type { Json } from '@/types/database.types';

// --- SCHEMA VALIDASI ARMADA ---
const armadaSchema = z.object({
  plat_nomor: z
    .string()
    .trim()
    .toUpperCase()
    .min(3, 'Plat nomor minimal 3 karakter')
    .max(15, 'Plat nomor maksimal 15 karakter'),
  jenis: z
    .string()
    .trim()
    .min(2, 'Jenis armada minimal 2 karakter')
    .max(50, 'Jenis armada maksimal 50 karakter'),
  kapasitas_m3: z
    .number()
    .positive('Kapasitas harus lebih besar dari 0')
    .nullable()
    .optional(),
  wilayah: z.string().trim().nullable().optional(),
  status: z.enum(['garasi', 'beroperasi', 'perawatan']).default('garasi'),
});

const tambahArmadaSchema = armadaSchema.extend({
  jenis: z.enum(['Dump Truck', 'Arm Roll Truck'], {
    message: 'Jenis armada harus Dump Truck atau Arm Roll Truck.',
  }),
});

// --- SCHEMA VALIDASI PENGGUNA ---
const penggunaSchema = z.object({
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(
      /^[a-z0-9._-]{3,30}$/,
      'Nama pengguna harus 3-30 karakter berupa huruf kecil, angka, titik, garis bawah, atau minus'
    ),
  nama_lengkap: z
    .string()
    .trim()
    .min(2, 'Nama lengkap minimal 2 karakter')
    .max(100, 'Nama lengkap maksimal 100 karakter')
    .regex(/^[^0-9]+$/, 'Nama lengkap hanya boleh berisi huruf tanpa angka'),
  role: z.enum(['sopir', 'kabid', 'admin'], {
    message: 'Peran harus salah satu dari: sopir, kabid, atau admin',
  }),
  password: z
    .string()
    .min(8, 'Kata sandi minimal 8 karakter'),
});

const ubahPenggunaSchema = z.object({
  username: penggunaSchema.shape.username.optional(),
  nama_lengkap: penggunaSchema.shape.nama_lengkap,
  role: z.enum(['sopir', 'kabid', 'admin']),
  is_active: z.boolean(),
  password: z.preprocess(
    (value) => typeof value === 'string' && value.trim() === '' ? undefined : value,
    z.string().trim().min(8, 'Kata sandi minimal 8 karakter').optional()
  ),
});

type AdminAuditEntry = {
  actor_id: string;
  aksi: string;
  entitas: string;
  entitas_id?: string | null;
  detail?: Json | null;
};

async function tulisAuditAdmin(entry: AdminAuditEntry): Promise<string | null> {
  try {
    const { error } = await supabaseAdmin.from('audit_log').insert(entry);
    if (!error) return null;
    console.error(`Gagal mencatat audit ${entry.aksi}:`, error.message);
  } catch (error) {
    console.error(`Gagal mencatat audit ${entry.aksi}:`, error);
  }
  return 'Perubahan tersimpan, tetapi audit log gagal dicatat.';
}

function denganPeringatanAudit(message: string, warning: string | null) {
  return warning ? `${message} ${warning}` : message;
}

// ==========================================
// 1. ACTIONS ARMADA
// ==========================================

export async function tambahArmadaAction(input: unknown) {
  try {
    const { user: admin } = await requireRole(['admin']);
    const v = tambahArmadaSchema.parse(input);

    // Cek plat nomor duplikat (Layar 17b / UAT 13)
    const { data: existing, error: lookupError } = await supabaseAdmin
      .from('armada')
      .select('id, plat_nomor')
      .ilike('plat_nomor', v.plat_nomor)
      .maybeSingle();

    if (lookupError) {
      return { success: false, error: `Gagal memeriksa plat nomor: ${lookupError.message}` };
    }

    if (existing) {
      return {
        success: false,
        error: `Plat nomor "${v.plat_nomor}" sudah terdaftar dalam sistem.`,
      };
    }

    const { data, error } = await supabaseAdmin
      .from('armada')
      .insert({
        plat_nomor: v.plat_nomor,
        jenis: v.jenis,
        kapasitas_m3: v.kapasitas_m3 ?? null,
        wilayah: v.wilayah || null,
        status: v.status,
        is_active: true,
      })
      .select()
      .single();

    if (error || !data) {
      return { success: false, error: 'Gagal menambahkan armada: ' + error?.message };
    }

    const auditWarning = await tulisAuditAdmin({
      actor_id: admin.id,
      aksi: 'armada.buat',
      entitas: 'armada',
      entitas_id: data.id,
      detail: { plat_nomor: data.plat_nomor, jenis: data.jenis },
    });

    revalidatePath('/admin');
    revalidatePath('/admin/armada');
    revalidatePath('/kabid');
    return {
      success: true,
      message: denganPeringatanAudit(`Armada ${data.plat_nomor} berhasil ditambahkan.`, auditWarning),
    };
  } catch (err: unknown) {
    if (err instanceof z.ZodError) {
      return { success: false, error: err.issues[0]?.message || 'Data tidak valid' };
    }
    const msg = err instanceof Error ? err.message : 'Terjadi kesalahan sistem';
    return { success: false, error: msg };
  }
}

export async function ubahArmadaAction(id: string, input: unknown) {
  try {
    const { user: admin } = await requireRole(['admin']);
    const validId = z.string().uuid('ID armada tidak valid').parse(id);
    const updateSchema = armadaSchema.extend({
      is_active: z.boolean().default(true),
    });
    const v = updateSchema.parse(input);

    // Cek plat nomor duplikat pada armada lain
    const { data: duplicate, error: duplicateError } = await supabaseAdmin
      .from('armada')
      .select('id')
      .ilike('plat_nomor', v.plat_nomor)
      .neq('id', validId)
      .maybeSingle();

    if (duplicateError) {
      return { success: false, error: `Gagal memeriksa plat nomor: ${duplicateError.message}` };
    }

    if (duplicate) {
      return {
        success: false,
        error: `Plat nomor "${v.plat_nomor}" sudah digunakan oleh armada lain.`,
      };
    }

    const { data: activeTrip, error: activeTripError } = await supabaseAdmin
      .from('perjalanan')
      .select('id')
      .eq('armada_id', validId)
      .eq('status', 'berjalan')
      .maybeSingle();

    if (activeTripError) {
      return { success: false, error: `Gagal memeriksa perjalanan aktif: ${activeTripError.message}` };
    }
    if (activeTrip && (!v.is_active || v.status !== 'beroperasi')) {
      return {
        success: false,
        error: 'Armada sedang dalam perjalanan. Selesaikan perjalanan sebelum menonaktifkan armada atau mengubah status operasionalnya.',
      };
    }

    const { data: updated, error } = await supabaseAdmin
      .from('armada')
      .update({
        plat_nomor: v.plat_nomor,
        jenis: v.jenis,
        kapasitas_m3: v.kapasitas_m3 ?? null,
        wilayah: v.wilayah || null,
        status: v.status,
        is_active: v.is_active,
      })
      .eq('id', validId)
      .select('id')
      .maybeSingle();

    if (error || !updated) {
      return { success: false, error: 'Gagal memperbarui armada: ' + (error?.message || 'Armada tidak ditemukan.') };
    }

    const auditWarning = await tulisAuditAdmin({
      actor_id: admin.id,
      aksi: 'armada.ubah',
      entitas: 'armada',
      entitas_id: validId,
      detail: { plat_nomor: v.plat_nomor, status: v.status, is_active: v.is_active },
    });

    revalidatePath('/admin');
    revalidatePath('/admin/armada');
    revalidatePath('/kabid');
    return {
      success: true,
      message: denganPeringatanAudit(`Armada ${v.plat_nomor} berhasil diperbarui.`, auditWarning),
    };
  } catch (err: unknown) {
    if (err instanceof z.ZodError) {
      return { success: false, error: err.issues[0]?.message || 'Data tidak valid' };
    }
    const msg = err instanceof Error ? err.message : 'Terjadi kesalahan sistem';
    return { success: false, error: msg };
  }
}

export async function hapusArmadaAction(id: string) {
  try {
    const { user: admin } = await requireRole(['admin']);
    const validId = z.string().uuid('ID armada tidak valid').parse(id);

    // Ambil info armada
    const { data: armada, error: armadaError } = await supabaseAdmin
      .from('armada')
      .select('id, plat_nomor')
      .eq('id', validId)
      .single();

    if (armadaError) {
      return { success: false, error: `Gagal memeriksa armada: ${armadaError.message}` };
    }
    if (!armada) {
      return { success: false, error: 'Armada tidak ditemukan.' };
    }

    const { data: activeTrip, error: activeTripError } = await supabaseAdmin
      .from('perjalanan')
      .select('id')
      .eq('armada_id', validId)
      .eq('status', 'berjalan')
      .maybeSingle();
    if (activeTripError) {
      return { success: false, error: `Gagal memeriksa perjalanan aktif: ${activeTripError.message}` };
    }
    if (activeTrip) {
      return { success: false, error: 'Armada sedang dalam perjalanan. Selesaikan perjalanan sebelum menghapusnya.' };
    }

    // Cek apakah armada memiliki riwayat perjalanan (UAT 14)
    const { count: riwayatCount, error: historyError } = await supabaseAdmin
      .from('perjalanan')
      .select('id', { count: 'exact', head: true })
      .eq('armada_id', validId);

    if (historyError) {
      return { success: false, error: `Gagal memeriksa riwayat armada: ${historyError.message}` };
    }

    if (riwayatCount && riwayatCount > 0) {
      // Soft delete: armada dinonaktifkan agar riwayat tetap utuh
      const { error: updateErr } = await supabaseAdmin
        .from('armada')
        .update({ is_active: false })
        .eq('id', id);

      if (updateErr) {
        return { success: false, error: 'Gagal menonaktifkan armada: ' + updateErr.message };
      }

      await supabaseAdmin.from('audit_log').insert({
        actor_id: admin.id,
        aksi: 'armada.hapus',
        entitas: 'armada',
        entitas_id: id,
        detail: { plat_nomor: armada.plat_nomor, soft_delete: true, riwayat_perjalanan: riwayatCount },
      });

      revalidatePath('/admin/armada');
      revalidatePath('/kabid');
      return {
        success: true,
        message: `Armada ${armada.plat_nomor} memiliki riwayat operasional, sehingga dinonaktifkan (arsip) dan riwayat tetap utuh.`,
      };
    }

    // Jika belum ada riwayat, boleh dihapus fisik
    const { error: deleteErr } = await supabaseAdmin
      .from('armada')
      .delete()
      .eq('id', id);

    if (deleteErr) {
      return { success: false, error: 'Gagal menghapus armada: ' + deleteErr.message };
    }

    await supabaseAdmin.from('audit_log').insert({
      actor_id: admin.id,
      aksi: 'armada.hapus',
      entitas: 'armada',
      entitas_id: id,
      detail: { plat_nomor: armada.plat_nomor, soft_delete: false },
    });

    revalidatePath('/admin/armada');
    revalidatePath('/kabid');
    return {
      success: true,
      message: `Armada ${armada.plat_nomor} berhasil dihapus permanen.`,
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Terjadi kesalahan sistem';
    return { success: false, error: msg };
  }
}

// ==========================================
// 2. ACTIONS PENGGUNA
// ==========================================

export async function tambahPenggunaAction(input: unknown) {
  try {
    const { user: admin } = await requireRole(['admin']);
    const v = penggunaSchema.parse(input);

    // Cek username unik di profiles (Layar 21b)
    const { data: existing, error: lookupError } = await supabaseAdmin
      .from('profiles')
      .select('id')
      .eq('username', v.username)
      .maybeSingle();

    if (lookupError) {
      return { success: false, error: `Gagal memeriksa nama pengguna: ${lookupError.message}` };
    }

    if (existing) {
      return {
        success: false,
        error: `Nama pengguna "${v.username}" sudah digunakan oleh akun lain.`,
      };
    }

    // Buat akun auth di Supabase Auth
    const { data: authUser, error: authErr } = await supabaseAdmin.auth.admin.createUser({
      email: toEmail(v.username),
      password: v.password,
      email_confirm: true,
      user_metadata: { role: v.role, username: v.username },
    });

    if (authErr || !authUser.user) {
      return {
        success: false,
        error: 'Gagal membuat akun: ' + (authErr?.message || 'Nama pengguna mungkin sudah ada'),
      };
    }

    // Insert profil ke public.profiles
    const { error: profileErr } = await supabaseAdmin.from('profiles').insert({
      id: authUser.user.id,
      username: v.username,
      nama_lengkap: v.nama_lengkap,
      role: v.role,
      password_plain: v.password,
      is_active: true,
    });

    if (profileErr) {
      // Rollback auth user
      const { error: rollbackError } = await supabaseAdmin.auth.admin.deleteUser(authUser.user.id);
      return {
        success: false,
        error: `Gagal menyimpan profil pengguna: ${profileErr.message}${rollbackError ? `. Pembersihan akun Auth juga gagal: ${rollbackError.message}` : ''}`,
      };
    }

    const auditWarning = await tulisAuditAdmin({
      actor_id: admin.id,
      aksi: 'pengguna.buat',
      entitas: 'profiles',
      entitas_id: authUser.user.id,
      detail: { username: v.username, nama_lengkap: v.nama_lengkap, role: v.role },
    });

    revalidatePath('/admin');
    revalidatePath('/admin/pengguna');
    return {
      success: true,
      message: denganPeringatanAudit(`Akun @${v.username} (${v.nama_lengkap}) berhasil dibuat.`, auditWarning),
    };
  } catch (err: unknown) {
    if (err instanceof z.ZodError) {
      return { success: false, error: err.issues[0]?.message || 'Data tidak valid' };
    }
    const msg = err instanceof Error ? err.message : 'Terjadi kesalahan sistem';
    return { success: false, error: msg };
  }
}

export async function ubahPenggunaAction(id: string, input: unknown) {
  try {
    const { user: admin } = await requireRole(['admin']);
    const validId = z.string().uuid('ID pengguna tidak valid').parse(id);
    const v = ubahPenggunaSchema.parse(input);

    const { data: target, error: targetError } = await supabaseAdmin
      .from('profiles')
      .select('id, username, is_active')
      .eq('id', validId)
      .maybeSingle();

    if (targetError) {
      return { success: false, error: `Gagal memeriksa pengguna: ${targetError.message}` };
    }
    if (!target) return { success: false, error: 'Pengguna tidak ditemukan.' };

    // Proteksi akun admin sendiri (UAT 15)
    if (validId === admin.id) {
      if (!v.is_active) {
        return { success: false, error: 'Anda tidak dapat menonaktifkan akun Anda sendiri.' };
      }
      if (v.role !== 'admin') {
        return { success: false, error: 'Anda tidak dapat mengubah peran akun Anda sendiri.' };
      }
    }

    const username = v.username ?? target.username;
    const usernameChanged = username !== target.username;
    if (usernameChanged) {
      const { data: duplicate, error: lookupError } = await supabaseAdmin
        .from('profiles')
        .select('id')
        .eq('username', username)
        .neq('id', validId)
        .maybeSingle();
      if (lookupError) {
        return { success: false, error: `Gagal memeriksa nama pengguna: ${lookupError.message}` };
      }
      if (duplicate) {
        return { success: false, error: `Nama pengguna "${username}" sudah digunakan oleh akun lain.` };
      }
    }

    if (usernameChanged || v.password) {
      const { error: authError } = await supabaseAdmin.auth.admin.updateUserById(validId, {
        ...(usernameChanged ? {
          email: toEmail(username),
          email_confirm: true,
          user_metadata: { username },
        } : {}),
        ...(v.password ? { password: v.password } : {}),
      });
      if (authError) {
        return {
          success: false,
          error: authError.code === 'email_exists' || authError.code === 'user_already_exists'
            ? `Nama pengguna "${username}" sudah digunakan oleh akun lain.`
            : 'Gagal memperbarui akun: ' + authError.message,
        };
      }
    }

    const profileUpdate: {
      username: string;
      nama_lengkap: string;
      role: 'sopir' | 'kabid' | 'admin';
      is_active: boolean;
      password_plain?: string;
    } = {
      username,
      nama_lengkap: v.nama_lengkap,
      role: v.role,
      is_active: v.is_active,
    };
    if (v.password) {
      profileUpdate.password_plain = v.password;
    }

    const { data: updated, error: profErr } = await supabaseAdmin
      .from('profiles')
      .update(profileUpdate)
      .eq('id', validId)
      .select('id')
      .maybeSingle();

    if (profErr || !updated) {
      let recoveryMessage = '';
      if (usernameChanged) {
        const { error: rollbackError } = await supabaseAdmin.auth.admin.updateUserById(validId, {
          email: toEmail(target.username),
          email_confirm: true,
          user_metadata: { username: target.username },
        });
        recoveryMessage = rollbackError
          ? ` Pemulihan nama pengguna untuk masuk gagal; saat ini masuk memakai @${username}. Hubungi administrator.`
          : ` Nama pengguna untuk masuk tetap @${target.username}.`;
      }
      const detail = profErr?.code === '23505'
        ? `Nama pengguna "${username}" sudah digunakan oleh akun lain.`
        : profErr?.message || 'Pengguna tidak ditemukan.';
      return {
        success: false,
        error: `Gagal memperbarui profil: ${detail}${recoveryMessage}${v.password ? ' Kata sandi akun sudah berhasil diganti.' : ''}`,
      };
    }

    let partialWarning: string | null = null;
    if (target.is_active !== v.is_active) {
      const { error: authStatusError } = await supabaseAdmin.auth.admin.updateUserById(validId, {
        ban_duration: !v.is_active ? '876000h' : 'none',
      });
      if (authStatusError) {
        partialWarning = `Profil tersimpan, tetapi perubahan sesi Auth gagal: ${authStatusError.message}`;
      }
    }

    const auditWarning = await tulisAuditAdmin({
      actor_id: admin.id,
      aksi: 'pengguna.ubah',
      entitas: 'profiles',
      entitas_id: validId,
      detail: { username_lama: target.username, username, role: v.role, is_active: v.is_active },
    });

    revalidatePath('/admin');
    revalidatePath('/admin/armada');
    revalidatePath('/admin/pengguna');
    return {
      success: true,
      message: [
        'Data pengguna berhasil diperbarui.',
        partialWarning,
        auditWarning,
      ].filter(Boolean).join(' '),
    };
  } catch (err: unknown) {
    if (err instanceof z.ZodError) {
      return { success: false, error: err.issues[0]?.message || 'Data pengguna tidak valid.' };
    }
    const msg = err instanceof Error ? err.message : 'Terjadi kesalahan sistem';
    return { success: false, error: msg };
  }
}

export async function hapusPenggunaAction(id: string) {
  try {
    const { user: admin } = await requireRole(['admin']);
    const validId = z.string().uuid('ID pengguna tidak valid').parse(id);

    // Proteksi: Admin tidak boleh menghapus dirinya sendiri (UAT 15)
    if (validId === admin.id) {
      return {
        success: false,
        error: 'Anda tidak dapat menghapus akun Anda sendiri.',
      };
    }

    const { data: targetProfile, error: profileError } = await supabaseAdmin
      .from('profiles')
      .select('id, username, nama_lengkap, role')
      .eq('id', validId)
      .maybeSingle();

    if (profileError) {
      return { success: false, error: `Gagal memeriksa pengguna: ${profileError.message}` };
    }
    if (!targetProfile) return { success: false, error: 'Pengguna tidak ditemukan.' };

    const [perjalananRes, buktiRes, aduanRes, responRes] = await Promise.all([
      supabaseAdmin.from('perjalanan').select('id', { count: 'exact', head: true }).eq('sopir_id', validId),
      supabaseAdmin.from('bukti_pengangkutan').select('id', { count: 'exact', head: true }).eq('sopir_id', validId),
      supabaseAdmin.from('aduan').select('id', { count: 'exact', head: true }).eq('ditangani_oleh', validId),
      supabaseAdmin.from('respon_aduan').select('id', { count: 'exact', head: true }).eq('petugas_id', validId),
    ]);

    const historyError = [perjalananRes.error, buktiRes.error, aduanRes.error, responRes.error].find(Boolean);
    if (historyError) {
      return { success: false, error: `Gagal memeriksa riwayat pengguna: ${historyError.message}` };
    }

    const hasHistory =
      (perjalananRes.count ?? 0) > 0 ||
      (buktiRes.count ?? 0) > 0 ||
      (aduanRes.count ?? 0) > 0 ||
      (responRes.count ?? 0) > 0;

    if (hasHistory) {
      const { data: updated, error: profileUpdateError } = await supabaseAdmin
        .from('profiles')
        .update({ is_active: false })
        .eq('id', validId)
        .select('id')
        .maybeSingle();
      if (profileUpdateError || !updated) {
        return { success: false, error: `Gagal mengarsipkan akun: ${profileUpdateError?.message || 'Pengguna tidak ditemukan.'}` };
      }

      const { error: banError } = await supabaseAdmin.auth.admin.updateUserById(validId, {
        ban_duration: '876000h',
      });
      if (banError) {
        revalidatePath('/admin');
        revalidatePath('/admin/pengguna');
        return { success: false, error: `Akun sudah dinonaktifkan, tetapi sesi Auth gagal dihentikan: ${banError.message}` };
      }

      const auditWarning = await tulisAuditAdmin({
        actor_id: admin.id,
        aksi: 'pengguna.hapus',
        entitas: 'profiles',
        entitas_id: validId,
        detail: { username: targetProfile.username, soft_delete: true },
      });

      revalidatePath('/admin');
      revalidatePath('/admin/pengguna');
      return {
        success: true,
        message: denganPeringatanAudit(`Akun @${targetProfile.username} memiliki riwayat operasional dan dinonaktifkan.`, auditWarning),
      };
    }

    // profiles.id mereferensikan auth.users dengan ON DELETE CASCADE.
    const { error: deleteAuthError } = await supabaseAdmin.auth.admin.deleteUser(validId);
    if (deleteAuthError) {
      return { success: false, error: `Gagal menghapus akun: ${deleteAuthError.message}` };
    }

    const auditWarning = await tulisAuditAdmin({
      actor_id: admin.id,
      aksi: 'pengguna.hapus',
      entitas: 'profiles',
      entitas_id: validId,
      detail: { username: targetProfile.username, soft_delete: false },
    });

    revalidatePath('/admin');
    revalidatePath('/admin/pengguna');
    return {
      success: true,
      message: denganPeringatanAudit(`Akun @${targetProfile.username} berhasil dihapus permanen.`, auditWarning),
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Terjadi kesalahan sistem';
    return { success: false, error: msg };
  }
}

// ==========================================
// 3. ACTIONS RETENSI DATA IDENTITAS WARGA (UU NO. 27/2022 PDP)
// ==========================================

export async function jalankanRetensiAction(tahun: number = 2) {
  try {
    await requireRole(['admin']);
    return {
      success: false,
      error: 'Pembersihan retensi ditunda menunggu keputusan DLH. Data aduan tidak diubah.',
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Terjadi kesalahan sistem';
    return { success: false, error: msg };
  }
}

export async function bersihkanLogRetensiAction() {
  try {
    await requireRole(['admin']);
    return {
      success: false,
      error: 'Pembersihan retensi ditunda; riwayat audit dipertahankan.',
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Terjadi kesalahan sistem';
    return { success: false, error: msg };
  }
}

// ==========================================
// ACTIONS TPS
// ==========================================

export async function tambahTpsAction(input: unknown) {
  try {
    const { user: admin } = await requireRole(['admin']);
    const v = tpsSchema.parse(input);

    const { data, error } = await supabaseAdmin
      .from('tps')
      .insert({
        nama: v.nama,
        alamat: v.alamat || null,
        lat: v.lat ?? null,
        lng: v.lng ?? null,
        is_active: v.is_active,
        is_container: v.is_container,
      })
      .select()
      .single();

    if (error || !data) {
      if (error?.code === '23505') {
        return { success: false, error: 'TPS dengan nama tersebut sudah terdaftar.' };
      }
      return { success: false, error: 'Gagal menambahkan TPS: ' + error?.message };
    }

    await supabaseAdmin.from('audit_log').insert({
      actor_id: admin.id,
      aksi: 'tps.buat',
      entitas: 'tps',
      entitas_id: data.id,
      detail: { nama: data.nama, kecamatan: data.kecamatan, is_container: data.is_container },
    });

    revalidatePath('/admin/tps');
    revalidatePath('/admin');
    revalidatePath('/admin/armada');
    revalidatePath('/admin/pengguna');
    return { success: true, message: `TPS ${data.nama} berhasil ditambahkan.` };
  } catch (err: unknown) {
    if (err instanceof z.ZodError) {
      return { success: false, error: err.issues[0]?.message || 'Data tidak valid' };
    }
    const msg = err instanceof Error ? err.message : 'Terjadi kesalahan sistem';
    return { success: false, error: msg };
  }
}

export async function ubahTpsAction(id: string, input: unknown) {
  try {
    const { user: admin } = await requireRole(['admin']);
    const v = tpsSchema.parse(input);

    const { data, error } = await supabaseAdmin
      .from('tps')
      .update({
        nama: v.nama,
        alamat: v.alamat || null,
        lat: v.lat ?? null,
        lng: v.lng ?? null,
        is_active: v.is_active,
        is_container: v.is_container,
      })
      .eq('id', id)
      .select()
      .single();

    if (error || !data) {
      if (error?.code === '23505') {
        return { success: false, error: 'TPS dengan nama tersebut sudah terdaftar.' };
      }
      return { success: false, error: 'Gagal mengubah TPS: ' + error?.message };
    }

    await supabaseAdmin.from('audit_log').insert({
      actor_id: admin.id,
      aksi: 'tps.ubah',
      entitas: 'tps',
      entitas_id: data.id,
      detail: { nama: data.nama, kecamatan: data.kecamatan, is_active: data.is_active, is_container: data.is_container },
    });

    revalidatePath('/admin/tps');
    revalidatePath('/admin');
    revalidatePath('/admin/armada');
    revalidatePath('/admin/pengguna');
    return { success: true, message: `TPS ${data.nama} berhasil diubah.` };
  } catch (err: unknown) {
    if (err instanceof z.ZodError) {
      return { success: false, error: err.issues[0]?.message || 'Data tidak valid' };
    }
    const msg = err instanceof Error ? err.message : 'Terjadi kesalahan sistem';
    return { success: false, error: msg };
  }
}

export async function nonaktifkanTpsAction(id: string) {
  try {
    const { user: admin } = await requireRole(['admin']);
    const { data, error } = await supabaseAdmin
      .from('tps')
      .update({ is_active: false })
      .eq('id', id)
      .select()
      .single();

    if (error || !data) {
      return { success: false, error: 'Gagal menonaktifkan TPS: ' + error?.message };
    }

    await supabaseAdmin.from('audit_log').insert({
      actor_id: admin.id,
      aksi: 'tps.nonaktif',
      entitas: 'tps',
      entitas_id: data.id,
      detail: { nama: data.nama, kecamatan: data.kecamatan },
    });

    revalidatePath('/admin/tps');
    return { success: true, message: `TPS ${data.nama} dinonaktifkan.` };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Terjadi kesalahan sistem';
    return { success: false, error: msg };
  }
}

export async function hapusTpsAction(id: string) {
  try {
    const { user: admin } = await requireRole(['admin']);
    const validId = z.string().uuid('ID TPS tidak valid').parse(id);

    const { data: existing } = await supabaseAdmin
      .from('tps')
      .select('id, nama, kecamatan')
      .eq('id', validId)
      .single();

    if (!existing) {
      return { success: false, error: 'Data TPS tidak ditemukan.' };
    }

    const { error } = await supabaseAdmin.from('tps').delete().eq('id', validId);
    if (error) {
      // Jika masih terhubung ke riwayat aduan, nonaktifkan saja
      if (error.code === '23503') {
        await supabaseAdmin.from('tps').update({ is_active: false }).eq('id', validId);
        revalidatePath('/admin/tps');
        return {
          success: true,
          message: `TPS ${existing.nama} dinonaktifkan karena sudah memiliki riwayat aduan.`,
        };
      }
      return { success: false, error: 'Gagal menghapus TPS: ' + error.message };
    }

    await supabaseAdmin.from('audit_log').insert({
      actor_id: admin.id,
      aksi: 'tps.hapus',
      entitas: 'tps',
      entitas_id: validId,
      detail: { nama: existing.nama, kecamatan: existing.kecamatan },
    });

    revalidatePath('/admin/tps');
    revalidatePath('/admin');
    revalidatePath('/admin/armada');
    revalidatePath('/admin/pengguna');
    return { success: true, message: `TPS ${existing.nama} berhasil dihapus.` };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Terjadi kesalahan sistem';
    return { success: false, error: msg };
  }
}

// ==========================================
// ACTIONS JADWAL PENGANGKUTAN
// ==========================================

function normalizeJenisArmada(jenis: string): 'Arm Roll' | 'Dump Truck' {
  return jenis.toLowerCase().includes('arm') ? 'Arm Roll' : 'Dump Truck';
}

async function resolveJadwalArmadaAndSopir(v: { sopir_id: string }) {
  const { data: sopir } = await supabaseAdmin
    .from('sopir')
    .select('id, nama, armada_id, personil, is_active, profile_id, akun:profile_id(role, is_active)')
    .eq('id', v.sopir_id)
    .single();
  if (!sopir) return { error: 'Data sopir tidak ditemukan.' as const };
  if (!sopir.is_active) return { error: 'Sopir yang dipilih sudah nonaktif.' as const };
  if (!sopir.profile_id || sopir.akun?.role !== 'sopir' || !sopir.akun.is_active) {
    return { error: 'Hubungkan sopir ke akun Sopir yang aktif melalui tab Sopir terlebih dahulu.' as const };
  }
  if (!sopir.armada_id) return { error: 'Sopir ini belum memiliki armada yang ditugaskan.' as const };

  const { data: armada } = await supabaseAdmin
    .from('armada')
    .select('id, plat_nomor, jenis')
    .eq('id', sopir.armada_id)
    .single();
  if (!armada) return { error: 'Unit armada milik sopir tidak ditemukan.' as const };

  const jenisArmada = normalizeJenisArmada(armada.jenis);
  const pengangkut = jenisArmada === 'Dump Truck' && sopir.personil?.length
    ? sopir.personil.join(', ') : null;

  return { sopir_id: sopir.id, armada, pengemudi: sopir.nama.toUpperCase(), pengangkut };
}

export async function tambahJadwalAction(input: unknown) {
  try {
    const { user: admin } = await requireRole(['admin']);
    const isBatch =
      typeof input === 'object' &&
      input !== null &&
      Array.isArray((input as { items?: unknown }).items);

    const parsedBatch = isBatch ? tambahJadwalBatchSchema.parse(input) : null;
    const parsedSingle = !isBatch ? tambahJadwalSchema.parse(input) : null;

    const base = parsedBatch ?? parsedSingle!;
    const rowsToSchedule = parsedBatch
      ? parsedBatch.items
      : parsedSingle!.lokasi.map((lokasi) => ({
          lokasi,
          senin: parsedSingle!.senin,
          selasa: parsedSingle!.selasa,
          rabu: parsedSingle!.rabu,
          kamis: parsedSingle!.kamis,
          jumat: parsedSingle!.jumat,
          sabtu: parsedSingle!.sabtu,
          minggu: parsedSingle!.minggu,
          keterangan: parsedSingle!.keterangan,
          sesi_2: parsedSingle!.sesi_2,
        }));

    for (const item of rowsToSchedule) {
      const daysCount = [
        item.senin, item.selasa, item.rabu, item.kamis,
        item.jumat, item.sabtu, item.minggu,
      ].filter(Boolean).length;
      if (daysCount === 0) {
        return {
          success: false,
          error: `Pilih minimal 1 hari pengangkutan (Senin–Minggu) untuk TPS "${item.lokasi}".`,
        };
      }
    }

    const resolved = await resolveJadwalArmadaAndSopir(base);
    if ('error' in resolved) {
      return { success: false, error: resolved.error };
    }
    const { armada, pengemudi, pengangkut } = resolved;

    const { data: existingTpsRows } = await supabaseAdmin
      .from('jadwal_pengangkutan')
      .select('lokasi')
      .eq('tahun', 2026);
    const usedTps = new Set((existingTpsRows ?? []).map((r) => r.lokasi.trim().toLowerCase()));
    const duplicateTps = rowsToSchedule.find((item) => usedTps.has(item.lokasi.trim().toLowerCase()));
    if (duplicateTps) {
      return {
        success: false,
        error: `TPS "${duplicateTps.lokasi}" sudah memiliki jadwal pengangkutan dan tidak dapat dipilih lagi.`,
      };
    }

    const { data: existingNo } = await supabaseAdmin
      .from('jadwal_pengangkutan')
      .select('nomor_urut')
      .eq('plat_nomor', armada.plat_nomor)
      .limit(1)
      .maybeSingle();

    let nomorUrut = existingNo?.nomor_urut;
    if (!nomorUrut) {
      const { data: maxRow } = await supabaseAdmin
        .from('jadwal_pengangkutan')
        .select('nomor_urut')
        .order('nomor_urut', { ascending: false })
        .limit(1)
        .maybeSingle();
      nomorUrut = (maxRow?.nomor_urut ?? 0) + 1;
    }

    const { data, error } = await supabaseAdmin
      .from('jadwal_pengangkutan')
      .insert(rowsToSchedule.map((item) => ({
        nomor_urut: nomorUrut,
        sopir_id: resolved.sopir_id,
        armada_id: armada.id,
        plat_nomor: armada.plat_nomor,
        jenis_armada: normalizeJenisArmada(armada.jenis),
        pengemudi,
        pengangkut,
        lokasi: item.lokasi,
        jml_per_minggu: hitungPengangkutanMingguan(item),
        senin: item.senin,
        selasa: item.selasa,
        rabu: item.rabu,
        kamis: item.kamis,
        jumat: item.jumat,
        sabtu: item.sabtu,
        minggu: item.minggu,
        keterangan: item.keterangan,
        sesi_2: item.sesi_2 ?? null,
        tahun: 2026,
      })))
      .select('id, plat_nomor, lokasi');

    if (error || !data?.length) {
      if (error?.code === '23505') {
        return {
          success: false,
          error: 'Salah satu TPS sudah memiliki jadwal untuk armada ini. Tidak ada jadwal yang ditambahkan.',
        };
      }
      return { success: false, error: 'Gagal menambahkan jadwal: ' + (error?.message || 'Data tidak tersimpan.') };
    }

    const { error: auditError } = await supabaseAdmin.from('audit_log').insert(data.map((jadwal) => ({
      actor_id: admin.id,
      aksi: 'jadwal.buat',
      entitas: 'jadwal_pengangkutan',
      entitas_id: jadwal.id,
      detail: { plat_nomor: jadwal.plat_nomor, lokasi: jadwal.lokasi },
    })));
    if (auditError) {
      console.error('Gagal mencatat audit penambahan jadwal:', auditError.message);
    }

    revalidatePath('/admin');
    revalidatePath('/admin/armada');
    revalidatePath('/admin/pengguna');
    revalidatePath('/sopir');
    revalidatePath('/kabid/laporan');
    return { success: true, message: `Jadwal untuk ${data.length} TPS / lokasi berhasil ditambahkan.` };
  } catch (err: unknown) {
    if (err instanceof z.ZodError) {
      return { success: false, error: err.issues[0]?.message || 'Data jadwal tidak valid.' };
    }
    const msg = err instanceof Error ? err.message : 'Terjadi kesalahan sistem';
    return { success: false, error: msg };
  }
}

export async function ubahJadwalAction(id: string, input: unknown) {
  try {
    const { user: admin } = await requireRole(['admin']);
    const validId = z.string().uuid('ID jadwal tidak valid').parse(id);
    const v = jadwalSchema.parse(input);

    const daysCount = [v.senin, v.selasa, v.rabu, v.kamis, v.jumat, v.sabtu, v.minggu].filter(
      Boolean
    ).length;
    if (daysCount === 0) {
      return { success: false, error: 'Pilih minimal 1 hari pengangkutan (Senin–Minggu).' };
    }

    const resolved = await resolveJadwalArmadaAndSopir(v);
    if ('error' in resolved) {
      return { success: false, error: resolved.error };
    }
    const { armada, pengemudi, pengangkut } = resolved;

    const { data: existingTpsRows } = await supabaseAdmin
      .from('jadwal_pengangkutan')
      .select('id, lokasi')
      .eq('tahun', 2026)
      .neq('id', validId);
    const duplicateTps = (existingTpsRows ?? []).find(
      (r) => r.lokasi.trim().toLowerCase() === v.lokasi.trim().toLowerCase()
    );
    if (duplicateTps) {
      return {
        success: false,
        error: `TPS "${v.lokasi}" sudah memiliki jadwal pengangkutan dan tidak dapat dipilih lagi.`,
      };
    }

    const { data, error } = await supabaseAdmin
      .from('jadwal_pengangkutan')
      .update({
        sopir_id: resolved.sopir_id,
        armada_id: armada.id,
        plat_nomor: armada.plat_nomor,
        jenis_armada: normalizeJenisArmada(armada.jenis),
        pengemudi,
        pengangkut,
        lokasi: v.lokasi,
        jml_per_minggu: hitungPengangkutanMingguan(v),
        senin: v.senin,
        selasa: v.selasa,
        rabu: v.rabu,
        kamis: v.kamis,
        jumat: v.jumat,
        sabtu: v.sabtu,
        minggu: v.minggu,
        keterangan: v.keterangan,
        sesi_2: v.sesi_2 ?? null,
      })
      .eq('id', validId)
      .select()
      .single();

    if (error || !data) {
      return {
        success: false,
        error: `Gagal mengubah jadwal: ${error?.message || 'Jadwal tidak ditemukan.'}`,
      };
    }

    await supabaseAdmin.from('audit_log').insert({
      actor_id: admin.id,
      aksi: 'jadwal.ubah',
      entitas: 'jadwal_pengangkutan',
      entitas_id: data.id,
      detail: { plat_nomor: data.plat_nomor, lokasi: data.lokasi },
    });

    revalidatePath('/admin');
    revalidatePath('/admin/armada');
    revalidatePath('/admin/pengguna');
    revalidatePath('/sopir');
    revalidatePath('/kabid/laporan');
    return { success: true, message: `Jadwal ${data.lokasi} berhasil diperbarui.` };
  } catch (err: unknown) {
    if (err instanceof z.ZodError) {
      return { success: false, error: err.issues[0]?.message || 'Data jadwal tidak valid.' };
    }
    const msg = err instanceof Error ? err.message : 'Terjadi kesalahan sistem';
    return { success: false, error: msg };
  }
}

export async function hapusJadwalAction(id: string) {
  try {
    const { user: admin } = await requireRole(['admin']);
    const validId = z.string().uuid('ID jadwal tidak valid').parse(id);

    const { data: existing } = await supabaseAdmin
      .from('jadwal_pengangkutan')
      .select('id, plat_nomor, lokasi')
      .eq('id', validId)
      .single();

    if (!existing) {
      return { success: false, error: 'Data jadwal tidak ditemukan.' };
    }

    const { error } = await supabaseAdmin
      .from('jadwal_pengangkutan')
      .delete()
      .eq('id', validId);

    if (error) {
      return { success: false, error: 'Gagal menghapus jadwal: ' + error.message };
    }

    await supabaseAdmin.from('audit_log').insert({
      actor_id: admin.id,
      aksi: 'jadwal.hapus',
      entitas: 'jadwal_pengangkutan',
      entitas_id: validId,
      detail: { plat_nomor: existing.plat_nomor, lokasi: existing.lokasi },
    });

    revalidatePath('/admin');
    revalidatePath('/admin/armada');
    revalidatePath('/admin/pengguna');
    revalidatePath('/sopir');
    revalidatePath('/kabid/laporan');
    return { success: true, message: `Jadwal ${existing.lokasi} berhasil dihapus.` };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Terjadi kesalahan sistem';
    return { success: false, error: msg };
  }
}


// ==========================================
// ACTIONS SOPIR
// ==========================================

const sopirSchema = z.object({
  profile_id: z.string().uuid('Akun Sopir wajib dipilih'),
  nama: z
    .string()
    .trim()
    .min(2, 'Nama sopir minimal 2 karakter')
    .max(100, 'Nama sopir maksimal 100 karakter')
    .regex(/^[^0-9]+$/, 'Nama sopir hanya boleh berisi huruf tanpa angka'),
  armada_id: z.string().uuid('Armada yang dipakai wajib dipilih'),
  no_hp: z.preprocess(
    (v) => {
      if (typeof v !== 'string') return null;
      const cleaned = v.replace(/[\s-]+/g, '').trim();
      return cleaned === '' ? null : cleaned;
    },
    z
      .string()
      .regex(/^08\d{8,12}$/, 'Nomor HP harus diawali 08 dan terdiri dari 10–14 digit angka Indonesia.')
      .nullable()
      .optional()
  ),
  personil: z.array(z.string().trim().min(1).max(100)).default([]),
  is_active: z.boolean().default(true),
});

async function validasiAkunSopir(profileId: string | null | undefined) {
  if (!profileId) return null;
  const { data, error } = await supabaseAdmin.from('profiles')
    .select('id').eq('id', profileId).eq('role', 'sopir').maybeSingle();
  return error || !data ? 'Pilih akun pengguna dengan peran Sopir.' : null;
}

async function validasiArmadaSopir(armadaId: string, excludeSopirId?: string) {
  let query = supabaseAdmin.from('sopir').select('id, nama').eq('armada_id', armadaId);
  if (excludeSopirId) query = query.neq('id', excludeSopirId);
  const { data } = await query.maybeSingle();
  return data ? `Armada ini sudah dipakai oleh sopir ${data.nama}.` : null;
}

function revalidateAdminPages() {
  revalidatePath('/admin');
  revalidatePath('/admin/armada');
  revalidatePath('/admin/pengguna');
  revalidatePath('/admin/tps');
  revalidatePath('/sopir');
  revalidatePath('/kabid/laporan');
}

async function resolvePersonilUntukArmada(armadaId: string | null | undefined, personil: string[]) {
  if (!armadaId) return { armada: null, personil: [] as string[] };
  const { data: armada, error } = await supabaseAdmin
    .from('armada')
    .select('id, plat_nomor, jenis')
    .eq('id', armadaId)
    .maybeSingle();
  if (error || !armada) return { error: 'Armada yang dipilih tidak ditemukan.' as const };
  const isDumpTruck = normalizeJenisArmada(armada.jenis) === 'Dump Truck';
  return {
    armada,
    personil: isDumpTruck ? personil.map((p) => p.trim()).filter(Boolean) : [],
  };
}

export async function tambahSopirAction(input: unknown) {
  try {
    const { user: admin } = await requireRole(['admin']);
    const v = sopirSchema.parse(input);
    const akunError = await validasiAkunSopir(v.profile_id);
    if (akunError) return { success: false, error: akunError };
    const armadaDipakaiError = await validasiArmadaSopir(v.armada_id);
    if (armadaDipakaiError) return { success: false, error: armadaDipakaiError };
    const resolved = await resolvePersonilUntukArmada(v.armada_id, v.personil);
    if ('error' in resolved) {
      return { success: false, error: resolved.error };
    }

    const { data, error } = await supabaseAdmin
      .from('sopir')
      .insert({
        nama: v.nama,
        profile_id: v.profile_id ?? null,
        armada_id: v.armada_id ?? null,
        no_hp: v.no_hp ?? null,
        personil: resolved.personil,
        is_active: v.is_active,
      })
      .select('id, nama')
      .single();

    if (error || !data) {
      if (error?.code === '23505') return { success: false, error: 'Akun ini sudah terhubung ke sopir lain.' };
      return { success: false, error: 'Gagal menambahkan sopir: ' + (error?.message || 'Data tidak tersimpan.') };
    }

    const auditWarning = await tulisAuditAdmin({
      actor_id: admin.id,
      aksi: 'sopir.buat',
      entitas: 'sopir',
      entitas_id: data.id,
      detail: { nama: data.nama, armada_id: v.armada_id ?? null },
    });

    revalidateAdminPages();
    return {
      success: true,
      message: denganPeringatanAudit(`Sopir ${data.nama} berhasil ditambahkan.`, auditWarning),
    };
  } catch (err: unknown) {
    if (err instanceof z.ZodError) {
      return { success: false, error: err.issues[0]?.message || 'Data sopir tidak valid.' };
    }
    const msg = err instanceof Error ? err.message : 'Terjadi kesalahan sistem';
    return { success: false, error: msg };
  }
}

export async function ubahSopirAction(id: string, input: unknown) {
  try {
    const { user: admin } = await requireRole(['admin']);
    const validId = z.string().uuid('ID sopir tidak valid').parse(id);
    const v = sopirSchema.parse(input);
    const akunError = await validasiAkunSopir(v.profile_id);
    if (akunError) return { success: false, error: akunError };
    const armadaDipakaiError = await validasiArmadaSopir(v.armada_id, validId);
    if (armadaDipakaiError) return { success: false, error: armadaDipakaiError };

    const { data: existing } = await supabaseAdmin
      .from('sopir')
      .select('id, nama')
      .eq('id', validId)
      .maybeSingle();

    if (!existing) {
      return { success: false, error: 'Data sopir tidak ditemukan.' };
    }

    const resolved = await resolvePersonilUntukArmada(v.armada_id, v.personil);
    if ('error' in resolved) {
      return { success: false, error: resolved.error };
    }

    const { data, error } = await supabaseAdmin
      .from('sopir')
      .update({
        nama: v.nama,
        profile_id: v.profile_id,
        armada_id: v.armada_id ?? null,
        no_hp: v.no_hp ?? null,
        personil: resolved.personil,
        is_active: v.is_active,
      })
      .eq('id', validId)
      .select('id, nama')
      .single();

    if (error || !data) {
      if (error?.code === '23505') return { success: false, error: 'Akun ini sudah terhubung ke sopir lain.' };
      return { success: false, error: 'Gagal memperbarui sopir: ' + (error?.message || 'Data tidak tersimpan.') };
    }

    // Sinkronkan jadwal pengangkutan yang menggunakan sopir ini
    if (resolved.armada) {
      await supabaseAdmin
        .from('jadwal_pengangkutan')
        .update({
          pengemudi: v.nama.toUpperCase(),
          armada_id: resolved.armada.id,
          plat_nomor: resolved.armada.plat_nomor,
          jenis_armada: normalizeJenisArmada(resolved.armada.jenis),
          pengangkut: resolved.personil.length ? resolved.personil.join(', ') : null,
        })
        .eq('sopir_id', validId);
    }

    const auditWarning = await tulisAuditAdmin({
      actor_id: admin.id,
      aksi: 'sopir.ubah',
      entitas: 'sopir',
      entitas_id: validId,
      detail: { nama: data.nama, armada_id: v.armada_id ?? null, is_active: v.is_active },
    });

    revalidateAdminPages();
    return {
      success: true,
      message: denganPeringatanAudit(`Data sopir ${data.nama} berhasil diperbarui.`, auditWarning),
    };
  } catch (err: unknown) {
    if (err instanceof z.ZodError) {
      return { success: false, error: err.issues[0]?.message || 'Data sopir tidak valid.' };
    }
    const msg = err instanceof Error ? err.message : 'Terjadi kesalahan sistem';
    return { success: false, error: msg };
  }
}

export async function hapusSopirAction(id: string) {
  try {
    const { user: admin } = await requireRole(['admin']);
    const validId = z.string().uuid('ID sopir tidak valid').parse(id);

    const { data: existing } = await supabaseAdmin
      .from('sopir')
      .select('id, nama')
      .eq('id', validId)
      .maybeSingle();

    if (!existing) {
      return { success: false, error: 'Data sopir tidak ditemukan.' };
    }

    const { error } = await supabaseAdmin.from('sopir').delete().eq('id', validId);
    if (error) {
      return { success: false, error: 'Gagal menghapus sopir: ' + error.message };
    }

    const auditWarning = await tulisAuditAdmin({
      actor_id: admin.id,
      aksi: 'sopir.hapus',
      entitas: 'sopir',
      entitas_id: validId,
      detail: { nama: existing.nama },
    });

    revalidateAdminPages();
    return {
      success: true,
      message: denganPeringatanAudit(`Sopir ${existing.nama} berhasil dihapus.`, auditWarning),
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Terjadi kesalahan sistem';
    return { success: false, error: msg };
  }
}
