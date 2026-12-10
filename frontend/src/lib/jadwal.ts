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

export function hitungPengangkutanMingguan(jadwal: JadwalMingguan): number {
  const jumlahHari = [
    jadwal.senin, jadwal.selasa, jadwal.rabu, jadwal.kamis,
    jadwal.jumat, jadwal.sabtu, jadwal.minggu,
  ].filter(Boolean).length;
  const jumlahSesi = new Set(
    [jadwal.keterangan, jadwal.sesi_2].filter((sesi) => sesi === 'Pagi' || sesi === 'Siang')
  ).size;
  return jumlahSesi ? jumlahHari * jumlahSesi : jadwal.jml_per_minggu ?? 0;
}
