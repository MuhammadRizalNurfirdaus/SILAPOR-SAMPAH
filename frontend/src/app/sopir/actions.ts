'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { requireRole } from '@/lib/auth/guard';
import { createClient } from '@/lib/supabase/server';
import { detectImage } from '@/lib/image-check';
import { deleteObject, uploadObject } from '@/lib/storage/idrive';
import { getTodayJadwalColumnWib, resolveTanggalFilter } from '@/lib/format/date';
import { jadwalUntukArmada, lokasiBukti, normalisasiLokasi } from '@/lib/sopir/bukti';
import { ambilJadwalSopir } from '@/lib/sopir/jadwal';
import { getCurrentSesiWib, isJadwalSesuaiWaktuWib } from '@/lib/jadwal';
import { gpsLocationSchema } from '@/lib/validation/gps';
import { isUsableGpsPoint, type GpsPoint } from '@/lib/sopir/tracking';
// ponytail: pengecekan radius koordinat garasi di-comment sementara
import { /* cekAreaGarasi, formatJarakMeter, GARASI_KOORDINAT, */ parseKoordinatForm } from '@/lib/sopir/garasi';

const MAX_FOTO_SIZE = 5 * 1024 * 1024; // 5 MB
const unggahBuktiSchema = z.object({
  perjalanan_id: z.string().uuid('ID perjalanan tidak valid'),
  lokasi_nama: z.string().trim().min(2, 'Pilih TPS sesuai jadwal hari ini').max(500),
  keterangan: z.string().trim().max(300, 'Catatan maksimal 300 karakter'),
  lat: z.number().min(-90).max(90).nullable(),
  lng: z.number().min(-180).max(180).nullable(),
});

export async function mulaiPerjalananAction(formData: FormData) {
  const { user } = await requireRole(['sopir']);
  const armadaId = String(formData.get('armada_id') ?? '').trim();

  if (!armadaId) {
    return { error: 'Armada sesuai jadwal belum tersedia' };
  }

  const coords = parseKoordinatForm(formData);
  if (!coords) {
    return { error: 'GPS belum aktif. Aktifkan GPS sebelum memulai perjalanan.' };
  }
  // const { diGarasi, jarakM } = cekAreaGarasi(coords.lat, coords.lng);
  // if (!diGarasi) {
  //   return {
  //     error: `Posisi Anda berada ${formatJarakMeter(jarakM)} dari garasi. Perjalanan hanya dapat dimulai di area garasi (maksimal ${GARASI_KOORDINAT.radiusMeter} m).`,
  //   };
  // }

  const supabase = await createClient();
  const todayDateWib = resolveTanggalFilter(undefined);
  const today = getTodayJadwalColumnWib();
  const startOfDayWibIso = new Date(`${todayDateWib}T00:00:00+07:00`).toISOString();

  // Pastikan sopir punya jadwal hari ini untuk armada yang dipilih
  const [jadwalRes, todayTripsRes] = await Promise.all([
    ambilJadwalSopir(supabase, user.id)
      .eq(today.key, true)
      .eq('armada_id', armadaId),
    supabase
      .from('perjalanan')
      .select('id, bukti_pengangkutan(lokasi_nama, keterangan)')
      .eq('sopir_id', user.id)
      .gte('mulai_at', startOfDayWibIso),
  ]);

  if (jadwalRes.error || todayTripsRes.error) {
    return { error: 'Gagal memeriksa jadwal pengangkutan hari ini.' };
  }

  const jadwalHariIni = jadwalRes.data ?? [];
  if (jadwalHariIni.length === 0) {
    return {
      error: `Anda tidak memiliki jadwal pengangkutan untuk armada ini pada hari ${today.label}.`,
    };
  }

  const sesiSekarang = getCurrentSesiWib();
  if (!jadwalHariIni.some((j) => isJadwalSesuaiWaktuWib(j))) {
    return {
      error: sesiSekarang
        ? `Jadwal Anda hari ${today.label} tidak aktif pada Sesi ${sesiSekarang}. Jam operasional: Pagi (06.00–11.00 WIB) dan Siang (11.00–16.00 WIB).`
        : 'Di luar jam operasional sesi pengangkutan (Pagi 06.00–11.00 WIB, Siang 11.00–16.00 WIB).',
    };
  }

  const uploadedToday = new Set(
    (todayTripsRes.data ?? [])
      .flatMap((t) => (t.bukti_pengangkutan ?? []) as Array<{ lokasi_nama?: string | null; keterangan?: string | null }>)
      .map((b) => normalisasiLokasi(lokasiBukti(b)))
  );

  if (jadwalHariIni.every((j) => uploadedToday.has(normalisasiLokasi(j.lokasi)))) {
    return {
      error: `Semua TPS pada jadwal hari ${today.label} sudah selesai. Tidak dapat memulai perjalanan kembali.`,
    };
  }

  const { data: perjalananId, error } = await supabase.rpc('mulai_perjalanan', {
    p_armada_id: armadaId,
  });

  if (error || !perjalananId) {
    return { error: error?.message || 'Gagal memulai perjalanan armada' };
  }

  revalidatePath('/sopir', 'layout');
  redirect('/sopir/perjalanan?mulai=1');
}

