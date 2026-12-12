import assert from 'node:assert/strict';
import test from 'node:test';
import { createClient } from '@supabase/supabase-js';
import type { Element } from '../kabid/test-helpers.mjs';

const { find, loadTs, text }: typeof import('../kabid/test-helpers.mjs') = await import(new URL('../kabid/test-helpers.mts', import.meta.url).href);
const date = await import(new URL('../../lib/format/date.ts', import.meta.url).href);
const bukti = await import(new URL('../../lib/sopir/bukti.ts', import.meta.url).href);
const { Alert } = loadTs<{ Alert: (props: unknown) => Element }>(new URL('../../components/ui/Alert.tsx', import.meta.url));
const trip = { id: 'trip-a', armada_id: 'truck-a', mulai_at: '2026-12-12T01:00:00Z', armada: { id: 'truck-a', plat_nomor: 'E 100 A', jenis: 'Dump Truck', wilayah: 'Kuningan' } };
const assignment = { id: 'jadwal-a', sopir_id: 'sopir-a', lokasi: 'TPS Pasar', armada_id: 'truck-a', plat_nomor: 'E 100 A', armada: trip.armada, senin: true, selasa: true, rabu: true, kamis: true, jumat: true, sabtu: true, minggu: true };

function setup(options: { active?: boolean; failure?: 'active' | 'progress' | 'count' | 'jadwal' | 'bukti' } = {}) {
  const requests: URL[] = [];
  const client = createClient('https://supabase.example.test', 'test-key', {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: async (url, init) => {
      const parsed = new URL(String(url));
      requests.push(parsed);
      const table = parsed.pathname.split('/').at(-1);
      const activeQuery = table === 'perjalanan' && parsed.searchParams.has('status');
      const failed = (options.failure === 'active' && activeQuery)
        || (options.failure === 'progress' && table === 'perjalanan' && !activeQuery)
        || (options.failure === 'count' && init?.method === 'HEAD')
        || (options.failure === 'jadwal' && table === 'jadwal_pengangkutan')
        || (options.failure === 'bukti' && table === 'bukti_pengangkutan');
      if (failed) return new Response(JSON.stringify({ code: '42501', message: 'permission denied for table private_data', details: null, hint: null }), { status: 403 });
      assert.ok(['perjalanan', 'jadwal_pengangkutan', 'bukti_pengangkutan'].includes(table ?? ''), `Kueri tak terduga: ${parsed}`);
      const rows = table === 'jadwal_pengangkutan' ? [assignment] : activeQuery && options.active !== false ? [trip] : [];
      return new Response(init?.method === 'HEAD' ? null : JSON.stringify(rows), { headers: { 'Content-Type': 'application/json', 'Content-Range': '0-0/0' } });
    } },
  });
  const { ambilJadwalSopir } = loadTs<{ ambilJadwalSopir: (...args: unknown[]) => unknown }>(new URL('../../lib/sopir/jadwal.ts', import.meta.url), {
    'server-only': {}, '@/lib/format/date': date,
  });
  const dependencies: Record<string, unknown> = {
    '@/lib/auth/guard': { requireRole: async () => ({ user: { id: 'sopir-a' }, profile: { nama_lengkap: 'Sopir A', username: 'sopir-a' } }) },
    '@/lib/supabase/server': { createClient: async () => client },
    '@/lib/format/date': date,
    '@/lib/sopir/bukti': bukti,
    '@/lib/sopir/jadwal': { ambilJadwalSopir },
    '@/lib/jadwal': { formatSesiLabel: (value: string) => value },
    'next/link': { default: 'a' },
    'next/navigation': { redirect: (href: string) => { throw new Error(`REDIRECT ${href}`); } },
    '@/components/ui/Alert': { Alert },
    '@/components/ui/Card': { Card: 'section' },
    '@/components/ui/Badge': { Badge: 'span' },
    '@/components/layout/SopirNav': { SopirNav: 'nav' },
    './FormMulaiPerjalanan': { FormMulaiPerjalanan: 'start-form' },
    './JadwalSopir': { JadwalSopir: 'schedule' },
    './DurasiPerjalanan': { DurasiPerjalanan: 'duration' },
    './PelacakGPS': { PelacakGPS: 'gps-tracker' },
    './perjalanan/PelacakGPS': { PelacakGPS: 'gps-tracker' },
    './FormAkhiriPerjalanan': { FormAkhiriPerjalanan: 'end-form' },
    './FormUnggahBukti': { FormUnggahBukti: 'proof-form' },
    '@/lib/storage/idrive': {},
  };
  dependencies['@/lib/sopir/query-error'] = loadTs(new URL('../../lib/sopir/query-error.tsx', import.meta.url), { '@/components/ui/Alert': { Alert } });
  const render = async (path: string, props: unknown = {}) => {
    const page = loadTs<{ default: (props: unknown) => Promise<Element> }>(new URL(path, import.meta.url), dependencies);
    return page.default(props);
  };
  return { requests, render };
}

