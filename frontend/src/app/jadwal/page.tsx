import type { Metadata } from 'next';
import Link from 'next/link';
import HeaderDLH from '@/components/layout/HeaderDLH';
import Navbar from '@/components/layout/Navbar';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { resolveTanggalFilter } from '@/lib/format/date';
import { getJadwalHariWib, getJadwalPekanWib } from '@/lib/kabid/jadwal';
import JadwalPublik from './JadwalPublik';

export const metadata: Metadata = {
  title: 'Jadwal Armada | SILAPOR SAMPAH DLH Kuningan',
  description: 'Lihat jadwal pengangkutan sampah DLH Kabupaten Kuningan berdasarkan tanggal dan lokasi tanpa login.',
};

export default async function JadwalPengangkutanPage({
  searchParams,
}: {
  searchParams: Promise<{ tanggal?: string | string[] }>;
}) {
  const { tanggal } = await searchParams;
  const tanggalFilter = resolveTanggalFilter(tanggal);
  const hari = getJadwalHariWib(tanggalFilter);
  const pekan = getJadwalPekanWib(tanggalFilter);

  return (
    <div className="min-h-dvh bg-bg flex flex-col">
      <HeaderDLH />
      <Navbar />

      <main className="max-w-screen-xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-12 flex-1 w-full min-w-0 space-y-4 sm:space-y-6">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight">Jadwal Armada</h1>
          <p className="mt-1 text-sm text-gray-600">
            Pilih tanggal untuk melihat TPS, jenis armada, dan sesi pengangkutan sampah tanpa login.
          </p>
        </div>

        <Card padding="none" className="p-4 sm:p-5">
          <form action="/jadwal" method="get" className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
            <div className="w-full min-w-0 sm:max-w-xs">
              <Input key={tanggalFilter} id="tanggal-jadwal" label="Tanggal pengangkutan (WIB)"
                type="date" name="tanggal" defaultValue={tanggalFilter} required className="min-w-0 sm:text-base"
                error={!hari ? 'Pilih tanggal kalender yang valid.' : undefined} />
            </div>
            <Button type="submit" className="w-full sm:w-auto">Tampilkan Jadwal</Button>
            <Link href="/jadwal" className="inline-flex min-h-[44px] items-center justify-center rounded-lg px-3 text-sm font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary">
              Hari Ini
            </Link>
          </form>
        </Card>

        {pekan.length > 0 && (
          <nav aria-label="Hari jadwal armada" className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
            {pekan.map((jadwalHari) => {
              const aktif = jadwalHari.tanggal === tanggalFilter;
              return (
                <Link key={jadwalHari.tanggal} href={`/jadwal?tanggal=${jadwalHari.tanggal}`}
                  aria-current={aktif ? 'date' : undefined}
                  className={`flex min-w-0 min-h-[44px] items-center justify-center rounded-lg border px-3 py-2 sm:py-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${aktif
                    ? 'border-primary bg-primary text-white'
                    : 'border-gray-200 bg-surface text-gray-700 hover:bg-primary-light hover:text-primary-dark'}`}>
                  {jadwalHari.label}
                </Link>
              );
            })}
          </nav>
        )}

        {hari && (
          <section aria-labelledby="jadwal-harian" className="min-w-0 space-y-3">
            <h2 id="jadwal-harian" className="text-base sm:text-lg font-bold text-gray-900 [overflow-wrap:anywhere]">
              {hari.label}, {new Intl.DateTimeFormat('id-ID', {
                timeZone: 'Asia/Jakarta', day: 'numeric', month: 'long', year: 'numeric',
              }).format(new Date(`${hari.tanggal}T00:00:00+07:00`))}
            </h2>
            <JadwalPublik key={tanggalFilter} tanggal={tanggalFilter} />
          </section>
        )}
      </main>
    </div>
  );
}
