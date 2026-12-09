'use client';

import { useEffect, useState } from 'react';
import { kirimLokasiAction } from '../actions';
import { Alert } from '@/components/ui/Alert';

interface PelacakGPSProps {
  perjalananId: string;
  armadaId: string;
}

export function PelacakGPS({ perjalananId, armadaId }: PelacakGPSProps) {
  const [gpsStatus, setGpsStatus] = useState<'menghubungkan' | 'aktif' | 'ditolak' | 'gagal'>('menghubungkan');
  const [lastRecordedAt, setLastRecordedAt] = useState<string | null>(null);

  useEffect(() => {
    let wakeLock: WakeLockSentinel | null = null;
    let isMounted = true;

    // 1. Minta Screen Wake Lock agar layar tidak mati saat pengemudi bertugas
    if ('wakeLock' in navigator) {
      navigator.wakeLock
        .request('screen')
        .then((lock) => {
          if (isMounted) wakeLock = lock;
          else void lock.release().catch(() => {});
        })
        .catch((err) => {
          console.warn('Wake Lock request error:', err);
        });
    }

    let lastSentAt = 0;
    let isSending = false;
    let gpsGeneration = 0;
    let watchId: number | null = null;
    const MIN_SEND_INTERVAL_MS = 5000;

    // 2. Fungsi pengiriman lokasi GPS (throttled agar mulus seperti live tracking)
    const sendPosition = async (position: GeolocationPosition, force = false) => {
      if (!isMounted || isSending) return;
      const now = Date.now();
      if (!force && now - lastSentAt < MIN_SEND_INTERVAL_MS) return;
      lastSentAt = now;
      isSending = true;
      const generation = gpsGeneration;
      try {
        const result = await kirimLokasiAction(
          perjalananId,
          armadaId,
          position.coords.latitude,
          position.coords.longitude
        );
        if (!isMounted || generation !== gpsGeneration) return;
        if (!result.ok) {
          setGpsStatus('gagal');
          return;
        }
        setGpsStatus('aktif');
        setLastRecordedAt(new Date().toLocaleTimeString('id-ID', { timeZone: 'Asia/Jakarta' }) + ' WIB');
      } catch {
        if (isMounted && generation === gpsGeneration) setGpsStatus('gagal');
      } finally {
        isSending = false;
      }
    };

    const kirimLokasiSekali = (force = false) => {
      if (!navigator.geolocation) {
        gpsGeneration++;
        if (isMounted) setGpsStatus('ditolak');
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (position) => {
          void sendPosition(position, force);
        },
        (error) => {
          console.warn('Geolocation error:', error);
          gpsGeneration++;
          if (isMounted) setGpsStatus('ditolak');
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 0,
        }
      );
    };

    const initialRequest = setTimeout(() => kirimLokasiSekali(true), 0);
    if (navigator.geolocation) {
      watchId = navigator.geolocation.watchPosition(
        (position) => {
          void sendPosition(position, false);
        },
        (error) => {
          console.warn('Geolocation watch error:', error);
          gpsGeneration++;
          if (isMounted) setGpsStatus('ditolak');
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 2000,
        }
      );
    }

    // Fallback heartbeat tiap 15 detik jika posisi diam (watchPosition tidak memicu event)
    const interval = setInterval(() => kirimLokasiSekali(false), 15000);

    return () => {
      isMounted = false;
      clearTimeout(initialRequest);
      clearInterval(interval);
      if (watchId !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchId);
      }
      if (wakeLock) {
        wakeLock.release().catch(() => {});
      }
    };
  }, [perjalananId, armadaId]);

  return (
    <div className="space-y-3">
      {gpsStatus === 'ditolak' ? (
        <Alert type="warning" title="GPS Tidak Aktif">
          Izin lokasi GPS ditolak atau tidak tersedia. Perjalanan Anda tetap dapat dilanjutkan, namun posisi armada tidak akan terlacak di peta pemantauan. Silakan aktifkan izin lokasi di browser jika memungkinkan.
        </Alert>
      ) : gpsStatus === 'gagal' ? (
        <Alert type="warning" title="Lokasi Belum Terkirim">
          Posisi GPS belum berhasil disimpan. Periksa koneksi internet Anda; pengiriman akan dicoba kembali secara otomatis.
        </Alert>
      ) : (
        <div role="status" className="flex flex-wrap items-center justify-between gap-2 text-xs bg-emerald-50 text-emerald-900 px-3.5 py-2.5 rounded-lg border border-emerald-200">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2.5 w-2.5">
              {gpsStatus === 'aktif' && <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>}
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-600"></span>
            </span>
            <span className="font-semibold">{gpsStatus === 'aktif' ? 'GPS Live Aktif (Realtime)' : 'Menghubungkan GPS...'}</span>
          </div>
          {lastRecordedAt && (
            <span className="text-emerald-700">Terkirim: {lastRecordedAt}</span>
          )}
        </div>
      )}
    </div>
  );
}