function visible(root: unknown): unknown {
  if (Array.isArray(root)) return root.map(visible);
  if (!root || typeof root !== 'object') return root;
  const node = root as Element;
  if (typeof node.type === 'function') return visible((node.type as (props: unknown) => unknown)(node.props));
  return { ...node, props: { ...node.props, children: visible(node.props?.children) } };
}

test('layout Sopir memasang satu tracker perjalanan yang sama untuk dashboard, bukti, dan akhiri', async () => {
  const s = setup();
  for (const child of ['dashboard', 'bukti', 'akhiri']) {
    const tree = await s.render('./layout.tsx', { children: child });
    const tracker = find(tree, node => node.type === 'gps-tracker');
    assert.ok(tracker, 'GPS harus dimiliki layout bersama');
    assert.equal(tracker.props?.perjalananId, 'trip-a');
    assert.equal(tracker.props?.armadaId, 'truck-a');
    assert.equal((tracker as Element & { key: string }).key, 'trip-a');
    assert.match(text(tree), new RegExp(child));
  }
  const page = await s.render('./perjalanan/page.tsx');
  assert.equal(find(page, node => node.type === 'gps-tracker'), undefined, 'Halaman perjalanan tidak boleh memasang tracker kedua');
});

test('layout tanpa perjalanan aktif tidak memasang tracker', async () => {
  const s = setup({ active: false });
  const tree = await s.render('./layout.tsx', { children: 'dashboard' });
  assert.equal(find(tree, node => node.type === 'gps-tracker'), undefined);
  assert.match(text(tree), /dashboard/);
});

for (const path of ['./layout.tsx', './page.tsx', './perjalanan/page.tsx', './perjalanan/akhiri/page.tsx', './perjalanan/bukti/page.tsx']) {
  test(`gagal membaca perjalanan aktif pada ${path} memberi pesan coba lagi tanpa status kosong atau redirect`, async () => {
    const s = setup({ failure: 'active' });
    const tree = visible(await s.render(path, { searchParams: Promise.resolve({ tab: 'mulai' }), children: 'konten-operasional' }));
    const alert = find(tree, node => node.props?.role === 'alert');
    assert.ok(alert);
    assert.match(text(alert), /perjalanan[\s\S]*koneksi[\s\S]*coba lagi/i);
    assert.doesNotMatch(text(tree), /Belum ada armada|Tidak Ada Jadwal|permission denied|private_data/);
    assert.equal(find(tree, node => node.type === 'start-form' || node.type === 'end-form' || node.type === 'gps-tracker'), undefined);
    assert.ok(find(alert, node => node.type === 'a' && /Coba lagi/i.test(text(node))));
  });
}

for (const tab of ['dashboard', 'mulai', 'jadwal']) {
  for (const failure of ['progress', 'jadwal'] as const) test(`dashboard tab ${tab} tidak memperlakukan kegagalan ${failure} sebagai jadwal atau progres kosong`, async () => {
    const s = setup({ active: false, failure });
    const tree = visible(await s.render('./page.tsx', { searchParams: Promise.resolve({ tab }) }));
    assert.ok(find(tree, node => node.props?.role === 'alert'));
    assert.match(text(tree), /koneksi[\s\S]*coba lagi/i);
    assert.doesNotMatch(text(tree), /Belum ada armada|Tidak Ada Jadwal|permission denied/);
    assert.equal(find(tree, node => node.type === 'start-form' || node.type === 'schedule'), undefined);
    assert.ok(find(tree, node => node.type === 'a' && node.props?.href === `/sopir?tab=${tab}`));
  });
}

test('kegagalan hitung bukti tidak ditampilkan sebagai nol atau membuka form akhiri', async () => {
  const s = setup({ failure: 'count' });
  const tree = visible(await s.render('./perjalanan/akhiri/page.tsx'));
  assert.match(text(tree), /bukti[\s\S]*koneksi[\s\S]*coba lagi/i);
  assert.ok(find(tree, node => node.props?.role === 'alert'));
  assert.doesNotMatch(text(tree), /0 Foto Terunggah/);
  assert.equal(find(tree, node => node.type === 'end-form'), undefined);
});

for (const path of ['./perjalanan/page.tsx', './perjalanan/bukti/page.tsx']) {
for (const failure of ['jadwal', 'bukti'] as const) test(`kegagalan ${failure} pada ${path} memiliki pesan dan tautan coba lagi`, async () => {
  const tree = visible(await setup({ failure }).render(path, { searchParams: Promise.resolve({}) }));
  assert.ok(find(tree, node => node.props?.role === 'alert'));
  assert.match(text(tree), /koneksi[\s\S]*coba lagi/i);
  assert.ok(find(tree, node => node.type === 'a' && node.props?.href === `/sopir${path.slice(1, -9)}`));
});
}
