import assert from 'node:assert/strict';
import test from 'node:test';
import { createClient } from '@supabase/supabase-js';
import type { Element } from '../test-helpers.mjs';

const { find, loadTs, text }: typeof import('../test-helpers.mjs') = await import(new URL('../test-helpers.mts', import.meta.url).href);

const date = await import(new URL('../../../lib/format/date.ts', import.meta.url).href);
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
    '@/lib/format/date': date,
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
