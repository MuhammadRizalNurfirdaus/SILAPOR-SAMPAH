export function pemilikJadwal(
  jadwal: { profile_id?: string | null; pengemudi: string },
  sopir: { id: string; nama_lengkap: string }[],
): string | null {
  if (jadwal.profile_id) return jadwal.profile_id;
  const cocok = sopir.filter(s => s.nama_lengkap.trim().toLowerCase() === jadwal.pengemudi.trim().toLowerCase());
  return cocok.length === 1 ? cocok[0].id : null;
}

export function cocokTps(
  a: { tps_id?: string | null; lokasi: string | null; nama_ambigu?: boolean },
  b: { tps_id?: string | null; lokasi: string | null; nama_ambigu?: boolean },
): boolean {
  if (a.tps_id && b.tps_id) return a.tps_id === b.tps_id;
  if (a.nama_ambigu || b.nama_ambigu) return false;
  const lokasi = a.lokasi?.trim().toLowerCase();
  return Boolean(lokasi && lokasi === b.lokasi?.trim().toLowerCase());
}

export function rentangBulan(bulan: string): { from: string; to: string } | null {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(bulan)) return null;
  const [tahun, nomor] = bulan.split('-').map(Number);
  const akhir = new Date(Date.UTC(tahun, nomor, 0)).getUTCDate();
  return { from: `${bulan}-01`, to: `${bulan}-${akhir}` };
}

export const MAX_REPORT_ROWS = 10000;
export class BatasBarisLaporanError extends Error {
  constructor(total: number) {
    super(`Data laporan melebihi batas maksimal 10.000 baris (total ${total} baris). Harap perpendek rentang tanggal pencarian Anda.`);
  }
}

export async function ambilBarisLaporan<T, E>(query: {
  range: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: E | null }>;
}) {
  const rows: T[] = [];
  for (let from = 0; from <= MAX_REPORT_ROWS; from += 1000) {
    const { data, error } = await query.range(from, Math.min(from + 999, MAX_REPORT_ROWS));
    if (error) return { data: null, error };
    rows.push(...(data ?? []));
    if (rows.length > MAX_REPORT_ROWS) throw new BatasBarisLaporanError(rows.length);
    if ((data?.length ?? 0) < 1000) break;
  }
  return { data: rows, error: null };
}
