import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import ts from 'typescript';
import { createClient } from '@supabase/supabase-js';

const require = createRequire(import.meta.url);
const tracking = await import(new URL('../../../../lib/sopir/tracking.ts', import.meta.url).href);
const validation = await import(new URL('../../../../lib/validation/gps.ts', import.meta.url).href);
const date = await import(new URL('../../../../lib/format/date.ts', import.meta.url).href);
const trip = { id: 'trip-a', armada_id: 'truck-a', mulai_at: '2026-12-11T00:00:00Z', selesai_at: null,
  armada: { plat_nomor: 'E 100 A', jenis: 'Arm Roll' } };

function setup(legacy: boolean, denied = false, previous: { lat: number; lng: number; direkam_at: string } | null = null) {
  const writes: Record<string, unknown>[] = [];
  const stored: Record<string, unknown>[] = [];
  const roles: string[][] = [];
  const requests: URL[] = [];
  const client = createClient('https://supabase.example.test', 'test-key', {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: async (url, init) => {
      const parsed = new URL(String(url));
      requests.push(parsed);
      const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), {
        status, headers: { 'Content-Type': 'application/json' },
      });
      if (parsed.pathname === '/rest/v1/perjalanan') return json([trip]);
      if (parsed.pathname === '/rest/v1/rpc/posisi_armada_terbaru') return json([{
        armada_id: trip.armada_id, plat_nomor: 'E 100 A', jenis: 'Arm Roll',
        lat: 0, lng: 0.0001, direkam_at: '2026-12-11T00:00:10Z',
      }]);
      if (parsed.pathname !== '/rest/v1/lokasi_armada') throw Error(`Permintaan tidak diharapkan: ${parsed.pathname}`);
      if (init?.method === 'POST') {
        const body = JSON.parse(String(init.body)) as Record<string, unknown>;
        writes.push(body);
        if (legacy && Object.hasOwn(body, 'accuracy_m')) return json({
          code: 'PGRST204', message: "Could not find the 'accuracy_m' column of 'lokasi_armada' in the schema cache",
          details: null, hint: null,
        }, 400);
        stored.push(body);
        return new Response(null, { status: 201 });
      }
      if (parsed.searchParams.get('select') === 'lat,lng,direkam_at' && parsed.searchParams.get('limit') === '1') {
        assert.equal(parsed.searchParams.get('perjalanan_id'), 'eq.trip-a');
        return json(new Headers(init?.headers).get('Accept')?.includes('vnd.pgrst.object') ? previous : previous ? [previous] : []);
      }
      if (legacy && parsed.searchParams.get('select')?.includes('accuracy_m')) return json({
        code: '42703', message: 'column lokasi_armada.accuracy_m does not exist', details: null, hint: null,
      }, 400);
      const point = (id: number, lng: number, time: string) => ({
        id, perjalanan_id: trip.id, armada_id: trip.armada_id, lat: 0, lng, direkam_at: time,
        ...(!legacy ? { accuracy_m: 10, speed_mps: 2, altitude_m: 600 } : {}),
      });
      return json([point(1, 0, '2026-12-11T00:00:00Z'), point(2, 0.0001, '2026-12-11T00:00:10Z')]);
    } },
  });
  const dependencies: Record<string, unknown> = {
    'next/navigation': { redirect: () => { throw Error('Redirect tidak diharapkan'); } },
    'next/cache': {},
    '@/lib/auth/guard': { requireRole: async (allowed: string[]) => {
      roles.push(allowed);
      if (denied) throw Error('Akses ditolak');
      return { user: { id: 'driver-a' } };
    } },
    '@/lib/supabase/server': { createClient: async () => client },
    '@/lib/sopir/tracking': tracking,
    '@/lib/validation/gps': validation,
    '@/lib/storage/idrive': {},
    '@/lib/image-check': {},
    '@/lib/format/date': date,
    '@/lib/sopir/bukti': {},
    '@/lib/sopir/jadwal': {},
    '@/lib/sopir/garasi': {},
    '@/lib/jadwal': {},
  };
  function load(url: URL) {
    const compiled = ts.transpileModule(readFileSync(url, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
    }).outputText;
    const loaded = { exports: {} as Record<string, (...args: unknown[]) => Promise<unknown>> };
    new Function('require', 'module', 'exports', compiled)(
      (id: string) => dependencies[id] ?? require(id), loaded, loaded.exports,
    );
    return loaded.exports;
  }
  return { load, writes, stored, roles, requests };
}

test('tanggal kalender mustahil, salah format, kosong, dan berulang ditolak sebelum kueri posisi', async () => {
  const s = setup(false);
  const route = s.load(new URL('./route.ts', import.meta.url));
  for (const query of [
    '?tanggal=2026-02-30', '?tanggal=2026-02-29', '?tanggal=2026-13-01',
    '?tanggal=abc', '?tanggal=', '?tanggal=2026-1-1',
    '?tanggal=2026-12-11&tanggal=2026-12-12',
    '?tanggal=2026-12-11&tanggal=2026-12-11',
  ]) {
    const response = await route.GET({ nextUrl: new URL(`http://localhost/api/kabid/armada-posisi${query}`) }) as Response;
    assert.equal(response.status, 400, query);
    assert.match((await response.json()).error, /tanggal.*valid/i);
  }
  assert.equal(s.requests.length, 0);
});

