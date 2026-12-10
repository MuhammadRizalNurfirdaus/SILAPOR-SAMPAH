import { Card } from '@/components/ui/Card';
import { Alert } from '@/components/ui/Alert';
import { getTodayJadwalColumnWib } from '@/lib/format/date';
import { formatSesiLabel, hitungPengangkutanMingguan } from '@/lib/jadwal';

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

export function JadwalSopir({ jadwal, error, now = new Date() }: {
  jadwal: JadwalItem[];
  error?: string | null;
  now?: Date;
}) {
  const today = getTodayJadwalColumnWib(now);
  return (
    <Card className="p-5 sm:p-6 space-y-4">
      <div>
        <h2 className="text-lg font-bold text-gray-900">Jadwal Saya</h2>
        <p className="text-sm text-gray-600">Jadwal pengangkutan yang ditetapkan admin untuk akun Anda.</p>
      </div>
      {error ? (
        <Alert type="error" title="Jadwal Gagal Dimuat">{error}</Alert>
      ) : jadwal.length === 0 ? (
        <p className="text-sm text-gray-700">
          Belum ada jadwal untuk akun Anda tahun ini. Hubungi admin untuk menghubungkan akun dan menetapkan jadwal pengangkutan.
        </p>
      ) : (
        <ul className="divide-y divide-gray-200">
          {jadwal.map((j) => (
            <li key={j.id} className="py-4 first:pt-0 last:pb-0 space-y-2">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h3 className="min-w-0 break-words font-semibold text-gray-900">{j.lokasi}</h3>
                {j[today.key] && <span className="rounded-full bg-primary-light px-2.5 py-1 text-xs font-semibold text-primary-dark">Jadwal hari ini</span>}
              </div>
              <p className="text-sm text-gray-700"><span className="font-mono font-semibold">{j.plat_nomor}</span> — {j.jenis_armada}</p>
              <p className="text-sm text-gray-700">Hari: {HARI.filter(([key]) => j[key]).map(([, label]) => label).join(', ') || 'Belum ditentukan'}</p>
              <p className="text-sm text-gray-700">Sesi: {[j.keterangan, j.sesi_2].filter(Boolean).map(formatSesiLabel).join(' dan ') || 'Belum ditentukan'}</p>
              <p className="text-sm font-semibold text-primary-dark">{hitungPengangkutanMingguan(j)} kali pengangkutan per minggu</p>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
