'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireRole } from '@/lib/auth/guard';
import { createClient } from '@/lib/supabase/server';
import { deleteObject } from '@/lib/storage/idrive';
import { resolveTanggalFilter } from '@/lib/format/date';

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
      const { data: bukti, error: buktiError } = await supabase
        .from('bukti_pengangkutan')
        .select('id, foto_path, status_validasi')
        .eq('id', validated.bukti_id)
        .eq('status_validasi', 'valid')
        .maybeSingle();

      if (buktiError) {
        return { success: false, error: 'Gagal membaca foto bukti. Silakan coba lagi.' };
      }
      if (!bukti) {
        return { success: false, error: 'Foto bukti tidak ditemukan atau belum dinyatakan valid.' };
      }
      verifiedBuktiId = bukti.id;
      verifiedFotoPath = bukti.foto_path;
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
        error: 'Gagal menyimpan respons aduan: ' + insertError.message,
      };
    }

    revalidatePath('/kabid/aduan');
    revalidatePath(`/kabid/aduan/${validated.aduan_id}`);
    revalidatePath('/kabid');
    revalidatePath('/cek-status');

    return {
      success: true,
      message: 'Respons aduan berhasil dikirim dan status aduan telah diperbarui.',
    };
  } catch (err: unknown) {
    if (err instanceof z.ZodError) {
      return {
        success: false,
        error: err.issues[0]?.message || 'Validasi input tidak sesuai',
      };
    }
    const errorMsg = err instanceof Error ? err.message : 'Terjadi kesalahan sistem saat memproses respons';
    return {
      success: false,
      error: errorMsg,
    };
  }
}

