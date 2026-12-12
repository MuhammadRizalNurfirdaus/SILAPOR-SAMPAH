import assert from 'node:assert/strict';
import test from 'node:test';
import { createClient } from '@supabase/supabase-js';

const history = await import(new URL('./tracking-history.ts', import.meta.url).href).catch(() => ({}));

function clientFor(rows: Record<string, unknown>[], failPage = false) {
  const requests: URL[] = [];
  const client = createClient('https://supabase.example.test', 'test-key', {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: async (url) => {
      const parsed = new URL(String(url));
      requests.push(parsed);
      assert.equal(parsed.pathname, '/rest/v1/lokasi_armada');
      assert.equal(parsed.searchParams.get('perjalanan_id'), 'eq.trip-a');
      assert.equal(parsed.searchParams.get('order'), 'direkam_at.asc,id.asc');
      assert.equal(parsed.searchParams.get('select'), '*', 'Skema lama tidak memiliki kolom sensor GPS');
      const offset = Number(parsed.searchParams.get('offset'));
      if (failPage && offset > 0) return new Response(JSON.stringify({ code: '42501', message: 'permission denied', details: null, hint: null }), { status: 403 });
      const page = rows.slice(offset, offset + Math.min(1000, Number(parsed.searchParams.get('limit'))));
      return new Response(JSON.stringify(page), { headers: { 'Content-Type': 'application/json' } });
    } },
  });
  return { client, requests };
}

test('pemulihan GPS membaca semua halaman, metadata sensor, dan titik terakhir sesudah batas 1000', async () => {
  assert.equal(typeof history.loadGpsHistory, 'function', 'Pemulihan memerlukan pembacaan riwayat GPS lengkap');
  const rows = Array.from({ length: 1205 }, (_, index) => ({
    id: index + 1, perjalanan_id: 'trip-a', armada_id: 'truck-a', lat: 0, lng: index * 0.0001,
    direkam_at: new Date(1000 + index * 5000).toISOString(), accuracy_m: 5, speed_mps: 2, altitude_m: 100 + index,
  }));
  const s = clientFor(rows);
  const result = await history.loadGpsHistory(s.client, 'trip-a');
  assert.equal(result.error, null);
  assert.equal(result.data.length, 1205);
  assert.deepEqual(result.data.at(-1), { lat: 0, lng: 0.12040000000000001, timestampMs: 6_021_000, accuracyM: 5, speedMps: 2, altitudeM: 1304 });
  assert.deepEqual(s.requests.map(url => url.searchParams.get('offset')), ['0', '1000']);
});

test('pemulihan GPS skema lama mempertahankan koordinat dan waktu dengan sensor null', async () => {
  assert.equal(typeof history.loadGpsHistory, 'function');
  const s = clientFor([{ id: 1, perjalanan_id: 'trip-a', armada_id: 'truck-a', lat: -6.9, lng: 108.4, direkam_at: '2026-12-12T01:00:00Z' }]);
  const result = await history.loadGpsHistory(s.client, 'trip-a');
  assert.deepEqual(result.data, [{ lat: -6.9, lng: 108.4, timestampMs: 1_797_037_200_000, accuracyM: null, speedMps: null, altitudeM: null }]);
});

test('kegagalan halaman riwayat berikutnya mengembalikan error tanpa metrik dari data terpotong', async () => {
  assert.equal(typeof history.loadGpsHistory, 'function');
  const s = clientFor(Array.from({ length: 1001 }, (_, index) => ({ id: index, perjalanan_id: 'trip-a', lat: 0, lng: 0, direkam_at: new Date(index * 5000).toISOString() })), true);
  const result = await history.loadGpsHistory(s.client, 'trip-a');
  assert.equal(result.data, null);
  assert.equal(result.error.code, '42501');
});
