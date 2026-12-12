import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import ts from 'typescript';
import { createClient } from '@supabase/supabase-js';

const require = createRequire(import.meta.url);
type Element = { type?: unknown; props?: Record<string, unknown> & { children?: unknown } };

function setup(rows: unknown, status = 200) {
  const requests: URL[] = [];
  const client = createClient('https://supabase.example.test', 'test-key', {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: async (url, init) => {
      requests.push(new URL(String(url)));
      assert.equal(init?.method, 'GET');
      return new Response(JSON.stringify(rows), { status, headers: { 'Content-Type': 'application/json' } });
    } },
  });
  function ClientSuccessCard() {}
  const dependencies: Record<string, unknown> = {
    '@/lib/supabase/admin': { supabaseAdmin: client },
    'next/navigation': { notFound: () => { throw new Error('NOT_FOUND'); } },
    'next/link': { default: () => null },
    '@/components/layout/HeaderDLH': { default: () => null },
    '@/components/layout/Navbar': { default: () => null },
    '@/components/ui/Alert': { Alert: () => null },
    './ClientSuccessCard': { ClientSuccessCard },
  };
  const compiled = ts.transpileModule(readFileSync(new URL('./page.tsx', import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const loaded = { exports: {} as { default: (props: unknown) => unknown } };
  new Function('require', 'module', 'exports', compiled)(
    (id: string) => dependencies[id] ?? require(id), loaded, loaded.exports,
  );
  async function cards(root: unknown): Promise<Element[]> {
    const node = await root as Element;
    if (Array.isArray(node)) return (await Promise.all(node.map(cards))).flat();
    if (!node || typeof node !== 'object') return [];
    if (node.type === ClientSuccessCard) return [node];
    if (typeof node.type === 'function') return cards(node.type(node.props));
    return cards(node.props?.children);
  }
  return {
    requests,
    render: (kode = 'SLP-2612-ABCDEF12') => cards(loaded.exports.default({ params: Promise.resolve({ kode }) })),
  };
}

test('nomor tiket yang tidak ada tidak boleh menampilkan konfirmasi sukses', async () => {
  const s = setup([]);
  await assert.rejects(s.render(), /NOT_FOUND/);
  assert.equal(s.requests.length, 1);
});

test('kode yang salah format ditolak sebelum kueri database', async () => {
  const s = setup([]);
  await assert.rejects(s.render('BUKAN-TIKET'), /NOT_FOUND/);
  assert.equal(s.requests.length, 0);
});

test('spasi dan huruf kecil pada tiket dinormalisasi sebelum lookup', async () => {
  const s = setup([{ kode_tiket: 'SLP-2612-ABCDEF12' }]);
  await s.render(' slp-2612-abcdef12 ');
  assert.equal(s.requests[0].searchParams.get('kode_tiket'), 'eq.SLP-2612-ABCDEF12');
});

test('konfirmasi hanya memakai tiket yang diverifikasi dan mengambil kolom publik', async () => {
  const s = setup([{ kode_tiket: 'SLP-2612-ABCDEF12' }]);
  const cards = await s.render();
  assert.equal(cards.length, 1);
  assert.equal(cards[0].props?.kode, 'SLP-2612-ABCDEF12');
  assert.equal(s.requests.length, 1);
  assert.equal(s.requests[0].pathname, '/rest/v1/aduan');
  assert.equal(s.requests[0].searchParams.get('select'), 'kode_tiket');
  assert.equal(s.requests[0].searchParams.get('kode_tiket'), 'eq.SLP-2612-ABCDEF12');
});

test('gangguan database tidak ditampilkan sebagai aduan berhasil atau tiket tidak ada', async () => {
  const s = setup({ code: '42501', message: 'private detail', details: '', hint: null }, 400);
  assert.deepEqual(await s.render(), []);
  assert.ok(s.requests.length > 0);
});
