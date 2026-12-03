/**
 * Memformat tanggal string/Date ke format zona waktu Indonesia Barat (WIB).
 * Contoh: "19 November 2026, 14:30 WIB"
 */
export function formatWIB(dateInput: string | Date | null | undefined): string {
  if (!dateInput) return '-';

  try {
    const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
    if (isNaN(d.getTime())) return '-';

    const formatter = new Intl.DateTimeFormat('id-ID', {
      timeZone: 'Asia/Jakarta',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });

    return `${formatter.format(d)} WIB`;
  } catch {
    return String(dateInput);
  }
}

/**
 * Format tanggal ringkas: "19 Nov 2026, 14:30"
 */
export function formatWIBShort(dateInput: string | Date | null | undefined): string {
  if (!dateInput) return '-';

  try {
    const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
    if (isNaN(d.getTime())) return '-';

    const formatter = new Intl.DateTimeFormat('id-ID', {
      timeZone: 'Asia/Jakarta',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });

    return `${formatter.format(d)} WIB`;
  } catch {
    return String(dateInput);
  }
}

export function resolveTanggalFilter(
  tanggal: string | string[] | undefined,
  now: Date = new Date()
): string {
  const formatDateWIB = (date: Date) => {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);
    const part = (type: string) => parts.find((item) => item.type === type)?.value ?? '';
    return `${part('year')}-${part('month')}-${part('day')}`;
  };

  if (tanggal === undefined) return formatDateWIB(now);
  if (typeof tanggal !== 'string' || !tanggal) return '';

  const parsed = new Date(`${tanggal}T00:00:00+07:00`);
  return !Number.isNaN(parsed.getTime()) && formatDateWIB(parsed) === tanggal ? tanggal : '';
}

export type JadwalHariKey =
  | 'senin'
  | 'selasa'
  | 'rabu'
  | 'kamis'
  | 'jumat'
  | 'sabtu'
  | 'minggu';

export function getTodayJadwalColumnWib(now: Date = new Date()): {
  key: JadwalHariKey;
  label: string;
} {
  const day = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Jakarta',
    weekday: 'short',
  }).format(now);
  switch (day) {
    case 'Mon':
      return { key: 'senin', label: 'Senin' };
    case 'Tue':
      return { key: 'selasa', label: 'Selasa' };
    case 'Wed':
      return { key: 'rabu', label: 'Rabu' };
    case 'Thu':
      return { key: 'kamis', label: 'Kamis' };
    case 'Fri':
      return { key: 'jumat', label: 'Jumat' };
    case 'Sat':
      return { key: 'sabtu', label: 'Sabtu' };
    default:
      return { key: 'minggu', label: 'Minggu' };
  }
}
