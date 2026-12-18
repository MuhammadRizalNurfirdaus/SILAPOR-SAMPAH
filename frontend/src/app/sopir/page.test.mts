import assert from 'node:assert/strict';
import test from 'node:test';
import { createClient } from '@supabase/supabase-js';
import type { Element } from '../kabid/test-helpers.mjs';

const { find, loadTs, text }: typeof import('../kabid/test-helpers.mjs') = await import(new URL('../kabid/test-helpers.mts', import.meta.url).href);
const date = await import(new URL('../../lib/format/date.ts', import.meta.url).href);
const bukti = await import(new URL('../../lib/sopir/bukti.ts', import.meta.url).href);
const jadwalHelpers = await import(new URL('../../lib/jadwal.ts', import.meta.url).href);
const { Alert } = loadTs<{ Alert: (props: unknown) => Element }>(new URL('../../components/ui/Alert.tsx', import.meta.url));
const trip = { id: 'trip-a', armada_id: 'truck-a', mulai_at: '2026-12-12T01:00:00Z', armada: { id: 'truck-a', plat_nomor: 'E 100 A', jenis: 'Dump Truck', wilayah: 'Kuningan' } };
const assignment = { id: 'jadwal-a', sopir_id: 'sopir-a', sopir: { profile_id: 'sopir-a' }, pengemudi: 'Sopir A', lokasi: 'TPS Pasar', armada_id: 'truck-a', plat_nomor: 'E 100 A', jenis_armada: 'Dump Truck', armada: trip.armada, senin: true, selasa: true, rabu: true, kamis: true, jumat: true, sabtu: true, minggu: true, keterangan: 'Pagi', sesi_2: 'Siang' };