test('tanggal kabisat valid memakai satu hari WIB dan tanpa tanggal tetap mode live', async () => {
  const s = setup(false);
  const route = s.load(new URL('./route.ts', import.meta.url));
  const history = await route.GET({ nextUrl: new URL('http://localhost/api/kabid/armada-posisi?tanggal=2028-02-29') }) as Response;
  assert.equal(history.status, 200);
  assert.equal(s.requests[0].searchParams.get('mulai_at'), 'gte.2028-02-28T17:00:00.000Z');
  assert.deepEqual(s.requests[0].searchParams.getAll('mulai_at'), ['gte.2028-02-28T17:00:00.000Z', 'lt.2028-02-29T17:00:00.000Z']);
  const live = await route.GET({ nextUrl: new URL('http://localhost/api/kabid/armada-posisi') }) as Response;
  assert.equal(live.status, 200);
  assert.equal((await live.json())[0].perjalanan_id, trip.id);
});

test('guard peran tetap memblokir akses posisi sebelum kueri', async () => {
  const s = setup(false, true);
  const route = s.load(new URL('./route.ts', import.meta.url));
  await assert.rejects(route.GET({ nextUrl: new URL('http://localhost/api/kabid/armada-posisi') }), /Akses ditolak/);
  assert.equal(s.requests.length, 0);
});

for (const legacy of [true, false]) {
  test(`riwayat GPS dapat dibaca pada skema ${legacy ? 'lama' : 'metadata'}`, async () => {
    const s = setup(legacy);
    const route = s.load(new URL('./route.ts', import.meta.url));
    const res = await route.GET({ nextUrl: new URL('http://localhost/api/kabid/armada-posisi?tanggal=2026-12-11') }) as Response;
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data[0].trail.length, 2);
    assert.ok(data[0].distanceM > 11 && data[0].distanceM < 12);
    assert.equal(data[0].elevationM, legacy ? null : 600);
    assert.equal(data[0].trail[0].accuracyM, legacy ? null : 10);
    assert.deepEqual(s.roles, [['kabid', 'admin']]);
  });

  test(`pencatatan GPS menyimpan satu titik pada skema ${legacy ? 'lama' : 'metadata'}`, async () => {
    const s = setup(legacy);
    const actions = s.load(new URL('../../../sopir/actions.ts', import.meta.url));
    const result = await actions.kirimLokasiAction('trip-a', 'truck-a', -6.9, 108.4, 10, null, null);
    assert.deepEqual(result, { ok: true });
    assert.equal(s.stored.length, 1);
    assert.equal(s.stored[0].lat, -6.9);
    assert.equal(s.stored[0].perjalanan_id, 'trip-a');
    assert.equal(Object.hasOwn(s.stored[0], 'accuracy_m'), !legacy);
    assert.deepEqual(s.roles, [['sopir']]);
  });
}

test('GPS tidak menulis titik tidak valid atau mengabaikan guard peran', async () => {
  const s = setup(true);
  const actions = s.load(new URL('../../../sopir/actions.ts', import.meta.url));
  const invalid = await actions.kirimLokasiAction('trip-a', 'truck-a', -6.9, 108.4, 36, null, null) as { ok: boolean };
  assert.equal(invalid.ok, false);
  assert.equal(s.writes.length, 0);
  const denied = setup(true, true);
  const deniedActions = denied.load(new URL('../../../sopir/actions.ts', import.meta.url));
  await assert.rejects(deniedActions.kirimLokasiAction('trip-a', 'truck-a', -6.9, 108.4, 10, null, null), /Akses ditolak/);
  assert.equal(denied.writes.length, 0);
});

test('baseline GPS tersimpan menolak lonjakan setelah pelacak dimuat ulang', async () => {
  const now = Date.now();
  const s = setup(true, false, { lat: -6.9, lng: 108.4, direkam_at: new Date(now - 5_000).toISOString() });
  const actions = s.load(new URL('../../../sopir/actions.ts', import.meta.url));
  const result = await actions.kirimLokasiAction('trip-a', 'truck-a', -6, 109, 10, null, null, now) as { ok: boolean };
  assert.equal(result.ok, false);
  assert.equal(s.writes.length, 0);
});

test('waktu GPS dipertahankan meski unggahan pertama terlambat', async () => {
  const now = Date.now();
  const s = setup(false, false, { lat: 0, lng: 0, direkam_at: new Date(now - 21_000).toISOString() });
  const actions = s.load(new URL('../../../sopir/actions.ts', import.meta.url));
  const measuredAt = now - 1_000;
  const result = await actions.kirimLokasiAction('trip-a', 'truck-a', 0, 0.0005, 10, null, null, measuredAt) as { ok: boolean };
  assert.equal(result.ok, true);
  assert.equal(s.stored[0].direkam_at, new Date(measuredAt).toISOString());
});

test('waktu GPS di masa depan atau terlalu lama ditolak sebelum menulis', async () => {
  const s = setup(false);
  const actions = s.load(new URL('../../../sopir/actions.ts', import.meta.url));
  for (const timestampMs of [Date.now() + 3_600_000, Date.now() - 3_600_000, Number.NaN]) {
    const result = await actions.kirimLokasiAction('trip-a', 'truck-a', 0, 0, 10, null, null, timestampMs) as { ok: boolean };
    assert.equal(result.ok, false);
  }
  assert.equal(s.writes.length, 0);
});
