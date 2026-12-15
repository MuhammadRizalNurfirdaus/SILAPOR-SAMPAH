'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Card } from '@/components/ui/Card';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { formatWIBShort } from '@/lib/format/date';

interface ArmadaData {
  id: string;
  plat: string;
  jenis: string;
  lat: number;
  lng: number;
  waktu: string;
}

// Koordinat pusat Kabupaten Kuningan
const KUNINGAN_CENTER: [number, number] = [-6.9765, 108.4831];

const emptySubscribe = () => () => {};

// Handler untuk merespons perubahan ukuran layar (RESPONSIVE_SPEC §4.6)
function MapResizeHandler() {
  const map = useMap();

  useEffect(() => {
    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 250);

    const handleResize = () => {
      map.invalidateSize();
    };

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

function FollowArmadaHandler({ target }: { target: ArmadaData | undefined }) {
  const map = useMap();
  const prevIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!target) {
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

export default function ArmadaMapClient() {
  const isMounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const [armadaList, setArmadaList] = useState<ArmadaData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [fetchError, setFetchError] = useState(false);
  const [tileError, setTileError] = useState(false);
  const tileLayer = useRef<L.TileLayer>(null);
  const tileBatchFailed = useRef(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [followedId, setFollowedId] = useState<string | null>(null);
  const autoFollowInitialized = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    let inFlight = false;

    async function loadArmada() {
      if (inFlight) return;
      inFlight = true;
      try {
        const res = await fetch('/api/public/armada', { cache: 'no-store', signal: controller.signal });
        if (!res.ok) throw new Error('Gagal memuat posisi armada');
        const data: ArmadaData[] = await res.json();
        if (!Array.isArray(data)) throw new Error('Data posisi armada tidak valid');
        if (!controller.signal.aborted) {
          setArmadaList(data);
          setFetchError(false);
          if (!autoFollowInitialized.current && data.length > 0) {
            autoFollowInitialized.current = true;
            setFollowedId(data[0].id);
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

    loadArmada();
    // Auto-refresh tiap 5 detik agar pergerakan armada tampil mulus
    const interval = setInterval(loadArmada, 5000);

    return () => {
      controller.abort();
      clearInterval(interval);
    };
  }, [loadAttempt]);

  if (!isMounted) {
    return (
      <div className="w-full min-h-[320px] h-[60dvh] md:h-[65vh] rounded-xl border border-gray-200 bg-gray-50 flex items-center justify-center px-4 text-center text-sm text-gray-500 font-medium">
        Memuat peta pemantauan...
      </div>
    );
  }

  // Buat icon kustom aman di browser
  const truckIcon = L.divIcon({
    className: 'custom-truck-pin',
    html: `
      <div style="background-color: #15803D; color: white; border-radius: 9999px; width: 44px; height: 44px; display: flex; align-items: center; justify-content: center; border: 2px solid white;">
        <svg style="width: 20px; height: 20px;" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 17a2 2 0 11-4 0 2 2 0 014 0zM19 17a2 2 0 11-4 0 2 2 0 014 0z" />
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1m-6-1a1 1 0 001 1h2" />
        </svg>
      </div>
    `,
    iconSize: [44, 44],
    iconAnchor: [22, 22],
    popupAnchor: [0, -24],
  });

  const followedArmada = armadaList.find((a) => a.id === followedId);

  return (
    <div className="flex flex-col lg:flex-row gap-4 sm:gap-6 w-full min-w-0">
      {/* Peta Interaktif Leaflet */}
      <div className="flex-none lg:flex-1 min-w-0 rounded-xl overflow-hidden border border-gray-200 relative h-[60dvh] md:h-[65vh] min-h-[320px] [&_.leaflet-control-zoom_a]:w-11! [&_.leaflet-control-zoom_a]:h-11! [&_.leaflet-control-zoom_a]:leading-[44px]! [&_.leaflet-popup-close-button]:w-11! [&_.leaflet-popup-close-button]:h-11! [&_.leaflet-popup-close-button]:leading-[44px]!">
        {isLoading && (
          <div className="absolute inset-0 bg-white/70 z-[1000] flex items-center justify-center px-4 text-center text-sm font-semibold text-gray-700">
            Memuat data posisi armada...
          </div>
        )}
        {tileError && (
          <div className="absolute bottom-10 inset-x-3 z-[1000] mx-auto w-fit max-w-full flex flex-wrap items-center justify-center gap-2 rounded-lg bg-amber-50 p-2 text-sm text-amber-950 shadow">
            <p role="status">Peta dasar gagal dimuat.</p>
            <Button type="button" variant="outline" size="sm" onClick={() => tileLayer.current?.redraw()}>
              Muat Ulang Peta
            </Button>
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
            ref={tileLayer}
            eventHandlers={{
              loading: () => { tileBatchFailed.current = false; },
              tileerror: () => {
                tileBatchFailed.current = true;
                setTileError(true);
              },
              // Leaflet juga mengirim load jika sebagian ubin gagal.
              load: () => {
                if (!tileBatchFailed.current) setTileError(false);
              },
            }}
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {armadaList.map((a) => (
            <Marker key={a.id} position={[a.lat, a.lng]} icon={truckIcon}>
              <Popup>
                <div className="space-y-1 p-1 pr-7 [overflow-wrap:anywhere]">
                  <div className="font-bold text-sm text-gray-900">{a.plat}</div>
                  <div className="text-sm text-gray-600 capitalize">{a.jenis}</div>
                  <div className="text-xs text-gray-500">
                    Posisi: {formatWIBShort(a.waktu)}
                  </div>
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>

      {/* Panel Daftar Armada di Bawah (<1024) atau di Samping (>=1024) per RESPONSIVE_SPEC §4.6 */}
      <Card padding="none" className="w-full min-w-0 lg:w-80 p-4 sm:p-5 shrink-0 flex flex-col gap-4 lg:max-h-[65vh] lg:overflow-y-auto">
        <div className="border-b border-gray-100 pb-3">
          <h2 className="text-base font-bold text-gray-900">
            Armada Beroperasi ({armadaList.length})
          </h2>
          <p className="text-sm text-gray-600">
            Posisi dalam 10 menit terakhir, diperbarui otomatis.
          </p>
        </div>

        {fetchError && (
          <Alert type={armadaList.length > 0 ? 'warning' : 'error'} title="Pembaruan Posisi Gagal">
            <p>{armadaList.length > 0
              ? 'Gagal memperbarui posisi armada. Peta dan daftar menampilkan data terakhir yang mungkin sudah tidak akurat.'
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
          <div className="text-sm text-gray-600 py-2">
            Saat ini belum ada armada aktif dengan pembaruan sinyal dalam 10 menit terakhir.
          </div>
        ) : (
          <ul className="divide-y divide-gray-200">
            {armadaList.map((a) => {
              const isFollowed = followedId === a.id;
              return (
                <li key={a.id}>
                  <button
                    type="button"
                    onClick={() => setFollowedId(isFollowed ? null : a.id)}
                    aria-pressed={isFollowed}
                    className={`w-full min-w-0 min-h-[44px] p-3 rounded-lg transition-colors flex flex-col gap-1.5 cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                      isFollowed
                        ? 'bg-primary-light'
                        : 'hover:bg-gray-50'
                    }`}
                  >
                    <span className="flex flex-wrap items-center justify-between gap-2 w-full">
                      <span className="min-w-0 font-semibold text-base text-gray-900 [overflow-wrap:anywhere]">
                        {a.plat}
                      </span>
                      <span className="text-sm font-semibold text-primary-dark">
                        {isFollowed ? 'Mengikuti' : 'Ikuti'}
                      </span>
                    </span>
                    <span className="text-sm text-gray-600 capitalize [overflow-wrap:anywhere]">
                      {a.jenis}
                    </span>
                    <span className="text-xs text-gray-500">
                      Posisi: {formatWIBShort(a.waktu)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
