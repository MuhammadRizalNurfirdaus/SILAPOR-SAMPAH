import { NextResponse } from 'next/server';
import { createHash, randomUUID } from 'node:crypto';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { aduanSchema } from '@/lib/validation/aduan';
import { detectImage } from '@/lib/image-check';
import { verifyTurnstile } from '@/lib/turnstile';
import { deleteObject, uploadObject } from '@/lib/storage/idrive';

export const dynamic = 'force-dynamic';

const MAX = 5 * 1024 * 1024; // 5 MB
const MAX_BODY_BYTES = 6 * 1024 * 1024; // 6 MB batas aman multipart
const BURST_WINDOW_MS = 60_000;
const BURST_MAX_REQUESTS = 30;
const burstHits = new Map<string, { count: number; resetAt: number }>();

function getClientIp(req: Request): string {
  return (
    req.headers.get('cf-connecting-ip')?.trim() ||
    req.headers.get('x-real-ip')?.trim() ||
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'unknown'
  );
}

function isBurstLimited(ip: string): boolean {
  const now = Date.now();
  if (burstHits.size > 2000) {
    for (const [k, v] of burstHits) {
      if (v.resetAt <= now) burstHits.delete(k);
    }
  }
  const entry = burstHits.get(ip);
  if (!entry || entry.resetAt <= now) {
    burstHits.set(ip, { count: 1, resetAt: now + BURST_WINDOW_MS });
    return false;
  }
  entry.count += 1;
  return entry.count > BURST_MAX_REQUESTS;
}

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);

    // 0a. Perlindungan anti-DDoS / burst rate limit sebelum memproses body atau API eksternal
    if (isBurstLimited(ip)) {
      return NextResponse.json(
        { ok: false, message: 'Terlalu banyak permintaan. Silakan tunggu sebentar lalu coba lagi.' },
        { status: 429, headers: { 'Retry-After': '60' } }
      );
    }

    // 0b. Tolak payload berlebih sebelum parsing formData
    const contentLength = Number(req.headers.get('content-length') || 0);
    if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
      return NextResponse.json(
        { ok: false, message: 'Ukuran unggahan terlalu besar (maksimal 5 MB).' },
        { status: 413 }
      );
    }

    const form = await req.formData();

    // 1. Honeypot check (jika terisi oleh bot, kembalikan respons sukses palsu tanpa simpan)
    if (form.get('website')) {
      return NextResponse.json({ ok: true });
    }

    // 2. Validasi field teks dengan Zod
    const parsed = aduanSchema.safeParse({
      nama_pelapor: form.get('nama_pelapor'),
      no_telepon: form.get('no_telepon'),
      deskripsi_lokasi: form.get('deskripsi_lokasi'),
      tps_id: form.get('tps_id'),
      pernyataan_keabsahan: form.get('pernyataan_keabsahan'),
    });

    // 3. Validasi file foto (ukuran, MIME, dan magic bytes)
    const foto = form.get('foto');
    const isFile = foto instanceof File && foto.size > 0 && foto.size <= MAX;
    let ext: 'jpg' | 'png' | 'webp' | null = null;

    if (isFile) {
      const headerBytes = new Uint8Array(await foto.slice(0, 16).arrayBuffer());
      ext = headerBytes.length === 16 ? detectImage(headerBytes) : null;
      if (ext === 'png' && (
        headerBytes[4] !== 0x0d || headerBytes[5] !== 0x0a ||
        headerBytes[6] !== 0x1a || headerBytes[7] !== 0x0a
      )) ext = null;
      if (ext && foto.type !== (ext === 'jpg' ? 'image/jpeg' : `image/${ext}`)) ext = null;
    }

    // Layar 04b: jika validasi gagal, kembalikan status 422 dengan pesan spesifik
    if (!parsed.success || !isFile || !ext) {
      const fields = parsed.success ? undefined : parsed.error.flatten().fieldErrors;
      return NextResponse.json(
        {
          ok: false,
          message: fields?.pernyataan_keabsahan?.[0] ?? 'Data atau ukuran foto tidak valid',
          fields: fields ?? {},
          foto: !ext ? 'Foto wajib, format JPG/PNG/WebP, maksimal 5 MB' : undefined,
        },
        { status: 422 }
      );
    }

    // 4. Turnstile verification
    const turnstileToken = String(form.get('cf-turnstile-response') ?? '');
    const isTurnstileValid = await verifyTurnstile(turnstileToken, ip);

    if (!isTurnstileValid) {
      return NextResponse.json(
        { ok: false, message: 'Verifikasi keamanan gagal' },
        { status: 400 }
      );
    }

    // 5a. Pastikan TPS aktif dan belum punya aduan aktif
    const { data: tpsRow, error: tpsErr } = await supabaseAdmin
      .from('tps')
      .select('id, is_active')
      .eq('id', parsed.data.tps_id)
      .single();

    if (tpsErr || !tpsRow || !tpsRow.is_active) {
      return NextResponse.json(
        { ok: false, message: 'TPS tidak ditemukan atau sudah nonaktif' },
        { status: 422 }
      );
    }

    const todayWib = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());
    const startOfDayWibIso = new Date(`${todayWib}T00:00:00+07:00`).toISOString();

    const { count: activeCount, error: activeErr } = await supabaseAdmin
      .from('aduan')
      .select('id', { count: 'exact', head: true })
      .eq('tps_id', parsed.data.tps_id)
      .gte('created_at', startOfDayWibIso);

    if (activeErr) {
      return NextResponse.json(
        { ok: false, message: 'Gagal memeriksa aduan hari ini. Coba lagi nanti.' },
        { status: 500 }
      );
    }

    if ((activeCount ?? 0) > 0) {
      return NextResponse.json(
        {
          ok: false,
          code: 'TPS_AKTIF',
          message: 'TPS ini sudah dilaporkan hari ini. Silakan laporkan kembali besok atau cek status penanganannya.',
        },
        { status: 409 }
      );
    }

    // 5. Rate limit: maksimal 5 aduan per jam dari IP yang sama
    const salt = process.env.IP_HASH_SALT ?? '';
    const ipHash = createHash('sha256').update(ip + salt).digest('hex');

    const oneHourAgo = new Date(Date.now() - 3600_000).toISOString();
    const { count, error: countError } = await supabaseAdmin
      .from('aduan')
      .select('id', { count: 'exact', head: true })
      .eq('ip_hash', ipHash)
      .gte('created_at', oneHourAgo);

    if (countError) {
      return NextResponse.json(
        { ok: false, message: 'Gagal memeriksa batas pengiriman. Coba lagi nanti.' },
        { status: 500 }
      );
    }

    if ((count ?? 0) >= 5) {
      return NextResponse.json(
        { ok: false, message: 'Terlalu banyak aduan dari perangkat Anda. Coba lagi nanti.' },
        { status: 429 }
      );
    }

    // 6. Unggah foto ke private bucket 'aduan-foto'
    const id = randomUUID();
    const filePath = `aduan/${id}/${randomUUID()}.${ext}`;

    try {
      await uploadObject(
        'aduan-foto',
        filePath,
        new Uint8Array(await foto.arrayBuffer()),
        ext === 'jpg' ? 'image/jpeg' : `image/${ext}`
      );
    } catch (uploadError) {
      console.error('IDrive e2 upload error:', uploadError);
      return NextResponse.json(
        { ok: false, message: 'Gagal mengunggah foto ke sistem penyimpanan' },
        { status: 500 }
      );
    }

    // 7. Simpan baris aduan ke database
    const { data, error } = await supabaseAdmin
      .from('aduan')
      .insert({
        id,
        nama_pelapor: parsed.data.nama_pelapor,
        no_telepon: parsed.data.no_telepon,
        deskripsi_lokasi: parsed.data.deskripsi_lokasi,
        foto_path: filePath,
        ip_hash: ipHash,
        tps_id: parsed.data.tps_id,
      })
      .select('kode_tiket')
      .single();

    if (error) {
      console.error('Database insert error:', error);
      // Rollback file jika insert database gagal
      try {
        await deleteObject('aduan-foto', filePath);
      } catch (rollbackError) {
        console.error('IDrive e2 rollback error:', rollbackError);
      }
      // Bentrok unique index uq_aduan_tps_aktif (race condition)
      if (error.code === '23505' && (error.message || '').toLowerCase().includes('tps')) {
        return NextResponse.json(
          {
            ok: false,
            code: 'TPS_AKTIF',
            message: 'Masih ada aduan aktif di TPS ini. Silakan cek status penanganannya.',
          },
          { status: 409 }
        );
      }
      return NextResponse.json(
        { ok: false, message: 'Gagal menyimpan aduan' },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true, kode: data.kode_tiket });
  } catch (err) {
    console.error('Unhandled aduan POST error:', err);
    return NextResponse.json(
      { ok: false, message: 'Terjadi kesalahan sistem' },
      { status: 500 }
    );
  }
}
