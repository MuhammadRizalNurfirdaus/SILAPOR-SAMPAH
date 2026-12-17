'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { akhiriPerjalananAction } from '../../actions';
import { Button } from '@/components/ui/Button';
import { Textarea } from '@/components/ui/Textarea';
import { Alert } from '@/components/ui/Alert';
// ponytail: pengecekan radius koordinat garasi di-comment sementara
import { ambilPosisiGps /*, cekAreaGarasi, formatJarakMeter, GARASI_KOORDINAT */ } from '@/lib/sopir/garasi';

interface FormAkhiriProps {
  perjalananId: string;
  jumlahBukti: number;
}

export function FormAkhiriPerjalanan({ perjalananId, jumlahBukti }: FormAkhiriProps) {
  const [ringkasan, setRingkasan] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [gpsStatus, setGpsStatus] = useState<'checking' | 'active' | 'off'>('checking');
  const [gpsError, setGpsError] = useState<string | null>(null);
  // const [jarakGarasiM, setJarakGarasiM] = useState<number | null>(null);
  const gpsChecking = useRef(false);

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
      //   setGpsError(`Posisi Anda berada ${formatJarakMeter(jarakM)} dari garasi. Perjalanan hanya dapat diakhiri di area garasi (maksimal ${GARASI_KOORDINAT.radiusMeter} m).`);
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

    // Validasi syarat bukti foto (UAT 9)
    if (jumlahBukti <= 0) {
      setErrorMsg('Unggah minimal satu foto bukti sebelum mengakhiri perjalanan');
      return;
    }
    if (gpsStatus !== 'active') {
      setErrorMsg('GPS belum menyala. Aktifkan GPS di area garasi sebelum mengakhiri perjalanan.');
      return;
    }

    setIsLoading(true);
    setErrorMsg(null);

    const formData = new FormData();
    formData.append('perjalanan_id', perjalananId);
    formData.append('ringkasan', ringkasan);

    try {
      const pos = await cekGps();
      if (!pos) {
        setIsLoading(false);
        return;
      }
      // const { diGarasi, jarakM } = cekAreaGarasi(pos.lat, pos.lng);
      // if (!diGarasi) {
      //   setErrorMsg(`Posisi Anda berada ${formatJarakMeter(jarakM)} dari garasi. Perjalanan hanya dapat diakhiri di area garasi (maksimal ${GARASI_KOORDINAT.radiusMeter} m).`);
      //   setIsLoading(false);
      //   return;
      // }
      formData.append('lat', String(pos.lat));
      formData.append('lng', String(pos.lng));

      const res = await akhiriPerjalananAction(formData);
      if (res?.error) {
        setErrorMsg(res.error);
        setIsLoading(false);
      }
    } catch (err: unknown) {
      if (err && typeof err === 'object' && 'digest' in err) {
        throw err;
      }
      setErrorMsg('Terjadi kesalahan saat mengakhiri perjalanan');
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Alert Error jika belum ada bukti foto, GPS, atau gagal */}
      {errorMsg && (
        <Alert type="error" title="Gagal Mengakhiri Perjalanan">
          {errorMsg}
        </Alert>
      )}

      {gpsStatus === 'off' && (
        <Alert type="warning" title="GPS Belum Menyala">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span className="min-w-0">{gpsError || 'Nyalakan GPS perangkat Anda di area garasi untuk mengakhiri perjalanan.'}</span>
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

      {gpsStatus === 'active' && !gpsError && (
        <p className="text-sm text-primary-dark" role="status">
          GPS aktif. Lokasi diperiksa kembali saat mengakhiri perjalanan.
        </p>
      )}

      {/* Peringatan jika belum ada foto bukti */}
      {jumlahBukti <= 0 && (
        <Alert type="warning" title="Belum Ada Foto Bukti">
          <p className="text-sm">
            Sistem mewajibkan minimal 1 foto bukti pengangkutan sampah terunggah sebelum tugas perjalanan dapat diselesaikan.
          </p>
          <div className="pt-3">
            <Link href="/sopir/perjalanan/bukti" className="flex min-h-[48px] w-full items-center justify-center rounded-lg bg-primary px-3 py-2.5 text-center text-sm font-semibold text-white shadow-xs transition-colors hover:bg-primary-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">
              + Unggah Foto Bukti Sekarang
            </Link>
          </div>
        </Alert>
      )}

      <div>
        <Textarea
          label="Ringkasan / Laporan Tugas (Opsional)"
          id="ringkasan"
          name="ringkasan"
          rows={3}
          value={ringkasan}
          onChange={(e) => setRingkasan(e.target.value)}
          placeholder="Tuliskan catatan kondisi lapangan, ritase, atau kendala selama pengangkutan..."
          maxLength={500}
          disabled={isLoading}
          helperText="Catatan ini akan tersimpan pada riwayat operasional armada"
          style={{ fontSize: '1rem' }}
        />
      </div>

      <div className="space-y-3 pt-2">
        <Button
          type="submit"
          variant="danger"
          fullWidth
          size="lg"
          isLoading={isLoading}
          disabled={jumlahBukti <= 0 || gpsStatus !== 'active' || Boolean(gpsError) || isLoading}
          className="min-h-[56px] text-base font-bold shadow-md"
        >
          {gpsStatus === 'checking'
            ? 'Memeriksa Sinyal GPS...'
            : gpsStatus === 'off'
            ? 'Aktifkan GPS Terlebih Dahulu'
            : gpsError
            ? 'Harus Berada di Area Garasi'
            : isLoading
            ? 'Menyelesaikan Perjalanan...'
            : 'Konfirmasi Selesai & Kembali ke Garasi'}
        </Button>

        {isLoading ? (
          <Button type="button" variant="outline" fullWidth disabled className="min-h-[48px]">
            Batal
          </Button>
        ) : (
          <Link href="/sopir/perjalanan" className="flex min-h-[48px] w-full items-center justify-center rounded-lg border border-gray-300 bg-surface px-4 py-2.5 text-center text-sm sm:text-base font-semibold text-gray-700 transition-colors hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">
            Batal
          </Link>
        )}
      </div>
    </form>
  );
}
