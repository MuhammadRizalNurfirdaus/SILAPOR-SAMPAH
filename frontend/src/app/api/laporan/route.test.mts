import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test, { after } from 'node:test';
import ExcelJS from 'exceljs';
import ts from 'typescript';
import { createClient } from '@supabase/supabase-js';

// Jalankan: node --test src/app/api/laporan/route.test.mts (dari frontend).
const require = createRequire(import.meta.url);
const originalFetch = globalThis.fetch;
globalThis.fetch = async () => { throw new Error('Akses jaringan dilarang dalam tes laporan'); };
after(() => { globalThis.fetch = originalFetch; });

const compiled = new Map<string, string>();
function loadSource<T>(relative: string, dependencies: Record<string, unknown> = {}): T {
  const url = new URL(relative, import.meta.url);
  if (!compiled.has(url.href)) {
    compiled.set(url.href, ts.transpileModule(readFileSync(url, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
    }).outputText);
  }
  const loaded = { exports: {} };
  new Function('require', 'module', 'exports', 'console', compiled.get(url.href)!)(
    (id: string) => {
      if (Object.hasOwn(dependencies, id)) return dependencies[id];
      if (id === 'exceljs') return require(id);
      throw new Error(`Import tanpa stub dilarang: ${id}`);
    }, loaded, loaded.exports, { error() {} },
  );
  return loaded.exports as T;
}

const date = loadSource('../../../lib/format/date.ts');
const jadwal = loadSource('../../../lib/jadwal.ts');
const laporan = loadSource('../../../lib/kabid/laporan.ts');
const bukti = loadSource('../../../lib/sopir/bukti.ts');
const ids = {
  kabid: '11111111-1111-4111-8111-111111111111',
  bukti: '33333333-3333-4333-8333-333333333333',
  laporan: '55555555-5555-4555-8555-555555555555',
  sopir: '66666666-6666-4666-8666-666666666666',
};
const time = '2026-12-12T03:00:00.000Z';
const operational = { id: ids.laporan, tanggal_operasional: time, personil: 'Sopir Fixture', lokasi: 'TPS Fixture',
  biaya_bbm: 150000, foto_path: null, bukti_id: null, catatan: 'Fixture', sopir_id: null,
  armada_id: 'armada-a', pengangkut: 'Kru Fixture',
  armada: { plat_nomor: 'E 1234 XX', jenis: 'Arm Roll' }, pembuat: { nama_lengkap: 'Kabid Fixture' }, bukti: null };
const complaint = { kode_tiket: 'SLP-2612-FIXTURE1', created_at: time, nama_pelapor: 'Warga Fixture',
  no_telepon: '080000000000', deskripsi_lokasi: 'TPS Fixture', status: 'diproses', petugas: { nama_lengkap: 'Kabid Fixture' } };
const journey = { mulai_at: time, selesai_at: null, status: 'aktif', ringkasan: 'Fixture',
  armada: operational.armada, sopir: { nama_lengkap: 'Sopir Fixture' }, bukti_pengangkutan: [] };
const schedule = { id: 'schedule-0', tahun: 2026, nomor_urut: 1, pengemudi: 'Sopir Fixture', pengangkut: 'Kru Fixture', plat_nomor: 'E 1234 XX',
  armada_id: 'armada-a', sopir: null,
  jenis_armada: 'Arm Roll', lokasi: 'TPS Fixture', senin: true, selasa: true, rabu: true, kamis: true,
  jumat: true, sabtu: true, minggu: false, keterangan: 'Pagi' };
const proof = { id: ids.bukti, sopir_id: ids.sopir, foto_path: null, keterangan: '[Lokasi: TPS Fixture]',
  lokasi_nama: 'TPS Fixture', tps_id: null,
  lat: -6.9, lng: 108.4, status_validasi: 'valid', created_at: time, perjalanan: { armada_id: 'armada-a', armada: operational.armada } };
type Hit = { table: string; method: string; url: URL };
type Row = Record<string, unknown>;
type Options = {
  user?: boolean; role?: string; active?: boolean; profileMissing?: boolean; profileError?: boolean;
  selectedMissing?: boolean; selectedError?: boolean; driverListError?: boolean; empty?: boolean; failTable?: string;
  rows?: Record<string, Row[]>; failDownload?: boolean; failOffset?: number;
};
const dbError = () => Response.json(
  { code: 'XX000', message: 'private database failure', details: 'private detail', hint: null }, { status: 400 },
);

