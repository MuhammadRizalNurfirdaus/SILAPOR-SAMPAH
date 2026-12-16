import type { Metadata } from 'next';
import Link from 'next/link';
import { requireRole } from '@/lib/auth/guard';
import { createClient } from '@/lib/supabase/server';
import { resolveTanggalFilter } from '@/lib/format/date';
import { getJadwalHariWib, getJadwalPekanWib } from '@/lib/kabid/jadwal';
import { formatSesiLabel } from '@/lib/jadwal';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { TableCard, type Column } from '@/components/ui/TableCard';
import type { Database } from '@/types/database.types';

export const metadata: Metadata = {
  title: 'Jadwal Armada | SILAPOR SAMPAH DLH Kuningan',
};

type JadwalItem = Pick<Database['public']['Tables']['jadwal_pengangkutan']['Row'],
  'id' | 'lokasi' | 'plat_nomor' | 'jenis_armada' | 'pengemudi' | 'keterangan' | 'sesi_2'>;

export default async function JadwalArmadaPage({
  searchParams,
}: {
  searchParams: Promise<{ tanggal?: string | string[] }>;
}) {
  await requireRole(['kabid', 'admin']);
  const { tanggal } = await searchParams;
  const tanggalFilter = resolveTanggalFilter(tanggal);
  const hari = getJadwalHariWib(tanggalFilter);
  const pekan = getJadwalPekanWib(tanggalFilter);
  let jadwal: JadwalItem[] = [];
  let gagalMemuat = false;

  if (hari) {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from('jadwal_pengangkutan')
      .select('id, lokasi, plat_nomor, jenis_armada, pengemudi, keterangan, sesi_2')
      .eq('tahun', hari.tahun)
      .eq(hari.hariKey, true)
      .order('nomor_urut')
      .order('lokasi');
    jadwal = data ?? [];
    gagalMemuat = Boolean(error);
  }

  const columns: Column<JadwalItem>[] = [
    { key: 'lokasi', header: 'TPS / Lokasi', className: 'break-words',
      render: (item) => <span className="font-semibold text-gray-900">{item.lokasi}</span> },
    { key: 'plat_nomor', header: 'Armada', render: (item) => (
      <div><span className="font-semibold text-gray-900">{item.plat_nomor}</span>
        <span className="block text-xs text-gray-600">{item.jenis_armada}</span></div>
    ) },
    { key: 'pengemudi', header: 'Pengemudi', className: 'break-words' },
    { key: 'sesi', header: 'Sesi', render: (item) =>
      [item.keterangan, item.sesi_2].filter(Boolean).map(formatSesiLabel).join(' dan ') || 'Belum ditentukan' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-primary-dark tracking-tight">Jadwal Armada</h1>
        <p className="mt-1 text-sm text-gray-700">Pilih hari untuk melihat TPS, armada, pengemudi, dan sesi pengangkutan.</p>
      </div>

      <Card padding="none" className="min-w-0 p-4 sm:p-6">
        <form action="/kabid/jadwal" method="get" className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
          <div className="w-full min-w-0 sm:max-w-xs">
            <Input id="tanggal-jadwal" label="Tanggal pengangkutan (WIB)" type="date" name="tanggal"
              defaultValue={tanggalFilter} required error={!hari ? 'Pilih tanggal kalender yang valid.' : undefined} />
          </div>
          <Button type="submit" className="w-full sm:w-auto">Tampilkan Jadwal</Button>
          <Link href="/kabid/jadwal" className="inline-flex min-h-[44px] items-center justify-center rounded-lg px-3 text-sm font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary">
            Hari Ini
          </Link>
        </form>
      </Card>

      {pekan.length > 0 && (
        <nav aria-label="Hari jadwal armada" className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
          {pekan.map((jadwalHari) => {
            const aktif = jadwalHari.tanggal === tanggalFilter;
            return (
              <Link key={jadwalHari.tanggal} href={`/kabid/jadwal?tanggal=${jadwalHari.tanggal}`}
                aria-current={aktif ? 'date' : undefined}
                className={`flex min-h-[44px] items-center justify-center rounded-lg border px-3 py-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${aktif
                  ? 'border-primary bg-primary text-white'
                  : 'border-gray-200 bg-surface text-gray-700 hover:bg-primary-light hover:text-primary-dark'}`}>
                {jadwalHari.label}
              </Link>
            );
          })}
        </nav>
      )}

      {hari && (
        <section aria-labelledby="jadwal-harian" className="space-y-3">
          <div>
            <h2 id="jadwal-harian" className="text-lg font-bold text-gray-900">
              {hari.label}, {new Intl.DateTimeFormat('id-ID', {
                timeZone: 'Asia/Jakarta', day: 'numeric', month: 'long', year: 'numeric',
              }).format(new Date(`${hari.tanggal}T00:00:00+07:00`))}
            </h2>
            {!gagalMemuat && <p className="mt-1 text-sm text-gray-600">{jadwal.length} jadwal pengangkutan</p>}
          </div>
          {gagalMemuat ? (
            <Alert type="error" title="Jadwal gagal dimuat">Coba tampilkan jadwal lagi. Jika masih gagal, hubungi admin.</Alert>
          ) : (
            <TableCard data={jadwal} columns={columns} keyExtractor={(item) => item.id}
              emptyMessage="Tidak ada jadwal pada tanggal ini. Pilih tanggal lain atau hubungi admin."
              renderCard={(item) => (
                <Card padding="none" className="min-w-0 p-4 sm:p-6 space-y-3 break-words">
                  <h3 className="font-semibold text-gray-900">{item.lokasi}</h3>
                  <dl className="space-y-2 text-sm">
                    <div><dt className="text-gray-600">Armada</dt><dd className="font-medium text-gray-900">{item.plat_nomor} ({item.jenis_armada})</dd></div>
                    <div><dt className="text-gray-600">Pengemudi</dt><dd className="text-gray-900">{item.pengemudi}</dd></div>
                    <div><dt className="text-gray-600">Sesi</dt><dd className="text-gray-900">{[item.keterangan, item.sesi_2].filter(Boolean).map(formatSesiLabel).join(' dan ') || 'Belum ditentukan'}</dd></div>
                  </dl>
                </Card>
              )} />
          )}
        </section>
      )}
    </div>
  );
}
