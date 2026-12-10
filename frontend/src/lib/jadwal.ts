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