function setup(options: Options = {}) {
  const downloads: { bucket: string; path: string }[] = [];
  const hits: Hit[] = [];
  const tables: Record<string, Row[]> = {
    laporan_operasional: [operational], aduan: [complaint], perjalanan: [journey],
    jadwal_pengangkutan: [schedule], bukti_pengangkutan: [proof], tps: [], ...options.rows,
  };
  function page(rows: Row[], url: URL) {
    if (options.empty) return Response.json([]);
    for (const column of ['created_at', 'tanggal_operasional', 'bukti.created_at']) {
      for (const value of url.searchParams.getAll(column)) {
        const [operator, ...parts] = value.split('.');
        const limit = parts.join('.');
        rows = rows.filter(row => {
          const actual = column === 'bukti.created_at' ? (row.bukti as Row | null)?.created_at : row[column];
          return actual != null && (operator === 'gte'
            ? new Date(String(actual)).getTime() >= new Date(limit).getTime()
            : new Date(String(actual)).getTime() <= new Date(limit).getTime());
        });
      }
    }
    for (const value of url.searchParams.getAll('tahun')) {
      const [operator, year] = value.split('.');
      rows = rows.filter(row => operator === 'gte' ? Number(row.tahun) >= Number(year)
        : operator === 'lte' ? Number(row.tahun) <= Number(year) : Number(row.tahun) === Number(year));
    }
    const order = url.searchParams.get('order')?.split(',') ?? [];
    rows = [...rows].sort((a, b) => {
      for (const item of order) {
        const [column, direction] = item.split('.');
        const comparison = String(a[column] ?? '').localeCompare(String(b[column] ?? ''), 'en', { numeric: true });
        if (comparison) return direction === 'desc' ? -comparison : comparison;
      }
      return 0;
    });
    const offset = Number(url.searchParams.get('offset') ?? 0);
    const limit = Math.min(Number(url.searchParams.get('limit') ?? 1000), 1000);
    return Response.json(rows.slice(offset, offset + limit));
  }
  const client = createClient('https://supabase.example.test', 'fixture-non-secret-key', {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: async (input, init) => {
      const url = new URL(String(input));
      assert.equal(url.origin, 'https://supabase.example.test');
      assert.ok(url.pathname.startsWith('/rest/v1/'), 'Tidak boleh ada akses auth atau storage');
      const hit = { table: url.pathname.split('/').at(-1)!, method: init?.method ?? 'GET', url };
      hits.push(hit);
      assert.equal(hit.method, 'GET', 'Ekspor tidak boleh menulis data');
      if (hit.table === 'profiles') {
        if (url.searchParams.get('select') === 'role,is_active') {
          if (options.profileError) return dbError();
          return Response.json(options.profileMissing ? null : { role: options.role ?? 'kabid', is_active: options.active ?? true });
        }
        if (url.searchParams.has('role')) {
          if (options.driverListError) return dbError();
          return page(options.rows?.profiles ?? [{ id: ids.sopir, nama_lengkap: 'Sopir Fixture' }], url);
        }
        if (options.selectedError) return dbError();
        const singular = new Headers(init?.headers).get('Accept')?.includes('vnd.pgrst.object');
        if (singular && options.selectedMissing) return Response.json({
          code: 'PGRST116', message: 'JSON object requested, multiple (or no) rows returned',
          details: 'The result contains 0 rows', hint: null,
        }, { status: 406 });
        const rows = options.selectedMissing ? [] : [{ id: ids.sopir, nama_lengkap: 'Sopir Fixture' }];
        return Response.json(singular ? rows[0] : rows);
      }
      if (hit.table === options.failTable && Number(url.searchParams.get('offset') ?? 0) >= (options.failOffset ?? 0)) return dbError();
      assert.ok(Object.hasOwn(tables, hit.table), `Tabel tidak diharapkan: ${hit.table}`);
      return page(tables[hit.table], url);
    } },
  });
  const route = loadSource<{ GET: (request: { nextUrl: URL }) => Promise<Response> }>('./route.ts', {
    'next/server': { NextResponse: { json: (body: unknown, init: ResponseInit) => Response.json(body, init) } },
    '@/lib/supabase/server': { createClient: async () => ({
      from: client.from.bind(client),
      auth: { getUser: async () => ({ data: { user: options.user === false ? null : { id: ids.kabid } }, error: null }) },
    }) },
    '@/lib/storage/idrive': { downloadObject: async (bucket: string, path: string) => {
      downloads.push({ bucket, path });
      if (options.failDownload) throw new Error('fixture photo download failed');
      return new Uint8Array(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lF8AAAAASUVORK5CYII=', 'base64'));
    } },
    '@/lib/format/date': date,
    '@/lib/jadwal': jadwal,
    '@/lib/kabid/laporan': laporan,
    '@/lib/sopir/bukti': bukti,
  });
  return { GET: (query = 'jenis=operasional&from=2026-12-12&to=2026-12-12') => route.GET({ nextUrl: new URL(`http://localhost/api/laporan?${query}`) }), hits, downloads };
}

async function readWorkbook(response: Response) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(await response.arrayBuffer());
  return wb;
}

for (const [label, opts, status] of [
  ['belum masuk', { user: false }, 401], ['role sopir', { role: 'sopir' }, 403],
  ['role masyarakat', { role: 'masyarakat' }, 403], ['role asing', { role: 'asing' }, 403],
  ['Kabid nonaktif', { active: false }, 403], ['profil tidak ditemukan', { profileMissing: true }, 403],
  ['profil DB gagal', { profileError: true }, 403],
] as const) test(`ekspor auth ${label} menghasilkan ${status}`, async () => {
  const s = setup(opts);
  const result = await s.GET();
  assert.equal(result.status, status);
  const body = await result.json();
  assert.ok(body.error);
  assert.doesNotMatch(JSON.stringify(body), /private|Warga Fixture|080000000000/);
  assert.ok(s.hits.every((h) => h.table === 'profiles'));
  assert.deepEqual(s.downloads, []);
});
test('ekspor Admin aktif diizinkan', async () => {
  assert.equal((await setup({ role: 'admin' }).GET()).status, 200);
});

for (const [query, message] of [
  ['jenis=operasional', /wajib/], ['from=2026-12-12', /wajib/], ['to=2026-12-12', /wajib/],
  ['from=12-12-2026&to=2026-12-12', /YYYY-MM-DD/],
  ['from=2026-12-12T00:00&to=2026-12-12', /YYYY-MM-DD/],
  ['from=2026-13-01&to=2026-12-12', /Nilai tanggal/],
  ['from=2026-12-32&to=2026-12-12', /Nilai tanggal/],
  ['from=2026-12-13&to=2026-12-12', /awal tidak boleh lebih baru/],
  ['from=2025-01-01&to=2026-12-12', /366 hari/],
] as const) test(`ekspor input invalid ${query} menghasilkan 400`, async () => {
  const s = setup();
  const result = await s.GET(query);
  assert.equal(result.status, 400);
  assert.match((await result.json()).error, message);
  assert.equal(s.hits.length, 1, 'Input invalid harus berhenti sebelum kueri laporan');
});
test('ekspor batas 366 hari inklusif diterima', async () => {
  assert.equal((await setup().GET('jenis=operasional&from=2026-01-01&to=2027-01-01')).status, 200);
});
test('ekspor 367 hari inklusif ditolak', async () => {
  assert.equal((await setup().GET('jenis=operasional&from=2026-01-01&to=2027-01-02')).status, 400);
});
for (const [label, opts, sopirId, status] of [
  ['UUID salah', {}, 'invalid', 400], ['tidak ditemukan', { selectedMissing: true }, ids.sopir, 404],
] as const) test(`ekspor sopir ${label} menghasilkan ${status}`, async () => {
  const result = await setup(opts).GET(`jenis=operasional&from=2026-12-12&to=2026-12-12&sopirId=${sopirId}`);
  assert.equal(result.status, status);
});
test('ekspor sopir terpilih menerapkan filter personil serta batas waktu WIB', async () => {
  const s = setup();
  const response = await s.GET(`jenis=operasional&from=2026-12-12&to=2026-12-12&sopirId=${ids.sopir}`);
  assert.equal(response.status, 200);
  const query = s.hits.find((h) => h.table === 'laporan_operasional')!.url.searchParams;
  assert.equal(query.get('personil'), 'ilike.Sopir Fixture');
  assert.deepEqual(query.getAll('tanggal_operasional'), ['gte.2026-12-11T17:00:00.000Z', 'lte.2026-12-12T16:59:59.999Z']);
  assert.equal(query.get('limit'), '1000');
  assert.equal(query.get('offset'), '0');
  const wb = await readWorkbook(response);
  const ws = wb.getWorksheet('Operasional & BBM')!;
  assert.equal(ws.getRow(2).getCell(2).value, 'Sopir Fixture');
  assert.equal(ws.getRow(2).getCell(6).value, 150000);
  assert.match(String(ws.getRow(2).getCell(7).value), /WIB/);
  assert.equal(ws.getRow(3).getCell(6).value, 150000);
});

