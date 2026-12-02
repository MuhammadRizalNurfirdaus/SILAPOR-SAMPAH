import assert from 'node:assert/strict';
import test from 'node:test';

const { buildAduanFilterUrl } = await import(new URL('./filter-url.ts', import.meta.url).href);

test('keeps all selected filters and resets pagination to page one', () => {
  assert.equal(
    buildAduanFilterUrl({
      status: 'diproses',
      from: '2026-11-01',
      to: '2026-11-30',
      tpsId: 'tps-123',
    }),
    '/kabid/aduan?status=diproses&from=2026-11-01&to=2026-11-30&tpsId=tps-123&page=1'
  );
});

test('omits default status and empty filters', () => {
  assert.equal(
    buildAduanFilterUrl({ status: 'semua', from: '', to: '', tpsId: '' }),
    '/kabid/aduan?page=1'
  );
});

test('clearing TPS keeps the other selected filters', () => {
  assert.equal(
    buildAduanFilterUrl({ status: 'baru', from: '2026-11-01', to: '', tpsId: '' }),
    '/kabid/aduan?status=baru&from=2026-11-01&page=1'
  );
});
