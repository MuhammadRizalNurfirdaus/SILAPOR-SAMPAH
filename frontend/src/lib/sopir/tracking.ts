export interface GpsPoint {
  lat: number;
  lng: number;
  accuracyM: number | null;
  speedMps: number | null;
  altitudeM: number | null;
  timestampMs: number;
}

export interface GpsTrackSummary {
  distanceM: number;
  currentSpeedMps: number | null;
  averageSpeedMps: number | null;
  elevationM: number | null;
  segments: GpsPoint[][];
}

export type GpsTrackMetrics = Pick<
  GpsTrackSummary,
  'distanceM' | 'currentSpeedMps' | 'averageSpeedMps' | 'elevationM'
>;

export interface GpsTrip {
  id: string;
  armada_id: string;
  plat_nomor: string;
  jenis: string;
  mulai_at: string;
  selesai_at: string | null;
}

export interface StoredGpsPoint extends GpsPoint {
  id: number;
  perjalanan_id: string;
  direkam_at: string;
}

export function groupTrailByTrip(trips: GpsTrip[], points: StoredGpsPoint[]) {
  const pointsByTrip = new Map(trips.map((trip) => [trip.id, [] as StoredGpsPoint[]]));
  for (const point of points) pointsByTrip.get(point.perjalanan_id)?.push(point);

  return trips.map((trip) => ({
    ...trip,
    trail: (pointsByTrip.get(trip.id) ?? []).slice().sort((a, b) =>
      a.direkam_at.localeCompare(b.direkam_at) || a.id - b.id,
    ),
  }));
}

const EARTH_RADIUS_M = 6_371_008.8;
const MAX_SPEED_MPS = 130 / 3.6;
const MAX_GAP_MS = 60_000;

function jarakMeter(a: GpsPoint, b: GpsPoint) {
  const rad = (degree: number) => (degree * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const lat1 = rad(a.lat);
  const lat2 = rad(b.lat);
  const haversine =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(Math.min(1, haversine)));
}

function speedAntartitik(a: GpsPoint, b: GpsPoint) {
  const seconds = (b.timestampMs - a.timestampMs) / 1000;
  return seconds > 0 ? jarakMeter(a, b) / seconds : null;
}

export function isUsableGpsPoint(point: GpsPoint, previous: GpsPoint | null): boolean {
  if (
    !Number.isFinite(point.lat) || point.lat < -90 || point.lat > 90 ||
    !Number.isFinite(point.lng) || point.lng < -180 || point.lng > 180 ||
    point.accuracyM === null || !Number.isFinite(point.accuracyM) || point.accuracyM < 0 || point.accuracyM > 35 ||
    !Number.isFinite(point.timestampMs) ||
    (point.speedMps !== null && (!Number.isFinite(point.speedMps) || point.speedMps < 0 || point.speedMps > MAX_SPEED_MPS)) ||
    (point.altitudeM !== null && !Number.isFinite(point.altitudeM))
  ) {
    return false;
  }

  if (!previous) return true;
  const elapsed = point.timestampMs - previous.timestampMs;
  if (elapsed <= 0) return false;
  return elapsed > MAX_GAP_MS || (speedAntartitik(previous, point) ?? 0) <= MAX_SPEED_MPS;
}

export function summarizeGpsTrack(points: GpsPoint[]): GpsTrackSummary {
  const segments: GpsPoint[][] = [];
  let movingDistanceM = 0;
  let movingTimeSeconds = 0;
  let latestSpeed: number | null = null;
  let elevationM: number | null = null;

  for (const point of points) {
    if (point.accuracyM !== null && point.accuracyM > 35) {
      latestSpeed = null;
      continue;
    }
    if (point.altitudeM !== null && Number.isFinite(point.altitudeM)) elevationM = point.altitudeM;
    const currentSegment = segments.at(-1);
    const previous = currentSegment?.at(-1);

    if (!previous) {
      segments.push([point]);
      latestSpeed = Number.isFinite(point.speedMps) && point.speedMps !== null && point.speedMps <= MAX_SPEED_MPS
        ? point.speedMps
        : null;
      continue;
    }

    const elapsedMs = point.timestampMs - previous.timestampMs;
    const derivedSpeed = speedAntartitik(previous, point);
    if (elapsedMs <= 0 || derivedSpeed === null) continue;
    if (elapsedMs > MAX_GAP_MS) {
      segments.push([point]);
      latestSpeed = Number.isFinite(point.speedMps) && point.speedMps !== null && point.speedMps <= MAX_SPEED_MPS
        ? point.speedMps
        : null;
      continue;
    }
    if (derivedSpeed > MAX_SPEED_MPS) {
      latestSpeed = null;
      continue;
    }

    const distance = jarakMeter(previous, point);
    movingDistanceM += distance;
    movingTimeSeconds += elapsedMs / 1000;
    currentSegment!.push(point);
    latestSpeed = Number.isFinite(point.speedMps) && point.speedMps !== null && point.speedMps <= MAX_SPEED_MPS
      ? point.speedMps
      : derivedSpeed;
  }

  return {
    distanceM: movingDistanceM,
    currentSpeedMps: latestSpeed,
    averageSpeedMps: movingTimeSeconds > 0 ? movingDistanceM / movingTimeSeconds : null,
    elevationM,
    segments,
  };
}

export function summarizeGpsMetrics(points: GpsPoint[]): GpsTrackMetrics {
  const summary = summarizeGpsTrack(points);
  return {
    distanceM: summary.distanceM,
    currentSpeedMps: summary.currentSpeedMps,
    averageSpeedMps: summary.averageSpeedMps,
    elevationM: summary.elevationM,
  };
}