const sopirSenama = '77777777-7777-4777-8777-777777777777';
const operasiSenama = [
  { ...operational, id: 'a', bukti_id: ids.bukti, bukti: { ...proof, foto_path: 'a.png' } },
  { ...operational, id: 'b', lokasi: 'TPS B', biaya_bbm: 90000, bukti_id: 'bukti-b', bukti: { ...proof, id: 'bukti-b', lokasi_nama: 'TPS B', sopir_id: sopirSenama, foto_path: 'b.png' } },
];

for (const jenis of ['semua', 'operasional', 'supir']) test(`ekspor ${jenis} menyaring sopir senama dan mempertahankan input tanpa bukti`, async () => {
  const s = setup({ rows: { laporan_operasional: [...operasiSenama, { ...operational, id: 'c', biaya_bbm: 20000 }] } });
  const response = await s.GET(`jenis=${jenis}&from=2026-12-12&to=2026-12-12&sopirId=${ids.sopir}`);
  assert.equal(response.status, 200);
  const wb = await readWorkbook(response);
  const ws = wb.getWorksheet(jenis === 'supir' ? 'Sopir Fixture' : 'Operasional & BBM')!;
  assert.equal(ws.lastRow!.getCell(6).result ?? ws.lastRow!.getCell(6).value, 170000);
  assert.equal(ws.rowCount, jenis === 'supir' ? 7 : 4);
  assert.deepEqual(s.downloads.map(({ path }) => path), ['a.png']);
  const query = s.hits.find(({ table }) => table === 'laporan_operasional')!.url.searchParams;
  assert.match(query.get('select')!, /bukti:bukti_id\([^)]*sopir_id/);
});

test('rekap per sopir senama memisahkan BBM dan lokasi sesuai bukti', async () => {
  const s = setup({ rows: {
    profiles: [ids.sopir, sopirSenama].map((id) => ({ id, nama_lengkap: operational.personil })),
    laporan_operasional: operasiSenama,
  } });
  const wb = await readWorkbook(await s.GET('jenis=supir&from=2026-12-12&to=2026-12-12'));
  const summary = wb.getWorksheet('Ringkasan Per Sopir')!;
  assert.equal(summary.getRow(2).getCell(4).result, 150000);
  assert.equal(summary.getRow(3).getCell(4).result, 90000);
  assert.equal(wb.getWorksheet('Sopir Fixture')!.getRow(5).getCell(4).value, 'TPS Fixture');
  assert.equal(wb.getWorksheet('Sopir Fixture (2)')!.getRow(5).getCell(4).value, 'TPS B');
});

test('rekap semua tanpa filter menyertakan kedua sopir senama', async () => {
  const s = setup({ rows: { laporan_operasional: operasiSenama } });
  const wb = await readWorkbook(await s.GET('jenis=semua&from=2026-12-12&to=2026-12-12'));
  assert.equal(wb.getWorksheet('Operasional & BBM')!.lastRow!.getCell(6).value, 240000);
  assert.deepEqual(s.downloads.map(({ path }) => path), ['a.png', 'b.png']);
});

for (const [kind, names] of [
  ['operasional', ['Operasional & BBM']], ['aduan', ['Aduan']], ['perjalanan', ['Perjalanan & Bukti']],
  ['jadwal', ['Jadwal Armada 2026']], ['supir', ['Ringkasan Per Sopir', 'Sopir Fixture']],
  ['semua', ['Operasional & BBM', 'Aduan', 'Perjalanan & Bukti', 'Jadwal Armada 2026']],
] as const) test(`ekspor ${kind} sukses dan buffer XLSX dapat dibaca kembali`, async () => {
  const response = await setup().GET(`jenis=${kind}&from=2026-12-12&to=2026-12-12`);
  assert.equal(response.status, 200);
  assert.match(response.headers.get('Content-Type')!, /spreadsheetml/);
  assert.match(response.headers.get('Content-Disposition')!, /\.xlsx/);
  assert.match(response.headers.get('Cache-Control')!, /no-store/);
  assert.deepEqual((await readWorkbook(response)).worksheets.map((ws) => ws.name), names);
});
for (const kind of ['operasional', 'aduan', 'perjalanan', 'jadwal', 'supir', 'semua']) test(`ekspor ${kind} data kosong menghasilkan 404`, async () => {
  const response = await setup({ empty: true }).GET(`jenis=${kind}&from=2026-12-12&to=2026-12-12`);
  assert.equal(response.status, 404);
  assert.match((await response.json()).error, /Tidak ada data/);
});
for (const [kind, table] of [
  ['operasional', 'laporan_operasional'], ['aduan', 'aduan'], ['perjalanan', 'perjalanan'],
  ['jadwal', 'jadwal_pengangkutan'], ['supir', 'laporan_operasional'], ['supir', 'bukti_pengangkutan'],
  ['supir', 'jadwal_pengangkutan'], ['semua', 'aduan'], ['semua', 'jadwal_pengangkutan'],
] as const) test(`ekspor ${kind} DB ${table} gagal menghasilkan 500`, async () => {
  const response = await setup({ failTable: table }).GET(`jenis=${kind}&from=2026-12-12&to=2026-12-12`);
  assert.equal(response.status, 500);
  assert.ok((await response.json()).error);
});
test('ekspor per supir gagal ketika daftar sopir tidak dapat dibaca', async () => {
  const response = await setup({ driverListError: true }).GET('jenis=supir&from=2026-12-12&to=2026-12-12');
  assert.equal(response.status, 500);
});
test('ekspor lebih 10.000 baris menghasilkan 400', async () => {
  const response = await setup({ rows: { aduan: Array(10001).fill(complaint) } }).GET('jenis=aduan&from=2026-12-12&to=2026-12-12');
  assert.equal(response.status, 400);
  assert.match((await response.json()).error, /10.000.*10001/);
});
test('ekspor semua menghitung baris Aduan dalam batas gabungan 10.000', async () => {
  const response = await setup({ rows: {
    laporan_operasional: Array(5000).fill(operational), aduan: Array(5000).fill(complaint),
  } }).GET('jenis=semua&from=2026-12-12&to=2026-12-12');
  assert.equal(response.status, 400);
  assert.match((await response.json()).error, /10.000.*10002/);
});
test('ekspor foto berasal dari stub storage dan tertanam dalam XLSX', async () => {
  const s = setup({ rows: { laporan_operasional: [{ ...operational, bukti: { foto_path: 'fixture/bukti.png' } }] } });
  const response = await s.GET();
  assert.equal(response.status, 200);
  const wb = await readWorkbook(response);
  assert.equal(wb.getWorksheet('Operasional & BBM')!.getImages().length, 1);
  assert.deepEqual(s.downloads, [{ bucket: 'bukti-pengangkutan', path: 'fixture/bukti.png' }]);
});
test('ekspor storage gagal memakai fallback label foto dan tetap menghasilkan XLSX', async () => {
  const s = setup({ failDownload: true, rows: { laporan_operasional: [{ ...operational, foto_path: 'fixture/photo.png' }] } });
  const response = await s.GET();
  assert.equal(response.status, 200);
  const wb = await readWorkbook(response);
  assert.equal(wb.getWorksheet('Operasional & BBM')!.getRow(2).getCell(5).value, 'Format foto tidak didukung');
});

