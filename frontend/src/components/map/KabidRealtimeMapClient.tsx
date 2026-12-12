'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, CircleMarker, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { createClient } from '@/lib/supabase/client';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { formatWIBShort } from '@/lib/format/date';
import { summarizeGpsMetrics, summarizeGpsTrack, type StoredGpsPoint } from '@/lib/sopir/tracking';

interface ArmadaRealtime {
  id: string;
  perjalanan_id: string;
  armada_id: string;
  plat_nomor: string;
  jenis: string;
  mulai_at: string;
  selesai_at: string | null;
  lat: number | null;
  lng: number | null;
  direkam_at: string | null;
  trail: StoredGpsPoint[];
  distanceM: number;
  currentSpeedMps: number | null;
  averageSpeedMps: number | null;
  elevationM: number | null;
}

const TRAIL_COLORS = ['#15803D', '#2563EB', '#D97706', '#7C3AED', '#DC2626'];

const KUNINGAN_CENTER: [number, number] = [-6.9765, 108.4831];
const emptySubscribe = () => () => {};

function MapResizeHandler() {
  const map = useMap();
  useEffect(() => {
    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 250);
    const handleResize = () => map.invalidateSize();
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
    };
  }, [map]);
  return null;
}

function FollowArmadaHandler({
  target,
}: {
  target: ArmadaRealtime | undefined;
}) {
  const map = useMap();
  const prevIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!target || target.lat === null || target.lng === null) {
      prevIdRef.current = null;
      return;
    }
    const isNewTarget = prevIdRef.current !== target.id;
    prevIdRef.current = target.id;

    if (isNewTarget) {
      map.flyTo([target.lat, target.lng], Math.max(map.getZoom(), 15), {
        animate: true,
        duration: 0.8,
      });
    } else {
      map.panTo([target.lat, target.lng], { animate: true, duration: 0.8 });
    }
  }, [map, target, target?.lat, target?.lng]);

  return null;
}

