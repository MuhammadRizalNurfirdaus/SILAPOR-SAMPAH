import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import ts from 'typescript';
import { createClient } from '@supabase/supabase-js';

const require = createRequire(import.meta.url);
const validation = await import(new URL('../../../lib/validation/aduan.ts', import.meta.url).href);
const imageCheck = await import(new URL('../../../lib/image-check.ts', import.meta.url).href);
const tpsId = '11111111-1111-4111-8111-111111111111';
const png = new Uint8Array(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lF8AAAAASUVORK5CYII=', 'base64'));

function setup(options: { captchaValid?: boolean; failAt?: 'tps' | 'active' | 'rate'; activeCount?: number; ipCount?: number } = {}) {
  const requests: { method: string; url: URL; body?: Record<string, unknown> }[] = [];
  const captcha: { token: string; ip: string }[] = [];
  const uploads: { bucket: string; path: string; bytes: Uint8Array; mime: string }[] = [];
  const client = createClient('https://supabase.example.test', 'test-key', {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: async (input, init) => {
      const url = new URL(String(input));
      const method = init?.method ?? 'GET';
      requests.push({ method, url, body: init?.body ? JSON.parse(String(init.body)) : undefined });
      const stage = url.pathname.endsWith('/tps') ? 'tps' : url.searchParams.has('tps_id') ? 'active' : 'rate';
      if (options.failAt === stage && method !== 'POST') {
        return Response.json({ code: 'XX000', message: 'private database failure', details: 'private detail', hint: null }, { status: 400 });
      }
      if (stage === 'tps') return Response.json({ id: tpsId, is_active: true });
      if (method === 'POST') return Response.json({ kode_tiket: 'SLP-2612-ABC12345' }, { status: 201 });
      const count = stage === 'active' ? options.activeCount ?? 0 : options.ipCount ?? 0;
      return new Response(null, { headers: { 'Content-Range': `*/${count}` } });
    } },
  });
  const dependencies: Record<string, unknown> = {
    '@/lib/supabase/admin': { supabaseAdmin: client },
    '@/lib/validation/aduan': validation,
    '@/lib/image-check': imageCheck,
    '@/lib/turnstile': { verifyTurnstile: async (token: string, ip: string) => {
      captcha.push({ token, ip });
      return options.captchaValid ?? true;
    } },
    '@/lib/storage/idrive': {
      uploadObject: async (bucket: string, path: string, bytes: Uint8Array, mime: string) => uploads.push({ bucket, path, bytes, mime }),
      deleteObject: async () => { throw new Error('Rollback tidak diharapkan dalam skenario ini'); },
    },
  };
  const compiled = ts.transpileModule(readFileSync(new URL('./route.ts', import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  const loaded = { exports: {} as { POST: (request: Request) => Promise<Response> } };
  new Function('require', 'module', 'exports', compiled)(
    (id: string) => dependencies[id] ?? require(id), loaded, loaded.exports,
  );
  return { POST: loaded.exports.POST, requests, captcha, uploads };
}

function form() {
  const data = new FormData();
  data.set('nama_pelapor', 'Pelapor Warga');
  data.set('no_telepon', '081234567890');
  data.set('deskripsi_lokasi', 'Sampah menumpuk di depan TPS pasar.');
  data.set('tps_id', tpsId);
  data.set('pernyataan_keabsahan', 'true');
  data.set('cf-turnstile-response', 'real-token');
  data.set('foto', new File([png], 'sampah.png', { type: 'image/png' }));
  return data;
}

const request = (body: FormData) => new Request('http://localhost/api/aduan', {
  method: 'POST', body, headers: { 'x-forwarded-for': '203.0.113.8, 203.0.113.9' },
});

for (const consent of [undefined, '', 'false', 'on', '1']) {
  test(`persetujuan ${JSON.stringify(consent)} ditolak sebelum CAPTCHA, database, atau unggah`, async () => {
    const s = setup();
    const data = form();
    if (consent === undefined) data.delete('pernyataan_keabsahan');
    else data.set('pernyataan_keabsahan', consent);
    const response = await s.POST(request(data));
    assert.equal(response.status, 422);
    const body = await response.json();
    assert.equal(body.ok, false);
    assert.match(body.message ?? '', /pernyataan.*(wajib|setuju)/i);
    assert.match(body.fields?.pernyataan_keabsahan?.[0] ?? '', /pernyataan.*(wajib|setuju)/i);
    assert.deepEqual(s.captcha, []);
    assert.deepEqual(s.requests, []);
    assert.deepEqual(s.uploads, []);
  });
}

for (const [name, foto] of [
  ['tidak ada', null],
  ['teks', 'sampah.png'],
  ['kosong', new File([], 'sampah.png', { type: 'image/png' })],
  ['melebihi 5 MB', new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'sampah.png', { type: 'image/png' })],
  ['magic bytes palsu', new File(['<script>alert(1)</script>'], 'sampah.jpg', { type: 'image/jpeg' })],
  ['signature PNG palsu', new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47, ...new Array(12).fill(0)])], 'sampah.png', { type: 'image/png' })],
  ['header PNG terpotong', new File([png.slice(0, 8)], 'sampah.png', { type: 'image/png' })],
  ['header JPEG terpotong', new File([new Uint8Array([0xff, 0xd8, 0xff])], 'sampah.jpg', { type: 'image/jpeg' })],
  ['header WebP terpotong', new File(['RIFF1234WEBP'], 'sampah.webp', { type: 'image/webp' })],
  ['MIME berbeda dari signature', new File([png], 'sampah.jpg', { type: 'image/jpeg' })],
  ['MIME non-gambar', new File([png], 'sampah.png', { type: 'text/html' })],
  ['MIME kosong', new File([png], 'sampah.png')],
] as const) {
  test(`foto ${name} ditolak sebelum CAPTCHA, database, atau unggah`, async () => {
    const s = setup();
    const data = form();
    if (foto === null) data.delete('foto');
    else data.set('foto', foto);
    const response = await s.POST(request(data));
    assert.equal(response.status, 422);
    assert.match((await response.json()).foto ?? '', /foto.*(wajib|format|maksimal)/i);
    assert.deepEqual(s.captcha, []);
    assert.deepEqual(s.requests, []);
    assert.deepEqual(s.uploads, []);
  });
}

