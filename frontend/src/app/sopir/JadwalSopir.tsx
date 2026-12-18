import Link from 'next/link';
import { Card } from '@/components/ui/Card';
import { Alert } from '@/components/ui/Alert';
import { getTodayJadwalColumnWib } from '@/lib/format/date';
import {
  formatSesiLabel,
  getCurrentSesiWib,
  getJadwalBerikutnya,
  hitungPengangkutanMingguan,
  isJadwalSesuaiWaktuWib,
} from '@/lib/jadwal';

interface JadwalItem {
  id: string;
  lokasi: string;
  plat_nomor: string;
  jenis_armada: string;
  senin: boolean;
  selasa: boolean;
  rabu: boolean;
  kamis: boolean;
  jumat: boolean;
  sabtu: boolean;
  minggu: boolean;
  keterangan: string | null;
  sesi_2: string | null;
  jml_per_minggu: number;
}

const HARI = [
  ['senin', 'Senin'], ['selasa', 'Selasa'], ['rabu', 'Rabu'], ['kamis', 'Kamis'],
  ['jumat', 'Jumat'], ['sabtu', 'Sabtu'], ['minggu', 'Minggu'],
] as const;

export function JadwalSopir({
  jadwal,
  error,
  hasActiveTrip = false,
  semuaTpsSelesaiHariIni = false,
  nowIso,
}: {
  jadwal: JadwalItem[];
  error?: string | null;
  hasActiveTrip?: boolean;
  semuaTpsSelesaiHariIni?: boolean;
  nowIso?: string;
}) {
  const now = nowIso ? new Date(nowIso) : new Date();
  const today = getTodayJadwalColumnWib(now);
  const sesiSekarang = getCurrentSesiWib(now);
  const jadwalHariIni = jadwal.filter((j) => Boolean(j[today.key]));
  const jadwalSesuaiWaktu = jadwalHariIni.filter((j) => isJadwalSesuaiWaktuWib(j, now));
  const todayIdx = HARI.findIndex(([key]) => key === today.key);
  // ponytail: urutkan mulai dari hari ini (offset 0) lalu hari-hari berikutnya (besok, lusa, dst.)
  const jarakHariTerdekat = (item: JadwalItem) => {
    for (let offset = 0; offset < HARI.length; offset++) {
      if (item[HARI[(todayIdx + offset) % HARI.length][0]]) return offset;
    }
    return HARI.length;
  };
  const sortedJadwal = [...jadwal].sort((a, b) => jarakHariTerdekat(a) - jarakHariTerdekat(b));
  const armadaBersama = jadwal.length > 0 && jadwal.every(
    (j) => j.plat_nomor === jadwal[0].plat_nomor && j.jenis_armada === jadwal[0].jenis_armada
  ) ? jadwal[0] : null;

  const bisaMulai = jadwalSesuaiWaktu.length > 0 && !semuaTpsSelesaiHariIni;
  const berikutnya = getJadwalBerikutnya(jadwal, now, semuaTpsSelesaiHariIni);
  const tanggalBerikutnya = berikutnya
    ? new Date(`${berikutnya.tanggal}T00:00:00+07:00`).toLocaleDateString('id-ID', {
        timeZone: 'Asia/Jakarta', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
      })
    : null;

  return (
    <Card padding="none" className="p-4 sm:p-6 space-y-4">
      {hasActiveTrip ? (
        <Link href="/sopir/perjalanan" className="flex min-h-[56px] w-full items-center justify-center rounded-lg bg-primary px-4 py-3 text-center text-base font-bold text-white transition-colors hover:bg-primary-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">
          Lanjutkan Perjalanan
        </Link>
      ) : jadwal.length > 0 && (
        <div className="space-y-3 text-base text-gray-700">
          <p className="font-semibold text-primary-dark">
            {semuaTpsSelesaiHariIni ? 'Tugas hari ini selesai'
              : bisaMulai ? `${jadwalSesuaiWaktu.length} TPS aktif pada ${formatSesiLabel(sesiSekarang)}`
              : berikutnya ? 'Jadwal berikutnya' : 'Belum ada jadwal berikutnya tahun ini'}
          </p>
          {!bisaMulai && berikutnya && (
            <div className="space-y-0.5 text-sm text-gray-700">
              {semuaTpsSelesaiHariIni && (
                <p className="font-medium text-gray-800">Jadwal berikutnya:</p>
              )}
              <p>{tanggalBerikutnya}</p>
              <p>{berikutnya.sesi} {berikutnya.mulai}–{berikutnya.selesai} WIB</p>
            </div>
          )}
          {bisaMulai && (
            <Link href="/sopir?tab=mulai" className="flex min-h-[56px] w-full items-center justify-center rounded-lg bg-primary px-4 py-3 text-center text-base font-bold text-white transition-colors hover:bg-primary-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">
              Mulai Perjalanan
            </Link>
          )}
        </div>
      )}

      {error ? (
        <Alert type="error" title="Jadwal Gagal Dimuat">{error}</Alert>
      ) : sortedJadwal.length === 0 ? (
        <p className="text-base text-gray-700">
          Belum ada jadwal untuk akun Anda tahun ini. Hubungi admin untuk menghubungkan akun dan menetapkan jadwal pengangkutan.
        </p>
      ) : (
        <>
          {armadaBersama && <p className="text-base text-gray-700">{armadaBersama.plat_nomor} — {armadaBersama.jenis_armada}</p>}
          <ul className="divide-y divide-gray-200 border-t border-gray-200">
            {sortedJadwal.map((j) => (
              <li key={j.id} className="space-y-1 py-3 last:pb-0">
                <p className="break-words text-base font-semibold text-gray-900">{j.lokasi}</p>
                <p className="text-sm text-gray-700">
                  {j[today.key] && (
                    <span className="font-semibold text-primary-dark">
                      {semuaTpsSelesaiHariIni ? 'Hari ini (Selesai) · ' : 'Hari ini · '}
                    </span>
                  )}
                  {HARI.filter(([key]) => j[key]).map(([, label]) => label).join(', ') || 'Hari belum ditentukan'}
                </p>
                <p className="text-sm text-gray-700">
                  {[j.keterangan, j.sesi_2].filter(Boolean).map(formatSesiLabel).join(' dan ') || 'Sesi belum ditentukan'} · {`${hitungPengangkutanMingguan(j)} kali/minggu`}
                </p>
                {!armadaBersama && <p className="text-sm text-gray-600">{j.plat_nomor} — {j.jenis_armada}</p>}
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}
