import { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { createSignedObjectUrl } from '@/lib/storage/idrive';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { formatWIB } from '@/lib/format/date';
import { FormResponAduan, VerifiedBuktiPreview } from './FormResponAduan';

export const metadata: Metadata = {
  title: 'Detail & Respons Aduan | SILAPOR SAMPAH DLH Kuningan',
  description: 'Tindak lanjut laporan aduan TPS yang belum diangkut masyarakat Kabupaten Kuningan.',
};

export const dynamic = 'force-dynamic';

interface PageProps {
  params: Promise<{
    id: string;
  }>;
}

export default async function KabidDetailAduanPage({ params }: PageProps) {
  const { id } = await params;
  const supabase = await createClient();

  // 1. Ambil data aduan
  const { data: aduan, error: aduanError } = await supabase
    .from('aduan')
    .select(`
      id,
      kode_tiket,
      nama_pelapor,
      no_telepon,
      deskripsi_lokasi,
      foto_path,
      lat,
      lng,
      tps_id,
      tps:tps_id (id, nama, kecamatan),
      status,
      created_at,
      updated_at,
      ditangani_oleh,
      petugas:ditangani_oleh (nama_lengkap)
    `)
    .eq('id', id)
    .single();

  if (aduanError || !aduan) {
    notFound();
  }

  // 2. Ambil riwayat respon aduan
  const { data: responRows } = await supabase
    .from('respon_aduan')
    .select(`
      id,
      status_baru,
      catatan,
      foto_path,
      tampil_ke_publik,
      created_at,
      petugas:petugas_id (nama_lengkap)
    `)
    .eq('aduan_id', id)
    .order('created_at', { ascending: true });

  interface ResponItem {
    id: string;
    status_baru: 'baru' | 'diproses' | 'selesai' | 'ditolak';
    catatan: string;
    foto_path: string | null;
    signed_foto_url?: string | null;
    tampil_ke_publik: boolean;
    created_at: string;
    petugas: { nama_lengkap: string } | null;
  }

  const rawResponList = (responRows || []) as unknown as ResponItem[];
  const responList = await Promise.all(
    rawResponList.map(async (r) => {
      if (!r.foto_path) return r;
      try {
        const signed = await createSignedObjectUrl('bukti-pengangkutan', r.foto_path, 300);
        return { ...r, signed_foto_url: signed };
      } catch {
        return r;
      }
    })
  );

  // 2b. Ambil bukti foto pengangkutan terverifikasi (valid) untuk TPS aduan ini
  const tpsObj = Array.isArray(aduan.tps) ? aduan.tps[0] ?? null : aduan.tps;
  let verifiedBukti: VerifiedBuktiPreview | null = null;
  if (aduan.tps_id || tpsObj?.nama) {
    let buktiQuery = supabase
      .from('bukti_pengangkutan')
      .select('id, foto_path, lokasi_nama, created_at')
      .eq('status_validasi', 'valid')
      .order('created_at', { ascending: false })
      .limit(1);

    if (aduan.tps_id && tpsObj?.nama) {
      buktiQuery = buktiQuery.or(`tps_id.eq.${aduan.tps_id},lokasi_nama.ilike.${tpsObj.nama}`);
    } else if (aduan.tps_id) {
      buktiQuery = buktiQuery.eq('tps_id', aduan.tps_id);
    } else if (tpsObj?.nama) {
      buktiQuery = buktiQuery.ilike('lokasi_nama', tpsObj.nama);
    }

    const { data: buktiMatch } = await buktiQuery.maybeSingle();
    if (buktiMatch) {
      try {
        const signedUrl = await createSignedObjectUrl('bukti-pengangkutan', buktiMatch.foto_path, 300);
        verifiedBukti = {
          id: buktiMatch.id,
          foto_path: buktiMatch.foto_path,
          signed_url: signedUrl,
          lokasi_nama: buktiMatch.lokasi_nama,
          created_at: buktiMatch.created_at,
        };
      } catch (err) {
        console.error('Failed to sign verified bukti URL:', err);
      }
    }
  }

  // 3. Generate signed URL untuk foto aduan (300 detik = 5 menit)
  let fotoUrl = '/placeholder-image.png';
  try {
    fotoUrl = await createSignedObjectUrl('aduan-foto', aduan.foto_path, 300);
  } catch (err) {
    console.error('Failed to create signed URL for aduan foto:', err);
  }

  return (
    <div className="space-y-5">
      <div className="min-w-0">
        <Link href="/kabid/aduan" className="inline-flex min-h-[44px] items-center rounded-lg text-sm font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary">&larr; Daftar aduan</Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="min-w-0 break-words text-xl sm:text-2xl font-bold font-mono text-primary-dark tracking-tight">{aduan.kode_tiket}</h1>
          <Badge status={aduan.status} size="md" />
        </div>
        <p className="mt-1 text-sm text-gray-600">Dilaporkan pada {formatWIB(aduan.created_at)}</p>
      </div>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
        <Card padding="none" className="min-w-0">
          <div className="relative aspect-video w-full bg-gray-100 sm:aspect-4/3">
            <Image src={fotoUrl} alt={`Foto aduan ${aduan.kode_tiket}`} fill unoptimized priority className="object-contain" sizes="(max-width: 1024px) 100vw, 50vw" />
          </div>
          <div className="space-y-4 p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold text-gray-900">Laporan warga</h2>
              <a href={fotoUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center rounded-lg text-sm font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary">Buka foto penuh</a>
            </div>
            <dl className="space-y-3 text-base [&_dt]:text-sm [&_dt]:text-gray-600 [&_dd]:break-words">
              <div><dt>Pelapor</dt><dd className="font-semibold text-gray-900">{aduan.nama_pelapor}</dd></div>
              <div>
                <dt>Nomor kontak</dt>
                <dd><a href={`tel:${aduan.no_telepon}`} className="inline-flex min-h-[44px] items-center rounded-lg font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary">{aduan.no_telepon}</a></dd>
              </div>
              <div><dt>Lokasi sampah</dt><dd className="whitespace-pre-wrap leading-relaxed text-gray-800">{aduan.deskripsi_lokasi}</dd></div>
            </dl>
            {aduan.lat && aduan.lng && (
              <a href={`https://www.openstreetmap.org/?mlat=${aduan.lat}&mlon=${aduan.lng}#map=16/${aduan.lat}/${aduan.lng}`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center rounded-lg text-sm font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary">
                Lihat lokasi di peta ({aduan.lat.toFixed(5)}, {aduan.lng.toFixed(5)})
              </a>
            )}
          </div>
        </Card>

        <div className="min-w-0 space-y-5">
          <Card padding="none" className="space-y-4 p-4 sm:p-6">
            <h2 className="text-lg font-semibold text-gray-900">Tanggapi aduan</h2>
            <FormResponAduan aduanId={aduan.id} currentStatus={aduan.status} verifiedBukti={verifiedBukti} />
          </Card>

          <section aria-labelledby="riwayat-respon" className="space-y-4 border-t border-primary/20 pt-4">
            <h2 id="riwayat-respon" className="text-base font-semibold text-gray-900">Riwayat respons ({responList.length})</h2>
            {responList.length === 0 ? (
              <p className="text-sm text-gray-600">Belum ada respons. Berikan tindak lanjut melalui formulir di atas.</p>
            ) : (
              <ol className="divide-y divide-primary/15">
                {responList.map((res) => (
                  <li key={res.id} className="space-y-3 py-4 first:pt-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex min-w-0 flex-wrap items-center gap-2">
                        <Badge status={res.status_baru} size="sm" />
                        <span className="text-sm font-semibold text-gray-800">{res.petugas?.nama_lengkap || 'Petugas DLH'}</span>
                      </div>
                      <span className="text-xs text-gray-600">{formatWIB(res.created_at)}</span>
                    </div>
                    <p className="whitespace-pre-wrap break-words text-base leading-relaxed text-gray-700">{res.catatan}</p>
                    {res.signed_foto_url && (
                      <div className="space-y-2">
                        <p className="text-xs font-medium text-primary-dark">Bukti pengangkutan terverifikasi</p>
                        <a href={res.signed_foto_url} target="_blank" rel="noopener noreferrer" className="relative block aspect-video w-full max-w-xs overflow-hidden rounded-lg focus-visible:outline-2 focus-visible:outline-primary">
                          <Image src={res.signed_foto_url} alt="Bukti pengangkutan selesai" fill unoptimized className="object-cover" sizes="320px" />
                        </a>
                      </div>
                    )}
                    <p className="text-xs text-gray-600">{res.tampil_ke_publik ? 'Tampil di portal warga' : 'Catatan internal (rahasia)'}</p>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
