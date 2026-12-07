'use client';

import { useEffect, useState } from 'react';
import { kirimLokasiAction } from '../actions';
import { Alert } from '@/components/ui/Alert';

interface PelacakGPSProps {
  perjalananId: string;
  armadaId: string;
}

export function PelacakGPS({ perjalananId, armadaId }: PelacakGPSProps) {
  const [gpsStatus, setGpsStatus] = useState<'menghubungkan' | 'aktif' | 'ditolak'>('menghubungkan');
  const [lastRecordedAt, setLastRecordedAt] = useState<string | null>(null);

  useEffect(() => {
    let wakeLock: WakeLockSentinel | null = null;
    let isMounted = true;

    // 1. Minta Screen Wake Lock agar layar tidak mati saat pengemudi bertugas
    if ('wakeLock' in navigator) {
      navigator.wakeLock
        .request('screen')
        .then((lock) => {
          wakeLock = lock;
        })
        .catch((err) => {
          console.warn('Wake Lock request error:', err);
        });
    }

    let lastSentAt = 0;
    let watchId: number | null = null;
    const MIN_SEND_INTERVAL_MS = 5000;

    // 2. Fungsi pengiriman lokasi GPS (throttled agar mulus seperti live tracking)
    const sendPosition = async (position: GeolocationPosition, force = false) => {
      if (!isMounted) return;
      const now = Date.now();
      if (!force && now - lastSentAt < MIN_SEND_INTERVAL_MS) return;
      lastSentAt = now;

      setGpsStatus('aktif');
      setLastRecordedAt(new Date().toLocaleTimeString('id-ID'));

      await kirimLokasiAction(
        perjalananId,
        armadaId,
        position.coords.latitude,
        position.coords.longitude
      );
    };

    const kirimLokasiSekali = (force = false) => {
      if (!('geolocation' in navigator)) {
        if (isMounted) setGpsStatus('ditolak');
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (position) => {
          void sendPosition(position, force);
        },
        (error) => {
          console.warn('Geolocation error:', error);
          if (isMounted) setGpsStatus('ditolak');
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 0,
        }
      );
    };

    if ('geolocation' in navigator) {
      kirimLokasiSekali(true);
      watchId = navigator.geolocation.watchPosition(
        (position) => {
          void sendPosition(position, false);
        },
        (error) => {
          console.warn('Geolocation watch error:', error);
          if (isMounted) setGpsStatus('ditolak');
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 2000,
        }
      );
    } else {
      setGpsStatus('ditolak');
    }

    // Fallback heartbeat tiap 15 detik jika posisi diam (watchPosition tidak memicu event)
    const interval = setInterval(() => kirimLokasiSekali(false), 15000);

    return () => {
      isMounted = false;
      clearInterval(interval);
      if (watchId !== null && 'geolocation' in navigator) {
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
      ) : (
        <div className="flex items-center justify-between text-xs bg-emerald-50 text-emerald-900 px-3.5 py-2.5 rounded-lg border border-emerald-200">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-600"></span>
            </span>
            <span className="font-semibold">GPS Live Aktif (Realtime)</span>
          </div>
          {lastRecordedAt && (
            <span className="text-emerald-700">Terkirim: {lastRecordedAt}</span>
          )}
        </div>
      )}
    </div>
  );
}
