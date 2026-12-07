import { redirect } from 'next/navigation';
import Link from 'next/link';
import { requireRole } from '@/lib/auth/guard';
import { createClient } from '@/lib/supabase/server';
import { Card } from '@/components/ui/Card';
import { getTodayJadwalColumnWib, resolveTanggalFilter } from '@/lib/format/date';
import { createSignedObjectUrl } from '@/lib/storage/idrive';
import { jadwalUntukArmada } from '@/lib/sopir/bukti';
import { FormUnggahBukti } from './FormUnggahBukti';

export default async function UnggahBuktiPage({
  searchParams,
}: {
  searchParams: Promise<{ lokasi?: string }>;
}) {
  const { user, profile } = await requireRole(['sopir']);
  const supabase = await createClient();
  const resolvedParams = await searchParams;

  // Pastikan sopir sedang memiliki perjalanan aktif
  const { data: trip, error: tripError } = await supabase
    .from('perjalanan')
    .select('id, armada_id, armada:armada_id(plat_nomor)')
    .eq('sopir_id', user.id)
    .eq('status', 'berjalan')
    .maybeSingle();

  if (tripError) throw new Error('Gagal memuat perjalanan aktif. Silakan coba lagi.');
  if (!trip) {
    redirect('/sopir');
  }

  interface JoinedArmada {
    plat_nomor: string;
  }
  const armada = trip.armada as unknown as JoinedArmada | null;
  const now = new Date();
  const today = getTodayJadwalColumnWib(now);
  const tahun = Number(resolveTanggalFilter(undefined, now).slice(0, 4));

  const [jadwalRes, buktiRes] = await Promise.all([
    supabase
      .from('jadwal_pengangkutan')
      .select('id, lokasi, keterangan, sesi_2, pengemudi, armada_id, plat_nomor')
      .ilike('pengemudi', profile.nama_lengkap.trim())
      .eq(today.key, true)
      .eq('tahun', tahun)
      .order('lokasi', { ascending: true }),
    supabase
      .from('bukti_pengangkutan')
      .select('id, lokasi_nama, keterangan, foto_path, created_at, lat, lng')
      .eq('perjalanan_id', trip.id)
      .order('created_at', { ascending: false }),
  ]);

  if (jadwalRes.error || buktiRes.error) {
    throw new Error('Gagal memuat jadwal dan bukti pengangkutan. Silakan coba lagi.');
  }
  const jadwalHariIni = jadwalUntukArmada(
    jadwalRes.data ?? [], profile.nama_lengkap, trip.armada_id, armada?.plat_nomor ?? ''
  ).map(({ id, lokasi, keterangan, sesi_2 }) => ({ id, lokasi, keterangan, sesi_2 }));

  const uploadedBuktiList = await Promise.all(
    (buktiRes.data ?? []).map(async (b) => {
      let signedUrl = '';
      try {
        signedUrl = await createSignedObjectUrl('bukti-pengangkutan', b.foto_path, 300);
      } catch (err) {
        console.error('Failed to sign sopir bukti URL:', err);
      }
      return {
        id: b.id,
        lokasiNama: b.lokasi_nama,
        keterangan: b.keterangan || '',
        signedUrl,
        createdAt: b.created_at,
        lat: b.lat ?? null,
        lng: b.lng ?? null,
      };
    })
  );

  return (
    <div className="space-y-6">
      {/* Breadcrumb ringkas */}
      <div className="text-xs text-gray-500 flex items-center gap-2">
        <Link href="/sopir" className="hover:text-primary">
          Dashboard
        </Link>
        <span>/</span>
        <Link href="/sopir/perjalanan" className="hover:text-primary">
          Perjalanan
        </Link>
        <span>/</span>
        <span className="text-gray-800 font-medium">Unggah Bukti</span>
      </div>

      <div className="space-y-1">
        <h1 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight">
          Unggah Bukti Pengangkutan
        </h1>
        <p className="text-xs sm:text-sm text-gray-600">
          Armada: <span className="font-mono font-bold text-gray-900">{armada?.plat_nomor}</span>
          {' '}&bull; Jadwal Hari {today.label}
        </p>
      </div>

      <Card className="p-6 sm:p-8 shadow-sm border-gray-200">
        <FormUnggahBukti
          perjalananId={trip.id}
          jadwalHariIni={jadwalHariIni}
          uploadedBuktiList={uploadedBuktiList}
          todayLabel={today.label}
          initialLokasi={resolvedParams.lokasi}
        />
      </Card>
    </div>
  );
}
