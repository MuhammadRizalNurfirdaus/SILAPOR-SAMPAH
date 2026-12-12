'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { mulaiPerjalananAction } from './actions';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { getTodayJadwalColumnWib } from '@/lib/format/date';
import { formatSesiLabel, getCurrentSesiWib, isJadwalSesuaiWaktuWib } from '@/lib/jadwal';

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
  const gpsChecking = useRef(false);
  const submitting = useRef(false);
  const today = getTodayJadwalColumnWib();
  const sesiSekarang = getCurrentSesiWib();
  const pengangkut = jadwalList.find((j) => j.pengangkut)?.pengangkut;
  const jadwalHariIni = jadwalList.filter((j) => Boolean(j[today.key]));
  const jadwalSesuaiWaktu = jadwalHariIni.filter((j) => isJadwalSesuaiWaktuWib(j));
  const adaJadwalHariIni = Boolean(assignedArmada && jadwalHariIni.length > 0);
  const adaJadwalSesuaiWaktu = Boolean(assignedArmada && jadwalSesuaiWaktu.length > 0);

  const cekGps = useCallback(async () => {
    if (gpsChecking.current) return false;
    if (typeof window === 'undefined' || !('geolocation' in navigator)) {
      setGpsStatus('off');
      setGpsError('Perangkat atau browser ini tidak mendukung GPS.');
      return false;
    }
    gpsChecking.current = true;
    setGpsStatus('checking');
    setGpsError(null);
    try {
      await new Promise<void>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(
          () => resolve(),
          reject,
          { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 }
        );
      });
      setGpsStatus('active');
      setGpsError(null);
      return true;
    } catch (err: unknown) {
      setGpsStatus('off');
      setGpsError(
        err && typeof err === 'object' && 'code' in err && err.code === 1
          ? 'Izin lokasi GPS ditolak. Aktifkan GPS dan izinkan akses lokasi pada browser Anda.'
          : 'GPS belum menyala atau sinyal lokasi tidak terdeteksi. Nyalakan GPS terlebih dahulu.'
      );
      return false;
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
      if (!(await cekGps())) return;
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
    <form onSubmit={handleSubmit} className="space-y-6">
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

      {assignedArmada ? (
        <>
          {/* Unit Armada Tetap Sesuai Jadwal */}
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-emerald-800">
                Unit Armada Anda
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-white border border-emerald-200 text-emerald-800">
                {assignedArmada.status === 'perawatan'
                  ? 'Dalam Perawatan'
                  : assignedArmada.status === 'beroperasi'
                  ? 'Beroperasi'
                  : 'Di Garasi'}
              </span>
            </div>
            <div className="break-words text-xl font-mono font-extrabold text-gray-900">
              {assignedArmada.plat_nomor}{' '}
              <span className="font-sans text-sm font-semibold text-gray-700">
                — {assignedArmada.jenis}
              </span>
            </div>
            {assignedArmada.wilayah && (
              <p className="text-sm text-gray-600">Wilayah: {assignedArmada.wilayah}</p>
            )}
            {pengangkut && (
              <p className="text-sm text-gray-700 pt-1 border-t border-emerald-100">
                <span className="font-semibold">Kru Pengangkut:</span> {pengangkut}
              </p>
            )}
          </div>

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
                gpsStatus !== 'active' ||
                isPending
              }
              className="min-h-[56px] text-base font-bold shadow-md"
            >
              {semuaTpsSelesaiHariIni
                ? 'Semua TPS Hari Ini Selesai'
                : gpsStatus === 'checking'
                ? 'Memeriksa Sinyal GPS...'
                : gpsStatus === 'off'
                ? 'Aktifkan GPS Terlebih Dahulu'
                : !adaJadwalHariIni
                ? `Tidak Ada Jadwal Hari ${today.label}`
                : isPending
                ? 'Menyiapkan Perjalanan...'
                : 'Mulai Perjalanan Armada'}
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
