import assert from 'node:assert/strict';
import test from 'node:test';
import { createClient } from '@supabase/supabase-js';
import type { Element } from '../test-helpers.mjs';

const { find, loadTs, text }: typeof import('../test-helpers.mjs') = await import(new URL('../test-helpers.mts', import.meta.url).href);

const date = await import(new URL('../../../lib/format/date.ts', import.meta.url).href);
const expiry = await import(new URL('../../../lib/kabid/aduan-expiry.ts', import.meta.url).href).catch(() => null);
const { Alert } = loadTs<{ Alert: (props: unknown) => Element }>(new URL('../../../components/ui/Alert.tsx', import.meta.url));

function setup() {
  const requests: URL[] = [];
  const client = createClient('https://supabase.example.test', 'test-key', {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: async (url, init) => {
      const parsed = new URL(String(url));
      requests.push(parsed);
      assert.equal(init?.method, 'GET');
      assert.ok(['/rest/v1/tps', '/rest/v1/aduan'].includes(parsed.pathname));
      return new Response(JSON.stringify(parsed.pathname === '/rest/v1/tps'
        ? [{ id: 'tps-a', nama: 'TPS Pasar', kecamatan: 'Kuningan' }] : []), {
        headers: { 'Content-Type': 'application/json', 'Content-Range': '0-0/0' },
      });
    } },
  });
  const page = loadTs<{ default: (props: unknown) => Promise<Element> }>(new URL('./page.tsx', import.meta.url), {
    '@/lib/supabase/server': { createClient: async () => client },
    '@/lib/supabase/admin': { supabaseAdmin: null },
    '@/lib/storage/idrive': { deleteObject: async () => {} },
    '@/lib/format/date': date,
    '@/lib/kabid/aduan-expiry': expiry,
    'next/link': { default: 'a' },
    '@/components/ui/Alert': { Alert },
    '@/components/ui/Card': { Card: 'section' },
    '@/components/ui/Badge': { Badge: 'span' },
    '@/components/ui/TableCard': { TableCard: 'test-table' },
    './AduanFilterBar': { AduanFilterBar: 'test-filter' },
  });
  return { requests, render: (params: unknown) => page.default({ searchParams: Promise.resolve(params) }) };
}

for (const params of [
  { from: 'abc', to: '2026-12-12' },
  { from: '2026-02-30', to: '2026-12-12' },
  { from: '2026-12-12', to: '2026-12-01' },
  { from: '2026-12-01', to: 'abc' },
  { from: ['2026-12-01', '2026-12-02'], to: '2026-12-12' },
]) {
  test(`filter tanggal aduan tidak valid ditampilkan tanpa kueri: ${JSON.stringify(params)}`, async () => {
    const s = setup();
    const tree = await s.render({ ...params, status: 'diproses', tpsId: 'tps-a' });
    const banner = find(tree, node => node.type === Alert);
    assert.ok(banner, 'Filter tidak valid perlu pesan validasi');
    const visible = Alert(banner.props);
    assert.equal(visible.props?.role, 'alert');
    assert.match(text(visible), /[Tt]anggal/);
    assert.doesNotMatch(text(visible), /Invalid|RangeError/);
    assert.equal(s.requests.filter(url => url.pathname === '/rest/v1/aduan').length, 0);
    const filters = find(tree, node => node.type === 'test-filter');
    assert.equal(filters?.props?.initialStatus, 'diproses');
    assert.equal(filters?.props?.initialTpsId, 'tps-a');
    assert.equal(filters?.props?.initialTo, params.to);
    if (typeof params.from === 'string') assert.equal(filters?.props?.initialFrom, params.from);
    assert.equal(find(tree, node => node.type === 'test-table'), undefined);
  });
}

