import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import ts from 'typescript';
import { createClient } from '@supabase/supabase-js';

const require = createRequire(import.meta.url);
const date = await import(new URL('../../../../lib/format/date.ts', import.meta.url).href);
const jadwal = await import(new URL('../../../../lib/kabid/jadwal.ts', import.meta.url).href);

function setup(body: unknown = [], status = 200) {
  const requests: URL[] = [];
  const client = createClient('https://supabase.example.test', 'test-key', {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: async (url, init) => {
      requests.push(new URL(String(url)));
      assert.equal(init?.method, 'GET');
      if (body instanceof Error) throw body;
      return new Response(JSON.stringify(body), {
        status, headers: { 'Content-Type': 'application/json' },
      });
    } },
  });
  const dependencies: Record<string, unknown> = {
    '@/lib/supabase/admin': { supabaseAdmin: client },
    '@/lib/format/date': date,
    '@/lib/kabid/jadwal': jadwal,
  };
  const url = new URL('./route.ts', import.meta.url);
  const compiled = ts.transpileModule(existsSync(url) ? readFileSync(url, 'utf8') : '', {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  const loaded = { exports: {} as Record<string, (request: Request) => Promise<Response>> };
  new Function('require', 'module', 'exports', compiled)(
    (id: string) => dependencies[id] ?? require(id), loaded, loaded.exports,
  );
  assert.equal(typeof loaded.exports.GET, 'function', 'Endpoint GET jadwal publik belum tersedia');
  return { GET: loaded.exports.GET, requests };
}

const request = (query = '') => new Request(`http://localhost/api/public/jadwal${query}`);

test('jadwal publik hanya meminta dan mengembalikan kolom yang aman tanpa login', async () => {
  const s = setup([{
    lokasi: 'TPS Pasar Baru', jenis_armada: 'Arm Roll', keterangan: '06.00–08.00', sesi_2: '14.00–16.00',
    id: 'schedule-private', armada_id: 'truck-private', sopir_id: 'driver-private',
    pengemudi: 'Nama Sopir', pengangkut: 'Nama Petugas', plat_nomor: 'E 1234 ZZ',
    nomor_urut: 1, tahun: 2026, senin: false, selasa: false, rabu: false, kamis: false,
    jumat: true, sabtu: false, minggu: false, jml_per_minggu: 1,
    created_at: '2026-01-01T00:00:00Z', updated_at: '2026-12-01T00:00:00Z',
  }]);
  const response = await s.GET(request('?tanggal=2026-12-11'));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    tanggal: '2026-12-11', jadwal: [{
      lokasi: 'TPS Pasar Baru', jenis_armada: 'Arm Roll', keterangan: '06.00–08.00', sesi_2: '14.00–16.00',
    }],
  });
  assert.equal(s.requests.length, 1);
  assert.equal(s.requests[0].pathname, '/rest/v1/jadwal_pengangkutan');
  assert.deepEqual(Object.fromEntries(s.requests[0].searchParams), {
    select: 'lokasi,jenis_armada,keterangan,sesi_2', tahun: 'eq.2026', jumat: 'eq.true',
    order: 'nomor_urut.asc,lokasi.asc',
  });
});

for (const [tanggal, hari, tahun] of [
  ['2026-12-13', 'minggu', '2026'],
  ['2027-01-01', 'jumat', '2027'],
  ['2028-02-29', 'selasa', '2028'],
]) {
  test(`tanggal ${tanggal} memfilter hari ${hari} dan tahun ${tahun}`, async () => {
    const s = setup();
    const response = await s.GET(request(`?tanggal=${tanggal}`));
    assert.equal(response.status, 200);
    assert.equal(s.requests.length, 1);
    assert.equal(s.requests[0].searchParams.get('tahun'), `eq.${tahun}`);
    assert.equal(s.requests[0].searchParams.get(hari), 'eq.true');
  });
}

test('tanggal kosong, mustahil, salah format, atau berulang ditolak sebelum kueri', async () => {
  const s = setup();
  for (const query of [
    '?tanggal=', '?tanggal=2026-02-31', '?tanggal=2026-02-29', '?tanggal=2026-13-01',
    '?tanggal=2026-1-1', '?tanggal=bukan-tanggal', '?tanggal=%202026-12-11',
    '?tanggal=2026-12-11&tanggal=2026-12-12', '?tanggal=2026-12-11&tanggal=2026-12-11',
    '?tanggal=&tanggal=2026-12-11',
  ]) {
    const response = await s.GET(request(query));
    assert.equal(response.status, 400, query);
    assert.deepEqual(await response.json(), { error: 'Pilih tanggal kalender yang valid.' });
    assert.doesNotMatch(response.headers.get('Cache-Control') ?? '', /\bpublic\b/);
  }
  assert.equal(s.requests.length, 0);
});

test('tanpa tanggal memakai hari ini WIB saat UTC masih tahun sebelumnya', async (t) => {
  const s = setup();
  t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-31T17:30:00Z') });
  const response = await s.GET(request());
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { tanggal: '2027-01-01', jadwal: [] });
  assert.equal(s.requests.length, 1);
  assert.equal(s.requests[0].searchParams.get('tahun'), 'eq.2027');
  assert.equal(s.requests[0].searchParams.get('jumat'), 'eq.true');
});

test('jadwal kosong tetap berhasil dengan array kosong', async () => {
  const s = setup();
  const response = await s.GET(request('?tanggal=2026-12-11'));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { tanggal: '2026-12-11', jadwal: [] });
});

test('kolom sesi yang belum diisi tetap bernilai null', async () => {
  const s = setup([{ lokasi: 'TPS Ciawigebang', jenis_armada: 'Dump Truck', keterangan: null, sesi_2: null }]);
  const response = await s.GET(request('?tanggal=2026-12-11'));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    tanggal: '2026-12-11',
    jadwal: [{ lokasi: 'TPS Ciawigebang', jenis_armada: 'Dump Truck', keterangan: null, sesi_2: null }],
  });
});

for (const [name, body, status] of [
  ['kueri database gagal', { code: '42501', message: 'private_table denied', details: 'private detail', hint: null }, 400],
  ['jaringan melempar error', new Error('private network detail'), 200],
  ['pemrosesan respons melempar error', { private_detail: 'bukan array jadwal' }, 200],
] as const) {
  test(`${name} mengembalikan pesan umum tanpa cache publik`, async () => {
    const s = setup(body, status);
    const response = await s.GET(request('?tanggal=2026-12-11'));
    assert.equal(response.status, 500);
    assert.deepEqual(await response.json(), { error: 'Jadwal gagal dimuat. Coba lagi nanti.' });
    assert.doesNotMatch(response.headers.get('Cache-Control') ?? '', /\bpublic\b/);
    assert.ok(s.requests.length > 0);
  });
}
