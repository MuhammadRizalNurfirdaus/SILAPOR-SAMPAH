'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Card } from '@/components/ui/Card';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { getTodayJadwalColumnWib } from '@/lib/format/date';
import {
  formatSesiLabel,
  getCurrentSesiWib,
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
  const router = useRouter();
  const [blockAlert, setBlockAlert] = useState<string | null>(null);

  const now = nowIso ? new Date(nowIso) : new Date();
  const today = getTodayJadwalColumnWib(now);
  const sesiSekarang = getCurrentSesiWib(now);
  const jadwalHariIni = jadwal.filter((j) => Boolean(j[today.key]));
  const jadwalSesuaiWaktu = jadwalHariIni.filter((j) => isJadwalSesuaiWaktuWib(j, now));
  const sortedJadwal = [...jadwal].sort((a, b) => Number(Boolean(b[today.key])) - Number(Boolean(a[today.key])));

  const bisaMulai =
    hasActiveTrip || (jadwalHariIni.length > 0 && jadwalSesuaiWaktu.length > 0 && !semuaTpsSelesaiHariIni);

  const handleMulaiClick = () => {
    setBlockAlert(null);
    if (hasActiveTrip) {
      router.push('/sopir/perjalanan');
      return;
    }
    if (semuaTpsSelesaiHariIni) {
      setBlockAlert(`Semua TPS pada jadwal hari ${today.label} sudah selesai diangkut.`);
      return;
    }
    if (jadwalHariIni.length === 0) {
      setBlockAlert(`Hari ini (${today.label}) bukan jadwal pengangkutan Anda.`);
      return;
    }
    if (jadwalSesuaiWaktu.length === 0) {
      setBlockAlert(
        sesiSekarang
          ? `Saat ini Sesi ${sesiSekarang} (${formatSesiLabel(sesiSekarang)}). Jadwal Anda hari ${today.label} tidak aktif pada sesi ini.`
          : 'Saat ini di luar jam operasional sesi pengangkutan (Pagi 06.00–11.00 WIB, Siang 11.00–16.00 WIB).'
      );
      return;
    }
    router.push('/sopir?tab=mulai');
  };

  return (
    <Card padding="none" className="p-4 sm:p-6 space-y-4">
      <div className="flex flex-col items-start gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-bold text-gray-900">Jadwal Saya</h2>
          <p className="text-sm text-gray-600">
            Jadwal pengangkutan yang ditetapkan admin untuk akun Anda.
          </p>
        </div>
        {jadwal.length > 0 && (
          hasActiveTrip ? (
            <Link href="/sopir/perjalanan" className="flex min-h-[56px] w-full sm:w-auto items-center justify-center rounded-lg bg-primary px-4 py-3 text-center text-base font-bold text-white shadow-xs transition-colors hover:bg-primary-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">
              Lanjutkan Perjalanan →
            </Link>
          ) : (
            <Button
              type="button"
              variant={bisaMulai ? 'primary' : 'outline'}
              size="lg"
              onClick={handleMulaiClick}
              aria-disabled={!bisaMulai}
              className={`w-full sm:w-auto font-bold min-h-[56px] ${!bisaMulai ? 'opacity-60' : ''}`}
            >
              Mulai Perjalanan Hari Ini →
            </Button>
          )
        )}
      </div>

      {blockAlert && (
        <Alert type="warning" title="Belum Dapat Memulai Perjalanan">
          {blockAlert}
        </Alert>
      )}

      {jadwalHariIni.length > 0 && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-sm leading-relaxed text-emerald-900">
          {semuaTpsSelesaiHariIni ? (
            <span>
              Semua <strong>{jadwalHariIni.length} TPS</strong> pada jadwal hari <strong>{today.label}</strong> sudah selesai diangkut.
            </span>
          ) : jadwalSesuaiWaktu.length > 0 ? (
            <span>
              Ada <strong>{jadwalSesuaiWaktu.length} TPS</strong> aktif pada sesi sekarang ({formatSesiLabel(sesiSekarang)}). Klik tombol di atas untuk langsung memulai perjalanan.
            </span>
          ) : (
            <span>
              Ada <strong>{jadwalHariIni.length} TPS</strong> terjadwal hari <strong>{today.label}</strong>, namun saat ini belum masuk jam sesi jadwal Anda (Pagi 06.00–11.00 WIB / Siang 11.00–16.00 WIB).
            </span>
          )}
        </div>
      )}

      {error ? (
        <Alert type="error" title="Jadwal Gagal Dimuat">{error}</Alert>
      ) : sortedJadwal.length === 0 ? (
        <p className="text-sm text-gray-700">
          Belum ada jadwal untuk akun Anda tahun ini. Hubungi admin untuk menghubungkan akun dan menetapkan jadwal pengangkutan.
        </p>
      ) : (
        <ul className="divide-y divide-gray-200">
          {sortedJadwal.map((j) => (
            <li key={j.id} className="py-4 first:pt-0 last:pb-0 space-y-2">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h3 className="min-w-0 break-words font-semibold text-gray-900">{j.lokasi}</h3>
                {j[today.key] && (
                  <span className="rounded-full bg-primary-light px-2.5 py-1 text-xs font-semibold text-primary-dark">
                    Jadwal hari ini
                  </span>
                )}
              </div>
              <p className="text-sm text-gray-700">
                <span className="font-mono font-semibold">{j.plat_nomor}</span> — {j.jenis_armada}
              </p>
              <p className="text-sm text-gray-700">
                Hari: {HARI.filter(([key]) => j[key]).map(([, label]) => label).join(', ') || 'Belum ditentukan'}
              </p>
              <p className="text-sm text-gray-700">
                Sesi: {[j.keterangan, j.sesi_2].filter(Boolean).map(formatSesiLabel).join(' dan ') || 'Belum ditentukan'}
              </p>
              <p className="text-sm font-semibold text-primary-dark">
                {hitungPengangkutanMingguan(j)} kali pengangkutan per minggu
              </p>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
