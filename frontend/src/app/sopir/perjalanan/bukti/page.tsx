import { redirect } from 'next/navigation';
import Link from 'next/link';
import { requireRole } from '@/lib/auth/guard';
import { createClient } from '@/lib/supabase/server';
import { Card } from '@/components/ui/Card';
import { getTodayJadwalColumnWib } from '@/lib/format/date';
import { createSignedObjectUrl } from '@/lib/storage/idrive';
import { jadwalUntukArmada } from '@/lib/sopir/bukti';
import { ambilJadwalSopir } from '@/lib/sopir/jadwal';
import { FormUnggahBukti } from './FormUnggahBukti';
import { SopirQueryError } from '@/lib/sopir/query-error';

export default async function UnggahBuktiPage({
  searchParams,
}: {
  searchParams: Promise<{ lokasi?: string }>;
}) {
  const { user } = await requireRole(['sopir']);
  const supabase = await createClient();
  const resolvedParams = await searchParams;

  // Pastikan sopir sedang memiliki perjalanan aktif
  const { data: trip, error: tripError } = await supabase
    .from('perjalanan')
    .select('id, armada_id, armada:armada_id(plat_nomor)')
    .eq('sopir_id', user.id)
    .eq('status', 'berjalan')
    .maybeSingle();

  if (tripError) return <SopirQueryError message="Gagal memuat perjalanan aktif." href="/sopir/perjalanan/bukti" />;
  if (!trip) {
    redirect('/sopir');
  }

  interface JoinedArmada {
    plat_nomor: string;
  }
  const armada = trip.armada as unknown as JoinedArmada | null;
  const now = new Date();
  const today = getTodayJadwalColumnWib(now);

  const [jadwalRes, buktiRes] = await Promise.all([
    ambilJadwalSopir(supabase, user.id, now).eq(today.key, true),
    supabase
      .from('bukti_pengangkutan')
      .select('id, lokasi_nama, keterangan, foto_path, created_at, lat, lng')
      .eq('perjalanan_id', trip.id)
      .order('created_at', { ascending: false }),
  ]);

  if (jadwalRes.error || buktiRes.error) {
    return <SopirQueryError message="Gagal memuat jadwal dan bukti pengangkutan." href="/sopir/perjalanan/bukti" />;
  }
  const jadwalHariIni = jadwalUntukArmada(
    jadwalRes.data ?? [], user.id, trip.armada_id, armada?.plat_nomor ?? ''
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
      <nav aria-label="Jejak halaman" className="text-xs text-gray-500 flex flex-wrap items-center gap-x-2">
        <Link href="/sopir" className="inline-flex min-h-[44px] items-center hover:text-primary focus-visible:outline-2 focus-visible:outline-primary">
          Dashboard
        </Link>
        <span>/</span>
        <Link href="/sopir/perjalanan" className="inline-flex min-h-[44px] items-center hover:text-primary focus-visible:outline-2 focus-visible:outline-primary">
          Perjalanan
        </Link>
        <span>/</span>
        <span className="text-gray-800 font-medium">Unggah Bukti</span>
      </nav>

      <div className="space-y-1">
        <h1 className="text-xl sm:text-2xl font-bold text-primary-dark tracking-tight">
          Unggah Bukti Pengangkutan
        </h1>
        <p className="text-sm text-gray-600">
          Armada: <span className="font-mono font-bold text-gray-900">{armada?.plat_nomor}</span>
          {' '}&bull; Jadwal Hari {today.label}
        </p>
      </div>

      <Card padding="none" className="p-4 sm:p-6 shadow-sm border-gray-200">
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
