import { Metadata } from 'next';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { Card } from '@/components/ui/Card';
import { TableCard, Column } from '@/components/ui/TableCard';
import KabidRealtimeMapWrapper from '@/components/map/KabidRealtimeMapWrapper';
import { KabidAutoRefresh } from './KabidAutoRefresh';
import { formatWIB } from '@/lib/format/date';

export const metadata: Metadata = {
  title: 'Pemantauan Operasional | SILAPOR SAMPAH DLH Kuningan',
  description: 'Pemantauan realtime posisi armada sampah dan operasional pengangkutan DLH Kuningan.',
};

export const dynamic = 'force-dynamic';

interface ActivePerjalananItem {
  id: string;
  mulai_at: string;
  plat_nomor: string;
  jenis: string;
  sopir_nama: string;
  jumlah_bukti: number;
}

export default async function KabidDashboardPage() {
  const supabase = await createClient();

  // 1. Hitung awal hari ini (WIB)
  const now = new Date();
  const dateStrWIB = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(now);
  const startOfDayWibIso = new Date(`${dateStrWIB}T00:00:00+07:00`).toISOString();

  // 2. Fetch Statistik Ringkasan secara paralel
  const [
    armadaRes,
    perjalananHariIniRes,
    aduanBaruRes,
    activePerjalananRes,
  ] = await Promise.all([
    supabase
      .from('armada')
      .select('status')
      .eq('is_active', true),
    supabase
      .from('perjalanan')
      .select('id', { count: 'exact', head: true })
      .gte('mulai_at', startOfDayWibIso),
    supabase
      .from('aduan')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'baru'),
    supabase
      .from('perjalanan')
      .select(`
        id,
        mulai_at,
        armada:armada_id (plat_nomor, jenis),
        sopir:sopir_id (nama_lengkap),
        bukti_pengangkutan (id)
      `)
      .eq('status', 'berjalan')
      .order('mulai_at', { ascending: false }),
  ]);

  const armadaList = armadaRes.data || [];
  const countBeroperasi = armadaList.filter((a) => a.status === 'beroperasi').length;
  const countGarasi = armadaList.filter((a) => a.status === 'garasi').length;
  const countPerawatan = armadaList.filter((a) => a.status === 'perawatan').length;
  const countPerjalananHariIni = perjalananHariIniRes.count ?? 0;
  const countAduanBaru = aduanBaruRes.count ?? 0;

  // Format active perjalanan
  const nowMs = now.getTime();
  const getDuration = (mulaiAt: string, currentMs: number) => {
    const diff = Math.max(0, currentMs - new Date(mulaiAt).getTime());
    const mins = Math.floor(diff / 60000);
    const hours = Math.floor(mins / 60);
    const remMins = mins % 60;
    if (hours > 0) return `${hours} jam ${remMins} mnt`;
    return `${remMins} menit`;
  };

  interface RawPerjalanan {
    id: string;
    mulai_at: string;
    armada: { plat_nomor: string; jenis: string } | null;
    sopir: { nama_lengkap: string } | null;
    bukti_pengangkutan: { id: string }[] | null;
  }

  const activeRaw = (activePerjalananRes.data || []) as unknown as RawPerjalanan[];
  const activeItems: ActivePerjalananItem[] = activeRaw.map((p) => ({
    id: p.id,
    mulai_at: p.mulai_at,
    plat_nomor: p.armada?.plat_nomor || '-',
    jenis: p.armada?.jenis || 'Truk',
    sopir_nama: p.sopir?.nama_lengkap || 'Pengemudi',
    jumlah_bukti: Array.isArray(p.bukti_pengangkutan) ? p.bukti_pengangkutan.length : 0,
  }));

  const tableColumns: Column<ActivePerjalananItem>[] = [
    {
      key: 'plat_nomor',
      header: 'Plat Nomor',
      render: (item) => (
        <span className="font-bold text-gray-900 tracking-wider">
          {item.plat_nomor}
        </span>
      ),
    },
    {
      key: 'jenis',
      header: 'Jenis Armada',
      render: (item) => (
        <span className="text-gray-600">{item.jenis}</span>
      ),
    },
    {
      key: 'sopir_nama',
      header: 'Sopir / Pengemudi',
      render: (item) => (
        <span className="font-medium text-gray-800">{item.sopir_nama}</span>
      ),
    },
    {
      key: 'mulai_at',
      header: 'Waktu Mulai',
      isSecondary: true,
      render: (item) => (
        <span className="text-xs text-gray-500">{formatWIB(item.mulai_at)}</span>
      ),
    },
    {
      key: 'durasi',
      header: 'Durasi',
      render: (item) => (
        <span className="text-sm font-medium text-primary-dark">
          {getDuration(item.mulai_at, nowMs)}
        </span>
      ),
    },
    {
      key: 'jumlah_bukti',
      header: 'Foto Bukti',
      render: (item) => (
        <span className="text-sm text-gray-700">{item.jumlah_bukti} foto</span>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <KabidAutoRefresh />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-bold text-primary-dark tracking-tight">
          Pemantauan Operasional
        </h1>
        <Link href="/kabid/aduan?status=baru" className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">Tanggapi aduan</Link>
      </div>

      <dl className="grid grid-cols-2 gap-x-6 border-y border-primary/20 py-2 sm:grid-cols-3 lg:grid-cols-5 [&>div]:flex [&>div]:min-h-[44px] [&>div]:min-w-0 [&>div]:items-center [&>div]:justify-between [&>div]:gap-3 [&_dt]:text-sm [&_dt]:text-gray-600 [&_dd]:text-xl [&_dd]:font-bold [&_dd]:tabular-nums">
        <div><dt>Beroperasi</dt><dd className="text-primary-dark">{countBeroperasi}</dd></div>
        <div><dt>Di garasi</dt><dd>{countGarasi}</dd></div>
        <div><dt>Perawatan</dt><dd>{countPerawatan}</dd></div>
        <div><dt>Perjalanan hari ini</dt><dd>{countPerjalananHariIni}</dd></div>
        <div className="col-span-2 sm:col-span-1"><dt>Aduan baru</dt><dd className="text-danger-text">{countAduanBaru}</dd></div>
      </dl>

      <section aria-label="Peta posisi armada" className="min-w-0 [&_.leaflet-control-zoom_a]:min-h-[44px] [&_.leaflet-control-zoom_a]:min-w-[44px] [&_.leaflet-control-zoom_a]:leading-[44px]">
        <KabidRealtimeMapWrapper />
      </section>

      <section className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h2 className="min-w-0 text-lg font-bold text-gray-900">
            Perjalanan aktif ({activeItems.length})
          </h2>
          <Link
            href="/kabid/galeri"
            className="inline-flex min-h-[44px] items-center self-start text-sm sm:text-xs font-semibold text-primary hover:underline rounded-lg focus-visible:outline-2 focus-visible:outline-primary"
          >
            Periksa foto bukti
          </Link>
        </div>

        <TableCard
          data={activeItems}
          columns={tableColumns}
          keyExtractor={(item) => item.id}
          emptyMessage="Tidak ada armada yang sedang melakukan perjalanan saat ini."
          renderCard={(item) => (
            <Card padding="none" className="min-w-0 p-4 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="font-bold text-base text-gray-900 tracking-wider block">
                    {item.plat_nomor}
                  </span>
                  <span className="text-xs text-gray-500">{item.jenis}</span>
                </div>
                <span className="shrink-0 text-sm text-gray-600">{item.jumlah_bukti} foto</span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-sm text-gray-600">
                <div>
                  <span className="text-gray-500 block text-xs">Sopir</span>
                  <span className="font-medium text-gray-800">{item.sopir_nama}</span>
                </div>
                <div>
                  <span className="text-gray-500 block text-xs">Durasi</span>
                  <span className="font-semibold text-primary-dark">
                    {getDuration(item.mulai_at, nowMs)}
                  </span>
                </div>
              </div>

              <p className="text-xs text-gray-500">Mulai: {formatWIB(item.mulai_at)}</p>
            </Card>
          )}
        />
      </section>
      <details className="border-t border-primary/20 text-sm text-gray-700">
        <summary className="min-h-[44px] cursor-pointer rounded py-3 font-semibold focus-visible:outline-2 focus-visible:outline-primary">Petunjuk pemantauan</summary>
        <p className="pb-3 leading-relaxed">Pilih armada pada daftar peta untuk mengikuti posisinya. Pilih tanggal untuk melihat rute sebelumnya. Periksa foto bukti sebelum menindaklanjuti aduan warga.</p>
      </details>
    </div>
  );
}