const laporanOperasionalSchema = z.object({
  sopir_id: z.string().uuid('ID sopir tidak valid').optional(),
  tanggal_operasional: z.string().min(10, 'Waktu operasional wajib diisi'),
  armada_id: z.string().uuid('Unit armada tidak valid'),
  personil: z
    .string()
    .trim()
    .min(2, 'Nama personel minimal 2 karakter')
    .max(300, 'Nama personel maksimal 300 karakter'),
  lokasi: z
    .string()
    .trim()
    .min(2, 'Lokasi pengangkutan minimal 2 karakter')
    .max(1500, 'Lokasi maksimal 1500 karakter'),
  biaya_bbm: z.coerce
    .number<string | number>({ message: 'Biaya BBM harus berupa angka' })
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

const laporanItemsSchema = z.array(
  laporanOperasionalSchema.pick({ lokasi: true, biaya_bbm: true, bukti_id: true }).extend({
    id: z.string().uuid('ID permintaan laporan tidak valid'),
    biaya_bbm: z.union([z.string().trim().min(1, 'Biaya BBM wajib diisi'), z.number()])
      .pipe(laporanOperasionalSchema.shape.biaya_bbm),
  })
).min(1, 'Pilih minimal satu lokasi laporan.').max(500, 'Maksimal 500 lokasi dalam satu penyimpanan.')
  .refine((items) => new Set(items.map((item) => item.id)).size === items.length, 'ID permintaan laporan tidak boleh berulang.');

export async function tambahLaporanOperasionalAction(formData: FormData) {
  try {
    await requireRole(['kabid', 'admin']);

    const rawBuktiId = formData.get('bukti_id');
    const common = {
      sopir_id: formData.get('sopir_id') || undefined,
      tanggal_operasional: formData.get('tanggal_operasional'),
      armada_id: formData.get('armada_id'),
      personil: formData.get('personil'),
      lokasi: formData.get('lokasi'),
      biaya_bbm: formData.get('biaya_bbm'),
      bukti_id: typeof rawBuktiId === 'string' && rawBuktiId.trim() ? rawBuktiId.trim() : undefined,
      catatan: formData.get('catatan') || undefined,
    };
    const rawItems = formData.get('items');
    let items;
    if (rawItems !== null) {
      try {
        items = laporanItemsSchema.parse(JSON.parse(String(rawItems)));
      } catch (err) {
        if (err instanceof z.ZodError) throw err;
        return { success: false, error: 'Daftar lokasi laporan tidak valid.' };
      }
    } else {
      const single = laporanOperasionalSchema.parse(common);
      const id = z.string().uuid('ID permintaan laporan tidak valid').parse(formData.get('id'));
      items = [{ id, lokasi: single.lokasi, biaya_bbm: single.biaya_bbm, bukti_id: single.bukti_id }];
    }
    const parsed = laporanOperasionalSchema.parse({ ...common, ...items[0] });

    // Konversi datetime-local (YYYY-MM-DDTHH:mm) atau YYYY-MM-DD sebagai waktu WIB (+07:00)
    const rawDate = parsed.tanggal_operasional.trim();
    if (
      !/^\d{4}-\d{2}-\d{2}(?:T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?)?$/.test(rawDate) ||
      !resolveTanggalFilter(rawDate.slice(0, 10))
    ) {
      return { success: false, error: 'Format waktu operasional tidak valid.' };
    }
    const isoWib = rawDate.includes('T')
      ? `${rawDate.length === 16 ? `${rawDate}:00` : rawDate}+07:00`
      : `${rawDate}T08:00:00+07:00`;
    const parsedDate = new Date(isoWib);
    if (isNaN(parsedDate.getTime())) {
      return { success: false, error: 'Format waktu operasional tidak valid.' };
    }

    const supabase = await createClient();

    const { error: insertError } = await supabase.rpc('simpan_laporan_operasional_batch', {
      p_laporan: items.map((item) => ({
        id: item.id,
        tanggal_operasional: parsedDate.toISOString(),
        armada_id: parsed.armada_id,
        ...(parsed.sopir_id ? { sopir_id: parsed.sopir_id } : {}),
        personil: parsed.personil,
        lokasi: item.lokasi,
        biaya_bbm: item.biaya_bbm,
        bukti_id: item.bukti_id || null,
        catatan: parsed.catatan || null,
      })),
    });

    if (insertError) {
      if (insertError.code === 'PGRST202') {
        return { success: false, error: 'Penyimpanan laporan belum tersedia. Hubungi admin untuk memperbarui sistem.' };
      }
      return { success: false, error: `Gagal menyimpan laporan operasional: ${insertError.message}` };
    }

    revalidatePath('/kabid/laporan');
    revalidatePath('/kabid/galeri');
    return {
      success: true,
      message: `${items.length} laporan lokasi dan biaya BBM berhasil disimpan.`,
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
    const { data: existing, error: readError } = await supabase
      .from('laporan_operasional')
      .select('foto_path')
      .eq('id', validId)
      .maybeSingle();

    if (readError) {
      return { success: false, error: `Gagal membaca laporan: ${readError.message}` };
    }
    if (!existing) {
      return { success: false, error: 'Laporan tidak ditemukan atau sudah dihapus.' };
    }

    const { data: deleted, error: deleteError } = await supabase
      .from('laporan_operasional')
      .delete()
      .eq('id', validId)
      .select('id');

    if (deleteError) {
      return { success: false, error: `Gagal menghapus laporan: ${deleteError.message}` };
    }
    if (!deleted?.length) {
      return { success: false, error: 'Laporan tidak ditemukan atau sudah dihapus.' };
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
    const { data: updated, error } = await supabase
      .from('bukti_pengangkutan')
      .update({
        status_validasi: parsed.status_validasi,
        catatan_validasi: parsed.catatan_validasi || null,
        diverifikasi_oleh: user.id,
        diverifikasi_at: new Date().toISOString(),
      })
      .eq('id', parsed.bukti_id)
      .eq('status_validasi', 'menunggu')
      .select('id');

    if (error) {
      return { success: false, error: `Gagal memvalidasi foto: ${error.message}` };
    }
    if (!updated?.length) {
      return { success: false, error: 'Foto bukti tidak ditemukan atau sudah divalidasi. Keputusan final tidak dapat diubah.' };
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
