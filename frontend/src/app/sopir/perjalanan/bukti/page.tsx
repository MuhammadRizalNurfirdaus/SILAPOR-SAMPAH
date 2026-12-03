import { redirect } from 'next/navigation';
import Link from 'next/link';
import { requireRole } from '@/lib/auth/guard';
import { createClient } from '@/lib/supabase/server';
import { Card } from '@/components/ui/Card';
import { getTodayJadwalColumnWib } from '@/lib/format/date';
import { createSignedObjectUrl } from '@/lib/storage/idrive';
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
  const { data: trip } = await supabase
    .from('perjalanan')
    .select('id, armada:armada_id(plat_nomor)')
    .eq('sopir_id', user.id)
    .eq('status', 'berjalan')
    .maybeSingle();

  if (!trip) {
    redirect('/sopir');
  }

  interface JoinedArmada {
    plat_nomor: string;
  }
  const armada = trip.armada as unknown as JoinedArmada | null;
  const today = getTodayJadwalColumnWib();

  const [tpsRes, jadwalRes, buktiRes] = await Promise.all([
    supabase
      .from('tps')
      .select('id, nama, kecamatan')
      .eq('is_active', true)
      .order('kecamatan', { ascending: true })
      .order('nama', { ascending: true }),
    supabase
      .from('jadwal_pengangkutan')
      .select('id, lokasi, keterangan')
      .ilike('pengemudi', profile.nama_lengkap.trim())
      .eq(today.key, true)
      .order('lokasi', { ascending: true }),
    supabase
      .from('bukti_pengangkutan')
      .select('id, keterangan, foto_path, created_at')
      .eq('perjalanan_id', trip.id)
      .order('created_at', { ascending: false }),
  ]);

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
        keterangan: b.keterangan || '',
        signedUrl,
        createdAt: b.created_at,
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
          tpsList={tpsRes.data ?? []}
          jadwalHariIni={jadwalRes.data ?? []}
          uploadedBuktiList={uploadedBuktiList}
          todayLabel={today.label}
          initialLokasi={resolvedParams.lokasi}
        />
      </Card>
    </div>
  );
}
