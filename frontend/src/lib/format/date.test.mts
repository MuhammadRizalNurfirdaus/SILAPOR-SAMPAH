import assert from 'node:assert/strict';
import test from 'node:test';

const { resolveTanggalFilter } = await import(new URL('./date.ts', import.meta.url).href);

test('uses the Jakarta date before WIB midnight', () => {
  assert.equal(resolveTanggalFilter(undefined, new Date('2026-12-01T16:59:59Z')), '2026-12-01');
});

test('uses the next Jakarta date at WIB midnight', () => {
  assert.equal(resolveTanggalFilter(undefined, new Date('2026-12-01T17:00:00Z')), '2026-12-02');
});

test('keeps an explicitly empty date filter', () => {
  assert.equal(resolveTanggalFilter('', new Date('2026-12-01T16:59:59Z')), '');
});

test('keeps a supplied date filter', () => {
  assert.equal(resolveTanggalFilter('2026-11-19', new Date('2026-12-01T16:59:59Z')), '2026-11-19');
});

test('ignores an impossible calendar date', () => {
  assert.equal(resolveTanggalFilter('2026-02-31', new Date('2026-12-01T16:59:59Z')), '');
});

test('ignores repeated date query values', () => {
  assert.equal(
    resolveTanggalFilter(['2026-12-01', '2026-12-02'], new Date('2026-12-01T16:59:59Z')),
    ''
  );
});
