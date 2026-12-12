'use client';

import { useEffect, useState } from 'react';
import { kirimLokasiAction } from '../actions';
import { Alert } from '@/components/ui/Alert';
import { isUsableGpsPoint, summarizeGpsTrack, type GpsPoint } from '@/lib/sopir/tracking';
import { createClient } from '@/lib/supabase/client';
import { loadGpsHistory } from '@/lib/sopir/tracking-history';

interface PelacakGPSProps {
  perjalananId: string;
  armadaId: string;
}

export function PelacakGPS({ perjalananId, armadaId }: PelacakGPSProps) {
  const [gpsStatus, setGpsStatus] = useState<'menghubungkan' | 'aktif' | 'akurasi-rendah' | 'ditolak' | 'gagal' | 'riwayat-gagal'>('menghubungkan');
  const [lastRecordedAt, setLastRecordedAt] = useState<string | null>(null);
  const [trackSummary, setTrackSummary] = useState<ReturnType<typeof summarizeGpsTrack> | null>(null);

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
    let lastAcceptedPosition: GpsPoint | null = null;
    let acceptedPositions: GpsPoint[] = [];
    let historyReady = false;
    let isLoadingHistory = false;
    const MIN_SEND_INTERVAL_MS = 5000;

    // 2. Fungsi pengiriman lokasi GPS (throttled agar mulus seperti live tracking)
    const sendPosition = async (position: GeolocationPosition, force = false) => {
      if (!isMounted || !historyReady || isSending) return;
      const now = Date.now();
      if (!force && now - lastSentAt < MIN_SEND_INTERVAL_MS) return;
      const point: GpsPoint = {
        lat: position.coords.latitude,
        lng: position.coords.longitude,
        accuracyM: position.coords.accuracy,
        speedMps: position.coords.speed,
        altitudeM: position.coords.altitude,
        timestampMs: position.timestamp,
      };
      if (!isUsableGpsPoint(point, lastAcceptedPosition)) {
        if (position.coords.accuracy > 35 && isMounted) setGpsStatus('akurasi-rendah');
        return;
      }
      lastSentAt = now;
      isSending = true;
      const generation = gpsGeneration;
      try {
        const result = await kirimLokasiAction(
          perjalananId,
          armadaId,
          point.lat,
          point.lng,
          position.coords.accuracy,
          point.speedMps,
          point.altitudeM,
          point.timestampMs
        );
        if (!isMounted || generation !== gpsGeneration) return;
        if (!result.ok) {
          setGpsStatus('gagal');
          return;
        }
        lastAcceptedPosition = point;
        acceptedPositions.push(point);
        setTrackSummary(summarizeGpsTrack(acceptedPositions));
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

    const restoreHistory = async () => {
      if (!isMounted || historyReady || isLoadingHistory) return;
      isLoadingHistory = true;
      try {
        const { data, error } = await loadGpsHistory(createClient(), perjalananId);
        if (!isMounted) return;
        if (error) {
          setGpsStatus('riwayat-gagal');
          return;
        }
        acceptedPositions = data ?? [];
        lastAcceptedPosition = acceptedPositions.at(-1) ?? null;
        lastSentAt = lastAcceptedPosition?.timestampMs ?? 0;
        setTrackSummary(summarizeGpsTrack(acceptedPositions));
        if (lastAcceptedPosition) {
          setLastRecordedAt(new Date(lastAcceptedPosition.timestampMs).toLocaleTimeString('id-ID', { timeZone: 'Asia/Jakarta' }) + ' WIB');
        }
        historyReady = true;
        setGpsStatus('menghubungkan');
        kirimLokasiSekali(true);
        if (navigator.geolocation) {
          watchId = navigator.geolocation.watchPosition(
            (position) => { void sendPosition(position, false); },
            (error) => {
              console.warn('Geolocation watch error:', error);
              gpsGeneration++;
              if (isMounted) setGpsStatus('ditolak');
            },
            { enableHighAccuracy: true, timeout: 10000, maximumAge: 2000 }
          );
        }
      } catch {
        if (isMounted) setGpsStatus('riwayat-gagal');
      } finally {
        isLoadingHistory = false;
      }
    };
    void restoreHistory();

    // Fallback heartbeat tiap 15 detik jika posisi diam (watchPosition tidak memicu event)
    const interval = setInterval(() => {
      if (!historyReady) void restoreHistory();
      else kirimLokasiSekali(false);
    }, 15000);

    return () => {
      isMounted = false;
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
      {gpsStatus === 'riwayat-gagal' ? (
        <Alert type="warning" title="Riwayat GPS Belum Dimuat">
          Riwayat GPS belum berhasil dimuat. Periksa koneksi internet; aplikasi akan mencoba lagi secara otomatis sebelum mengirim lokasi berikutnya.
        </Alert>
      ) : gpsStatus === 'ditolak' ? (
        <Alert type="warning" title="GPS Tidak Aktif">
          Izin lokasi GPS ditolak atau tidak tersedia. Perjalanan Anda tetap dapat dilanjutkan, namun posisi armada tidak akan terlacak di peta pemantauan. Silakan aktifkan izin lokasi di browser jika memungkinkan.
        </Alert>
      ) : gpsStatus === 'akurasi-rendah' ? (
        <Alert type="warning" title="Sinyal GPS Belum Akurat">
          Titik lokasi dengan akurasi lebih dari 35 meter dilewati agar jejak perjalanan tidak menyimpang. Pastikan GPS aktif dan perangkat berada di area terbuka.
        </Alert>
      ) : gpsStatus === 'gagal' ? (
        <Alert type="warning" title="Lokasi Belum Terkirim">
          Posisi GPS belum berhasil disimpan. Periksa koneksi internet Anda; pengiriman akan dicoba kembali secara otomatis.
        </Alert>
      ) : (
        <div role="status" className="flex flex-wrap items-center justify-between gap-2 text-sm bg-emerald-50 text-emerald-900 px-3.5 py-3 rounded-lg border border-emerald-200">
          <div className="min-w-0 flex items-center gap-2">
            <span className="relative flex h-2.5 w-2.5 shrink-0">
              {gpsStatus === 'aktif' && <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>}
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-600"></span>
            </span>
            <span className="font-semibold">{gpsStatus === 'aktif' ? 'GPS Live Aktif (Realtime)' : 'Menghubungkan GPS...'}</span>
          </div>
          {lastRecordedAt && (
            <span className="text-xs text-emerald-700">Terkirim: {lastRecordedAt}</span>
          )}
        </div>
      )}
      <div role="group" aria-label="Ringkasan GPS perjalanan" className="grid grid-cols-3 gap-2 rounded-lg border border-gray-200 bg-white p-3 text-center">
        <div>
          <div className="text-xs text-gray-500">Jarak tempuh</div>
          <div className="font-semibold text-gray-900">
            {!trackSummary ? '—' : trackSummary.distanceM >= 1000
              ? `${(trackSummary.distanceM / 1000).toFixed(2)} km`
              : `${Math.round(trackSummary.distanceM)} m`}
          </div>
        </div>
        <div>
          <div className="text-xs text-gray-500">Kecepatan</div>
          <div className="font-semibold text-gray-900">
            {trackSummary?.currentSpeedMps == null ? '—' : `${Math.round(trackSummary.currentSpeedMps * 3.6)} km/j`}
          </div>
        </div>
        <div>
          <div className="text-xs text-gray-500">Elevasi</div>
          <div className="font-semibold text-gray-900">
            {trackSummary?.elevationM == null ? '—' : `${Math.round(trackSummary.elevationM)} m`}
          </div>
        </div>
      </div>
    </div>
  );
}
