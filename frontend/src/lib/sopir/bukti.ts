export function normalisasiLokasi(lokasi: string): string {
  return lokasi.trim().toLowerCase();
}

export function lokasiBukti(bukti: {
  lokasi_nama?: string | null;
  keterangan?: string | null;
}): string {
  return bukti.lokasi_nama?.trim() ||
    bukti.keterangan?.match(/^\[Lokasi: ([^\]]+)\]/)?.[1]?.trim() || '';
}

export function keteranganDenganLokasi(
  lokasiNama?: string | null,
  keterangan?: string | null,
): string | null {
  const lokasi = lokasiNama?.trim();
  if (!lokasi) return keterangan ?? null;

  const catatan = (keterangan ?? '').replace(/^\[\s*lokasi\s*:\s*[^\]]*\]\s*/i, '').trim();
  return `[Lokasi: ${lokasi}]${catatan ? ` ${catatan}` : ''}`;
}

export function jadwalUntukArmada<T extends {
  lokasi: string;
  pengemudi: string;
  armada_id: string | null;
  plat_nomor: string;
  sopir: { profile_id: string | null } | null;
}>(jadwal: T[], profileId: string, armadaId: string, platNomor: string): T[] {
  const lokasiTerpilih = new Set<string>();
  return jadwal.filter((item) => {
    const lokasi = normalisasiLokasi(item.lokasi);
    const sesuaiArmada = item.armada_id
      ? item.armada_id === armadaId
      : item.plat_nomor.trim().toUpperCase() === platNomor.trim().toUpperCase();
    if (!sesuaiArmada || item.sopir?.profile_id !== profileId ||
      !lokasi || lokasiTerpilih.has(lokasi)) return false;
    lokasiTerpilih.add(lokasi);
    return true;
  });
}
