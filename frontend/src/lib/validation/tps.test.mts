import assert from 'node:assert/strict';
import test from 'node:test';

const { tpsSchema } = await import(new URL('./tps.ts', import.meta.url).href);

test('TPS: tambah dan ubah menerima nama dan alamat tanpa kecamatan', () => {
  assert.deepEqual(tpsSchema.parse({ nama: '  TPS Pasar  ', alamat: '  Jl. Pasar  ' }), {
    nama: 'TPS Pasar', alamat: 'Jl. Pasar', is_active: true,
  });
  assert.deepEqual(tpsSchema.parse({ nama: 'TPS Pasar', is_active: false }), {
    nama: 'TPS Pasar', is_active: false,
  });
});

test('TPS: nama kosong dan alamat terlalu panjang tetap ditolak', () => {
  assert.equal(tpsSchema.safeParse({ nama: ' ' }).success, false);
  assert.equal(tpsSchema.safeParse({ nama: 'A' }).success, false);
  assert.equal(tpsSchema.safeParse({ nama: 'A'.repeat(101) }).success, false);
  assert.equal(tpsSchema.safeParse({ nama: 'TPS A', alamat: 'A'.repeat(301) }).success, false);
});
