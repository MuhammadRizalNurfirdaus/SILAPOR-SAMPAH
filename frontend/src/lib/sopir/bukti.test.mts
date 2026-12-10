import assert from 'node:assert/strict';
import test from 'node:test';
const { jadwalUntukArmada, lokasiBukti, normalisasiLokasi } = await import(
  new URL('./bukti.ts', import.meta.url).href
);

const ARMADA_A = '28a76250-f1ea-4892-8315-29f7cd0ddc70';
const ARMADA_B = '9b1f0a3c-1111-4222-8333-444455556666';
const AKUN_A = 'c0000000-0000-4000-8000-000000000001';
const AKUN_B = 'c0000000-0000-4000-8000-000000000002';

type Item = {
  lokasi: string;
  pengemudi: string;
  armada_id: string | null;
  plat_nomor: string;
  sopir: { profile_id: string | null };
};

function jadwal(overrides: Partial<Item> = {}): Item {
  return {
    lokasi: 'TPS A',
    pengemudi: 'Sopir Uji',
    armada_id: ARMADA_A,
    plat_nomor: 'B 1234 XY',
    sopir: { profile_id: AKUN_A },
    ...overrides,
  };
}

test('normalisasiLokasi: trim dan huruf kecil', () => {
  assert.equal(normalisasiLokasi('  TPS A  '), 'tps a');
  assert.equal(normalisasiLokasi('TPS A'), 'tps a');
});

test('lokasiBukti: lokasi_nama diprioritaskan di atas marker keterangan', () => {
  assert.equal(
    lokasiBukti({ lokasi_nama: '  TPS Utama ', keterangan: '[Lokasi: TPS Lain]' }),
    'TPS Utama',
  );
  assert.equal(lokasiBukti({ lokasi_nama: 'TPS A', keterangan: '[Lokasi: TPS B]' }), 'TPS A');
});

test('lokasiBukti: fallback marker keterangan saat lokasi_nama kosong', () => {
  assert.equal(
    lokasiBukti({ lokasi_nama: null, keterangan: '[Lokasi: TPS B]\nCatatan lanjut' }),
    'TPS B',
  );
  assert.equal(lokasiBukti({ lokasi_nama: '   ', keterangan: '[Lokasi: TPS B]' }), 'TPS B');
});

test('lokasiBukti: marker lokasi lain di dalam note tidak terhitung', () => {
  assert.equal(lokasiBukti({ keterangan: 'Catatan [Lokasi: TPS B]' }), '');
  assert.equal(lokasiBukti({ keterangan: 'Sebelum [Lokasi: TPS B] sesudah' }), '');
});

test('lokasiBukti: null dan kosong aman', () => {
  assert.equal(lokasiBukti({ lokasi_nama: null, keterangan: null }), '');
  assert.equal(lokasiBukti({}), '');
  assert.equal(lokasiBukti({ lokasi_nama: '', keterangan: '' }), '');
});

test('jadwalUntukArmada: akun pemilik tetap mendapat jadwal meskipun namanya berubah', () => {
  assert.equal(jadwalUntukArmada([jadwal({ pengemudi: 'Nama Lama' })], AKUN_A, ARMADA_A, 'B 1234 XY').length, 1);
});

test('jadwalUntukArmada: akun lain ditolak meskipun nama dan armadanya sama', () => {
  assert.equal(jadwalUntukArmada([jadwal()], AKUN_B, ARMADA_A, 'B 1234 XY').length, 0);
});

test('jadwalUntukArmada: armada_id berbeda tidak cocok meski plat sama', () => {
  const data = [jadwal({ armada_id: ARMADA_B, plat_nomor: 'B 1234 XY' })];
  assert.equal(jadwalUntukArmada(data, AKUN_A, ARMADA_A, 'B 1234 XY').length, 0);
});

test('jadwalUntukArmada: fallback plat hanya saat armada_id null', () => {
  const data = [
    jadwal({ armada_id: null, plat_nomor: ' b 1234 xy ', lokasi: 'TPS A' }),
    jadwal({ armada_id: null, plat_nomor: 'B 9999 ZZ', lokasi: 'TPS B' }),
    jadwal({ armada_id: ARMADA_A, plat_nomor: 'B 9999 ZZ', lokasi: 'TPS C' }),
  ];
  const hasil = jadwalUntukArmada(data, AKUN_A, ARMADA_A, 'B 1234 XY');
  assert.deepEqual(hasil.map((i: Item) => i.lokasi), ['TPS A', 'TPS C']);
});

test('jadwalUntukArmada: lokasi didedupe tanpa memperhatikan huruf besar/kecil dan spasi', () => {
  const data = [
    jadwal({ lokasi: 'TPS A' }),
    jadwal({ lokasi: '  tps a  ' }),
    jadwal({ lokasi: 'TPS B' }),
  ];
  const hasil = jadwalUntukArmada(data, AKUN_A, ARMADA_A, 'B 1234 XY');
  assert.deepEqual(hasil.map((i: Item) => i.lokasi), ['TPS A', 'TPS B']);
});

test('jadwalUntukArmada: lokasi kosong atau spasi saja ditolak', () => {
  const data = [
    jadwal({ lokasi: '' }),
    jadwal({ lokasi: '   ' }),
    jadwal({ lokasi: '\t' }),
  ];
  assert.equal(jadwalUntukArmada(data, AKUN_A, ARMADA_A, 'B 1234 XY').length, 0);
});
