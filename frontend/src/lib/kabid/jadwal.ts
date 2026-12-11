import type { JadwalHariKey } from '@/lib/format/date';

export function getJadwalHariWib(tanggal: string): {
  tanggal: string;
  hariKey: JadwalHariKey;
  label: string;
  tahun: number;
} | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) return null;
  // UTC dipakai untuk aritmetika kalender, bukan mengubah tanggal WIB menjadi waktu lokal server.
  const date = new Date(`${tanggal}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== tanggal) return null;
  const label = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'][date.getUTCDay()];
  return { tanggal, hariKey: label.toLowerCase() as JadwalHariKey, label, tahun: date.getUTCFullYear() };
}

export function getJadwalPekanWib(tanggal: string) {
  if (!getJadwalHariWib(tanggal)) return [];
  const senin = new Date(`${tanggal}T00:00:00Z`);
  senin.setUTCDate(senin.getUTCDate() - (senin.getUTCDay() + 6) % 7);
  return Array.from({ length: 7 }, (_, index) =>
    getJadwalHariWib(new Date(senin.getTime() + index * 86_400_000).toISOString().slice(0, 10))
  ).filter((hari) => hari !== null);
}
