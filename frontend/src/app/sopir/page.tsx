import { Suspense } from 'react';
import Link from 'next/link';
import { requireRole } from '@/lib/auth/guard';
import { createClient } from '@/lib/supabase/server';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { QueryAlert } from '@/components/ui/QueryAlert';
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
  const { user, profile } = await requireRole(['sopir']);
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
  const today = getTodayJadwalColumnWib(now);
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

  const jadwalHariIniList = assignedArmada
    ? jadwalUntukArmada(jadwalSaya ?? [], user.id, assignedArmada.id, assignedArmada.plat_nomor)
        .filter((j) => Boolean(j[today.key]))
    : [];
  let semuaTpsSelesaiHariIni = false;
  if (!activeTrip && assignedArmada) {
    const startOfDayWibIso = new Date(`${todayDateWib}T00:00:00+07:00`).toISOString();
    const { data: todayTrips, error: progressError } = await supabase
      .from('perjalanan')
      .select('id, bukti_pengangkutan(lokasi_nama, keterangan)')
      .eq('sopir_id', user.id)
      .gte('mulai_at', startOfDayWibIso);
    if (progressError) return <SopirQueryError message="Gagal memuat progres TPS hari ini." href={`/sopir?tab=${activeTab}`} />;

    const uploadedToday = new Set(
      (todayTrips ?? [])
        .flatMap((t) => (t.bukti_pengangkutan ?? []) as Array<{ lokasi_nama?: string | null; keterangan?: string | null }>)
        .map((b) => normalisasiLokasi(lokasiBukti(b)))
    );

    semuaTpsSelesaiHariIni =
      jadwalHariIniList.length > 0 &&
      jadwalHariIniList.every((j) => uploadedToday.has(normalisasiLokasi(j.lokasi)));
  }

  const bisaMulai = !activeTrip && !semuaTpsSelesaiHariIni &&
    assignedArmada?.status !== 'perawatan' && assignedArmada?.status !== 'beroperasi' &&
    jadwalHariIniList.some((j) => isJadwalSesuaiWaktuWib(j, now));
  const berikutnya = activeTab === 'dashboard' && !activeTrip && !bisaMulai && assignedArmada
    ? getJadwalBerikutnya(jadwalSaya ?? [], now, semuaTpsSelesaiHariIni)
    : null;

  return (
    <div className="space-y-6">
      {/* Header Sambutan */}
      <div className="space-y-1">
        <h1 className="text-xl sm:text-2xl font-bold text-primary-dark tracking-tight">
          {activeTab === 'jadwal'
            ? 'Jadwal Saya'
            : activeTab === 'mulai'
            ? 'Mulai Perjalanan Armada'
            : 'Dashboard Sopir'}
        </h1>
        <p className="text-sm leading-relaxed text-gray-600">
          Selamat bertugas, <span className="font-semibold text-gray-800">{profile.nama_lengkap}</span>.
          {activeTab === 'dashboard' && bisaMulai && ' Pilih menu di atas atau mulai tugas hari ini dengan cepat.'}
          {activeTab === 'jadwal' && ' Lihat jadwal pengangkutan Anda dan langsung mulai perjalanan jika terjadwal hari ini.'}
          {activeTab === 'mulai' && ' Pastikan GPS aktif sebelum memulai perjalanan armada (Rute Garasi).'}
        </p>
      </div>

      <Suspense fallback={null}>
        <QueryAlert param="login" />
        <QueryAlert param="selesai" />
      </Suspense>

      {/* TAB: DASHBOARD RINGKAS */}
      {activeTab === 'dashboard' && (
        <div className="space-y-5">
          {activeTrip ? (
            <Card padding="none" className="p-4 sm:p-6 border-emerald-300 bg-emerald-50/40 shadow-sm space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                  Tugas Aktif Berjalan
                </span>
                <Badge status="berjalan" size="sm">
                  Sedang Bertugas
                </Badge>
              </div>
              <div className="space-y-2">
                <div className="break-words text-2xl sm:text-3xl font-mono font-extrabold text-gray-900">
                  {armada?.plat_nomor ?? 'Armada'}
                </div>
                <p className="text-sm text-gray-700">
                  {armada?.jenis} &bull; Wilayah {armada?.wilayah || 'Kuningan'}
                </p>
                <div className="text-xs text-gray-500 pt-1 border-t border-emerald-200">
                  Dimulai sejak: {formatWIB(activeTrip.mulai_at)}
                </div>
              </div>
              <Link href="/sopir/perjalanan" className="flex min-h-[56px] w-full items-center justify-center rounded-lg bg-primary px-4 py-3 text-center text-base font-bold text-white shadow-md transition-colors hover:bg-primary-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">
                Lanjutkan Perjalanan Aktif &rarr;
              </Link>
            </Card>
          ) : (
            <Card padding="none" className="p-4 sm:p-6 shadow-sm border-gray-200 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                    Ringkasan Hari Ini ({today.label})
                  </span>
                  <h2 className="text-lg font-bold text-gray-900 mt-0.5">
                    {assignedArmada
                      ? `${assignedArmada.plat_nomor} — ${assignedArmada.jenis}`
                      : 'Belum ada armada terjadwal'}
                  </h2>
                </div>
                <Badge status={semuaTpsSelesaiHariIni ? 'selesai' : jadwalHariIniList.length > 0 ? 'primary' : 'gray'} size="sm">
                  {semuaTpsSelesaiHariIni
                    ? 'Tugas hari ini selesai'
                    : jadwalHariIniList.length > 0
                    ? `${jadwalHariIniList.length} TPS Hari Ini`
                    : 'Tidak Ada Jadwal Hari Ini'}
                </Badge>
              </div>

              {berikutnya ? (
                <p className="text-sm text-gray-700">
                  Jadwal berikutnya pada {new Date(`${berikutnya.tanggal}T00:00:00+07:00`).toLocaleDateString('id-ID', {
                    timeZone: 'Asia/Jakarta', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
                  })}, sesi {berikutnya.sesi} {berikutnya.mulai}–{berikutnya.selesai} WIB
                </p>
              ) : !bisaMulai && (
                <p className="text-sm text-gray-700">
                  {assignedArmada ? 'Belum ada jadwal berikutnya tahun ini.' : 'Hubungi admin untuk mendapatkan penugasan.'}
                </p>
              )}
              <div className={`grid grid-cols-1 gap-3 ${bisaMulai ? 'sm:grid-cols-2' : ''}`}>
                <Link href="/sopir?tab=jadwal" className="flex min-h-[56px] items-center justify-center rounded-lg border border-gray-300 bg-surface px-4 py-3 text-center text-sm sm:text-base font-semibold text-gray-700 transition-colors hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">
                  Lihat Jadwal Saya ({jadwalSaya?.length ?? 0} TPS)
                </Link>
                {bisaMulai && (
                  <Link href="/sopir?tab=mulai" className="flex min-h-[56px] items-center justify-center rounded-lg bg-primary px-4 py-3 text-center text-sm sm:text-base font-bold text-white shadow-xs transition-colors hover:bg-primary-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">
                    Mulai Perjalanan &rarr;
                  </Link>
                )}
              </div>
            </Card>
          )}

          {/* Panduan Singkat Operasional */}
          <div className="bg-surface rounded-xl p-4 sm:p-5 border border-gray-200 space-y-2 text-sm leading-relaxed text-gray-600">
            <p className="font-bold text-gray-800 text-sm">Ketentuan Petugas Lapangan:</p>
            <ul className="list-disc list-inside space-y-1">
              <li>Pastikan GPS pada HP dalam keadaan aktif sebelum memulai perjalanan.</li>
              <li>Ambil foto bukti saat sampah telah dimuat ke armada.</li>
              <li>Perjalanan hanya dapat diakhiri setelah minimal 1 foto bukti terunggah.</li>
            </ul>
          </div>
        </div>
      )}

      {/* TAB: JADWAL */}
      {activeTab === 'jadwal' && (
        <JadwalSopir
          jadwal={jadwalSaya ?? []}
          hasActiveTrip={Boolean(activeTrip)}
          semuaTpsSelesaiHariIni={semuaTpsSelesaiHariIni}
          nowIso={new Date().toISOString()}
        />
      )}

      {/* TAB: MULAI PERJALANAN */}
      {activeTab === 'mulai' && (
        <section aria-label="Mulai Perjalanan">
          {activeTrip ? (
            <Card padding="none" className="p-4 sm:p-6 border-emerald-300 bg-emerald-50/40 shadow-sm space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                  Tugas Aktif Berjalan
                </span>
                <Badge status="berjalan" size="sm">
                  Sedang Bertugas
                </Badge>
              </div>
              <div className="space-y-3">
                <div className="break-words text-2xl sm:text-3xl font-mono font-extrabold text-gray-900">
                  {armada?.plat_nomor ?? 'Armada'}
                </div>
                <p className="text-sm text-gray-700">
                  {armada?.jenis} &bull; Wilayah {armada?.wilayah || 'Kuningan'}
                </p>
                <div className="text-xs text-gray-500 pt-1 border-t border-emerald-200">
                  Dimulai sejak: {formatWIB(activeTrip.mulai_at)}
                </div>
              </div>
              <Link href="/sopir/perjalanan" className="flex min-h-[56px] w-full items-center justify-center rounded-lg bg-primary px-4 py-3 text-center text-base font-bold text-white shadow-md transition-colors hover:bg-primary-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">
                Lanjutkan Perjalanan Aktif &rarr;
              </Link>
            </Card>
          ) : (
            <Card padding="none" className="p-4 sm:p-6 shadow-sm border-gray-200 space-y-6">
              <div className="border-b border-gray-100 pb-4">
                <h2 className="text-lg font-bold text-gray-900">
                  Mulai Tugas Pengangkutan (Rute Garasi)
                </h2>
                <p className="text-sm leading-relaxed text-gray-600 mt-0.5">
                  Unit armada dan daftar lokasi tugas Anda mengikuti jadwal resmi DLH.
                </p>
              </div>
              <FormMulaiPerjalanan
                assignedArmada={assignedArmada}
                jadwalList={jadwalSaya ?? []}
                semuaTpsSelesaiHariIni={semuaTpsSelesaiHariIni}
              />
            </Card>
          )}
        </section>
      )}
    </div>
  );
}
