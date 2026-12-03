'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { randomUUID } from 'node:crypto';
import { requireRole } from '@/lib/auth/guard';
import { createClient } from '@/lib/supabase/server';
import { detectImage } from '@/lib/image-check';
import { deleteObject, uploadObject } from '@/lib/storage/idrive';
import { getTodayJadwalColumnWib, resolveTanggalFilter } from '@/lib/format/date';

const MAX_FOTO_SIZE = 5 * 1024 * 1024; // 5 MB

export async function mulaiPerjalananAction(formData: FormData) {
  const { user, profile } = await requireRole(['sopir']);
  const armadaId = String(formData.get('armada_id') ?? '').trim();

  if (!armadaId) {
    return { error: 'Silakan pilih armada terlebih dahulu' };
  }

  const supabase = await createClient();

  // Cek apakah semua jadwal lokasi hari ini sudah diunggah bukti fotonya
  const todayCol = getTodayJadwalColumnWib();
  const todayDateWib = resolveTanggalFilter(undefined);
  const startTodayIso = new Date(`${todayDateWib}T00:00:00+07:00`).toISOString();
  const endTodayIso = new Date(`${todayDateWib}T23:59:59.999+07:00`).toISOString();

  const [jadwalRes, buktiRes] = await Promise.all([
    supabase
      .from('jadwal_pengangkutan')
      .select('lokasi')
      .ilike('pengemudi', profile.nama_lengkap.trim())
      .eq(todayCol.key, true),
    supabase
      .from('bukti_pengangkutan')
      .select('keterangan')
      .eq('sopir_id', user.id)
      .gte('created_at', startTodayIso)
      .lte('created_at', endTodayIso),
  ]);

  const jadwalHariIni = jadwalRes.data ?? [];
  const buktiNotes = (buktiRes.data ?? []).map((b) => b.keterangan || '');
  const semuaSelesai =
    jadwalHariIni.length > 0 &&
    jadwalHariIni.every((j) =>
      buktiNotes.some((note) => note.includes(`[Lokasi: ${j.lokasi}]`))
    );

  if (semuaSelesai) {
    return {
      error: `Seluruh lokasi jadwal hari ${todayCol.label} sudah selesai diunggah buktinya. Tidak dapat memulai perjalanan baru hari ini.`,
    };
  }

  const { data: perjalananId, error } = await supabase.rpc('mulai_perjalanan', {
    p_armada_id: armadaId,
  });

  if (error || !perjalananId) {
    return { error: error?.message || 'Gagal memulai perjalanan armada' };
  }

  redirect('/sopir/perjalanan');
}

export async function akhiriPerjalananAction(formData: FormData) {
  await requireRole(['sopir']);
  const perjalananId = String(formData.get('perjalanan_id') ?? '').trim();
  const ringkasan = String(formData.get('ringkasan') ?? '').trim();

  if (!perjalananId) {
    return { error: 'ID perjalanan tidak valid' };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc('akhiri_perjalanan', {
    p_perjalanan_id: perjalananId,
    p_ringkasan: ringkasan || undefined,
  });

  if (error) {
    return { error: error.message };
  }

  redirect('/sopir');
}

export async function unggahBuktiAction(formData: FormData) {
  const { user } = await requireRole(['sopir']);
  const perjalananId = String(formData.get('perjalanan_id') ?? '').trim();
  const keterangan = String(formData.get('keterangan') ?? '').trim();
  const lokasiNama = String(formData.get('lokasi_nama') ?? '').trim();
  const tpsId = String(formData.get('tps_id') ?? '').trim();
  const stayOnPage = String(formData.get('stay_on_page') ?? '') === '1';
  const latStr = formData.get('lat');
  const lngStr = formData.get('lng');
  const lat = latStr ? parseFloat(String(latStr)) : null;
  const lng = lngStr ? parseFloat(String(lngStr)) : null;

  const foto = formData.get('foto');

  if (!perjalananId) {
    return { error: 'ID perjalanan tidak valid' };
  }

  if (!lokasiNama && !tpsId) {
    return { error: 'Silakan pilih lokasi atau TPS pengangkutan' };
  }

  if (!(foto instanceof File) || foto.size === 0) {
    return { error: 'Foto bukti wajib dilampirkan' };
  }

  // Layar 09b: Ukuran melebihi batas 5 MB
  if (foto.size > MAX_FOTO_SIZE) {
    return { error: 'Ukuran foto melebihi batas maksimal 5 MB (Layar 09b)' };
  }

  // Validasi magic bytes
  const headerBytes = new Uint8Array(await foto.slice(0, 16).arrayBuffer());
  const ext = detectImage(headerBytes);
  if (!ext) {
    return { error: 'Format file tidak valid. Gunakan format JPG, PNG, atau WebP' };
  }

  const supabase = await createClient();

  // Storage path: {sopir_id}/{perjalanan_id}/{uuid}.{ext}
  const filePath = `${user.id}/${perjalananId}/${randomUUID()}.${ext}`;

  try {
    await uploadObject(
      'bukti-pengangkutan',
      filePath,
      new Uint8Array(await foto.arrayBuffer()),
      foto.type || (ext === 'jpg' ? 'image/jpeg' : `image/${ext}`)
    );
  } catch (uploadError) {
    console.error('Storage upload error:', uploadError);
    return { error: 'Gagal mengunggah foto bukti ke server' };
  }

  // Simpan nama lokasi di kolom keterangan agar kompatibel meski kolom tps_id belum ada di schema cache
  const fullKeterangan = lokasiNama
    ? keterangan
      ? `[Lokasi: ${lokasiNama}] ${keterangan}`
      : `[Lokasi: ${lokasiNama}]`
    : keterangan || null;

  // Insert ke database tabel bukti_pengangkutan
  const { error: insertError } = await supabase.from('bukti_pengangkutan').insert({
    perjalanan_id: perjalananId,
    sopir_id: user.id,
    foto_path: filePath,
    keterangan: fullKeterangan,
    lat,
    lng,
  });

  if (insertError) {
    console.error('Database insert error:', insertError);
    // Rollback file di storage
    try {
      await deleteObject('bukti-pengangkutan', filePath);
    } catch (rollbackError) {
      console.error('IDrive e2 rollback error:', rollbackError);
    }
    return { error: insertError.message || 'Gagal mencatat bukti ke database' };
  }

  revalidatePath('/sopir/perjalanan');
  revalidatePath('/sopir/perjalanan/bukti');

  if (stayOnPage) {
    return { success: true, lokasi: lokasiNama };
  }

  redirect('/sopir/perjalanan');
}

export async function kirimLokasiAction(
  perjalananId: string,
  armadaId: string,
  lat: number,
  lng: number
) {
  await requireRole(['sopir']);
  const supabase = await createClient();

  const { error } = await supabase.from('lokasi_armada').insert({
    perjalanan_id: perjalananId,
    armada_id: armadaId,
    lat,
    lng,
  });

  if (error) {
    console.error('Gagal mencatat titik lokasi armada:', error);
    return { ok: false, error: error.message };
  }

  return { ok: true };
}
