import assert from 'node:assert/strict';
import test from 'node:test';

const { bandingkanPlat } = await import(new URL('./plat-nomor.ts', import.meta.url).href);

test('plat naik: angka diurutkan numerik setelah kode wilayah', () => {
  const plat = ['E 100 Z', 'E 10 Z', 'B 20 AB', 'E 9 Z'];
  assert.deepEqual(plat.sort((a, b) => bandingkanPlat(a, b, 'asc')), [
    'B 20 AB', 'E 9 Z', 'E 10 Z', 'E 100 Z',
  ]);
});

test('plat turun: membalik urutan wilayah, angka, dan huruf belakang', () => {
  const plat = ['E 9 Z', 'E 10 AA', 'B 20 AB', 'E 10 Z'];
  assert.deepEqual(plat.sort((a, b) => bandingkanPlat(a, b, 'desc')), [
    'E 10 Z', 'E 10 AA', 'E 9 Z', 'B 20 AB',
  ]);
});

test('plat: huruf besar dan spasi luar tidak mengubah kesetaraan', () => {
  assert.ok(bandingkanPlat('  e 10 z  ', 'E 10 Z', 'asc') === 0);
  assert.ok(bandingkanPlat('  e 10 z  ', 'E 10 Z', 'desc') === 0);
});

test('plat kosong: selalu di bawah pada kedua arah', () => {
  for (const arah of ['asc', 'desc'] as const) {
    for (const kosong of [null, undefined, '', '   ']) {
      assert.ok(bandingkanPlat(kosong, 'E 9 Z', arah) > 0);
      assert.ok(bandingkanPlat('E 9 Z', kosong, arah) < 0);
      assert.equal(bandingkanPlat(kosong, null, arah), 0);
    }
  }
});

test('plat sama: urutan jadwal atau sopir tetap stabil', () => {
  const data = [
    { id: 'tps-b', plat: 'E 10 Z' },
    { id: 'tps-a', plat: 'E 10 Z' },
    { id: 'lain', plat: 'E 9 Z' },
  ];
  assert.deepEqual(
    [...data].sort((a, b) => bandingkanPlat(a.plat, b.plat, 'asc')).map((item) => item.id),
    ['lain', 'tps-b', 'tps-a'],
  );
  assert.deepEqual(
    [...data].sort((a, b) => bandingkanPlat(a.plat, b.plat, 'desc')).map((item) => item.id),
    ['tps-b', 'tps-a', 'lain'],
  );
});

test('urutan awal: mempertahankan urutan masukan termasuk plat kosong', () => {
  const data = [null, 'E 10 Z', 'E 9 Z'];
  assert.deepEqual([...data].sort((a, b) => bandingkanPlat(a, b, 'default')), [
    null, 'E 10 Z', 'E 9 Z',
  ]);
});