for (const [params, expected] of [
  [{ from: '2028-02-29', to: '2028-02-29' }, ['gte.2028-02-28T17:00:00.000Z', 'lte.2028-02-29T16:59:59.999Z']],
  [{ from: '2026-12-01' }, ['gte.2026-11-30T17:00:00.000Z']],
  [{ to: '2026-12-12' }, ['lte.2026-12-12T16:59:59.999Z']],
  [{}, []],
] as const) {
  test(`rentang aduan valid memakai batas WIB: ${JSON.stringify(params)}`, async () => {
    const s = setup();
    const tree = await s.render(params);
    assert.equal(find(tree, node => node.type === Alert), undefined);
    const query = s.requests.find(url => url.pathname === '/rest/v1/aduan');
    assert.ok(query);
    assert.deepEqual(query.searchParams.getAll('created_at'), expected);
    assert.ok(find(tree, node => node.type === 'test-table'));
  });
}

test('expiry aduan: batas 7 hari, status terbuka, dan tanggal invalid', () => {
  assert.ok(expiry, 'helper kedaluwarsa harus tersedia');
  if (!expiry) return;
  const now = 1_800_000_000_000;
  const sevenDays = 7 * 24 * 60 * 60 * 1000;
  const atBoundary = new Date(now - sevenDays).toISOString();
  const justOlder = new Date(now - sevenDays - 1).toISOString();

  assert.equal(expiry.isAduanExpired('baru', atBoundary, now), false);
  assert.equal(expiry.isAduanExpired('baru', justOlder, now), true);
  assert.equal(expiry.isAduanExpired('diproses', justOlder, now), true);
  assert.equal(expiry.isAduanExpired('selesai', justOlder, now), false);
  assert.equal(expiry.isAduanExpired('ditolak', justOlder, now), false);
  assert.equal(expiry.isAduanExpired('baru', 'tanggal salah', now), false);
});

test('daftar aduan menandai aduan baru kedaluwarsa di kartu dan tabel, bukan aduan selesai', async () => {
  const s = setup();
  const tree = await s.render({});
  const table = find(tree, node => node.type === 'test-table');
  assert.ok(table);
  const renderCard = table.props?.renderCard as (item: Record<string, unknown>) => Element;
  const columns = table.props?.columns as Array<{ key: string; render: (item: Record<string, unknown>) => Element }>;
  const createdAt = columns.find(column => column.key === 'created_at')?.render;
  assert.ok(createdAt);
  const item = {
    id: 'aduan-uji', kode_tiket: 'SLP-2612-12345678', nama_pelapor: 'Warga Uji',
    no_telepon: '081234567890', deskripsi_lokasi: 'Lokasi uji laporan sampah',
    status: 'baru', created_at: '2000-01-01T00:00:00.000Z', tps: null,
  };
  assert.match(text(renderCard(item)), /Kedaluwarsa/);
  assert.match(text(createdAt(item)), /Kedaluwarsa/);
  assert.doesNotMatch(text(renderCard({ ...item, status: 'selesai' })), /Kedaluwarsa/);
});

test('hapusAduanLebihSeminggu menghapus aduan berumur > 7 hari beserta fotonya', async () => {
  assert.ok(expiry && 'hapusAduanLebihSeminggu' in expiry);
  if (!expiry) return;
  const calls: { method: string; url: string }[] = [];
  const deletedFiles: string[] = [];
  const mockAdmin = createClient('https://supabase.example.test', 'test-key', {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: async (url, init) => {
        calls.push({ method: init?.method ?? 'GET', url: String(url) });
        if ((init?.method ?? 'GET') === 'GET') {
          return new Response(JSON.stringify([{ id: 'old-1', foto_path: 'aduan/old-1/a.jpg' }]), {
            headers: { 'Content-Type': 'application/json' },
          });
        }
        return new Response(null, { status: 204 });
      },
    },
  });
  const count = await (expiry as {
    hapusAduanLebihSeminggu: (
      client: unknown,
      del: (bucket: string, path: string) => Promise<unknown>,
      now: number
    ) => Promise<number>;
  }).hapusAduanLebihSeminggu(
    mockAdmin,
    async (_bucket: string, path: string) => deletedFiles.push(path),
    1_800_000_000_000
  );
  assert.equal(count, 1);
  assert.equal(calls.some((c) => c.method === 'DELETE'), true);
  assert.deepEqual(deletedFiles, ['aduan/old-1/a.jpg']);
});
