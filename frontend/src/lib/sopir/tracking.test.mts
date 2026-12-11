import assert from 'node:assert/strict';
import test from 'node:test';

const tracking = await import(new URL('./tracking.ts', import.meta.url).href).catch(
  () => ({} as typeof import('./tracking.ts')),
);
const validation = await import(new URL('../validation/gps.ts', import.meta.url).href).catch(
  () => ({} as typeof import('../validation/gps.ts')),
);

function point(
  lat: number,
  lng: number,
  timestampMs: number,
  overrides: Record<string, unknown> = {},
) {
  return {
    lat,
    lng,
    accuracyM: 10,
    speedMps: null,
    altitudeM: null,
    timestampMs,
    ...overrides,
  };
}

test('GPS accepts 35m accuracy and rejects less accurate fixes', () => {
  assert.equal(typeof tracking.isUsableGpsPoint, 'function');
  const previous = point(0, 0, 1_000);
  assert.equal(tracking.isUsableGpsPoint!(point(0, 0.0001, 2_000, { accuracyM: 35 }), previous), true);
  assert.equal(tracking.isUsableGpsPoint!(point(0, 0.0001, 2_000, { accuracyM: 35.1 }), previous), false);
});

test('GPS rejects derived jumps above 130km/h', () => {
  assert.equal(typeof tracking.isUsableGpsPoint, 'function');
  assert.equal(tracking.isUsableGpsPoint!(point(0, 0.0004, 2_000), point(0, 0, 1_000)), false);
});

test('duplicate timestamps do not produce an accepted point or movement speed', () => {
  assert.equal(typeof tracking.isUsableGpsPoint, 'function');
  assert.equal(typeof tracking.summarizeGpsTrack, 'function');
  const first = point(0, 0, 1_000);
  assert.equal(tracking.isUsableGpsPoint!(point(0, 0.001, 1_000), first), false);
  const summary = tracking.summarizeGpsTrack!([first, point(0, 0.001, 1_000)]);
  assert.equal(summary.distanceM, 0);
  assert.equal(summary.currentSpeedMps, null);
});

test('GPS distance is calculated from accepted coordinates', () => {
  assert.equal(typeof tracking.summarizeGpsTrack, 'function');
  const summary = tracking.summarizeGpsTrack!([point(0, 0, 1_000), point(0, 0.001, 11_000)]);
  assert.ok(summary.distanceM > 110 && summary.distanceM < 112);
});

test('GPS metrics omit the full segment payload', () => {
  assert.equal(typeof tracking.summarizeGpsMetrics, 'function');
  const metrics = tracking.summarizeGpsMetrics!([point(0, 0, 1_000), point(0, 0.001, 11_000)]);
  assert.ok(metrics.distanceM > 110 && metrics.distanceM < 112);
  assert.equal(Object.hasOwn(metrics, 'segments'), false);
});

test('missing sensor speed is derived and unavailable elevation stays null', () => {
  assert.equal(typeof tracking.summarizeGpsTrack, 'function');
  const summary = tracking.summarizeGpsTrack!([point(0, 0, 1_000), point(0, 0.0001, 11_000)]);
  assert.ok(summary.currentSpeedMps > 1 && summary.currentSpeedMps < 1.2);
  assert.equal(summary.elevationM, null);
});

test('a gap longer than 60 seconds breaks the line and is excluded from distance', () => {
  assert.equal(typeof tracking.summarizeGpsTrack, 'function');
  const summary = tracking.summarizeGpsTrack!([point(0, 0, 1_000), point(0, 0.001, 62_000)]);
  assert.equal(summary.segments.length, 2);
  assert.equal(summary.distanceM, 0);
});

test('historical GPS spikes are skipped without changing the stored points', () => {
  assert.equal(typeof tracking.summarizeGpsTrack, 'function');
  const summary = tracking.summarizeGpsTrack!([
    point(0, 0, 1_000),
    point(0, 0.0001, 11_000),
    point(0, 0.1, 21_000),
    point(0, 0.0002, 31_000),
  ]);
  assert.equal(summary.segments.length, 1);
  assert.equal(summary.segments[0].length, 3);
  assert.ok(summary.distanceM > 20 && summary.distanceM < 25);
});

