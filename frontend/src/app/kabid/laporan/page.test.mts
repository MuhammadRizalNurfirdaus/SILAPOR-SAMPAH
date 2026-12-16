import assert from 'node:assert/strict';
import test from 'node:test';
import { createClient } from '@supabase/supabase-js';
import type { Element } from '../test-helpers.mjs';

const { loadTs, find }: typeof import('../test-helpers.mjs') = await import(new URL('../test-helpers.mts', import.meta.url).href);
const laporan = await import(new URL('../../../lib/kabid/laporan.ts', import.meta.url).href);
const bukti = await import(new URL('../../../lib/sopir/bukti.ts', import.meta.url).href);
const date = await import(new URL('../../../lib/format/date.ts', import.meta.url).href);
const jadwal = await import(new URL('../../../lib/jadwal.ts', import.meta.url).href);

function setup(fail = false, overflow = false, reject = false, history = false, failProfiles = false) {
  const urls: URL[] = [];
  const client = createClient('https://supabase.example.test', 'test-key', {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: async input => {
      const url = new URL(String(input));
      urls.push(url);
      const offset = Number(url.searchParams.get('offset') || 0);
      if (failProfiles && url.pathname.endsWith('/profiles')) throw new Error('fixture profiles unavailable');
      if (reject && url.pathname.endsWith('/bukti_pengangkutan')) throw new Error('fixture network failure');
      if (fail && url.pathname.endsWith('/bukti_pengangkutan') && offset === 1000) {
        return Response.json({ code: 'XX000', message: 'fixture second page failed' }, { status: 400 });
      }
      const data = history && url.pathname.endsWith('/profiles')
        ? [{ id: 'sopir-a', nama_lengkap: 'Sopir A', username: 'sopira', is_active: true }]
        : history && url.pathname.endsWith('/laporan_operasional')
        ? Array.from({ length: 102 }, (_, i) => ({
          id: `laporan-${i}`, sopir_id: i < 50 ? 'sopir-b' : 'sopir-a',
          tanggal_operasional: '2026-12-12T01:00:00Z', personil: 'Sopir', pengangkut: null,
          lokasi: 'TPS A', biaya_bbm: 10000, foto_path: null, bukti_id: null, catatan: null,
          armada: null, pembuat: null, sopir: null, bukti: null,
        })).filter(row => !url.searchParams.has('sopir_id') || `eq.${row.sopir_id}` === url.searchParams.get('sopir_id'))
          .slice(offset, offset + Number(url.searchParams.get('limit') || 50))
        : url.pathname.endsWith('/bukti_pengangkutan')
        ? Array.from({ length: overflow ? offset < 10000 ? 1000 : 1 : offset === 0 ? 1000 : offset === 1000 ? 1 : 0 }, (_, i) => ({
          id: `bukti-${offset + i}`, foto_path: 'fixture.jpg', sopir_id: 'sopir-a',
          created_at: '2026-12-12T01:00:00Z', status_validasi: 'valid', lokasi_nama: 'TPS A',
          keterangan: null, tps_id: 'tps-a', laporan_operasional: [],
          perjalanan: { armada_id: 'armada-a', armada: { plat_nomor: 'E 1234 AB', jenis: 'Arm Roll' } },
        })) : [];
      const total = history && url.pathname.endsWith('/laporan_operasional')
        ? url.searchParams.has('sopir_id') ? 52 : 102 : data.length;
      return Response.json(data, { headers: { 'content-range': `${offset}-${offset + data.length - 1}/${total}` } });
    } },
  });
  const { default: Page } = loadTs<{ default: (props?: { searchParams: Promise<Record<string, string>> }) => Promise<Element> }>(new URL('./page.tsx', import.meta.url), {
    '@/lib/supabase/server': { createClient: async () => client },
    '@/lib/storage/idrive': { createSignedObjectUrl: async () => '/fixture.jpg' },
    '@/lib/sopir/bukti': bukti,
    '@/lib/format/date': date,
    '@/lib/jadwal': jadwal,
    '@/lib/kabid/laporan': laporan,
    '@/components/ui/Alert': { Alert: 'alert' },
    'next/link': { default: 'a' },
    './FormLaporan': { FormLaporan: 'export-form' },
    './InputLaporanOperasional': { InputLaporanOperasional: 'input-form' },
  });
  return { urls, render: Page };
}