for (const tanggal of ['2026-02-29', '2026-02-30', '2026-04-31']) {
  for (const field of ['from', 'to']) test(`ekspor tanggal mustahil ${field}=${tanggal} ditolak sebelum kueri`, async () => {
    const s = setup();
    const query = field === 'from' ? `from=${tanggal}&to=2026-12-12` : `from=2026-01-01&to=${tanggal}`;
    const response = await s.GET(`jenis=operasional&${query}`);
    assert.equal(response.status, 400);
    assert.match((await response.json()).error, /Nilai tanggal/);
    assert.equal(s.hits.length, 1);
  });
}
test('ekspor menerima tanggal kabisat valid dan mempertahankan batas WIB', async () => {
  const s = setup({ rows: { laporan_operasional: [{ ...operational, tanggal_operasional: '2024-02-29T03:00:00.000Z' }] } });
  const response = await s.GET('jenis=operasional&from=2024-02-29&to=2024-02-29');
  assert.equal(response.status, 200);
  const query = s.hits.find((h) => h.table === 'laporan_operasional')!.url.searchParams;
  assert.deepEqual(query.getAll('tanggal_operasional'), ['gte.2024-02-28T17:00:00.000Z', 'lte.2024-02-29T16:59:59.999Z']);
});
test('ekspor default memuat Aduan dan jenis semua mempertahankan filter sopir pada perjalanan', async () => {
  const s = setup();
  const response = await s.GET(`from=2026-12-12&to=2026-12-12&sopirId=${ids.sopir}`);
  assert.equal(response.status, 200);
  const wb = await readWorkbook(response);
  const ws = wb.getWorksheet('Aduan')!;
  assert.ok(ws, 'Jenis default semua harus mengekspor Aduan');
  assert.equal(ws.getRow(2).getCell(3).value, 'Warga Fixture');
  assert.equal(ws.getRow(2).getCell(4).value, '080000000000');
  const query = s.hits.find((h) => h.table === 'aduan')!.url.searchParams;
  assert.equal(query.get('sopir_id'), null);
  assert.deepEqual(query.getAll('created_at'), ['gte.2026-12-11T17:00:00.000Z', 'lte.2026-12-12T16:59:59.999Z']);
  assert.equal(query.get('limit'), '1000');
  assert.equal(query.get('offset'), '0');
  assert.equal(s.hits.find((h) => h.table === 'perjalanan')!.url.searchParams.get('sopir_id'), `eq.${ids.sopir}`);
});
test('ekspor semua dengan hanya data aduan tersedia menghasilkan XLSX', async () => {
  const response = await setup({ rows: {
    laporan_operasional: [], perjalanan: [], jadwal_pengangkutan: [], bukti_pengangkutan: [],
  } }).GET('jenis=semua&from=2026-12-12&to=2026-12-12');
  assert.equal(response.status, 200);
  assert.equal((await readWorkbook(response)).getWorksheet('Aduan')!.getRow(2).getCell(1).value, 'SLP-2612-FIXTURE1');
});
test('ekspor kegagalan DB lookup sopir menghasilkan 500 tanpa membocorkan detail DB', async () => {
  const s = setup({ selectedError: true });
  const response = await s.GET(`jenis=operasional&from=2026-12-12&to=2026-12-12&sopirId=${ids.sopir}`);
  assert.equal(response.status, 500);
  assert.doesNotMatch(JSON.stringify(await response.json()), /private/);
  assert.ok(s.hits.every((hit) => hit.table === 'profiles'));
});
for (const jenis of ['asing', 'SEMUA']) test(`ekspor jenis tidak didukung ${jenis} ditolak sebelum kueri laporan`, async () => {
  const s = setup();
  const response = await s.GET(`jenis=${jenis}&from=2026-12-12&to=2026-12-12`);
  assert.equal(response.status, 400);
  assert.ok((await response.json()).error);
  assert.equal(s.hits.length, 1);
});
for (const year of [2025, 2027]) {
  for (const jenis of ['jadwal', 'semua']) test(`ekspor ${jenis} kosong tahun ${year} tidak dihitung memiliki jadwal 2026`, async () => {
    const s = setup({ rows: { laporan_operasional: [], aduan: [], perjalanan: [], bukti_pengangkutan: [] } });
    const response = await s.GET(`jenis=${jenis}&from=${year}-01-01&to=${year}-12-31`);
    assert.equal(response.status, 404);
    assert.match((await response.json()).error, /Tidak ada data/);
    assert.ok(s.hits.every((hit) => hit.table !== 'jadwal_pengangkutan'));
  });
}
test('ekspor semua di luar 2026 tetap mengekspor aktivitas tanpa sheet Jadwal 2026', async () => {
  const response = await setup().GET('jenis=semua&from=2027-01-01&to=2027-01-01');
  assert.equal(response.status, 200);
  assert.deepEqual((await readWorkbook(response)).worksheets.map((ws) => ws.name), ['Operasional & BBM', 'Aduan', 'Perjalanan & Bukti']);
});
for (const [from, to] of [['2025-12-31', '2026-01-01'], ['2026-12-31', '2027-01-01']]) {
  test(`ekspor menyertakan Jadwal 2026 saat periode ${from} sampai ${to} beririsan`, async () => {
    const response = await setup().GET(`jenis=jadwal&from=${from}&to=${to}`);
    assert.equal(response.status, 200);
    const ws = (await readWorkbook(response)).getWorksheet('Jadwal Armada 2026')!;
    assert.equal(ws.getRow(2).getCell(3).value, 'Kru Fixture');
  });
}
test('ekspor per supir mempertahankan nama kru pada baris operasional dan bukti', async () => {
  const response = await setup().GET('jenis=supir&from=2026-12-12&to=2026-12-12');
  assert.equal(response.status, 200);
  const wb = await readWorkbook(response);
  const ws = wb.getWorksheet('Sopir Fixture')!;
  assert.equal(ws.getRow(5).getCell(2).value, 'Sopir Fixture (Personel: Kru Fixture)');
  assert.equal(ws.getRow(6).getCell(2).value, 'Sopir Fixture (Personel: Kru Fixture)');
  assert.equal(wb.getWorksheet('Ringkasan Per Sopir')!.getRow(2).getCell(4).result, 150000);
});

