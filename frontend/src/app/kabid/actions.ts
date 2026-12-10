'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireRole } from '@/lib/auth/guard';
import { createClient } from '@/lib/supabase/server';
import { deleteObject } from '@/lib/storage/idrive';

const responAduanSchema = z.object({
  aduan_id: z.string().uuid('ID aduan tidak valid'),
  status_baru: z.enum(['diproses', 'selesai', 'ditolak'], {
    message: 'Status baru harus salah satu dari: diproses, selesai, atau ditolak',
  }),
  catatan: z
    .string()
    .trim()
    .min(3, 'Catatan minimal 3 karakter')
    .max(1000, 'Catatan maksimal 1000 karakter'),
  tampil_ke_publik: z.boolean().default(true),
  bukti_id: z.string().uuid('ID bukti tidak valid').optional().nullable(),
});

export async function kirimResponAduanAction(input: unknown) {
  try {
    const { user } = await requireRole(['kabid', 'admin']);
    const validated = responAduanSchema.parse(input);

    const supabase = await createClient();

    let verifiedBuktiId: string | null = null;
    let verifiedFotoPath: string | null = null;

    if (validated.status_baru === 'selesai' && validated.bukti_id) {
      const { data: bukti } = await supabase
        .from('bukti_pengangkutan')
        .select('id, foto_path, status_validasi')
        .eq('id', validated.bukti_id)
        .eq('status_validasi', 'valid')
        .maybeSingle();

      if (bukti) {
        verifiedBuktiId = bukti.id;
        verifiedFotoPath = bukti.foto_path;
      }
    }

    // Insert ke tabel respon_aduan
    // Trigger trg_respon_apply akan otomatis memperbarui status & ditangani_oleh di aduan
    const { error: insertError } = await supabase.from('respon_aduan').insert({
      aduan_id: validated.aduan_id,
      petugas_id: user.id,
      status_baru: validated.status_baru,
      catatan: validated.catatan,
      tampil_ke_publik: validated.tampil_ke_publik,
      bukti_id: verifiedBuktiId,
      foto_path: verifiedFotoPath,
    });

    if (insertError) {
      console.error('Error insert respon_aduan:', insertError);
      if (insertError.code === '23505') {
        return {
          success: false,
          error: 'TPS ini sudah memiliki aduan aktif lain. Selesaikan aduan tersebut terlebih dahulu sebelum mengubah status ini.',
        };
      }
      return {
        success: false,
        error: 'Gagal menyimpan respon aduan: ' + insertError.message,
      };
    }

    revalidatePath('/kabid/aduan');
    revalidatePath(`/kabid/aduan/${validated.aduan_id}`);
    revalidatePath('/kabid');
    revalidatePath('/cek-status');

    return {
      success: true,
      message: 'Respon aduan berhasil dikirim dan status aduan telah diperbarui.',
    };
  } catch (err: unknown) {
    if (err instanceof z.ZodError) {
      return {
        success: false,
        error: err.issues[0]?.message || 'Validasi input tidak sesuai',
      };
    }
    const errorMsg = err instanceof Error ? err.message : 'Terjadi kesalahan sistem saat memproses respon';
    return {
      success: false,
      error: errorMsg,
    };
  }
}

const laporanOperasionalSchema = z.object({
  tanggal_operasional: z.string().min(10, 'Waktu operasional wajib diisi'),
  armada_id: z.string().uuid('Unit armada tidak valid'),
  personil: z
    .string()
    .trim()
    .min(2, 'Nama personil minimal 2 karakter')
    .max(300, 'Nama personil maksimal 300 karakter'),
  lokasi: z
    .string()
    .trim()
    .min(2, 'Lokasi pengangkutan minimal 2 karakter')
    .max(1500, 'Lokasi maksimal 1500 karakter'),
  biaya_bbm: z.coerce
    .number({ message: 'Biaya BBM harus berupa angka' })
    .int('Biaya BBM harus bilangan bulat (Rupiah)')
    .min(0, 'Biaya BBM tidak boleh negatif')
    .max(100_000_000, 'Biaya BBM terlalu besar'),
  bukti_id: z.string().uuid('Foto bukti sopir tidak valid').optional(),
  catatan: z
    .string()
    .trim()
    .max(500, 'Catatan maksimal 500 karakter')
    .optional(),
});