test('form laporan memuat seluruh halaman bukti Valid tanpa batas 60 foto', async () => {
  const s = setup();
  const form = find(await s.render(), node => node.type === 'input-form');
  assert.equal((form?.props?.buktiSopirList as unknown[])?.length, 1001);
  const requests = s.urls.filter(url => url.pathname.endsWith('/bukti_pengangkutan'));
  assert.deepEqual(requests.map(url => url.searchParams.get('offset')), ['0', '1000']);
  assert.ok(requests.every(url => url.searchParams.get('status_validasi') === 'eq.valid'));
});

test('gagal mengambil halaman kedua menampilkan error dan tidak memberi form dengan data terpotong', async () => {
  const s = setup(true);
  const tree = await s.render();
  assert.ok(find(tree, node => node.type === 'alert' && /Gagal memuat/.test(String(node.props?.title))));
  assert.equal(find(tree, node => node.type === 'input-form'), undefined);
});

for (const overflow of [false, true]) test(`ekspor tetap tersedia saat bukti ${overflow ? 'melebihi batas' : 'gagal dimuat'}`, async () => {
  const s = setup(!overflow, overflow);
  assert.ok(find(await s.render(), node => node.type === 'export-form'));
});

test('error jaringan pada halaman ditangani dan profil nonaktif disertakan untuk keunikan nama', async () => {
  const s = setup(false, false, true);
  const tree = await s.render();
  assert.ok(find(tree, node => node.type === 'export-form'));
  const profiles = s.urls.find(url => url.pathname.endsWith('/profiles'))!;
  assert.equal(profiles.searchParams.has('is_active'), false);
});

test('filter sopir diterapkan sebelum pagination agar laporan di luar 50 baris awal tetap ditemukan', async () => {
  const s = setup(false, false, false, true);
  const first = await s.render({ searchParams: Promise.resolve({ tanggal: '2026-12-12', sopir: 'sopir-a' }) });
  assert.equal((find(first, node => node.type === 'input-form')!.props!.initialLogs as unknown[]).length, 50);
  const next = find(first, node => node.type === 'a' && String(node.props?.children).includes('berikutnya'))!;
  assert.match(String(next.props!.href), /sopir=sopir-a/);
  assert.match(String(next.props!.href), /halaman=2/);
  const tree = await s.render({ searchParams: Promise.resolve({ tanggal: '2026-12-12', sopir: 'sopir-a', halaman: '2' }) });
  const query = s.urls.filter(url => url.pathname.endsWith('/laporan_operasional')).at(-1)!.searchParams;
  assert.equal(query.get('sopir_id'), 'eq.sopir-a');
  assert.equal(query.get('offset'), '50');
  const form = find(tree, node => node.type === 'input-form')!;
  assert.equal((form.props!.initialLogs as unknown[]).length, 2);
  assert.equal(form.props!.initialRiwayatSopir, 'sopir-a');
  const previous = find(tree, node => node.type === 'a' && String(node.props?.children).includes('sebelumnya'))!;
  assert.match(String(previous.props!.href), /sopir=sopir-a/);
  assert.match(String(previous.props!.href), /halaman=1/);
  assert.equal(find(tree, node => node.type === 'a' && String(node.props?.children).includes('berikutnya')), undefined);
});

test('nomor halaman pecahan menjadi bilangan bulat dan filter sopir asing kembali ke Semua Sopir', async () => {
  const s = setup(false, false, false, true);
  const tree = await s.render({ searchParams: Promise.resolve({ tanggal: '2026-12-12', sopir: 'asing', halaman: '1.5' }) });
  const query = s.urls.find(url => url.pathname.endsWith('/laporan_operasional'))!.searchParams;
  assert.equal(query.get('offset'), '0');
  assert.equal(query.has('sopir_id'), false);
  assert.equal(find(tree, node => node.type === 'input-form')!.props!.initialRiwayatSopir, 'semua');
});

test('gagal memuat daftar sopir tetap menampilkan pesan error dan bagian ekspor', async () => {
  const s = setup(false, false, false, false, true);
  const tree = await s.render();
  assert.ok(find(tree, node => node.type === 'alert'));
  assert.ok(find(tree, node => node.type === 'export-form'));
  assert.equal(find(tree, node => node.type === 'input-form'), undefined);
});
