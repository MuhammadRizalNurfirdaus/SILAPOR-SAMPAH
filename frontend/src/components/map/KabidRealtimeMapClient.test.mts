import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import type { Element } from '../../app/kabid/test-helpers.mjs';

const { find, hooks, loadTs, text }: typeof import('../../app/kabid/test-helpers.mjs') = await import(new URL('../../app/kabid/test-helpers.mts', import.meta.url).href);

const tracking = await import(new URL('../../lib/sopir/tracking.ts', import.meta.url).href);
const date = await import(new URL('../../lib/format/date.ts', import.meta.url).href);
const { Alert } = loadTs<{ Alert: (props: unknown) => Element }>(new URL('../ui/Alert.tsx', import.meta.url));
const truck = (id = 'truck-a') => ({
  id, perjalanan_id: `trip-${id}`, armada_id: id, plat_nomor: id, jenis: 'Arm Roll',
  mulai_at: '2026-12-11T00:00:00Z', selesai_at: null, lat: -6.9, lng: 108.4,
  direkam_at: '2026-12-11T00:00:10Z', distanceM: 11, currentSpeedMps: 2,
  averageSpeedMps: 1, elevationM: 600,
  trail: [{ id: 1, perjalanan_id: `trip-${id}`, lat: -6.9, lng: 108.4,
    direkam_at: '2026-12-11T00:00:10Z', timestampMs: Date.parse('2026-12-11T00:00:10Z'),
    accuracyM: 10, speedMps: 2, altitudeM: 600 }],
});
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { 'Content-Type': 'application/json' },
});
const settle = () => new Promise<void>(resolve => setImmediate(resolve));
const realtimeB = { new: {
  id: 2, perjalanan_id: 'trip-truck-a', armada_id: 'truck-a',
  lat: -6.9001, lng: 108.4001, direkam_at: '2026-12-11T00:00:20Z',
  accuracy_m: 10, speed_mps: 2, altitude_m: 610,
} };

function setup(t: TestContext, fetcher: (url: string, init?: RequestInit) => Promise<Response>) {
  const h = hooks();
  let poll = () => {};
  let realtime: (payload: unknown) => void = () => {};
  const requests: string[] = [];
  t.mock.method(globalThis, 'fetch', async (url: string, init?: RequestInit) => {
    requests.push(url);
    return fetcher(url, init);
  });
  t.mock.method(globalThis, 'setInterval', (callback: () => void) => { poll = callback; return 1; });
  t.mock.method(globalThis, 'clearInterval', () => {});
  const channel = {
    on: (_kind: unknown, _filter: unknown, callback: (payload: unknown) => void) => { realtime = callback; return channel; },
    subscribe: (callback: (status: string) => void) => { callback('SUBSCRIBED'); return channel; },
  };
  const component = loadTs<{ default: () => Element }>(new URL('./KabidRealtimeMapClient.tsx', import.meta.url), {
    react: h.react,
    'react-leaflet': {
      MapContainer: 'test-map', TileLayer: 'test-tiles', Marker: 'test-marker', Popup: 'test-popup',
      Polyline: 'test-line', CircleMarker: 'test-circle', useMap: () => ({}),
    },
    leaflet: { default: { divIcon: () => ({}) } },
    'leaflet/dist/leaflet.css': {},
    '@/lib/supabase/client': { createClient: () => ({ channel: () => channel, removeChannel() {} }) },
    '@/components/ui/Alert': { Alert },
    '@/components/ui/Card': { Card: 'section' },
    '@/components/ui/Button': { Button: 'button' },
    '@/components/ui/Badge': { Badge: 'span' },
    '@/lib/format/date': date,
    '@/lib/sopir/tracking': tracking,
  });
  t.after(() => h.dispose());
  const render = () => h.render(component.default);
  const selectDate = (value: string) => {
    (find(render(), node => node.type === 'input')!.props!.onChange as (e: unknown) => void)({ target: { value } });
    return render();
  };
  return { render, requests, selectDate, poll: () => poll(), realtime: (payload: unknown) => realtime(payload) };
}

function alertText(tree: Element) {
  const banner = find(tree, node => node.type === Alert);
  assert.ok(banner, 'Kegagalan posisi harus terlihat');
  const visible = Alert(banner.props);
  assert.equal(visible.props?.role, 'alert');
  return text(visible);
}