export async function tambahLaporanOperasionalAction(formData: FormData) {
  try {
    const { user } = await requireRole(['kabid', 'admin']);

    const rawBuktiId = formData.get('bukti_id');
    const parsed = laporanOperasionalSchema.parse({
      tanggal_operasional: formData.get('tanggal_operasional'),
      armada_id: formData.get('armada_id'),
      personil: formData.get('personil'),
      lokasi: formData.get('lokasi'),
      biaya_bbm: formData.get('biaya_bbm'),
      bukti_id: typeof rawBuktiId === 'string' && rawBuktiId.trim() ? rawBuktiId.trim() : undefined,
      catatan: formData.get('catatan') || undefined,
    });

    // Konversi datetime-local (YYYY-MM-DDTHH:mm) atau YYYY-MM-DD sebagai waktu WIB (+07:00)
    const rawDate = parsed.tanggal_operasional.trim();
    const isoWib = rawDate.includes('T')
      ? `${rawDate.length === 16 ? `${rawDate}:00` : rawDate}+07:00`
      : `${rawDate}T08:00:00+07:00`;
    const parsedDate = new Date(isoWib);
    if (isNaN(parsedDate.getTime())) {
      return { success: false, error: 'Format waktu operasional tidak valid.' };
    }

    const supabase = await createClient();

    const { error: insertError } = await supabase.from('laporan_operasional').insert({
      tanggal_operasional: parsedDate.toISOString(),
      armada_id: parsed.armada_id,
      personil: parsed.personil,
      lokasi: parsed.lokasi,
      biaya_bbm: parsed.biaya_bbm,
      bukti_id: parsed.bukti_id || null,
      catatan: parsed.catatan || null,
      dibuat_oleh: user.id,
    });

    if (insertError) {
      return { success: false, error: `Gagal menyimpan laporan operasional: ${insertError.message}` };
    }

    if (parsed.bukti_id) {
      await supabase
        .from('bukti_pengangkutan')
        .update({
          status_validasi: 'valid',
          diverifikasi_oleh: user.id,
          diverifikasi_at: new Date().toISOString(),
        })
        .eq('id', parsed.bukti_id)
        .eq('status_validasi', 'menunggu');
    }

    revalidatePath('/kabid/laporan');
    revalidatePath('/kabid/galeri');
    return {
      success: true,
      message: 'Laporan operasional, biaya BBM & verifikasi foto sopir berhasil disimpan.',
    };
  } catch (err: unknown) {
    if (err instanceof z.ZodError) {
      return {
        success: false,
        error: err.issues[0]?.message || 'Validasi input laporan tidak sesuai.',
      };
    }
    const errorMsg =
      err instanceof Error ? err.message : 'Terjadi kesalahan sistem saat menyimpan laporan.';
    return { success: false, error: errorMsg };
  }
}

export async function hapusLaporanOperasionalAction(id: string) {
  try {
    await requireRole(['kabid', 'admin']);
    const validId = z.string().uuid('ID laporan tidak valid').parse(id);

    const supabase = await createClient();
    const { data: existing } = await supabase
      .from('laporan_operasional')
      .select('foto_path')
      .eq('id', validId)
      .single();

    const { error: deleteError } = await supabase
      .from('laporan_operasional')
      .delete()
      .eq('id', validId);

    if (deleteError) {
      return { success: false, error: `Gagal menghapus laporan: ${deleteError.message}` };
    }

    if (existing?.foto_path) {
      try {
        await deleteObject('laporan-operasional', existing.foto_path);
      } catch (storageError) {
        console.error('IDrive e2 report-photo delete error:', storageError);
      }
    }

    revalidatePath('/kabid/laporan');
    return { success: true, message: 'Laporan operasional berhasil dihapus.' };
  } catch (err: unknown) {
    const errorMsg =
      err instanceof Error ? err.message : 'Terjadi kesalahan saat menghapus laporan.';
    return { success: false, error: errorMsg };
  }
}

const validasiBuktiSchema = z.object({
  bukti_id: z.string().uuid('ID foto bukti tidak valid'),
  status_validasi: z.enum(['valid', 'tidak_valid'], {
    message: 'Status validasi harus valid atau tidak_valid',
  }),
  catatan_validasi: z
    .string()
    .trim()
    .max(300, 'Catatan validasi maksimal 300 karakter')
    .optional(),
});

export async function validasiBuktiAction(input: {
  bukti_id: string;
  status_validasi: 'valid' | 'tidak_valid';
  catatan_validasi?: string;
}) {
  try {
    const { user } = await requireRole(['kabid', 'admin']);
    const parsed = validasiBuktiSchema.parse(input);

    const supabase = await createClient();
    const { error } = await supabase
      .from('bukti_pengangkutan')
      .update({
        status_validasi: parsed.status_validasi,
        catatan_validasi: parsed.catatan_validasi || null,
        diverifikasi_oleh: user.id,
        diverifikasi_at: new Date().toISOString(),
      })
      .eq('id', parsed.bukti_id);

    if (error) {
      return { success: false, error: `Gagal memvalidasi foto: ${error.message}` };
    }

    revalidatePath('/kabid/galeri');
    revalidatePath('/kabid/laporan');
    return {
      success: true,
      message:
        parsed.status_validasi === 'valid'
          ? 'Foto bukti ditandai Valid.'
          : 'Foto bukti ditandai Tidak Valid.',
    };
  } catch (err: unknown) {
    if (err instanceof z.ZodError) {
      return {
        success: false,
        error: err.issues[0]?.message || 'Input validasi tidak valid.',
      };
    }
    const errorMsg =
      err instanceof Error ? err.message : 'Terjadi kesalahan sistem saat memvalidasi bukti.';
    return { success: false, error: errorMsg };
  }
}