function repeatRows(row: Row, count: number): Row[] {
  return Array.from({ length: count }, (_, i) => ({ ...row, id: `fixture-${String(i).padStart(5, '0')}` }));
}

for (const jenis of ['operasional', 'supir']) test(`ekspor ${jenis} membaca 1.500 operasional dan menjumlahkan BBM dari seluruh halaman`, async () => {
  const rows = repeatRows(operational, 1500).map((row, i) => ({ ...row, biaya_bbm: i < 1000 ? 100 : 200 }));
  const s = setup({ rows: { laporan_operasional: rows, bukti_pengangkutan: [] } });
  const response = await s.GET(`jenis=${jenis}&from=2026-12-12&to=2026-12-12&sopirId=${ids.sopir}`);
  assert.equal(response.status, 200);
  const wb = await readWorkbook(response);
  const ws = wb.getWorksheet(jenis === 'supir' ? 'Sopir Fixture' : 'Operasional & BBM')!;
  assert.equal(ws.rowCount, jenis === 'supir' ? 1506 : 1502);
  assert.equal(ws.lastRow!.getCell(6).result ?? ws.lastRow!.getCell(6).value, 200000);
  if (jenis === 'supir') assert.equal(wb.getWorksheet('Ringkasan Per Sopir')!.getRow(2).getCell(3).value, 0, 'Catatan tanpa bukti bukan pengangkutan terverifikasi');
  const pages = s.hits.filter((hit) => hit.table === 'laporan_operasional' && !hit.url.searchParams.has('bukti.created_at'));
  assert.deepEqual(pages.map(({ url }) => url.searchParams.get('offset')), ['0', '1000']);
  for (const { url } of pages) {
    assert.equal(url.searchParams.get('limit'), '1000');
    assert.equal(url.searchParams.get('order'), 'tanggal_operasional.desc,id.asc');
    assert.equal(url.searchParams.get('personil'), jenis === 'supir' ? null : 'ilike.Sopir Fixture');
    assert.deepEqual(url.searchParams.getAll('tanggal_operasional'), ['gte.2026-12-11T17:00:00.000Z', 'lte.2026-12-12T16:59:59.999Z']);
  }
});

for (const [jenis, table, fixture, sheet] of [
  ['aduan', 'aduan', complaint, 'Aduan'],
  ['perjalanan', 'perjalanan', journey, 'Perjalanan & Bukti'],
  ['jadwal', 'jadwal_pengangkutan', schedule, 'Jadwal Armada 2026'],
] as const) test(`ekspor ${jenis} tidak terpotong oleh batas respons 1.000 baris`, async () => {
  const rows = repeatRows(fixture, 1500);
  const s = setup({ rows: { [table]: rows } });
  const response = await s.GET(`jenis=${jenis}&from=2026-12-12&to=2026-12-12&sopirId=${ids.sopir}`);
  assert.equal(response.status, 200);
  assert.equal((await readWorkbook(response)).getWorksheet(sheet)!.rowCount, 1501);
  const pages = s.hits.filter((hit) => hit.table === table);
  assert.deepEqual(pages.map(({ url }) => url.searchParams.get('offset')), ['0', '1000']);
  for (const { url } of pages) {
    assert.equal(url.searchParams.get('limit'), '1000');
    assert.match(url.searchParams.get('order')!, /(?:^|,)id\.asc$/);
    if (jenis === 'perjalanan') assert.equal(url.searchParams.get('sopir_id'), `eq.${ids.sopir}`);
  }
});

test('ekspor per supir membaca seluruh halaman bukti dengan filter sopir dan validasi tetap berlaku', async () => {
  const s = setup({ rows: { laporan_operasional: [], bukti_pengangkutan: repeatRows(proof, 1500) } });
  const response = await s.GET(`jenis=supir&from=2026-12-12&to=2026-12-12&sopirId=${ids.sopir}`);
  assert.equal(response.status, 200);
  const wb = await readWorkbook(response);
  assert.equal(wb.getWorksheet('Sopir Fixture')!.rowCount, 1505);
  assert.equal(wb.getWorksheet('Ringkasan Per Sopir')!.getRow(2).getCell(3).value, 1500);
  const pages = s.hits.filter((hit) => hit.table === 'bukti_pengangkutan');
  assert.deepEqual(pages.map(({ url }) => url.searchParams.get('offset')), ['0', '1000']);
  for (const { url } of pages) {
    assert.equal(url.searchParams.get('order'), 'created_at.desc,id.asc');
    assert.equal(url.searchParams.get('status_validasi'), 'eq.valid');
    assert.equal(url.searchParams.get('sopir_id'), `eq.${ids.sopir}`);
    assert.deepEqual(url.searchParams.getAll('created_at'), ['gte.2026-12-11T17:00:00.000Z', 'lte.2026-12-12T16:59:59.999Z']);
  }
});

test('ekspor per supir menemukan kru yang baru tersedia pada halaman kedua jadwal', async () => {
  const rows = repeatRows(schedule, 1500).map((row, i) => ({ ...row, pengemudi: i === 1499 ? 'Sopir Fixture' : 'Sopir Lain', pengangkut: 'Kru Halaman Kedua' }));
  const s = setup({ rows: { jadwal_pengangkutan: rows, laporan_operasional: [] } });
  const response = await s.GET('jenis=supir&from=2026-12-12&to=2026-12-12');
  assert.equal(response.status, 200);
  assert.equal((await readWorkbook(response)).getWorksheet('Sopir Fixture')!.getRow(5).getCell(2).value, 'Sopir Fixture (Personel: Kru Halaman Kedua)');
  const pages = s.hits.filter((hit) => hit.table === 'jadwal_pengangkutan');
  assert.deepEqual(pages.map(({ url }) => url.searchParams.get('offset')), ['0', '1000']);
  assert.ok(pages.every(({ url }) => url.searchParams.get('order') === 'id.asc'));
});

