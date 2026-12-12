import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import type { Element } from '../../kabid/test-helpers.mjs';

const { find, hooks, loadTs, text }: typeof import('../../kabid/test-helpers.mjs') = await import(new URL('../../kabid/test-helpers.mts', import.meta.url).href);
const tracking = await import(new URL('../../../lib/sopir/tracking.ts', import.meta.url).href);
const { Alert } = loadTs<{ Alert: (props: unknown) => Element }>(new URL('../../../components/ui/Alert.tsx', import.meta.url));
const flush = () => new Promise<void>(resolve => setImmediate(resolve));
const point = (lng: number, timestampMs: number) => ({ lat: 0, lng, timestampMs, accuracyM: 5, speedMps: 2, altitudeM: 100 });
const position = (lng: number, timestampMs: number, accuracy = 5) => ({
  timestamp: timestampMs,
  coords: { latitude: 0, longitude: lng, accuracy, speed: 2, altitude: 100 },
} as GeolocationPosition);

function setup(t: TestContext, loadHistory: () => Promise<unknown>, send = async () => ({ ok: true })) {
  const h = hooks();
  const sent: unknown[][] = [];
  let now = 100_000;
  let watch: ((position: GeolocationPosition) => void) | undefined;
  const cleared: number[] = [];
  let watches = 0;
  let released = 0;
  const timeouts: (() => void)[] = [];
  const intervals = new Map<number, () => void>();
  t.mock.getter(globalThis, 'navigator', () => ({
    wakeLock: { request: async () => ({ release: async () => { released++; } }) },
    geolocation: {
      getCurrentPosition: () => {},
      watchPosition: (success: (position: GeolocationPosition) => void) => { watch = success; return ++watches; },
      clearWatch: (id: number) => { cleared.push(id); },
    },
  }));
  t.mock.method(Date, 'now', () => now);
  t.mock.method(globalThis, 'setTimeout', (callback: () => void) => { timeouts.push(callback); return timeouts.length; });
  t.mock.method(globalThis, 'clearTimeout', () => {});
  t.mock.method(globalThis, 'setInterval', (callback: () => void) => { const id = intervals.size + 1; intervals.set(id, callback); return id; });
  t.mock.method(globalThis, 'clearInterval', (id: number) => { intervals.delete(id); });
  const component = loadTs<{ PelacakGPS: (props: unknown) => Element }>(new URL('./PelacakGPS.tsx', import.meta.url), {
    react: h.react,
    '../actions': { kirimLokasiAction: async (...args: unknown[]) => { sent.push(args); return send(); } },
    '@/components/ui/Alert': { Alert },
    '@/lib/supabase/client': { createClient: () => ({}) },
    '@/lib/sopir/tracking': tracking,
    '@/lib/sopir/tracking-history': { loadGpsHistory: loadHistory },
  });
  const render = (perjalananId = 'trip-a') => h.render(() => component.PelacakGPS({ perjalananId, armadaId: 'truck-a' }));
  t.after(() => h.dispose());
  return {
    render, sent, cleared, intervals,
    advance: (ms = 5000) => { now += ms; },
    async fix(lng: number, timestampMs: number, accuracy = 5) { assert.ok(watch, 'Riwayat selesai dibaca sebelum GPS dimulai'); watch(position(lng, timestampMs, accuracy)); await flush(); },
    async tick() { timeouts.splice(0).forEach(callback => callback()); intervals.forEach(callback => callback()); await flush(); },
    get watches() { return watches; },
    get released() { return released; },
    dispose: () => h.dispose(),
  };
}

test('tracker memulihkan metrik sebelum menyalakan GPS dan menjaga acuan filter setelah reload', async (t) => {
  let resolveHistory!: (value: unknown) => void;
  const s = setup(t, () => new Promise(resolve => { resolveHistory = resolve; }));
  s.render();
  await s.tick();
  assert.equal(s.watches, 0, 'Jangan kirim titik tanpa acuan titik tersimpan');
  assert.equal(typeof resolveHistory, 'function');
  resolveHistory({ data: [point(0, 1000), point(0.001, 11_000)], error: null });
  await flush();
  assert.match(text(s.render()), /111 m/);
  assert.equal(s.watches, 1);
  await s.fix(0.001, 11_000);
  await s.fix(0.1, 16_000);
  assert.equal(s.sent.length, 0, 'Titik duplikat dan lompatan GPS setelah reload ditolak');
  await s.fix(0.002, 21_000);
  assert.equal(s.sent.length, 1);
  assert.deepEqual(s.sent[0], ['trip-a', 'truck-a', 0, 0.002, 5, 2, 100, 21_000]);
  assert.match(text(s.render()), /222 m/);
});

test('render ulang layout dengan perjalanan sama mempertahankan watcher dan metrik, selesai membersihkannya', async (t) => {
  const s = setup(t, async () => ({ data: [point(0, 1000), point(0.001, 11_000)], error: null }));
  s.render();
  await flush();
  await s.tick();
  for (const route of ['/sopir', '/sopir/perjalanan/bukti', '/sopir/perjalanan/akhiri']) {
    assert.match(text(s.render()), /111 m/, `Metrik tetap tersedia di ${route}`);
    assert.equal(s.watches, 1);
    assert.equal(s.cleared.length, 0);
  }
  s.dispose();
  assert.deepEqual(s.cleared, [1]);
  assert.equal(s.intervals.size, 0);
  assert.equal(s.released, 1);
});

test('gagal membaca riwayat GPS menampilkan kegagalan dan dapat pulih pada percobaan berikutnya', async (t) => {
  let attempts = 0;
  const s = setup(t, async () => ++attempts === 1
    ? { data: null, error: { message: 'permission denied' } }
    : { data: [point(0, 1000), point(0.001, 11_000)], error: null });
  s.render();
  await flush();
  const tree = s.render();
  const banner = find(tree, node => node.type === Alert);
  assert.ok(banner);
  assert.match(text(Alert(banner.props)), /riwayat[\s\S]*koneksi[\s\S]*coba lagi/i);
  assert.doesNotMatch(text(tree), /0 m|permission denied/);
  assert.equal(s.watches, 0);
  await s.tick();
  assert.equal(s.watches, 1);
  assert.match(text(s.render()), /111 m/);
});

test('pengiriman gagal tidak menambah metrik atau mengganti acuan GPS terakhir', async (t) => {
  const s = setup(t, async () => ({ data: [point(0, 1000), point(0.001, 11_000)], error: null }), async () => ({ ok: false }));
  s.render();
  await flush();
  await s.tick();
  await s.fix(0.002, 21_000);
  assert.equal(s.sent.length, 1);
  assert.match(text(s.render()), /111 m/);
  s.advance();
  await s.fix(0.002, 21_000);
  assert.equal(s.sent.length, 2, 'Titik gagal disimpan masih dapat dikirim ulang');
});
