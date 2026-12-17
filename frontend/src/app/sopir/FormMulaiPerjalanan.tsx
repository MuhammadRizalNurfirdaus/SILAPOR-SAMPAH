'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { mulaiPerjalananAction } from './actions';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { getTodayJadwalColumnWib } from '@/lib/format/date';
import { formatSesiLabel, getCurrentSesiWib, isJadwalSesuaiWaktuWib } from '@/lib/jadwal';
// ponytail: pengecekan radius koordinat garasi di-comment sementara
import { ambilPosisiGps /*, cekAreaGarasi, formatJarakMeter, GARASI_KOORDINAT */ } from '@/lib/sopir/garasi';

interface ArmadaOption {
  id: string;
  plat_nomor: string;
  jenis: string;
  wilayah: string | null;
  status?: string;
}

interface JadwalItem {
  id: string;
  lokasi: string;
  jml_per_minggu: number;
  senin: boolean;
  selasa: boolean;
  rabu: boolean;
  kamis: boolean;
  jumat: boolean;
  sabtu: boolean;
  minggu: boolean;
  keterangan: string | null;
  sesi_2: string | null;
  pengangkut: string | null;
}

interface FormMulaiPerjalananProps {
  assignedArmada?: ArmadaOption | null;
  jadwalList?: JadwalItem[];
  semuaTpsSelesaiHariIni?: boolean;
}