export async function akhiriPerjalananAction(formData: FormData) {
  await requireRole(['sopir']);
  const perjalananId = String(formData.get('perjalanan_id') ?? '').trim();
  const ringkasan = String(formData.get('ringkasan') ?? '').trim();

  if (!perjalananId) {
    return { error: 'ID perjalanan tidak valid' };
  }

  const coords = parseKoordinatForm(formData);
  if (!coords) {
    return { error: 'GPS belum aktif. Aktifkan GPS sebelum mengakhiri perjalanan.' };
  }
  // const { diGarasi, jarakM } = cekAreaGarasi(coords.lat, coords.lng);
  // if (!diGarasi) {
  //   return {
  //     error: `Posisi Anda berada ${formatJarakMeter(jarakM)} dari garasi. Perjalanan hanya dapat diakhiri di area garasi (maksimal ${GARASI_KOORDINAT.radiusMeter} m).`,
  //   };
  // }

  const supabase = await createClient();
  const { error } = await supabase.rpc('akhiri_perjalanan', {
    p_perjalanan_id: perjalananId,
    p_ringkasan: ringkasan || undefined,
  });

  if (error) {
    return { error: error.message };
  }

  revalidatePath('/sopir', 'layout');
  redirect('/sopir?selesai=1');
}

export async function unggahBuktiAction(formData: FormData) {
  const { user } = await requireRole(['sopir']);
  const stayOnPage = String(formData.get('stay_on_page') ?? '') === '1';
  const latStr = formData.get('lat');
  const lngStr = formData.get('lng');
  const parsed = unggahBuktiSchema.safeParse({
    perjalanan_id: String(formData.get('perjalanan_id') ?? '').trim(),
    lokasi_nama: String(formData.get('lokasi_nama') ?? ''),
    keterangan: String(formData.get('keterangan') ?? ''),
    lat: latStr ? Number(latStr) : null,
    lng: lngStr ? Number(lngStr) : null,
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message || 'Data bukti tidak valid' };
  const { perjalanan_id: perjalananId, lokasi_nama: lokasiNama, keterangan, lat, lng } = parsed.data;
  const foto = formData.get('foto');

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

  const { data: trip, error: tripError } = await supabase
    .from('perjalanan')
    .select('armada_id, armada:armada_id(plat_nomor)')
    .eq('id', perjalananId)
    .eq('sopir_id', user.id)
    .eq('status', 'berjalan')
    .maybeSingle();
  if (tripError) return { error: 'Gagal memeriksa perjalanan. Silakan coba lagi.' };
  if (!trip) return { error: 'Perjalanan tidak aktif atau bukan milik Anda.' };

  const now = new Date();
  const today = getTodayJadwalColumnWib(now);
  const [jadwalRes, buktiRes] = await Promise.all([
    ambilJadwalSopir(supabase, user.id, now).eq(today.key, true),
    supabase.from('bukti_pengangkutan')
      .select('lokasi_nama, keterangan')
      .eq('perjalanan_id', perjalananId),
  ]);
  if (jadwalRes.error || buktiRes.error) {
    return { error: 'Gagal memeriksa jadwal dan bukti. Silakan coba lagi.' };
  }
  const armada = trip.armada as unknown as { plat_nomor: string } | null;
  const jadwal = jadwalUntukArmada(
    jadwalRes.data ?? [], user.id, trip.armada_id, armada?.plat_nomor ?? ''
  ).find((item) => normalisasiLokasi(item.lokasi) === normalisasiLokasi(lokasiNama));
  if (!jadwal) return { error: 'TPS tidak termasuk jadwal sopir dan armada hari ini.' };
  const lokasiTerpilih = jadwal.lokasi.trim();
  if ((buktiRes.data ?? []).some((bukti) =>
    normalisasiLokasi(lokasiBukti(bukti)) === normalisasiLokasi(lokasiTerpilih))) {
    return { error: 'Bukti TPS ini sudah diunggah. Setiap TPS hanya boleh satu foto per perjalanan.' };
  }

  const { data: tpsList, error: tpsError } = await supabase.from('tps')
    .select('id, nama').eq('is_active', true).ilike('nama', lokasiTerpilih);
  if (tpsError) return { error: 'Gagal memeriksa data TPS. Silakan coba lagi.' };
  const tpsCocok = (tpsList ?? []).filter((tps) =>
    normalisasiLokasi(tps.nama) === normalisasiLokasi(lokasiTerpilih));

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

  // Pertahankan format lama jika muat; lokasi lengkap selalu disimpan terpisah.
  const legacyKeterangan = `[Lokasi: ${lokasiTerpilih}]${keterangan ? ` ${keterangan}` : ''}`;
  const fullKeterangan = legacyKeterangan.length <= 300 ? legacyKeterangan : keterangan || null;

  // Insert ke database tabel bukti_pengangkutan
  const { error: insertError } = await supabase.from('bukti_pengangkutan').insert({
    perjalanan_id: perjalananId,
    sopir_id: user.id,
    foto_path: filePath,
    lokasi_nama: lokasiTerpilih,
    tps_id: tpsCocok.length === 1 ? tpsCocok[0].id : null,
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
    if (insertError.code === '23505') {
      return { error: 'Bukti TPS ini sudah diunggah. Setiap TPS hanya boleh satu foto per perjalanan.' };
    }
    if (insertError.code === '23514') return { error: insertError.message };
    return { error: 'Gagal mencatat bukti ke database. Silakan coba lagi.' };
  }

  revalidatePath('/sopir');
  revalidatePath('/sopir/perjalanan');
  revalidatePath('/sopir/perjalanan/bukti');

  if (stayOnPage) {
    return {
      success: true,
      lokasi: lokasiTerpilih,
      lat,
      lng,
      createdAt: new Date().toISOString(),
    };
  }

  redirect('/sopir/perjalanan');
}

export async function kirimLokasiAction(
  perjalananId: string,
  armadaId: string,
  lat: number,
  lng: number,
  accuracyM: number,
  speedMps: number | null,
  altitudeM: number | null,
  timestampMs: number = Date.now()
) {
  await requireRole(['sopir']);
  const parsed = gpsLocationSchema.safeParse({ lat, lng, accuracyM, speedMps, altitudeM, timestampMs });
  if (!parsed.success) return { ok: false, error: 'Data GPS tidak valid.' };
  const now = Date.now();
  if (timestampMs > now + 30_000 || timestampMs < now - 300_000) {
    return { ok: false, error: 'Waktu GPS tidak valid. Aktifkan waktu otomatis pada perangkat.' };
  }
  const supabase = await createClient();
  const { data: previous, error: previousError } = await supabase.from('lokasi_armada')
    .select('lat, lng, direkam_at').eq('perjalanan_id', perjalananId)
    .order('direkam_at', { ascending: false }).limit(1).maybeSingle();
  if (previousError) return { ok: false, error: 'Gagal memeriksa titik GPS sebelumnya.' };
  const baseline: GpsPoint | null = previous ? {
    lat: previous.lat, lng: previous.lng, timestampMs: new Date(previous.direkam_at).getTime(),
    accuracyM: null, speedMps: null, altitudeM: null,
  } : null;
  if (!isUsableGpsPoint(parsed.data, baseline)) return { ok: false, error: 'Titik GPS menyimpang atau sudah tercatat.' };

  const lokasi = {
    perjalanan_id: perjalananId,
    armada_id: armadaId,
    lat: parsed.data.lat,
    lng: parsed.data.lng,
    direkam_at: new Date(parsed.data.timestampMs).toISOString(),
  };
  let { error } = await supabase.from('lokasi_armada').insert({
    ...lokasi,
    accuracy_m: parsed.data.accuracyM,
    speed_mps: parsed.data.speedMps,
    altitude_m: parsed.data.altitudeM,
  });

  // shortcut: skema lama hanya menyimpan koordinat; hapus fallback setelah migrasi metadata diterapkan.
  if (error && ['PGRST204', '42703'].includes(error.code) && /accuracy_m|speed_mps|altitude_m/.test(error.message)) {
    ({ error } = await supabase.from('lokasi_armada').insert(lokasi));
  }

  if (error) {
    console.error('Gagal mencatat titik lokasi armada:', error);
    return { ok: false, error: error.message };
  }

  return { ok: true };
}
