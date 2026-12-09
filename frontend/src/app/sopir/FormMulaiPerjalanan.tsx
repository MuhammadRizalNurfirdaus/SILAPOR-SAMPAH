'use client';

import { useState, useEffect, useCallback } from 'react';
import { mulaiPerjalananAction } from './actions';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { getTodayJadwalColumnWib } from '@/lib/format/date';
import { hitungPengangkutanMingguan } from '@/lib/jadwal';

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
  const today = getTodayJadwalColumnWib();
  const pengangkut = jadwalList.find((j) => j.pengangkut)?.pengangkut;
  const jadwalHariIni = jadwalList.filter((j) => Boolean(j[today.key]));
  const adaJadwalHariIni = Boolean(assignedArmada && jadwalHariIni.length > 0);

  const cekGps = useCallback(() => {
    if (typeof window === 'undefined' || !('geolocation' in navigator)) {
      setGpsStatus('off');
      setGpsError('Perangkat atau browser ini tidak mendukung GPS.');
      return;
    }
    setGpsStatus('checking');
    setGpsError(null);
    navigator.geolocation.getCurrentPosition(
      () => {
        setGpsStatus('active');
        setGpsError(null);
      },
      (err) => {
        setGpsStatus('off');
        setGpsError(
          err.code === err.PERMISSION_DENIED
            ? 'Izin lokasi GPS ditolak. Aktifkan GPS dan izinkan akses lokasi pada browser Anda.'
            : 'GPS belum menyala atau sinyal lokasi tidak terdeteksi. Nyalakan GPS terlebih dahulu.'
        );
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 }
    );
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      cekGps();
    }, 0);
    return () => clearTimeout(timer);
  }, [cekGps]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (semuaTpsSelesaiHariIni) {
      setErrorMsg(`Semua TPS pada jadwal hari ${today.label} sudah selesai. Anda tidak dapat memulai perjalanan kembali hari ini.`);
      return;
    }
    if (!assignedArmada?.id || !adaJadwalHariIni) {
      setErrorMsg(`Tidak ada jadwal pengangkutan untuk armada Anda pada hari ${today.label}.`);
      return;
    }
    if (gpsStatus !== 'active') {
      setErrorMsg('GPS belum menyala. Aktifkan GPS terlebih dahulu sebelum memulai perjalanan.');
      return;
    }

    setIsPending(true);
    setErrorMsg(null);

    const formData = new FormData();
    formData.append('armada_id', assignedArmada.id);

    try {
      const res = await mulaiPerjalananAction(formData);
      if (res?.error) {
        setErrorMsg(res.error);
        setIsPending(false);
      }
    } catch (err: unknown) {
      // In Next.js, redirect() throws an error that should be re-thrown
      if (err && typeof err === 'object' && 'digest' in err) {
        throw err;
      }
      setErrorMsg('Terjadi kesalahan saat memulai perjalanan');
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
            <span>{gpsError || 'Nyalakan GPS perangkat Anda untuk memulai perjalanan.'}</span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={cekGps}
              className="shrink-0 bg-white"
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
            <div className="flex items-center justify-between gap-2">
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
            <div className="text-xl font-mono font-extrabold text-gray-900">
              {assignedArmada.plat_nomor}{' '}
              <span className="font-sans text-sm font-semibold text-gray-700">
                — {assignedArmada.jenis}
              </span>
            </div>
            {assignedArmada.wilayah && (
              <p className="text-xs text-gray-600">Wilayah: {assignedArmada.wilayah}</p>
            )}
            {pengangkut && (
              <p className="text-xs text-gray-700 pt-1 border-t border-emerald-100">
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

          {/* Daftar Lokasi Pengangkutan Sesuai Jadwal */}
          {jadwalList.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-gray-800">
                  Daftar Lokasi Pengangkutan ({jadwalList.length} titik)
                </p>
                <span className="text-[11px] font-medium text-emerald-700">
                  Hari ini: {today.label}
                </span>
              </div>
              <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200 bg-white max-h-64 overflow-y-auto">
                {jadwalList.map((j, idx) => {
                  const isToday = Boolean(j[today.key]);
                  return (
                    <li
                      key={j.id}
                      className={`px-3.5 py-2.5 text-xs flex items-start justify-between gap-3 ${
                        isToday ? 'bg-emerald-50/40' : ''
                      }`}
                    >
                      <div className="space-y-0.5">
                        <p className="font-medium text-gray-900">
                          {idx + 1}. {j.lokasi}
                        </p>
                        {j.keterangan && (
                          <span className="text-[11px] text-amber-700 font-medium">
                            Ket: {j.keterangan}
                          </span>
                        )}
                      </div>
                      <span
                        className={`shrink-0 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          isToday
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-gray-100 text-gray-500'
                        }`}
                      >
                        {isToday ? `Jadwal ${today.label}` : `${hitungPengangkutanMingguan(j)}x/mgg`}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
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
