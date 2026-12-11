import assert from 'node:assert/strict';
import test from 'node:test';

const jadwal: typeof import('./jadwal.ts') = await import(new URL('./jadwal.ts', import.meta.url).href).catch(
  () => ({} as typeof import('./jadwal.ts')),
);

test('tanggal WIB Jumat menghasilkan kolom dan tahun yang benar', () => {
  assert.equal(typeof jadwal.getJadwalHariWib, 'function');
  assert.deepEqual(jadwal.getJadwalHariWib!('2026-12-11'), {
    tanggal: '2026-12-11',
    hariKey: 'jumat',
    label: 'Jumat',
    tahun: 2026,
  });
});

test('tanggal pergantian tahun memakai hari dan tahun setempat yang dipilih', () => {
  assert.equal(typeof jadwal.getJadwalHariWib, 'function');
  assert.deepEqual(jadwal.getJadwalHariWib!('2027-01-01'), {
    tanggal: '2027-01-01',
    hariKey: 'jumat',
    label: 'Jumat',
    tahun: 2027,
  });
});

test('tanggal kalender tidak valid ditolak', () => {
  assert.equal(typeof jadwal.getJadwalHariWib, 'function');
  for (const tanggal of ['2026-02-31', '2026-02-29', '2026-13-01', '2026-1-1', '', 'not-a-date']) {
    assert.equal(jadwal.getJadwalHariWib!(tanggal), null);
  }
});

test('setiap hari dipetakan ke kolom jadwal yang sesuai', () => {
  assert.equal(typeof jadwal.getJadwalHariWib, 'function');
  const cases = [
    ['2026-12-07', 'senin', 'Senin'],
    ['2026-12-08', 'selasa', 'Selasa'],
    ['2026-12-09', 'rabu', 'Rabu'],
    ['2026-12-10', 'kamis', 'Kamis'],
    ['2026-12-12', 'sabtu', 'Sabtu'],
    ['2026-12-13', 'minggu', 'Minggu'],
    ['2028-02-29', 'selasa', 'Selasa'],
  ];
  for (const [tanggal, hariKey, label] of cases) {
    const result = jadwal.getJadwalHariWib!(tanggal);
    assert.equal(result?.hariKey, hariKey);
    assert.equal(result?.label, label);
  }
});

test('tab satu pekan berurutan Senin sampai Minggu dengan tanggal pilihan tetap di pekannya', () => {
  assert.equal(typeof jadwal.getJadwalPekanWib, 'function');
  const pekan = jadwal.getJadwalPekanWib!('2026-12-11');
  assert.deepEqual(pekan.map((hari) => [hari.tanggal, hari.hariKey]), [
    ['2026-12-07', 'senin'], ['2026-12-08', 'selasa'], ['2026-12-09', 'rabu'],
    ['2026-12-10', 'kamis'], ['2026-12-11', 'jumat'], ['2026-12-12', 'sabtu'], ['2026-12-13', 'minggu'],
  ]);
});

test('tab Minggu dan pergantian tahun tetap memakai pekan dan tahun tiap tanggal', () => {
  assert.equal(typeof jadwal.getJadwalPekanWib, 'function');
  const pekan = jadwal.getJadwalPekanWib!('2027-01-03');
  assert.equal(pekan[0].tanggal, '2026-12-28');
  assert.equal(pekan[0].tahun, 2026);
  assert.equal(pekan[6].tanggal, '2027-01-03');
  assert.equal(pekan[6].tahun, 2027);
  assert.deepEqual(jadwal.getJadwalPekanWib!('2026-02-31'), []);
});

test('tanggal bawaan mengaktifkan hari ini WIB meski tanggal UTC masih kemarin', async () => {
  const { resolveTanggalFilter } = await import(new URL('../format/date.ts', import.meta.url).href);
  const tanggal = resolveTanggalFilter(undefined, new Date('2026-12-10T17:30:00Z'));
  assert.equal(tanggal, '2026-12-11');
  assert.equal(jadwal.getJadwalHariWib!(tanggal)?.hariKey, 'jumat');
});
