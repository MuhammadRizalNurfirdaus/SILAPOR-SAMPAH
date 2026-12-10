import assert from 'node:assert/strict';
import test from 'node:test';

const { tpsSchema } = await import(new URL('./tps.ts', import.meta.url).href);

test('TPS: tambah dan ubah menerima nama dan alamat tanpa kecamatan', () => {
  assert.deepEqual(tpsSchema.parse({ nama: '  TPS Pasar  ', alamat: '  Jl. Pasar  ' }), {
    nama: 'TPS Pasar', alamat: 'Jl. Pasar', is_active: true, is_container: false,
  });
  assert.deepEqual(tpsSchema.parse({ nama: 'TPS Pasar', is_active: false }), {
    nama: 'TPS Pasar', is_active: false, is_container: false,
  });
});

test('TPS: nama hingga 250 karakter diterima setelah spasi luar dibuang', () => {
  for (const panjang of [101, 250]) {
    const nama = 'A'.repeat(panjang);
    assert.equal(tpsSchema.parse({ nama: `  ${nama}  ` }).nama, nama);
  }
});

test('TPS: nama kosong, nama di atas 250 karakter, dan alamat terlalu panjang ditolak', () => {
  assert.equal(tpsSchema.safeParse({ nama: ' ' }).success, false);
  assert.equal(tpsSchema.safeParse({ nama: 'A' }).success, false);
  const panjangBerlebih = tpsSchema.safeParse({ nama: 'A'.repeat(251) });
  assert.equal(panjangBerlebih.success, false);
  assert.equal(panjangBerlebih.error?.issues[0]?.message, 'Nama TPS maksimal 250 karakter');
  assert.equal(tpsSchema.safeParse({ nama: 'TPS A', alamat: 'A'.repeat(301) }).success, false);
});

test('TPS: Container opsional bernilai false jika tidak dikirim', () => {
  assert.equal(tpsSchema.parse({ nama: 'TPS Lama' }).is_container, false);
});

test('TPS: pilihan Container dapat dicentang dan dibatalkan', () => {
  assert.equal(tpsSchema.parse({ nama: 'TPS Pasar', is_container: true }).is_container, true);
  assert.equal(tpsSchema.parse({ nama: 'TPS Pasar', is_container: false }).is_container, false);
});

test('TPS: Container harus boolean, bukan teks atau null', () => {
  for (const is_container of ['false', 'true', 'on', 0, 1, null]) {
    assert.equal(tpsSchema.safeParse({ nama: 'TPS Pasar', is_container }).success, false);
  }
});
