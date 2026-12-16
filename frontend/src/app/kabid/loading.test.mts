import assert from 'node:assert/strict';
import test from 'node:test';
import type { Element } from './test-helpers.mjs';

const { find, loadTs, text }: typeof import('./test-helpers.mjs') = await import(
  new URL('./test-helpers.mts', import.meta.url).href
);

test('pemuatan Kabid mengumumkan status dan menyembunyikan placeholder dari pembaca layar', () => {
  const { default: Loading } = loadTs<{ default: () => Element }>(new URL('./loading.tsx', import.meta.url));
  const tree = Loading();
  const status = find(tree, node => node.props?.role === 'status');
  assert.equal(status?.props?.['aria-busy'], true);
  assert.match(text(status), /Memuat halaman/);
  assert.ok(find(tree, node => node.props?.['aria-hidden'] === true));
  assert.equal(find(tree, node => ['button', 'input', 'select', 'a'].includes(String(node.type))), undefined);
});