export function FormMulaiPerjalanan({
  assignedArmada = null,
  jadwalList = [],
  semuaTpsSelesaiHariIni = false,
}: FormMulaiPerjalananProps) {
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<'checking' | 'active' | 'off'>('checking');
  const [gpsError, setGpsError] = useState<string | null>(null);
  // const [jarakGarasiM, setJarakGarasiM] = useState<number | null>(null);
  const gpsChecking = useRef(false);
  const submitting = useRef(false);
  const today = getTodayJadwalColumnWib();
  const sesiSekarang = getCurrentSesiWib();
  const pengangkut = jadwalList.find((j) => j.pengangkut)?.pengangkut;
  const jadwalHariIni = jadwalList.filter((j) => Boolean(j[today.key]));
  const jadwalSesuaiWaktu = jadwalHariIni.filter((j) => isJadwalSesuaiWaktuWib(j));
  const adaJadwalHariIni = Boolean(assignedArmada && jadwalHariIni.length > 0);
  const adaJadwalSesuaiWaktu = Boolean(assignedArmada && jadwalSesuaiWaktu.length > 0);

  const cekGps = useCallback(async (): Promise<{ lat: number; lng: number } | null> => {
    if (gpsChecking.current) return null;
    if (typeof window === 'undefined' || !('geolocation' in navigator)) {
      setGpsStatus('off');
      setGpsError('Perangkat atau browser ini tidak mendukung GPS.');
      return null;
    }
    gpsChecking.current = true;
    setGpsStatus('checking');
    setGpsError(null);
    try {
      const pos = await ambilPosisiGps();
      // const { diGarasi, jarakM } = cekAreaGarasi(pos.lat, pos.lng);
      // setJarakGarasiM(jarakM);
      setGpsStatus('active');
      // if (!diGarasi) {
      //   setGpsError(`Posisi Anda berada ${formatJarakMeter(jarakM)} dari garasi. Perjalanan hanya dapat dimulai di area garasi (maksimal ${GARASI_KOORDINAT.radiusMeter} m).`);
      // } else {
      //   setGpsError(null);
      // }
      setGpsError(null);
      return pos;
    } catch (err: unknown) {
      setGpsStatus('off');
      // setJarakGarasiM(null);
      setGpsError(
        err && typeof err === 'object' && 'code' in err && err.code === 1
          ? 'Izin lokasi GPS ditolak. Aktifkan GPS dan izinkan akses lokasi pada browser Anda.'
          : 'GPS belum menyala atau sinyal lokasi tidak terdeteksi. Nyalakan GPS terlebih dahulu.'
      );
      return null;
    } finally {
      gpsChecking.current = false;
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      cekGps();
    }, 0);
    return () => clearTimeout(timer);
  }, [cekGps]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting.current) return;
    if (semuaTpsSelesaiHariIni) {
      setErrorMsg(`Semua TPS pada jadwal hari ${today.label} sudah selesai. Anda tidak dapat memulai perjalanan kembali hari ini.`);
      return;
    }
    if (!assignedArmada?.id || !adaJadwalHariIni) {
      setErrorMsg(`Tidak ada jadwal pengangkutan untuk armada Anda pada hari ${today.label}.`);
      return;
    }
    if (!adaJadwalSesuaiWaktu) {
      setErrorMsg(
        sesiSekarang
          ? `Jadwal Anda hari ${today.label} tidak aktif pada ${formatSesiLabel(sesiSekarang)}.`
          : 'Saat ini di luar jam operasional sesi pengangkutan (Pagi 06.00–11.00 WIB, Siang 11.00–16.00 WIB).'
      );
      return;
    }
    if (gpsStatus !== 'active') {
      setErrorMsg('GPS belum menyala. Aktifkan GPS terlebih dahulu sebelum memulai perjalanan.');
      return;
    }

    submitting.current = true;
    setIsPending(true);
    setErrorMsg(null);

    const formData = new FormData();
    formData.append('armada_id', assignedArmada.id);

    try {
      const pos = await cekGps();
      if (!pos) return;
      // const { diGarasi, jarakM } = cekAreaGarasi(pos.lat, pos.lng);
      // if (!diGarasi) {
      //   setErrorMsg(`Posisi Anda berada ${formatJarakMeter(jarakM)} dari garasi. Perjalanan hanya dapat dimulai di area garasi (maksimal ${GARASI_KOORDINAT.radiusMeter} m).`);
      //   return;
      // }
      formData.append('lat', String(pos.lat));
      formData.append('lng', String(pos.lng));
      const res = await mulaiPerjalananAction(formData);
      if (res?.error) {
        setErrorMsg(res.error);
      }
    } catch (err: unknown) {
      // In Next.js, redirect() throws an error that should be re-thrown
      if (err && typeof err === 'object' && 'digest' in err) {
        throw err;
      }
      setErrorMsg('Terjadi kesalahan saat memulai perjalanan');
    } finally {
      submitting.current = false;
      setIsPending(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {errorMsg && (
        <Alert type="error" title="Gagal Memulai Perjalanan">
          {errorMsg}
        </Alert>
      )}

      {gpsStatus === 'off' && (
        <Alert type="warning" title="GPS Belum Menyala">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span className="min-w-0">{gpsError || 'Nyalakan GPS perangkat Anda untuk memulai perjalanan.'}</span>
            <Button
              type="button"
              size="md"
              variant="outline"
              onClick={cekGps}
              className="w-full sm:w-auto shrink-0 bg-white"
            >
              Cek Ulang GPS
            </Button>
          </div>
        </Alert>
      )}

      {gpsStatus === 'active' && gpsError && (
        <Alert type="warning" title="Di Luar Area Garasi">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span className="min-w-0">{gpsError}</span>
            <Button
              type="button"
              size="md"
              variant="outline"
              onClick={cekGps}
              className="w-full sm:w-auto shrink-0 bg-white"
            >
              Cek Ulang Lokasi
            </Button>
          </div>
        </Alert>
      )}

      {assignedArmada ? (
        <>
          <div className="space-y-1 border-b border-gray-200 pb-4">
            <p className="break-words text-2xl font-bold text-gray-900">{assignedArmada.plat_nomor}</p>
            <p className="text-base text-gray-700">
              {assignedArmada.jenis} · {assignedArmada.status === 'perawatan'
                ? 'Dalam perawatan'
                : assignedArmada.status === 'beroperasi' ? 'Beroperasi' : 'Di garasi'}
            </p>
            {assignedArmada.wilayah && (
              <p className="text-base text-gray-600">Wilayah: {assignedArmada.wilayah}</p>
            )}
            {pengangkut && (
              <p className="text-base text-gray-700">Kru pengangkut: {pengangkut}</p>
            )}
          </div>

          {!semuaTpsSelesaiHariIni && adaJadwalHariIni && !adaJadwalSesuaiWaktu && (
            <p className="text-base leading-relaxed text-amber-900">
              {sesiSekarang
                ? `Jadwal hari ${today.label} tidak aktif pada ${formatSesiLabel(sesiSekarang)}.`
                : 'Di luar jam pengangkutan. Sesi Pagi 06.00–11.00 WIB, sesi Siang 11.00–16.00 WIB.'}
            </p>
          )}

          {gpsStatus === 'active' && !gpsError && (
            <p className="text-sm text-primary-dark" role="status">
              GPS siap. Lokasi diperiksa kembali saat mulai.
            </p>
          )}

          {semuaTpsSelesaiHariIni && (
            <Alert type="success" title="Tugas Hari Ini Selesai">
              Semua TPS pada jadwal hari {today.label} sudah selesai diangkut dan diunggah buktinya.
              Anda tidak dapat memulai perjalanan kembali hari ini.
            </Alert>
          )}

          {!adaJadwalHariIni && (
            <Alert type="warning" title={`Tidak Ada Jadwal Hari ${today.label}`}>
              Tidak ada lokasi pengangkutan yang dijadwalkan untuk Anda pada hari {today.label}.
              Anda tidak dapat memulai perjalanan hari ini.
            </Alert>
          )}

          <div className="pt-2">
            <Button
              type="submit"
              fullWidth
              size="lg"
              isLoading={isPending}
              disabled={
                semuaTpsSelesaiHariIni ||
                assignedArmada.status === 'perawatan' ||
                !adaJadwalHariIni ||
                !adaJadwalSesuaiWaktu ||
                gpsStatus !== 'active' ||
                Boolean(gpsError) ||
                isPending
              }
              className="min-h-[56px] text-base font-bold"
            >
              {semuaTpsSelesaiHariIni
                ? 'Semua TPS Hari Ini Selesai'
                : gpsStatus === 'checking'
                ? 'Memeriksa Sinyal GPS...'
                : gpsStatus === 'off'
                ? 'Aktifkan GPS Terlebih Dahulu'
                : gpsError
                ? 'Harus Berada di Area Garasi'
                : !adaJadwalHariIni
                ? `Tidak Ada Jadwal Hari ${today.label}`
                : !adaJadwalSesuaiWaktu
                ? 'Di luar sesi jadwal'
                : isPending
                ? 'Menyiapkan Perjalanan...'
                : 'Mulai Perjalanan'}
            </Button>
          </div>
        </>
      ) : (
        <Alert type="warning" title="Belum Ada Armada & Jadwal Terdaftar">
          Akun Anda belum memiliki unit armada dan jadwal pengangkutan yang ditentukan. Hubungi
          Admin DLH untuk mengatur jadwal pengangkutan Anda.
        </Alert>
      )}
    </form>
  );
}
