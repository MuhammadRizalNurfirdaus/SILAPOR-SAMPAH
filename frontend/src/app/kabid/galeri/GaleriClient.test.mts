import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const compiled = ts.transpileModule(readFileSync(new URL('./GaleriClient.tsx', import.meta.url), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX },
}).outputText;

function setup(outcome: 'success' | 'error' | 'network' = 'success') {
  const states: unknown[] = [];
  let cursor = 0;
  const submissions: Record<string, unknown>[] = [];
  const navigations: string[] = [];
  let refreshes = 0;
  const react = {
    useState: (initial: unknown) => {
      const index = cursor++;
      if (!(index in states)) states[index] = typeof initial === 'function' ? initial() : initial;
      return [states[index], (value: unknown) => {
        states[index] = typeof value === 'function' ? value(states[index]) : value;
      }];
    },
    useMemo: (compute: () => unknown) => compute(),
    useCallback: (callback: unknown) => callback,
    useRef: (value: unknown) => ({ current: value }),
    useEffect: () => {},
  };
  const dependencies: Record<string, unknown> = {
    react,
    'next/image': { default() {} },
    'next/navigation': { useRouter: () => ({ refresh() { refreshes++; }, push(path: string) { navigations.push(path); } }) },
    '../actions': { validasiBuktiAction: async (input: Record<string, unknown>) => {
      submissions.push(input);
      if (outcome === 'network') throw new Error('fixture network failed');
      if (outcome === 'error') return { success: false, error: 'Gagal menyimpan validasi.' };
      return { success: true };
    } },
    '@/lib/format/date': { formatWIB: (value: string) => value },
  };
  type Element = { type?: unknown; props?: Record<string, unknown> & { children?: unknown } };
  const loaded = { exports: {} as { GaleriClient: (props: Record<string, unknown>) => Element } };
  new Function('require', 'module', 'exports', compiled)(
    (id: string) => dependencies[id] ?? (id.startsWith('@/components/') ? { Input() {}, Select() {}, SearchableSelect() {} } : require(id)),
    loaded, loaded.exports,
  );
  const photo = (id: string, note: string | null) => ({ id, signed_url: '/test.png', foto_path: id, created_at: '2026-12-11',
    plat_nomor: id, jenis: 'Arm Roll', sopir_nama: 'Pengemudi', status_validasi: 'menunggu', catatan_validasi: note });
  const a = photo('foto-a', null);
  const b = photo('foto-b', 'catatan B');
  let items = [a, b];
  function render() {
    cursor = 0;
    return loaded.exports.GaleriClient({ items, armadaList: [], sopirList: [], initialFilters: { status: 'menunggu' } });
  }
  function find(root: unknown, predicate: (node: Element) => boolean): Element | undefined {
    if (Array.isArray(root)) return root.map(node => find(node, predicate)).find(Boolean);
    if (!root || typeof root !== 'object') return;
    const node = root as Element;
    return predicate(node) ? node : find(node.props?.children, predicate);
  }
  return { render, find, submissions, navigations, refreshes: () => refreshes, a, b, photo, setItems(next: typeof items) { items = next; } };
}

test('galeri memuat dua foto awal segera dan menunda foto berikutnya', () => {
  const { render, find, a, b, photo, setItems } = setup();
  setItems([a, b, photo('foto-c', null)]);
  const loading: unknown[] = [];
  find(render(), node => {
    if (node.props?.src === '/test.png') loading.push(node.props.loading);
    return false;
  });
  assert.deepEqual(loading, ['eager', 'eager', 'lazy']);
});