test('aduan valid memverifikasi CAPTCHA lalu mengunggah ke bucket privat dan menyimpan tiket', async () => {
  const s = setup();
  const response = await s.POST(request(form()));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true, kode: 'SLP-2612-ABC12345' });
  assert.deepEqual(s.captcha, [{ token: 'real-token', ip: '203.0.113.8' }]);
  assert.deepEqual(s.requests.map(({ method }) => method), ['GET', 'HEAD', 'HEAD', 'POST']);
  assert.equal(s.uploads.length, 1);
  assert.equal(s.uploads[0].bucket, 'aduan-foto');
  assert.equal(s.uploads[0].mime, 'image/png');
  assert.deepEqual(s.uploads[0].bytes, png);
  const insert = s.requests[3].body!;
  assert.equal(insert.tps_id, tpsId);
  assert.equal(insert.nama_pelapor, 'Pelapor Warga');
  assert.equal(insert.foto_path, s.uploads[0].path);
  assert.match(String(insert.ip_hash), /^[a-f0-9]{64}$/);
  assert.equal('pernyataan_keabsahan' in insert, false, 'Persetujuan divalidasi tanpa menambah kolom database');
});

test('CAPTCHA gagal menghentikan aduan sebelum database dan unggah', async () => {
  const s = setup({ captchaValid: false });
  const response = await s.POST(request(form()));
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), { ok: false, message: 'Verifikasi keamanan gagal' });
  assert.equal(s.captcha.length, 1);
  assert.deepEqual(s.requests, []);
  assert.deepEqual(s.uploads, []);
});

test('honeypot tetap menghentikan bot tanpa CAPTCHA, database, atau unggah', async () => {
  const s = setup();
  const data = form();
  data.set('website', 'https://spam.example.test');
  const response = await s.POST(request(data));
  assert.deepEqual(await response.json(), { ok: true });
  assert.deepEqual(s.captcha, []);
  assert.deepEqual(s.requests, []);
  assert.deepEqual(s.uploads, []);
});

for (const failAt of ['tps', 'active', 'rate'] as const) {
  test(`kegagalan kueri ${failAt} menghentikan aduan sebelum unggah dan insert`, async () => {
    const s = setup({ failAt });
    const response = await s.POST(request(form()));
    assert.equal(response.status, failAt === 'tps' ? 422 : 500);
    assert.doesNotMatch(JSON.stringify(await response.json()), /private/);
    assert.deepEqual(s.uploads, []);
    assert.ok(s.requests.every(({ method }) => method !== 'POST'));
  });
}

for (const [options, status] of [[{ activeCount: 1 }, 409], [{ ipCount: 5 }, 429]] as const) {
  test(`pembatasan aduan tetap mengembalikan ${status} tanpa unggah atau insert`, async () => {
    const s = setup(options);
    const response = await s.POST(request(form()));
    assert.equal(response.status, status);
    assert.deepEqual(s.uploads, []);
    assert.ok(s.requests.every(({ method }) => method !== 'POST'));
  });
}