test('ekspor per supir menyertakan sopir aktif pada halaman kedua profil', async () => {
  const profiles = Array.from({ length: 1500 }, (_, i) => ({ id: `driver-${i}`, nama_lengkap: `Sopir ${String(i).padStart(4, '0')}` }));
  profiles[1499] = { id: ids.sopir, nama_lengkap: 'Z Sopir Fixture' };
  const s = setup({ rows: { profiles, laporan_operasional: [{ ...operational, personil: 'Z Sopir Fixture' }], bukti_pengangkutan: [] } });
  const response = await s.GET('jenis=supir&from=2026-12-12&to=2026-12-12');
  assert.equal(response.status, 200);
  const wb = await readWorkbook(response);
  assert.equal(wb.getWorksheet('Ringkasan Per Sopir')!.rowCount, 1502);
  assert.equal(wb.getWorksheet('Z Sopir Fixture')!.getRow(5).getCell(6).value, 150000);
  const pages = s.hits.filter((hit) => hit.table === 'profiles' && hit.url.searchParams.has('role'));
  assert.deepEqual(pages.map(({ url }) => url.searchParams.get('offset')), ['0', '1000']);
  for (const { url } of pages) {
    assert.equal(url.searchParams.get('order'), 'nama_lengkap.asc,id.asc');
    assert.equal(url.searchParams.get('role'), 'eq.sopir');
    assert.equal(url.searchParams.get('is_active'), null, 'Sopir nonaktif tetap dapat memiliki riwayat');
  }
});

test('ekspor berhenti pada baris sentinel 10.001 dan menolak sebelum mengunduh foto', async () => {
  const rows = repeatRows(operational, 10001);
  rows[0].foto_path = 'fixture/photo.png';
  const s = setup({ rows: { laporan_operasional: rows } });
  const response = await s.GET();
  assert.equal(response.status, 400);
  assert.match((await response.json()).error, /10.000.*10001/);
  assert.deepEqual(s.downloads, []);
  const pages = s.hits.filter((hit) => hit.table === 'laporan_operasional');
  assert.equal(pages.length, 11);
  assert.equal(pages.at(-1)!.url.searchParams.get('offset'), '10000');
  assert.equal(pages.at(-1)!.url.searchParams.get('limit'), '1');
});

test('ekspor menerima tepat 10.000 baris setelah halaman sentinel kosong', async () => {
  const s = setup({ rows: { aduan: repeatRows(complaint, 10000) } });
  const response = await s.GET('jenis=aduan&from=2026-12-12&to=2026-12-12');
  assert.equal(response.status, 200);
  assert.equal((await readWorkbook(response)).getWorksheet('Aduan')!.rowCount, 10001);
  assert.equal(s.hits.filter((hit) => hit.table === 'aduan').at(-1)!.url.searchParams.get('offset'), '10000');
});

test('ekspor semua menolak batas gabungan sebelum foto operasional dibaca', async () => {
  const s = setup({ rows: {
    laporan_operasional: [{ ...operational, foto_path: 'fixture/photo.png' }],
    aduan: repeatRows(complaint, 10000), perjalanan: [], jadwal_pengangkutan: [],
  } });
  const response = await s.GET('jenis=semua&from=2026-12-12&to=2026-12-12');
  assert.equal(response.status, 400);
  assert.match((await response.json()).error, /10.000.*10001/);
  assert.deepEqual(s.downloads, []);
});

for (const [table, fixture] of [
  ['profiles', { id: 'other-driver', nama_lengkap: 'Sopir Lain' }],
  ['jadwal_pengangkutan', schedule],
  ['bukti_pengangkutan', proof],
] as const) test(`ekspor per supir menolak sumber ${table} di atas 10.000 baris tanpa mengekspor hasil terpotong`, async () => {
  const s = setup({ rows: { [table]: repeatRows(fixture, 10001) } });
  const response = await s.GET('jenis=supir&from=2026-12-12&to=2026-12-12');
  assert.equal(response.status, 400);
  assert.match((await response.json()).error, /10.000/);
  assert.deepEqual(s.downloads, []);
});

for (const [jenis, table, fixture] of [
  ['operasional', 'laporan_operasional', operational], ['aduan', 'aduan', complaint],
  ['perjalanan', 'perjalanan', journey], ['jadwal', 'jadwal_pengangkutan', schedule],
  ['supir', 'bukti_pengangkutan', proof], ['supir', 'jadwal_pengangkutan', schedule],
] as const) test(`ekspor ${jenis} gagal ketika halaman kedua ${table} gagal`, async () => {
  const s = setup({ rows: { [table]: repeatRows(fixture, 1500) }, failTable: table, failOffset: 1000 });
  const response = await s.GET(`jenis=${jenis}&from=2026-12-12&to=2026-12-12`);
  assert.equal(response.status, 500);
  assert.ok((await response.json()).error);
  assert.deepEqual(s.downloads, []);
});

for (const jenis of ['jadwal', 'semua']) test(`ekspor ${jenis} memberi label Jadwal Armada 2026 hanya untuk baris tahun 2026`, async () => {
  const s = setup({ rows: { jadwal_pengangkutan: [
    { ...schedule, id: 'schedule-2025', tahun: 2025, lokasi: 'TPS Tahun 2025' },
    { ...schedule, id: 'schedule-2026', tahun: 2026, lokasi: 'TPS Tahun 2026' },
    { ...schedule, id: 'schedule-2027', tahun: 2027, lokasi: 'TPS Tahun 2027' },
  ] } });
  const response = await s.GET(`jenis=${jenis}&from=2026-12-12&to=2026-12-12`);
  assert.equal(response.status, 200);
  const ws = (await readWorkbook(response)).getWorksheet('Jadwal Armada 2026')!;
  assert.equal(ws.rowCount, 2);
  assert.equal(ws.getRow(2).getCell(6).value, 'TPS Tahun 2026');
  assert.equal(s.hits.find((hit) => hit.table === 'jadwal_pengangkutan')!.url.searchParams.get('tahun'), 'eq.2026');
});

