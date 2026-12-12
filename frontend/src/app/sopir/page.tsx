import Link from 'next/link';
import { requireRole } from '@/lib/auth/guard';
import { createClient } from '@/lib/supabase/server';
import { Card } from '@/components/ui/Card';
import { FormMulaiPerjalanan } from './FormMulaiPerjalanan';
import { formatWIB, getTodayJadwalColumnWib, resolveTanggalFilter } from '@/lib/format/date';
import { getJadwalBerikutnya, isJadwalSesuaiWaktuWib } from '@/lib/jadwal';
import { jadwalUntukArmada, lokasiBukti, normalisasiLokasi } from '@/lib/sopir/bukti';
import { ambilJadwalSopir } from '@/lib/sopir/jadwal';
import { JadwalSopir } from './JadwalSopir';
import { SopirQueryError } from '@/lib/sopir/query-error';

export default async function SopirDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const params = await searchParams;
  const activeTab = params.tab === 'jadwal' ? 'jadwal' : params.tab === 'mulai' ? 'mulai' : 'dashboard';
  const { user } = await requireRole(['sopir']);
  const supabase = await createClient();

  // 1. Cek apakah sopir ini sudah memiliki perjalanan aktif
  const { data: activeTrip, error: tripError } = await supabase
    .from('perjalanan')
    .select('id, mulai_at, armada:armada_id(id, plat_nomor, jenis, wilayah)')
    .eq('sopir_id', user.id)
    .eq('status', 'berjalan')
    .maybeSingle();
  if (tripError) return <SopirQueryError message="Gagal memuat perjalanan aktif." href={`/sopir?tab=${activeTab}`} />;

  // 2. Cek jadwal & armada tetap milik sopir ini dari jadwal_pengangkutan (WIB)
  const now = new Date();
  const todayDateWib = resolveTanggalFilter(undefined, now);

  const { data: jadwalSaya, error: jadwalError } = await ambilJadwalSopir(supabase, user.id, now);
  if (jadwalError) return <SopirQueryError message="Gagal memuat jadwal pengangkutan." href={`/sopir?tab=${activeTab}`} />;

  // Helper typing for joined armada
  interface JoinedArmada {
    id: string;
    plat_nomor: string;
    jenis: string;
    wilayah: string | null;
    status?: string;
  }
  const armada = activeTrip?.armada as unknown as JoinedArmada | null;
  const assignedArmada = (jadwalSaya?.[0]?.armada as unknown as JoinedArmada | null) ?? null;

  let semuaTpsSelesaiHariIni = false;
  if (!activeTrip && assignedArmada) {
    const today = getTodayJadwalColumnWib(now);
    const startOfDayWibIso = new Date(`${todayDateWib}T00:00:00+07:00`).toISOString();
    const { data: todayTrips, error: progressError } = await supabase
      .from('perjalanan')
      .select('id, bukti_pengangkutan(lokasi_nama, keterangan)')
      .eq('sopir_id', user.id)
      .gte('mulai_at', startOfDayWibIso);
    if (progressError) return <SopirQueryError message="Gagal memuat progres TPS hari ini." href={`/sopir?tab=${activeTab}`} />;

    const jadwalHariIni = jadwalUntukArmada(
      jadwalSaya ?? [],
      user.id,
      assignedArmada.id,
      assignedArmada.plat_nomor
    ).filter((j) => Boolean(j[today.key]));

    const uploadedToday = new Set(
      (todayTrips ?? [])
        .flatMap((t) => (t.bukti_pengangkutan ?? []) as Array<{ lokasi_nama?: string | null; keterangan?: string | null }>)
        .map((b) => normalisasiLokasi(lokasiBukti(b)))
    );

    semuaTpsSelesaiHariIni =
      jadwalHariIni.length > 0 &&
      jadwalHariIni.every((j) => uploadedToday.has(normalisasiLokasi(j.lokasi)));
  }

  const today = getTodayJadwalColumnWib(now);
  const jadwalHariIniList = assignedArmada
    ? jadwalUntukArmada(
        jadwalSaya ?? [],
        user.id,
        assignedArmada.id,
        assignedArmada.plat_nomor
      ).filter((j) => Boolean(j[today.key]))
    : [];
  const adaJadwalSesuaiWaktu = jadwalHariIniList.some((j) => isJadwalSesuaiWaktuWib(j, now));
  const jadwalBerikutnya = assignedArmada
    ? getJadwalBerikutnya(jadwalSaya ?? [], now, semuaTpsSelesaiHariIni)
    : null;
  const tanggalBerikutnya = jadwalBerikutnya
    ? new Date(`${jadwalBerikutnya.tanggal}T00:00:00+07:00`).toLocaleDateString('id-ID', {
        timeZone: 'Asia/Jakarta', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
      })
    : null;

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-primary-dark tracking-tight">
        {activeTab === 'jadwal' ? 'Jadwal Saya' : activeTab === 'mulai' ? 'Mulai Perjalanan' : 'Dashboard Sopir'}
      </h1>

      {activeTab !== 'jadwal' && activeTrip && (
        <Card padding="none" className="space-y-4 border-primary/20 p-4 sm:p-6">
          <p className="font-semibold text-primary-dark">Perjalanan sedang berjalan</p>
          <div className="space-y-1">
            <p className="break-words text-2xl font-bold text-gray-900">{armada?.plat_nomor ?? 'Armada'}</p>
            <p className="text-base text-gray-700">{armada?.jenis} · Wilayah {armada?.wilayah || 'Kuningan'}</p>
            <p className="text-sm text-gray-600">Mulai: {formatWIB(activeTrip.mulai_at)}</p>
          </div>
          <Link href="/sopir/perjalanan" className="flex min-h-[56px] w-full items-center justify-center rounded-lg bg-primary px-4 py-3 text-center text-base font-bold text-white transition-colors hover:bg-primary-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">
            Lanjutkan Perjalanan
          </Link>
        </Card>
      )}

      {activeTab === 'dashboard' && !activeTrip && (
        <Card padding="none" className="space-y-4 p-4 sm:p-6">
          {assignedArmada && (
            <div className="space-y-1">
              <p className="break-words text-2xl font-bold text-gray-900">{assignedArmada.plat_nomor}</p>
              <p className="text-base text-gray-600">{assignedArmada.jenis} · {today.label}</p>
            </div>
          )}
          <div className="space-y-2" role={semuaTpsSelesaiHariIni ? 'status' : undefined}>
            <p className="text-lg font-semibold text-primary-dark">
              {semuaTpsSelesaiHariIni ? 'Tugas hari ini selesai'
                : adaJadwalSesuaiWaktu ? `${jadwalHariIniList.length} TPS terjadwal hari ini`
                : jadwalBerikutnya ? 'Jadwal berikutnya'
                : assignedArmada ? 'Belum ada jadwal berikutnya' : 'Belum ada armada terjadwal'}
            </p>
            {semuaTpsSelesaiHariIni && <p className="text-base text-gray-700">Semua TPS hari ini sudah diangkut dan buktinya diunggah.</p>}
            {(!adaJadwalSesuaiWaktu || semuaTpsSelesaiHariIni) && jadwalBerikutnya && (
              <div className="text-base text-gray-700">
                {semuaTpsSelesaiHariIni && <p className="text-sm text-gray-600">Jadwal berikutnya</p>}
                <p className="font-semibold">{tanggalBerikutnya}</p>
                <p>{jadwalBerikutnya.sesi} {jadwalBerikutnya.mulai}–{jadwalBerikutnya.selesai} WIB</p>
              </div>
            )}
            {!jadwalBerikutnya && !adaJadwalSesuaiWaktu && <p className="text-base text-gray-700">Hubungi Admin DLH untuk memastikan penugasan Anda.</p>}
          </div>
          {adaJadwalSesuaiWaktu && !semuaTpsSelesaiHariIni && (
            <Link href="/sopir?tab=mulai" className="flex min-h-[56px] items-center justify-center rounded-lg bg-primary px-4 py-3 text-center text-base font-bold text-white transition-colors hover:bg-primary-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">
              Mulai Perjalanan
            </Link>
          )}
          <Link href="/sopir?tab=jadwal" className="flex min-h-[44px] items-center justify-center rounded-lg border border-gray-300 px-4 py-2.5 text-center text-base font-semibold text-primary-dark transition-colors hover:bg-primary-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">
            Lihat jadwal
          </Link>
        </Card>
      )}

      {activeTab === 'jadwal' && (
        <JadwalSopir
          jadwal={jadwalSaya ?? []}
          hasActiveTrip={Boolean(activeTrip)}
          semuaTpsSelesaiHariIni={semuaTpsSelesaiHariIni}
          nowIso={now.toISOString()}
        />
      )}

      {activeTab === 'mulai' && !activeTrip && (
        <Card padding="none" className="p-4 sm:p-6">
          <FormMulaiPerjalanan
            assignedArmada={assignedArmada}
            jadwalList={jadwalSaya ?? []}
            semuaTpsSelesaiHariIni={semuaTpsSelesaiHariIni}
          />
        </Card>
      )}

      {activeTab === 'dashboard' && (
        <details className="border-t border-primary/20 text-base text-gray-700">
          <summary className="min-h-[44px] cursor-pointer rounded py-3 font-semibold focus-visible:outline-2 focus-visible:outline-primary">Petunjuk pengangkutan</summary>
          <ul className="list-disc space-y-2 pb-3 pl-5 leading-relaxed">
            <li>Aktifkan GPS dan izinkan lokasi sebelum mulai perjalanan.</li>
            <li>Ambil foto bukti setelah sampah dimuat ke armada.</li>
            <li>Unggah minimal satu foto sebelum mengakhiri perjalanan.</li>
          </ul>
        </details>
      )}
    </div>
  );
}
