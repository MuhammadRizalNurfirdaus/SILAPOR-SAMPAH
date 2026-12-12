interface JadwalMingguan {
  senin: boolean;
  selasa: boolean;
  rabu: boolean;
  kamis: boolean;
  jumat: boolean;
  sabtu: boolean;
  minggu: boolean;
  keterangan: string | null;
  sesi_2?: string | null;
  jml_per_minggu?: number;
}

export function formatSesiLabel(sesi: string | null | undefined): string {
  if (sesi === 'Pagi') return 'Pagi (06.00–11.00 WIB)';
  if (sesi === 'Siang') return 'Siang (11.00–16.00 WIB)';
  return sesi || '';
}

export function getCurrentSesiWib(now: Date = new Date()): 'Pagi' | 'Siang' | null {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '0');
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
  const totalMinutes = hour * 60 + minute;

  if (totalMinutes >= 6 * 60 && totalMinutes < 11 * 60) return 'Pagi';
  if (totalMinutes >= 11 * 60 && totalMinutes < 16 * 60) return 'Siang';
  return null;
}

export function isJadwalSesuaiWaktuWib(
  jadwal: { keterangan: string | null; sesi_2?: string | null },
  now: Date = new Date()
): boolean {
  const sesiSekarang = getCurrentSesiWib(now);
  if (!sesiSekarang) return false;
  const adaSesiTerjadwal =
    jadwal.keterangan === 'Pagi' ||
    jadwal.keterangan === 'Siang' ||
    jadwal.sesi_2 === 'Pagi' ||
    jadwal.sesi_2 === 'Siang';
  if (!adaSesiTerjadwal) return true;
  return jadwal.keterangan === sesiSekarang || jadwal.sesi_2 === sesiSekarang;
}

export function getJadwalBerikutnya(
  jadwal: (JadwalMingguan & { tahun?: number })[],
  now: Date = new Date(),
  lewatiHariIni = false
): { tanggal: string; sesi: 'Pagi' | 'Siang'; mulai: string; selesai: string } | null {
  const tanggalWib = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  const tahun = tanggalWib.getUTCFullYear();
  const hari = ['minggu', 'senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu'] as const;
  const sesi = [
    { sesi: 'Pagi', mulai: '06.00', selesai: '11.00' },
    { sesi: 'Siang', mulai: '11.00', selesai: '16.00' },
  ] as const;

  for (let offset = lewatiHariIni ? 1 : 0; offset <= 7; offset++) {
    const tanggal = new Date(tanggalWib);
    tanggal.setUTCDate(tanggal.getUTCDate() + offset);
    if (tanggal.getUTCFullYear() !== tahun) break;
    const tanggalIso = tanggal.toISOString().slice(0, 10);
    for (const slot of sesi) {
      const mulai = new Date(`${tanggalIso}T${slot.mulai.replace('.', ':')}:00+07:00`);
      if (mulai <= now) continue;
      if (jadwal.some((item) => {
        if ((item.tahun !== undefined && item.tahun !== tahun) || !item[hari[tanggal.getUTCDay()]]) return false;
        const sesiValid = [item.keterangan, item.sesi_2].filter((value) => value === 'Pagi' || value === 'Siang');
        return sesiValid.length === 0 || sesiValid.includes(slot.sesi);
      })) return { tanggal: tanggalIso, ...slot };
    }
  }
  return null;
}

export function hitungPengangkutanMingguan(jadwal: JadwalMingguan): number {
  const jumlahHari = [
    jadwal.senin, jadwal.selasa, jadwal.rabu, jadwal.kamis,
    jadwal.jumat, jadwal.sabtu, jadwal.minggu,
  ].filter(Boolean).length;
  const adaSesiValid = [jadwal.keterangan, jadwal.sesi_2].some(
    (sesi) => sesi === 'Pagi' || sesi === 'Siang'
  );
  return adaSesiValid ? jumlahHari : jadwal.jml_per_minggu ?? 0;
}