for (const status of ['valid', 'tidak_valid'] as const) {
  test(`validasi ${status} memperbarui badge, menutup dialog, dan mempertahankan galeri/filter`, async () => {
    const s = setup();
    (s.find(s.render(), node => node.props?.role === 'button')!.props!.onClick as () => void)();
    const label = status === 'valid' ? '✓ Valid' : '✕ Tidak Valid';
    await (s.find(s.render(), node => node.type === 'button' && node.props?.children === label)!.props!.onClick as () => Promise<void>)();
    const tree = s.render();
    assert.equal(s.find(tree, node => node.type === 'dialog'), undefined);
    assert.ok(s.find(tree, node => node.props?.status === status));
    assert.equal(s.find(tree, node => node.props?.id === 'galeri-status')?.props?.value, 'menunggu');
    assert.deepEqual(s.navigations, []);
    assert.equal(s.refreshes(), 1);
  });

  test(`foto final ${status} tetap dapat dibuka tanpa kontrol perubahan`, () => {
    const s = setup();
    s.setItems([{ ...s.a, status_validasi: status, catatan_validasi: 'Keputusan sebelumnya' }]);
    (s.find(s.render(), node => node.props?.role === 'button')!.props!.onClick as () => void)();
    const tree = s.render();
    assert.ok(s.find(tree, node => node.type === 'dialog'));
    assert.equal(s.find(tree, node => node.type === 'input' && node.props?.maxLength === 300), undefined);
    assert.equal(s.find(tree, node => node.type === 'button' && ['✓ Valid', '✕ Tidak Valid'].includes(String(node.props?.children))), undefined);
    assert.match(JSON.stringify(tree), /final.*tidak dapat diubah/i);
    assert.match(JSON.stringify(tree), /Keputusan sebelumnya/);
    assert.deepEqual(s.submissions, []);
  });
}

for (const outcome of ['error', 'network'] as const) {
  test(`kegagalan ${outcome} mempertahankan dialog, catatan, dan status menunggu`, async () => {
    const s = setup(outcome);
    (s.find(s.render(), node => node.props?.role === 'button')!.props!.onClick as () => void)();
    (s.find(s.render(), node => node.type === 'input' && node.props?.maxLength === 300)!.props!.onChange as (e: unknown) => void)({ target: { value: 'Catatan tersimpan di form' } });
    await (s.find(s.render(), node => node.type === 'button' && node.props?.children === '✓ Valid')!.props!.onClick as () => Promise<void>)();
    const tree = s.render();
    assert.ok(s.find(tree, node => node.type === 'dialog'));
    assert.equal(s.find(tree, node => node.type === 'input' && node.props?.maxLength === 300)?.props?.value, 'Catatan tersimpan di form');
    assert.equal(s.find(tree, node => node.props?.status === 'valid'), undefined);
    assert.ok(s.find(tree, node => node.props?.status === 'menunggu'));
    assert.match(JSON.stringify(tree), /Gagal menyimpan|gangguan jaringan/);
    assert.equal(s.refreshes(), 0);
    assert.deepEqual(s.navigations, []);
  });
}

test('foto yang hilang setelah refresh tidak mengganti target validasi secara diam-diam', async () => {
  const { render, find, submissions, b, setItems } = setup();
  let tree = render();
  (find(tree, node => node.props?.role === 'button')!.props!.onClick as () => void)();
  tree = render();
  (find(tree, node => node.type === 'input' && node.props?.maxLength === 300)!.props!.onChange as (e: unknown) => void)({ target: { value: 'catatan A' } });
  tree = render();
  await (find(tree, node => node.type === 'button' && node.props?.children === '✓ Valid')!.props!.onClick as () => Promise<void>)();
  setItems([b]);
  tree = render();
  assert.equal(find(tree, node => node.props?.['aria-label'] === 'Tutup lightbox'), undefined,
    'Lightbox harus tertutup ketika foto terpilih hilang dari hasil filter');
  (find(tree, node => node.props?.role === 'button')!.props!.onClick as () => void)();
  tree = render();
  assert.equal(find(tree, node => node.type === 'input' && node.props?.maxLength === 300)?.props?.value, 'catatan B');
  await (find(tree, node => node.type === 'button' && node.props?.children === '✓ Valid')!.props!.onClick as () => Promise<void>)();
  assert.deepEqual(submissions.map(input => [input.bukti_id, input.catatan_validasi]), [['foto-a', 'catatan A'], ['foto-b', 'catatan B']]);
});
