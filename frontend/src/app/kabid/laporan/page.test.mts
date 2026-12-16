import assert from 'node:assert/strict';
import test from 'node:test';
import { createClient } from '@supabase/supabase-js';
import type { Element } from '../test-helpers.mjs';

const { loadTs, find }: typeof import('../test-helpers.mjs') = await import(new URL('../test-helpers.mts', import.meta.url).href);
const laporan = await import(new URL('../../../lib/kabid/laporan.ts', import.meta.url).href);
const bukti = await import(new URL('../../../lib/sopir/bukti.ts', import.meta.url).href);
const date = await import(new URL('../../../lib/format/date.ts', import.meta.url).href);
const jadwal = await import(new URL('../../../lib/jadwal.ts', import.meta.url).href);

function setup(fail = false, overflow = false, reject = false) {
  const urls: URL[] = [];
  const client = createClient('https://supabase.example.test', 'test-key', {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: async input => {
      const url = new URL(String(input));
      urls.push(url);
      const offset = Number(url.searchParams.get('offset') || 0);
      if (reject && url.pathname.endsWith('/bukti_pengangkutan')) throw new Error('fixture network failure');
      if (fail && url.pathname.endsWith('/bukti_pengangkutan') && offset === 1000) {
        return Response.json({ code: 'XX000', message: 'fixture second page failed' }, { status: 400 });
      }
      const data = url.pathname.endsWith('/bukti_pengangkutan')
        ? Array.from({ length: overflow ? offset < 10000 ? 1000 : 1 : offset === 0 ? 1000 : offset === 1000 ? 1 : 0 }, (_, i) => ({
          id: `bukti-${offset + i}`, foto_path: 'fixture.jpg', sopir_id: 'sopir-a',
          created_at: '2026-12-12T01:00:00Z', status_validasi: 'valid', lokasi_nama: 'TPS A',
          keterangan: null, tps_id: 'tps-a', laporan_operasional: [],
          perjalanan: { armada_id: 'armada-a', armada: { plat_nomor: 'E 1234 AB', jenis: 'Arm Roll' } },
        })) : [];
      return Response.json(data);
    } },
  });
  const { default: Page } = loadTs<{ default: () => Promise<Element> }>(new URL('./page.tsx', import.meta.url), {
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