test('gagal HTTP awal menampilkan alert dan retry memuat posisi, tanpa pesan kosong palsu', async (t) => {
  let failed = true;
  const s = setup(t, async () => failed ? json([], 500) : json([truck()]));
  s.render();
  await settle();
  let tree = s.render();
  assert.match(alertText(tree), /koneksi.*coba lagi/i);
  assert.doesNotMatch(text(tree), /Tidak ada armada/);
  const retry = find(tree, node => node.type === 'button' && text(node) === 'Coba Lagi');
  assert.ok(retry);
  failed = false;
  (retry.props!.onClick as () => void)();
  s.render();
  await settle();
  tree = s.render();
  assert.equal(s.requests.length, 2);
  assert.equal(find(tree, node => node.type === Alert), undefined);
  assert.match(text(tree), /truck-a/);
  assert.deepEqual(find(tree, node => node.type === 'test-marker')?.props?.position, [-6.9, 108.4]);
});

test('pembaruan gagal mempertahankan posisi terakhir dengan peringatan', async (t) => {
  let failed = false;
  const s = setup(t, async () => failed ? json([], 500) : json([truck()]));
  s.render();
  await settle();
  failed = true;
  s.poll();
  await settle();
  const tree = s.render();
  assert.match(alertText(tree), /posisi terakhir|data terakhir/i);
  assert.deepEqual(find(tree, node => node.type === 'test-marker')?.props?.position, [-6.9, 108.4]);
  assert.match(text(tree), /truck-a/);
  assert.doesNotMatch(text(tree), /Realtime Terhubung/);
});

for (const failure of ['network', 'malformed']) {
  test(`kegagalan ${failure} tidak menyamar sebagai daftar kosong`, async (t) => {
    const s = setup(t, async () => {
      if (failure === 'network') throw new TypeError('Failed to fetch');
      return json({ error: 'bukan posisi' });
    });
    s.render();
    await settle();
    const tree = s.render();
    assert.match(alertText(tree), /Gagal memuat/);
    assert.doesNotMatch(text(tree), /Tidak ada armada/);
  });
}

test('mengubah tanggal membersihkan posisi filter lama dan menolak JSON lama yang baru selesai', async (t) => {
  let finishOld: (value: unknown) => void = () => {};
  const oldJson = new Promise(resolve => { finishOld = resolve; });
  let oldSignal: AbortSignal | null | undefined;
  const s = setup(t, async (url, init) => {
    if (!url.includes('?')) {
      oldSignal = init?.signal;
      const response = json([]);
      response.json = () => oldJson;
      return response;
    }
    return json([truck('history-new')]);
  });
  s.render();
  await settle();
  s.selectDate('2026-12-11');
  await settle();
  finishOld([truck('live-old')]);
  await settle();
  const tree = s.render();
  assert.match(text(tree), /history-new/);
  assert.doesNotMatch(text(tree), /live-old/);
  assert.equal(oldSignal?.aborted, true);
  assert.equal(s.requests[1], '/api/kabid/armada-posisi?tanggal=2026-12-11');
});

test('kegagalan filter baru tidak menampilkan posisi live sebagai riwayat', async (t) => {
  const s = setup(t, async url => url.includes('?') ? json([], 500) : json([truck('live-old')]));
  s.render();
  await settle();
  assert.match(text(s.render()), /live-old/);
  s.selectDate('2026-12-11');
  await settle();
  s.realtime({ new: { armada_id: 'live-old', perjalanan_id: 'trip-live-old', lat: -6.8, lng: 108.5 } });
  const tree = s.render();
  assert.match(alertText(tree), /Gagal memuat/);
  assert.doesNotMatch(text(tree), /live-old|Tidak ada riwayat/);
  assert.equal(find(tree, node => node.type === 'test-marker'), undefined);
});