test('GPS server schema accepts nullable sensors and rejects out-of-range metadata', () => {
  assert.equal(typeof validation.gpsLocationSchema?.safeParse, 'function');
  const valid = { lat: -6.9, lng: 108.4, accuracyM: 35, speedMps: null, altitudeM: null, timestampMs: 1_000 };
  assert.equal(validation.gpsLocationSchema!.safeParse(valid).success, true);
  assert.equal(validation.gpsLocationSchema!.safeParse({ ...valid, accuracyM: 36 }).success, false);
  assert.equal(validation.gpsLocationSchema!.safeParse({ ...valid, lng: 181 }).success, false);
  assert.equal(validation.gpsLocationSchema!.safeParse({ ...valid, speedMps: 37 }).success, false);
  assert.equal(validation.gpsLocationSchema!.safeParse({ ...valid, timestampMs: 1_000.25 }).success, true);
});

test('stationary GPS jitter within uncertainty does not accumulate distance or speed', () => {
  const points = Array.from({ length: 721 }, (_, index) =>
    point(0, index % 2 ? 0.00009 : 0, 1_000 + index * 5_000, { accuracyM: 15, speedMps: 0 })
  );
  const summary = tracking.summarizeGpsTrack!(points);
  assert.equal(summary.distanceM, 0);
  assert.equal(summary.currentSpeedMps, 0);
  const identical = tracking.summarizeGpsTrack!([point(0, 0, 1_000), point(0, 0, 6_000)]);
  assert.equal(identical.distanceM, 0);
  assert.equal(identical.currentSpeedMps, 0);
});

test('slow movement eventually exceeds GPS uncertainty and remains measurable', () => {
  const summary = tracking.summarizeGpsTrack!([
    point(0, 0, 1_000), point(0, 0.00005, 6_000), point(0, 0.0001, 11_000),
    point(0, 0.0002, 21_000), point(0, 0.0004, 41_000),
  ]);
  assert.ok(summary.distanceM > 40 && summary.distanceM < 45);
});

test('rejected duplicate or jump cannot overwrite the accepted elevation', () => {
  const summary = tracking.summarizeGpsTrack!([
    point(0, 0, 1_000, { altitudeM: 101 }),
    point(0, 0.1, 1_000, { altitudeM: 998 }),
    point(0, 0.1, 6_000, { altitudeM: 999 }),
  ]);
  assert.equal(summary.elevationM, 101);
});

test('route history keeps each same-armada trip and its points separate', () => {
  assert.equal(typeof tracking.groupTrailByTrip, 'function');
  const trips = [
    { id: 'trip-a', armada_id: 'truck-a', plat_nomor: 'E 100 A', jenis: 'Arm Roll', mulai_at: '2026-12-11T01:00:00Z', selesai_at: null },
    { id: 'trip-b', armada_id: 'truck-a', plat_nomor: 'E 100 A', jenis: 'Arm Roll', mulai_at: '2026-12-11T04:00:00Z', selesai_at: null },
  ];
  const points = [
    { id: 2, perjalanan_id: 'trip-b', direkam_at: '2026-12-11T04:00:10Z', lat: 2, lng: 2, accuracyM: 10, speedMps: null, altitudeM: null, timestampMs: 1_000 },
    { id: 1, perjalanan_id: 'trip-a', direkam_at: '2026-12-11T01:00:10Z', lat: 1, lng: 1, accuracyM: 10, speedMps: null, altitudeM: null, timestampMs: 1_000 },
    { id: 3, perjalanan_id: 'trip-a', direkam_at: '2026-12-11T01:00:20Z', lat: 1.1, lng: 1.1, accuracyM: 10, speedMps: null, altitudeM: null, timestampMs: 2_000 },
  ];
  const routes = tracking.groupTrailByTrip!(trips, points);
  assert.deepEqual(routes.map((route: { id: string }) => route.id), ['trip-a', 'trip-b']);
  assert.deepEqual(routes.map((route: { trail: { id: number }[] }) => route.trail.map((point) => point.id)), [[1, 3], [2]]);
});