export default function KabidRealtimeMapClient() {
  const isMounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const [armadaList, setArmadaList] = useState<ArmadaRealtime[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [fetchError, setFetchError] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [realtimeActive, setRealtimeActive] = useState(false);
  const [followedId, setFollowedId] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState('');
  const autoFollowInitialized = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    let inFlight = false;
    autoFollowInitialized.current = false;
    const supabase = createClient();

    // 1. Muat posisi awal armada beroperasi + riwayat rute
    async function fetchInitialPositions() {
      if (inFlight || controller.signal.aborted) return;
      inFlight = true;
      try {
        const endpoint = selectedDate
          ? `/api/kabid/armada-posisi?tanggal=${encodeURIComponent(selectedDate)}`
          : '/api/kabid/armada-posisi';
        const res = await fetch(endpoint, { cache: 'no-store', signal: controller.signal });
        if (!res.ok) throw new Error('Gagal memuat posisi armada');
        const data: ArmadaRealtime[] = await res.json();
        if (!Array.isArray(data)) throw new Error('Data posisi armada tidak valid');
        if (!controller.signal.aborted) {
          setArmadaList((prev) => selectedDate ? data : data.map((snapshot) => {
            const current = prev.find((a) => a.perjalanan_id === snapshot.perjalanan_id);
            return current && new Date(current.direkam_at ?? 0).getTime() > new Date(snapshot.direkam_at ?? 0).getTime()
              ? current : snapshot;
          }));
          setFetchError(false);
          if (data.length > 0 && (!autoFollowInitialized.current || selectedDate)) {
            autoFollowInitialized.current = true;
            setFollowedId(data[0].id);
          } else if (data.length === 0) {
            setFollowedId(null);
          }
        }
      } catch {
        if (!controller.signal.aborted) setFetchError(true);
      } finally {
        inFlight = false;
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    fetchInitialPositions();

    if (selectedDate) {
      return () => {
        controller.abort();
      };
    }

    // 2. Berlangganan Supabase Realtime (INSERT ke tabel lokasi_armada)
    const channel = supabase
      .channel('kabid-lokasi-armada')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'lokasi_armada',
        },
        (payload) => {
          if (controller.signal.aborted) return;
          const row = payload.new as {
            armada_id?: string;
            perjalanan_id?: string;
            id?: number;
            lat?: number;
            lng?: number;
            direkam_at?: string;
            accuracy_m?: number | null;
            speed_mps?: number | null;
            altitude_m?: number | null;
          } | null;

          if (!row?.armada_id || !row.perjalanan_id || row.lat == null || row.lng == null) {
            fetchInitialPositions();
            return;
          }

          const direkamAt = row.direkam_at || new Date().toISOString();
          const point: StoredGpsPoint = {
            id: row.id ?? Date.now(),
            perjalanan_id: row.perjalanan_id,
            lat: row.lat,
            lng: row.lng,
            direkam_at: direkamAt,
            accuracyM: row.accuracy_m ?? null,
            speedMps: row.speed_mps ?? null,
            altitudeM: row.altitude_m ?? null,
            timestampMs: new Date(direkamAt).getTime(),
          };

          setArmadaList((prev) => {
            const exists = prev.some((a) => a.perjalanan_id === row.perjalanan_id);
            if (!exists) {
              fetchInitialPositions();
              return prev;
            }
            return prev.map((a) =>
              a.perjalanan_id === row.perjalanan_id
                ? (() => {
                    const trail = [...a.trail, point];
                    const metrics = summarizeGpsMetrics(trail);
                    return { ...a, ...metrics, lat: point.lat, lng: point.lng, direkam_at: point.direkam_at, trail };
                  })()
                : a,
            );
          });
        }
      )
      .subscribe((status) => {
        if (!controller.signal.aborted) {
          setRealtimeActive(status === 'SUBSCRIBED');
        }
      });

    // 3. Fallback auto-refresh tiap 5 detik agar posisi & riwayat jalan selalu sinkron
    const pollInterval = setInterval(fetchInitialPositions, 5000);

    return () => {
      controller.abort();
      clearInterval(pollInterval);
      supabase.removeChannel(channel);
    };
  }, [selectedDate, loadAttempt]);

  const changeDate = (tanggal: string) => {
    setArmadaList([]);
    setFollowedId(null);
    setFetchError(false);
    setIsLoading(true);
    setRealtimeActive(false);
    setSelectedDate(tanggal);
  };

  if (!isMounted) {
    return (
      <div className="w-full h-[60dvh] md:h-[65vh] min-h-[320px] rounded-xl border border-gray-200 bg-gray-50 flex items-center justify-center text-sm text-gray-500 font-medium">
        Memuat peta armada...
      </div>
    );
  }

  const truckIcon = L.divIcon({
    className: 'kabid-truck-pin',
    html: `
      <div style="background-color: #15803D; color: white; border-radius: 9999px; width: 44px; height: 44px; display: flex; align-items: center; justify-content: center; border: 2px solid white;">
        <svg style="width: 22px; height: 22px;" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 17a2 2 0 11-4 0 2 2 0 014 0zM19 17a2 2 0 11-4 0 2 2 0 014 0z" />
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1m-6-1a1 1 0 001 1h2" />
        </svg>
      </div>
    `,
    iconSize: [44, 44],
    iconAnchor: [22, 22],
    popupAnchor: [0, -22],
  });

  const followedArmada = armadaList.find((a) => a.id === followedId);

  return (
    <div className="flex min-w-0 w-full flex-col gap-4 lg:flex-row">
      {/* Peta Interaktif Leaflet Realtime */}
      <div className="flex-none lg:flex-1 min-w-0 rounded-xl overflow-hidden border border-gray-200 relative h-[60dvh] md:h-[65vh] min-h-[320px]">
        {/* Indikator Realtime Status */}
        <div role="status" className="absolute top-3 right-3 z-[1000] bg-surface/95 px-3 py-2 rounded-lg border border-gray-200 flex items-center gap-2 text-xs font-semibold text-gray-800">
          <span className={`h-2 w-2 shrink-0 rounded-full ${realtimeActive && !fetchError ? 'bg-primary' : 'bg-amber-600'}`} aria-hidden="true" />
          <span>{selectedDate ? 'Mode Riwayat' : fetchError ? 'Pembaruan Gagal' : realtimeActive ? 'Posisi terhubung' : 'Menghubungkan...'}</span>
        </div>

        {isLoading && (
          <div className="absolute inset-0 bg-white/70 z-[1000] flex items-center justify-center text-sm font-semibold text-gray-700">
            Memuat posisi armada...
          </div>
        )}

        <MapContainer
          center={KUNINGAN_CENTER}
          zoom={12}
          scrollWheelZoom={false}
          touchZoom={true}
          className="w-full h-full"
          style={{ width: '100%', height: '100%', minHeight: '320px' }}
        >
          <MapResizeHandler />
          <FollowArmadaHandler target={followedArmada} />
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {armadaList.map((a, idx) => {
            const color = TRAIL_COLORS[idx % TRAIL_COLORS.length];
            const track = summarizeGpsTrack(a.trail);
            const trailSegments = track.segments.map((segment) =>
              segment.map((pt): [number, number] => [pt.lat, pt.lng]),
            );
            const startPosition = trailSegments[0]?.[0];
            const endPosition = trailSegments.at(-1)?.at(-1);
            const showTrail = followedId === null || followedId === a.id;
            return (
              <div key={a.id}>
                {showTrail && trailSegments.map((positions, segmentIndex) => positions.length > 1 && (
                  <Polyline
                    key={`${a.id}-segment-${segmentIndex}`}
                    positions={positions}
                    pathOptions={{ color, weight: 4, opacity: 0.75 }}
                  />
                ))}
                {showTrail && startPosition && (
                  <CircleMarker
                    center={startPosition}
                    radius={5}
                    pathOptions={{ color, fillColor: '#ffffff', fillOpacity: 1, weight: 2 }}
                  >
                    <Popup>
                      <div className="text-xs">
                        <span className="font-bold">{a.plat_nomor}</span> — Titik Mulai Perjalanan
                      </div>
                    </Popup>
                  </CircleMarker>
                )}
                {selectedDate && showTrail && endPosition && (
                  <CircleMarker
                    center={endPosition}
                    radius={6}
                    pathOptions={{ color, fillColor: color, fillOpacity: 1, weight: 2 }}
                  >
                    <Popup>
                      <div className="text-xs"><span className="font-bold">{a.plat_nomor}</span> — Titik Terakhir</div>
                    </Popup>
                  </CircleMarker>
                )}
                {!selectedDate && a.lat !== null && a.lng !== null && (
                  <Marker
                    position={[a.lat, a.lng]}
                    icon={truckIcon}
                    eventHandlers={{ click: () => setFollowedId(a.id) }}
                  >
                    <Popup>
                      <div className="space-y-1 p-1">
                        <div className="font-mono font-bold text-sm text-gray-900">{a.plat_nomor}</div>
                        <div className="text-xs text-gray-600">{a.jenis}</div>
                        <div className="text-xs text-gray-500 pt-1 border-t border-gray-100">
                          Posisi terakhir: {formatWIBShort(a.direkam_at)}
                        </div>
                        <div className="text-xs text-emerald-700 font-medium">
                          Jarak: {a.distanceM >= 1000 ? `${(a.distanceM / 1000).toFixed(2)} km` : `${Math.round(a.distanceM)} m`}
                          {a.currentSpeedMps !== null && ` · ${Math.round(a.currentSpeedMps * 3.6)} km/j`}
                        </div>
                      </div>
                    </Popup>
                  </Marker>
                )}
              </div>
            );
          })}
        </MapContainer>
      </div>

      {/* Panel Daftar Armada Aktif (Samping pada desktop, Bawah pada mobile) */}
      <aside aria-label="Armada pada peta" className="min-w-0 w-full shrink-0 space-y-3 lg:w-72 lg:max-h-[65vh] lg:overflow-y-auto">
        <div className="space-y-3">
          <div>
            <h2 className="text-base font-bold text-gray-900">
              {selectedDate ? `Riwayat rute (${armadaList.length})` : `Armada di peta (${armadaList.length})`}
            </h2>
            <p className="text-xs text-gray-500">
              {selectedDate
                ? 'Rute pada tanggal yang dipilih.'
                : 'Pilih armada untuk mengikuti posisinya.'}
            </p>
          </div>
          <label htmlFor="tanggal-rute" className="block text-sm font-medium text-gray-700">Riwayat per tanggal</label>
          <div className="flex items-center gap-2">
            <input
              id="tanggal-rute"
              type="date"
              value={selectedDate}
              onChange={(e) => changeDate(e.target.value)}
              aria-label="Filter riwayat rute berdasarkan tanggal"
              className="flex-1 min-w-0 min-h-[44px] px-3 py-2 text-base bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
            />
            {selectedDate && (
              <button
                type="button"
                onClick={() => changeDate('')}
                className="min-h-[44px] px-3 py-2 text-sm font-semibold rounded-lg bg-surface text-primary-dark hover:bg-primary-light shrink-0 focus-visible:outline-2 focus-visible:outline-primary"
              >
                Hari ini
              </button>
            )}
          </div>
        </div>

        {fetchError && (
          <Alert type={armadaList.length > 0 ? 'warning' : 'error'} title="Pembaruan Posisi Gagal">
            <p>{armadaList.length > 0
              ? 'Gagal memperbarui posisi armada. Peta dan daftar menampilkan posisi terakhir yang mungkin sudah tidak akurat.'
              : 'Gagal memuat posisi armada. Periksa koneksi internet Anda, lalu coba lagi.'}</p>
            <Button
              type="button"
              variant="outline"
              className="mt-2"
              disabled={isLoading}
              onClick={() => {
                setIsLoading(true);
                setLoadAttempt((attempt) => attempt + 1);
              }}
            >
              Coba Lagi
            </Button>
          </Alert>
        )}

        {isLoading && armadaList.length === 0 ? (
          <p role="status" className="text-sm text-gray-600 text-center">Memuat posisi armada...</p>
        ) : armadaList.length === 0 ? !fetchError && (
          <div className="text-xs text-gray-500 italic text-center py-6">
            {selectedDate ? 'Tidak ada riwayat perjalanan pada tanggal ini.' : 'Tidak ada armada yang sedang melakukan tugas perjalanan saat ini.'}
          </div>
        ) : (
          <ul className="divide-y divide-primary/15">
            {armadaList.map((a, idx) => {
              const isFollowed = followedId === a.id;
              const color = TRAIL_COLORS[idx % TRAIL_COLORS.length];
              return (
                <li key={a.id}>
                  <button
                    type="button"
                    onClick={() => setFollowedId(isFollowed ? null : a.id)}
                    aria-pressed={isFollowed}
                    className={`w-full min-w-0 min-h-[44px] rounded-lg p-3 text-left transition-colors flex flex-col gap-1.5 focus-visible:outline-2 focus-visible:outline-primary ${
                      isFollowed ? 'bg-primary-light' : 'hover:bg-surface'
                    }`}
                  >
                    <span className="flex w-full items-center justify-between gap-2">
                      <span className="font-mono font-bold text-sm text-gray-900 flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
                        {a.plat_nomor}
                      </span>
                      <span className="text-xs font-semibold text-primary-dark">{isFollowed ? 'Mengikuti' : 'Ikuti'}</span>
                    </span>
                    <span className="text-xs text-gray-600 capitalize">
                      {a.jenis}
                      {a.trail.length > 1 ? ` · ${a.trail.length} titik GPS` : ''}
                    </span>
                    <span className="text-xs text-gray-600">
                      {selectedDate
                        ? `${formatWIBShort(a.mulai_at)} – ${a.selesai_at ? formatWIBShort(a.selesai_at) : 'belum selesai'}`
                        : `Jarak: ${a.distanceM >= 1000 ? `${(a.distanceM / 1000).toFixed(2)} km` : `${Math.round(a.distanceM)} m`}`}
                    </span>
                    <span className="text-xs text-gray-600">
                      {selectedDate
                        ? `Kecepatan rata-rata: ${a.averageSpeedMps === null ? '—' : `${Math.round(a.averageSpeedMps * 3.6)} km/j`} · Elevasi: ${a.elevationM === null ? '—' : `${Math.round(a.elevationM)} m`}`
                        : `Posisi terakhir: ${formatWIBShort(a.direkam_at)}`}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </aside>
    </div>
  );
}
