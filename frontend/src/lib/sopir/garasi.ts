export const GARASI_KOORDINAT = {
  lat: -6.9709325,
  lng: 108.5182266,
  radiusMeter: 200,
} as const;

const EARTH_RADIUS_M = 6_371_008.8;

export function jarakGarasiMeter(lat: number, lng: number): number {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = rad(lat - GARASI_KOORDINAT.lat);
  const dLng = rad(lng - GARASI_KOORDINAT.lng);
  const lat1 = rad(GARASI_KOORDINAT.lat);
  const lat2 = rad(lat);
  const haversine =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(Math.min(1, haversine)));
}

export function cekAreaGarasi(lat: number, lng: number): { diGarasi: boolean; jarakM: number } {
  const jarakM = Math.round(jarakGarasiMeter(lat, lng));
  return { diGarasi: jarakM <= GARASI_KOORDINAT.radiusMeter, jarakM };
}

export function parseKoordinatForm(formData: FormData): { lat: number; lng: number } | null {
  const rawLat = formData.get('lat');
  const rawLng = formData.get('lng');
  if (rawLat === null || rawLng === null || String(rawLat).trim() === '' || String(rawLng).trim() === '') {
    return null;
  }
  const lat = Number(rawLat);
  const lng = Number(rawLng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return null;
  }
  return { lat, lng };
}

export function formatJarakMeter(jarakM: number): string {
  return jarakM >= 1000 ? `${(jarakM / 1000).toFixed(1).replace('.', ',')} km` : `${jarakM} m`;
}

export async function ambilPosisiGps(): Promise<{ lat: number; lng: number }> {
  const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: 8000,
      maximumAge: 0,
    });
  });
  return { lat: pos.coords.latitude, lng: pos.coords.longitude };
}