for (const emptyPosition of [false, true]) {
  test(`snapshot live terlambat${emptyPosition ? ' tanpa posisi' : ''} tidak mengganti titik dan lintasan Realtime yang lebih baru`, async (t) => {
    let finishSnapshot: (value: unknown) => void = () => {};
    const delayedJson = new Promise(resolve => { finishSnapshot = resolve; });
    let calls = 0;
    const s = setup(t, async () => {
      if (++calls === 1) return json([truck()]);
      const response = json([]);
      response.json = () => delayedJson;
      return response;
    });
    s.render();
    await settle();
    s.poll();
    await settle();
    s.realtime(realtimeB);
    assert.deepEqual(find(s.render(), node => node.type === 'test-marker')?.props?.position, [-6.9001, 108.4001]);
    finishSnapshot([emptyPosition ? { ...truck(), lat: null, lng: null, direkam_at: null, trail: [] } : truck()]);
    await settle();
    const tree = s.render();
    assert.deepEqual(find(tree, node => node.type === 'test-marker')?.props?.position, [-6.9001, 108.4001]);
    assert.deepEqual(find(tree, node => node.type === 'test-line')?.props?.positions, [[-6.9, 108.4], [-6.9001, 108.4001]]);
    assert.match(text(tree), /2 titik GPS/);
    assert.equal(find(tree, node => node.type === Alert), undefined);
  });
}

test('snapshot live yang lebih baru menggantikan posisi dan lintasan Realtime lama', async (t) => {
  const initial = truck();
  const pointB = { ...initial.trail[0], id: 2, lat: -6.9001, lng: 108.4001,
    direkam_at: '2026-12-11T00:00:20Z', timestampMs: Date.parse('2026-12-11T00:00:20Z') };
  const pointC = { ...pointB, id: 3, lat: -6.9002, lng: 108.4002,
    direkam_at: '2026-12-11T00:00:30Z', timestampMs: Date.parse('2026-12-11T00:00:30Z') };
  let snapshot = initial;
  const s = setup(t, async () => json([snapshot]));
  s.render();
  await settle();
  s.realtime(realtimeB);
  snapshot = { ...initial, lat: pointC.lat, lng: pointC.lng, direkam_at: pointC.direkam_at,
    trail: [...initial.trail, pointB, pointC] };
  s.poll();
  await settle();
  const tree = s.render();
  assert.deepEqual(find(tree, node => node.type === 'test-marker')?.props?.position, [-6.9002, 108.4002]);
  assert.deepEqual(find(tree, node => node.type === 'test-line')?.props?.positions,
    [[-6.9, 108.4], [-6.9001, 108.4001], [-6.9002, 108.4002]]);
  assert.match(text(tree), /3 titik GPS/);
});

for (const replacementTrip of [false, true]) {
  test(`snapshot tetap menentukan perjalanan aktif saat perjalanan lama ${replacementTrip ? 'diganti pada armada sama' : 'selesai'}`, async (t) => {
    let calls = 0;
    const nextTrip = { ...truck(), perjalanan_id: 'trip-next',
      trail: [{ ...truck().trail[0], perjalanan_id: 'trip-next' }] };
    const s = setup(t, async () => json(++calls === 1 ? [truck()] : replacementTrip ? [nextTrip] : []));
    s.render();
    await settle();
    s.realtime(realtimeB);
    s.poll();
    await settle();
    const tree = s.render();
    if (replacementTrip) {
      assert.deepEqual(find(tree, node => node.type === 'test-marker')?.props?.position, [-6.9, 108.4]);
      assert.equal(find(tree, node => node.type === 'test-line'), undefined);
      assert.doesNotMatch(text(tree), /2 titik GPS/);
    } else {
      assert.equal(find(tree, node => node.type === 'test-marker'), undefined);
      assert.match(text(tree), /Tidak ada armada/);
    }
  });
}

test('riwayat memakai snapshot tanggal terpilih tanpa mencampurkan posisi live yang lebih baru', async (t) => {
  const s = setup(t, async () => json([truck()]));
  s.render();
  await settle();
  s.realtime(realtimeB);
  s.selectDate('2026-12-11');
  await settle();
  s.realtime(realtimeB);
  const tree = s.render();
  assert.equal(find(tree, node => node.type === 'test-marker'), undefined);
  assert.deepEqual(find(tree, node => node.type === 'test-circle')?.props?.center, [-6.9, 108.4]);
  assert.equal(find(tree, node => node.type === 'test-line'), undefined);
  assert.doesNotMatch(text(tree), /2 titik GPS/);
  assert.match(text(tree), /Mode Riwayat/);
});