test('rekap bulanan menggabungkan bukti Valid, snapshot kru dan penugasan tanpa menggandakan BBM', async () => {
  const verified = { ...proof, lokasi_nama: 'TPS A', foto_path: 'a.png', created_at: '2026-12-31T16:59:59.000Z',
    perjalanan: { armada_id: 'armada-a', armada: operational.armada } };
  const s = setup({ rows: {
    profiles: [{ id: ids.sopir, nama_lengkap: 'Sopir Fixture' }, { id: sopirSenama, nama_lengkap: 'Sopir B' }],
    laporan_operasional: [{ ...operational, sopir_id: ids.sopir, armada_id: 'armada-a', lokasi: 'TPS A',
      pengangkut: 'Kru Saat Dicatat', bukti_id: ids.bukti, bukti: verified }],
    bukti_pengangkutan: [verified, { ...verified, id: 'valid-ab', lokasi_nama: 'TPS AB', foto_path: 'ab.png' },
      { ...verified, id: 'pending', lokasi_nama: 'TPS C', status_validasi: 'menunggu', foto_path: 'pending.png' },
      { ...verified, id: 'rejected', lokasi_nama: 'TPS D', status_validasi: 'tidak_valid', foto_path: 'rejected.png' }],
    jadwal_pengangkutan: [
      ...['TPS A', 'TPS AB', 'TPS C'].map((lokasi, i) => ({ ...schedule, id: `a-${i}`, lokasi, armada_id: 'armada-a',
        sopir: { profile_id: ids.sopir }, pengangkut: `Kru ${lokasi}` })),
      { ...schedule, id: 'b', lokasi: 'TPS B', sopir: { profile_id: sopirSenama }, pengemudi: 'Sopir B' },
      { ...schedule, id: 'old', tahun: 2025, lokasi: 'TPS Tahun Lama' },
    ],
  } });
  const response = await s.GET('jenis=supir&from=2026-12-01&to=2026-12-31');
  assert.equal(response.status, 200);
  const wb = await readWorkbook(response);
  const ws = wb.getWorksheet('Sopir Fixture')!;
  const rows = ws.getRows(5, ws.rowCount - 5)!;
  assert.equal(rows.length, 3);
  const a = rows.find(row => row.getCell(4).value === 'TPS A')!;
  const ab = rows.find(row => row.getCell(4).value === 'TPS AB')!;
  const pending = rows.find(row => row.getCell(4).value === 'TPS C')!;
  assert.match(String(a.getCell(2).value), /Kru Saat Dicatat/);
  assert.match(String(ab.getCell(2).value), /Kru TPS AB/);
  assert.match(String(a.getCell(7).value), /31 Desember 2026.*23\.59 WIB/);
  assert.equal(a.getCell(6).value, 150000);
  assert.equal(ab.getCell(6).value, null, 'BBM belum dicatat tidak boleh direka');
  assert.equal(pending.getCell(5).value, 'Belum ada bukti terverifikasi');
  assert.equal(pending.getCell(6).value, null);
  assert.equal(pending.getCell(7).value, null);
  assert.match(String(pending.getCell(9).value), /Belum ada bukti/);
  assert.deepEqual(ws.lastRow!.getCell(6).value, { formula: 'SUM(F5:F7)', result: 150000 });
  assert.equal(ws.getImages().length, 2);
  assert.deepEqual(s.downloads.map(({ path }) => path).sort(), ['a.png', 'ab.png']);
  assert.equal(ws.views[0].state, 'frozen');
  assert.equal((ws.views[0] as { ySplit: number }).ySplit, 4);
  assert.ok(ws.autoFilter);
  assert.equal(wb.getWorksheet('Sopir B')!.getRow(5).getCell(4).value, 'TPS B');
  const summary = wb.getWorksheet('Ringkasan Per Sopir')!;
  const summaryDriver = summary.getRows(2, 2)!.find(row => row.getCell(2).value === 'Sopir Fixture')!;
  assert.equal(summaryDriver.getCell(3).value, 2);
  assert.equal(summaryDriver.getCell(5).value, 1);
  assert.deepEqual(summary.lastRow!.getCell(4).value, { formula: 'SUM(D2:D3)', result: 150000 });
  assert.equal(s.hits.find(hit => hit.table === 'bukti_pengangkutan')!.url.searchParams.get('status_validasi'), 'eq.valid');
});

for (const waktu of ['2026-11-30T17:00:00+00:00', '2026-12-31T16:59:59.999+00:00']) {
  test(`BBM pada batas bulan WIB tetap direkap untuk timestamp PostgreSQL ${waktu}`, async () => {
    const evidence = { ...proof, created_at: waktu };
    const s = setup({ rows: {
      laporan_operasional: [{ ...operational, tanggal_operasional: waktu, sopir_id: ids.sopir,
        bukti_id: ids.bukti, bukti: evidence }],
      bukti_pengangkutan: [evidence], jadwal_pengangkutan: [],
    } });
    const response = await s.GET('jenis=supir&from=2026-12-01&to=2026-12-31');
    assert.equal(response.status, 200);
    const wb = await readWorkbook(response);
    assert.equal(wb.getWorksheet('Ringkasan Per Sopir')!.getRow(2).getCell(4).result, 150000);
    const detail = wb.getWorksheet('Sopir Fixture')!;
    assert.equal(detail.getRow(5).getCell(6).value, 150000);
    assert.equal(detail.getRow(5).getCell(9).value, 'Valid — BBM dicatat');
  });
}

test('rekap satu sopir memakai identitas eksplisit setelah nama berubah dan menolak foto TPS mirip', async () => {
  const s = setup({ rows: {
    laporan_operasional: [{ ...operational, sopir_id: ids.sopir, personil: 'Nama Lama', armada_id: 'a', lokasi: 'TPS A',
      bukti_id: ids.bukti, bukti: { ...proof, foto_path: 'wrong.png', lokasi_nama: 'TPS AB', perjalanan: { armada_id: 'a', armada: operational.armada } } }],
    bukti_pengangkutan: [],
    jadwal_pengangkutan: [{ ...schedule, lokasi: 'TPS Orang Lain', sopir: { profile_id: sopirSenama } }],
  } });
  const response = await s.GET(`jenis=supir&from=2026-12-01&to=2026-12-31&sopirId=${ids.sopir}`);
  assert.equal(response.status, 200);
  const wb = await readWorkbook(response);
  const ws = wb.getWorksheet('Sopir Fixture')!;
  assert.equal(ws.getRow(5).getCell(4).value, 'TPS A');
  assert.equal(ws.getImages().length, 0);
  assert.deepEqual(s.downloads, []);
  assert.equal(ws.rowCount, 6);
  assert.match(String(ws.getRow(5).getCell(9).value), /tanpa bukti terverifikasi/i);
  assert.equal(wb.getWorksheet('Ringkasan Per Sopir')!.getRow(2).getCell(3).value, 0);
});

test('rekap tidak menebak sopir senama pada data lama dan tetap menjumlahkan BBM sekali', async () => {
  const s = setup({ rows: {
    profiles: [ids.sopir, sopirSenama].map(id => ({ id, nama_lengkap: 'Sopir Fixture' })),
    laporan_operasional: [operational], bukti_pengangkutan: [], jadwal_pengangkutan: [schedule],
  } });
  const wb = await readWorkbook(await s.GET('jenis=supir&from=2026-12-01&to=2026-12-31'));
  assert.equal(wb.getWorksheet('Sopir Fixture'), undefined, 'Nama ambigu tidak boleh diberi riwayat/penugasan');
  assert.equal(wb.getWorksheet('Sopir Fixture (2)'), undefined);
  assert.equal(wb.getWorksheet('Data lama tanpa identitas sopir')!.getRow(5).getCell(6).value, 150000);
  assert.equal(wb.getWorksheet('Ringkasan Per Sopir')!.lastRow!.getCell(4).result, 150000);
});

