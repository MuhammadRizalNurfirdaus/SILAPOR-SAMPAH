import assert from 'node:assert/strict';
import test from 'node:test';
import type { Element } from '../test-helpers.mjs';

const { find, hooks, loadTs, text }: typeof import('../test-helpers.mjs') = await import(new URL('../test-helpers.mts', import.meta.url).href);

const { Alert } = loadTs<{ Alert: (props: unknown) => Element }>(new URL('../../../components/ui/Alert.tsx', import.meta.url));
const laporan = await import(new URL('../../../lib/kabid/laporan.ts', import.meta.url).href);

for (const failure of ['throw', 'returned']) test(`jaringan ekspor ${failure} menampilkan petunjuk Indonesia, mempertahankan filter dan bisa dicoba ulang`, async (t) => {
  const h = hooks();
  const requests: URL[] = [];
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    requests.push(new URL(url, 'http://localhost'));
    if (failure === 'throw') throw new TypeError('Failed to fetch');
    return new Response(JSON.stringify({ error: 'Failed to fetch' }), {
      status: 500, headers: { 'Content-Type': 'application/json' },
    });
  });
  const { FormLaporan } = loadTs<{ FormLaporan: (props: unknown) => Element }>(new URL('./FormLaporan.tsx', import.meta.url), {
    react: h.react,
    '@/components/ui/Button': { Button: 'button' },
    '@/components/ui/Input': { Input: 'input' },
    '@/components/ui/Select': { Select: 'select' },
    '@/components/ui/Card': { Card: 'section' },
    '@/components/ui/Alert': { Alert },
    '@/lib/kabid/laporan': laporan,
  });
  const render = () => h.render(() => FormLaporan({ sopirList: [{ id: 'sopir-a', nama_lengkap: 'Sopir A' }] }));
  for (const [id, value] of [['ekspor-dari', '2026-12-01'], ['ekspor-sampai', '2026-12-11'], ['ekspor-sopir', 'sopir-a']]) {
    (find(render(), node => node.props?.id === id)!.props!.onChange as (e: unknown) => void)({ target: { value } });
  }
  for (let attempt = 0; attempt < 2; attempt++) {
    await (find(render(), node => node.type === 'form')!.props!.onSubmit as (e: unknown) => Promise<void>)({ preventDefault() {} });
    const tree = render();
    const banner = find(tree, node => node.type === Alert);
    assert.ok(banner);
    const visible = Alert(banner.props);
    assert.equal(visible.props?.role, 'alert');
    assert.match(text(visible), /koneksi.*coba lagi/i);
    assert.doesNotMatch(text(visible), /Failed to fetch|TypeError/);
    assert.equal(find(tree, node => node.props?.id === 'ekspor-dari')?.props?.value, '2026-12-01');
    assert.equal(find(tree, node => node.props?.id === 'ekspor-sampai')?.props?.value, '2026-12-11');
    assert.equal(find(tree, node => node.props?.id === 'ekspor-sopir')?.props?.value, 'sopir-a');
    assert.equal(find(tree, node => node.type === 'button' && node.props?.type === 'submit')?.props?.isLoading, false);
  }
  assert.equal(requests.length, 2);
  assert.deepEqual(Object.fromEntries(requests[0].searchParams), {
    jenis: 'supir', from: '2026-12-01', to: '2026-12-11', sopirId: 'sopir-a',
  });
});

for (const [bulan, akhir] of [['2026-02', '2026-02-28'], ['2028-02', '2028-02-29'], ['2026-04', '2026-04-30'], ['2026-12', '2026-12-31']]) {
  test(`ekspor bulanan ${bulan} mengirim seluruh bulan untuk semua sopir`, async (t) => {
    const h = hooks();
    let requested: URL | undefined;
    t.mock.method(globalThis, 'fetch', async (url: string) => {
      requested = new URL(url, 'http://localhost');
      return Response.json({ error: 'fixture' }, { status: 400 });
    });
    const { FormLaporan } = loadTs<{ FormLaporan: (props: unknown) => Element }>(new URL('./FormLaporan.tsx', import.meta.url), {
      react: h.react, '@/components/ui/Button': { Button: 'button' }, '@/components/ui/Input': { Input: 'input' },
      '@/components/ui/Select': { Select: 'select' }, '@/components/ui/Card': { Card: 'section' },
      '@/components/ui/Alert': { Alert }, '@/lib/kabid/laporan': laporan,
    });
    const render = () => h.render(() => FormLaporan({ sopirList: [] }));
    const month = find(render(), node => node.props?.id === 'ekspor-bulan');
    assert.ok(month, 'Pilihan bulan harus tersedia');
    (month.props!.onChange as (e: unknown) => void)({ target: { value: bulan } });
    assert.equal(find(render(), node => node.props?.id === 'ekspor-dari')?.props?.value, `${bulan}-01`);
    assert.equal(find(render(), node => node.props?.id === 'ekspor-sampai')?.props?.value, akhir);
    await (find(render(), node => node.type === 'form')!.props!.onSubmit as (e: unknown) => Promise<void>)({ preventDefault() {} });
    assert.deepEqual(Object.fromEntries(requested!.searchParams), { jenis: 'supir', from: `${bulan}-01`, to: akhir, sopirId: 'semua' });
  });
}