function setup(options: { active?: boolean; assigned?: boolean; completed?: boolean; eligible?: boolean; next?: boolean; failure?: 'active' | 'progress' | 'count' | 'jadwal' | 'bukti' } = {}) {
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
      const rows = table === 'jadwal_pengangkutan' ? options.assigned === false ? [] : [assignment]
        : activeQuery && options.active !== false ? [trip]
        : table === 'perjalanan' && !activeQuery && options.completed ? [{ id: 'trip-done', bukti_pengangkutan: [{ lokasi_nama: 'TPS Pasar', keterangan: null }] }] : [];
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
    '@/lib/jadwal': {
      ...jadwalHelpers,
      formatSesiLabel: (value: string) => value,
      getCurrentSesiWib: () => 'Pagi',
      isJadwalSesuaiWaktuWib: () => options.eligible !== false,
      getJadwalBerikutnya: (_jadwal: unknown, _now: Date, lewatiHariIni = false) => options.next === false ? null : ({
        tanggal: lewatiHariIni ? '2026-12-13' : '2026-12-12', sesi: lewatiHariIni ? 'Pagi' : 'Siang',
        mulai: lewatiHariIni ? '06.00' : '11.00', selesai: lewatiHariIni ? '11.00' : '16.00',
      }),
    },
    'next/link': { default: 'a' },
    'next/navigation': { redirect: (href: string) => { throw new Error(`REDIRECT ${href}`); } },
    '@/components/ui/Alert': { Alert },
    '@/components/ui/QueryAlert': { QueryAlert: 'query-alert' },
    '@/components/auth/LogoutButton': { LogoutButton: 'logout-button' },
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
  const renderSchedule = (props: Record<string, unknown>) => {
    const { JadwalSopir } = loadTs<{ JadwalSopir: (props: unknown) => Element }>(new URL('./JadwalSopir.tsx', import.meta.url), {
      ...dependencies,
    });
    return JadwalSopir({ jadwal: [assignment], nowIso: '2026-12-12T01:00:00Z', ...props });
  };
  return { requests, render, renderSchedule };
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

function links(root: unknown): Element[] {
  const result: Element[] = [];
  find(root, node => { if (node.type === 'a') result.push(node); return false; });
  return result;
}

for (const [url, selected] of [
  ['/sopir', '/sopir'],
  ['/sopir?tab=jadwal', '/sopir?tab=jadwal'],
  ['/sopir?tab=mulai', '/sopir/perjalanan'],
  ['/sopir/perjalanan', '/sopir/perjalanan'],
  ['/sopir/perjalanan/bukti', '/sopir/perjalanan'],
  ['/sopir/perjalanan/akhiri', '/sopir/perjalanan'],
] as const) test(`navigasi tiga tab menandai halaman aktif dengan tepat pada ${url}`, () => {
  const route = new URL(url, 'https://silapor.example');
  const { SopirNav } = loadTs<{ SopirNav: (props: unknown) => Element }>(new URL('../../components/layout/SopirNav.tsx', import.meta.url), {
    'next/link': { default: 'a' }, 'next/navigation': { usePathname: () => route.pathname, useSearchParams: () => route.searchParams },
  });
  for (const desktop of [false, true]) {
    const navLinks = links(SopirNav({ desktop }));
    assert.deepEqual(navLinks.map(node => text(node).trim().replace(/\s+/g, ' ')), ['Beranda', 'Jadwal Saya', 'Perjalanan']);
    assert.deepEqual(navLinks.filter(node => node.props?.['aria-current'] === 'page').map(node => node.props?.href), [selected]);
  }
});

test('menu perjalanan tanpa perjalanan aktif membuka form mulai dan tetap mempertahankan alias lama', async () => {
  const s = setup({ active: false });
  await assert.rejects(s.render('./perjalanan/page.tsx'), /^Error: REDIRECT \/sopir\?tab=mulai$/);
  const alias = await s.render('./page.tsx', { searchParams: Promise.resolve({ tab: 'mulai' }) });
  assert.ok(find(alias, node => node.type === 'start-form'));
});

test('dashboard perjalanan aktif mengutamakan lanjutkan perjalanan', async () => {
  const tree = await setup({ active: true, completed: true }).render('./page.tsx', { searchParams: Promise.resolve({}) });
  assert.ok(links(tree).some(node => node.props?.href === '/sopir/perjalanan' && /Lanjutkan/i.test(text(node))));
  assert.equal(links(tree).some(node => node.props?.href === '/sopir?tab=mulai'), false);
});

test('dashboard TPS selesai menampilkan keberhasilan dan jadwal hari berikutnya meski sesi masih aktif', async () => {
  const tree = await setup({ active: false, completed: true }).render('./page.tsx', { searchParams: Promise.resolve({}) });
  assert.match(text(tree), /tugas hari ini selesai/i);
  assert.match(text(tree), /13 Desember 2026/);
  assert.match(text(tree), /06\.00.*11\.00.*WIB/);
  assert.doesNotMatch(text(tree), /12 Desember 2026/);
  assert.equal(links(tree).some(node => node.props?.href === '/sopir?tab=mulai'), false);
});

test('dashboard hanya menawarkan mulai ketika sesi jadwal sedang aktif', async () => {
  const tree = await setup({ active: false }).render('./page.tsx', { searchParams: Promise.resolve({}) });
  assert.ok(links(tree).some(node => node.props?.href === '/sopir?tab=mulai' && /Mulai Perjalanan/i.test(text(node))));
});

test('dashboard sesi aktif menawarkan mulai dan menyembunyikan jadwal berikutnya yang tersedia', async () => {
  const tree = await setup({ active: false, eligible: true, next: true }).render('./page.tsx', { searchParams: Promise.resolve({}) });
  assert.ok(links(tree).some(node => node.props?.href === '/sopir?tab=mulai' && /Mulai Perjalanan/i.test(text(node))));
  assert.doesNotMatch(text(tree), /jadwal berikutnya|12 Desember 2026/i);
});

test('dashboard di luar sesi menampilkan waktu berikutnya dan tautan jadwal tanpa tombol mulai', async () => {
  const tree = await setup({ active: false, eligible: false }).render('./page.tsx', { searchParams: Promise.resolve({}) });
  assert.match(text(tree), /12 Desember 2026/);
  assert.match(text(tree), /11\.00.*16\.00.*WIB/);
  assert.ok(links(tree).some(node => node.props?.href === '/sopir?tab=jadwal' && /Lihat jadwal/i.test(text(node))));
  assert.equal(links(tree).some(node => node.props?.href === '/sopir?tab=mulai'), false);
});

for (const options of [{ assigned: false }, { eligible: false, next: false }]) test(`dashboard tanpa jadwal berikutnya tidak menawarkan mulai: ${JSON.stringify(options)}`, async () => {
  const tree = await setup({ active: false, ...options }).render('./page.tsx', { searchParams: Promise.resolve({}) });
  assert.equal(links(tree).some(node => node.props?.href === '/sopir?tab=mulai'), false);
  assert.match(text(tree), /hubungi admin|belum ada jadwal berikutnya/i);
});

for (const [name, options, props, expectedHref] of [
  ['sesi aktif', {}, {}, '/sopir?tab=mulai'],
  ['di luar sesi', { eligible: false }, {}, null],
  ['TPS selesai', {}, { semuaTpsSelesaiHariIni: true }, null],
  ['perjalanan aktif tanpa penugasan', {}, { hasActiveTrip: true, jadwal: [] }, '/sopir/perjalanan'],
] as const) test(`jadwal hanya menampilkan aksi perjalanan yang tersedia: ${name}`, () => {
  const tree = setup(options).renderSchedule(props);
  assert.deepEqual(links(tree).map(node => node.props?.href), expectedHref ? [expectedHref] : []);
  if (!expectedHref) assert.equal(find(tree, node => node.type === 'button' && /Mulai Perjalanan/i.test(text(node))), undefined);
});

test('jadwal mempertahankan frekuensi mingguan dan hanya menampilkan armada bersama satu kali', () => {
  const jadwal = [assignment, { ...assignment, id: 'jadwal-b', lokasi: 'TPS Terminal', senin: false, selasa: false, rabu: false, kamis: false }];
  const tree = setup().renderSchedule({ jadwal });
  assert.equal(text(tree).match(/E 100 A/g)?.length, 1);
  assert.match(text(tree), /7 kali\/minggu/);
  assert.match(text(tree), /3 kali\/minggu/);
  const mixed = setup().renderSchedule({ jadwal: [jadwal[0], { ...jadwal[1], plat_nomor: 'E 200 B', jenis_armada: 'Arm Roll' }] });
  for (const [lokasi, plat] of [['TPS Pasar', 'E 100 A'], ['TPS Terminal', 'E 200 B']]) {
    const row = find(mixed, node => node.type === 'li' && text(node).includes(lokasi));
    assert.ok(row);
    assert.match(text(row), new RegExp(plat));
  }
});

for (const [tab, expected] of [['dashboard', 'Dashboard Sopir'], ['jadwal', 'Jadwal Saya'], ['mulai', 'Mulai Perjalanan Armada']] as const) {
  test(`tampilan ${tab} memiliki satu judul utama yang jelas`, async () => {
    const tree = await setup({ active: false }).render('./page.tsx', { searchParams: Promise.resolve({ tab }) });
    const titles: string[] = [];
    find(tree, node => { if (node.type === 'h1') titles.push(text(node).trim()); return false; });
    assert.deepEqual(titles, [expected]);
  });
}

test('jadwal selesai hari ini tetap menaruh jadwal hari ini di atas lalu mengurutkan hari berikutnya (Jumat -> Sabtu -> dst.)', () => {
  const kosong = { senin: false, selasa: false, rabu: false, kamis: false, jumat: false, sabtu: false, minggu: false };
  const jadwal = [
    { ...assignment, ...kosong, id: 'kamis', lokasi: 'TPS Kamis', kamis: true },
    { ...assignment, ...kosong, id: 'minggu', lokasi: 'TPS Minggu', minggu: true },
    { ...assignment, ...kosong, id: 'sabtu', lokasi: 'TPS Sabtu', sabtu: true },
    { ...assignment, ...kosong, id: 'jumat', lokasi: 'TPS Jumat', jumat: true },
  ];
  const tree = setup().renderSchedule({ jadwal, nowIso: '2026-12-18T07:00:00Z', semuaTpsSelesaiHariIni: true });
  const items: string[] = [];
  find(tree, node => { if (node.type === 'li') items.push(text(node)); return false; });
  assert.deepEqual(items.map(s => s.match(/TPS \w+/)?.[0]), ['TPS Jumat', 'TPS Sabtu', 'TPS Minggu', 'TPS Kamis']);
  assert.match(text(tree), /Tugas hari ini selesai/);
  assert.match(text(tree), /Jadwal berikutnya:/);
  assert.match(items[0], /Hari ini \(Selesai\)/);
});