test('rekap per sopir menerapkan batas 10.000 pada gabungan laporan dan bukti sebelum mengunduh foto', async () => {
  const s = setup({ rows: {
    laporan_operasional: repeatRows(operational, 6000),
    bukti_pengangkutan: repeatRows({ ...proof, foto_path: 'fixture.png' }, 4001),
    jadwal_pengangkutan: [],
  } });
  const response = await s.GET('jenis=supir&from=2026-12-01&to=2026-12-31');
  assert.equal(response.status, 400);
  assert.match((await response.json()).error, /10.000.*10001/);
  assert.deepEqual(s.downloads, []);
});

test('bukti pada awal tahun WIB memakai penugasan tahun baru dan armada aktualnya', async () => {
  const s = setup({ rows: {
    laporan_operasional: [],
    bukti_pengangkutan: [{ ...proof, created_at: '2026-12-31T17:00:00Z' }],
    jadwal_pengangkutan: [
      { ...schedule, tahun: 2026, pengangkut: 'Kru Lama' },
      { ...schedule, id: 'baru', tahun: 2027, pengangkut: 'Kru Baru' },
      { ...schedule, id: 'armada-lain', tahun: 2027, armada_id: 'armada-b', plat_nomor: 'E 5678 YY', pengangkut: 'Kru Armada Lain' },
    ],
  } });
  const wb = await readWorkbook(await s.GET('jenis=supir&from=2027-01-01&to=2027-01-31'));
  const ws = wb.getWorksheet('Sopir Fixture')!;
  assert.match(String(ws.getRow(5).getCell(2).value), /Kru Baru/);
  assert.doesNotMatch(String(ws.getRow(5).getCell(2).value), /Kru Lama|Kru Armada Lain/);
  assert.match(String(ws.getRow(5).getCell(7).value), /1 Januari 2027.*00\.00/);
  assert.match(String(ws.getRow(6).getCell(3).value), /E 5678 YY/);
});

test('rekap bulanan memilih BBM data lama menurut waktu bukti bukan waktu input', async () => {
  const december = { ...proof, id: 'dec-proof', foto_path: 'dec.png', created_at: '2026-12-12T03:00:00.000Z' };
  const november = { ...proof, id: 'nov-proof', foto_path: 'nov.png', created_at: '2026-11-12T03:00:00.000Z' };
  const s = setup({ rows: {
    laporan_operasional: [
      { ...operational, id: 'dec-ops', tanggal_operasional: '2027-01-02T03:00:00.000Z', bukti_id: december.id, bukti: december },
      { ...operational, id: 'nov-ops', bukti_id: november.id, bukti: november, biaya_bbm: 90000 },
    ], bukti_pengangkutan: [december], jadwal_pengangkutan: [],
  } });
  const response = await s.GET('jenis=supir&from=2026-12-01&to=2026-12-31');
  assert.equal(response.status, 200);
  const wb = await readWorkbook(response);
  const ws = wb.getWorksheet('Sopir Fixture')!;
  assert.equal(ws.rowCount, 6);
  assert.equal(ws.getRow(5).getCell(6).value, 150000);
  assert.equal(wb.getWorksheet('Ringkasan Per Sopir')!.lastRow!.getCell(4).result, 150000);
  assert.deepEqual(s.downloads.map(d => d.path), ['dec.png']);
});

test('relasi laporan lama yang salah tidak menyembunyikan bukti Valid sebenarnya', async () => {
  const s = setup({ rows: {
    laporan_operasional: [{ ...operational, armada_id: 'wrong', bukti_id: proof.id, bukti: { ...proof, foto_path: 'correct.png' } }],
    bukti_pengangkutan: [{ ...proof, foto_path: 'correct.png' }], jadwal_pengangkutan: [],
  } });
  const wb = await readWorkbook(await s.GET('jenis=supir&from=2026-12-01&to=2026-12-31'));
  assert.equal(wb.getWorksheet('Ringkasan Per Sopir')!.getRow(2).getCell(3).value, 1);
  assert.equal(wb.getWorksheet('Ringkasan Per Sopir')!.lastRow!.getCell(4).result, 150000);
  assert.equal(wb.getWorksheet('Sopir Fixture')!.getImages().length, 1);
});

test('dua biaya historis satu bukti tetap dua biaya tetapi hanya satu realisasi dan foto', async () => {
  const s = setup({ rows: {
    laporan_operasional: [150000, 20000].map((biaya_bbm, i) => ({ ...operational, id: `dup-${i}`, biaya_bbm,
      bukti_id: proof.id, bukti: { ...proof, foto_path: 'once.png' } })),
    bukti_pengangkutan: [{ ...proof, foto_path: 'once.png' }], jadwal_pengangkutan: [],
  } });
  const wb = await readWorkbook(await s.GET('jenis=supir&from=2026-12-01&to=2026-12-31'));
  assert.equal(wb.getWorksheet('Ringkasan Per Sopir')!.getRow(2).getCell(3).value, 1);
  assert.equal(wb.getWorksheet('Ringkasan Per Sopir')!.lastRow!.getCell(4).result, 170000);
  assert.equal(wb.getWorksheet('Sopir Fixture')!.getImages().length, 1);
});

test('TPS senama dengan ID berbeda tetap terpisah beserta kru dan status penugasannya', async () => {
  const s = setup({ rows: {
    laporan_operasional: [], bukti_pengangkutan: [{ ...proof, tps_id: 'tps-a', foto_path: 'a.png' }],
    jadwal_pengangkutan: ['a','b'].map(id => ({ ...schedule, id, tps_id: `tps-${id}`, pengangkut: `Kru ${id}` })),
  } });
  const wb = await readWorkbook(await s.GET('jenis=supir&from=2026-12-01&to=2026-12-31'));
  const ws = wb.getWorksheet('Sopir Fixture')!;
  assert.equal(ws.rowCount, 7);
  assert.match(String(ws.getRow(5).getCell(2).value), /Kru a/);
  assert.doesNotMatch(String(ws.getRow(5).getCell(2).value), /Kru b/);
  assert.match(String(ws.getRow(6).getCell(2).value), /Kru b/);
  assert.equal(wb.getWorksheet('Ringkasan Per Sopir')!.getRow(2).getCell(5).value, 1);
});
