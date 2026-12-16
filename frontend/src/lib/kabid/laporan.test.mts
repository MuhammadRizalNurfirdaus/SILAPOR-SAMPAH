import assert from 'node:assert/strict';
import test from 'node:test';

const api = await import(new URL('./laporan.ts', import.meta.url).href).catch(() => null);

test('penugasan mendahulukan ID dan tidak menebak sopir senama', () => {
  assert.ok(api);
  const drivers = [{ id: 'a', nama_lengkap: 'Sama' }, { id: 'b', nama_lengkap: 'Sama' }];
  assert.equal(api.pemilikJadwal({ profile_id: 'b', pengemudi: 'Sama' }, drivers), 'b');
  assert.equal(api.pemilikJadwal({ profile_id: null, pengemudi: 'Sama' }, drivers), null);
  assert.equal(api.pemilikJadwal({ profile_id: null, pengemudi: ' SAMA ' }, drivers.slice(0, 1)), 'a');
});

test('TPS memakai ID bila keduanya tersedia dan fallback nama persis', () => {
  assert.ok(api);
  assert.equal(api.cocokTps({ tps_id: 'a', lokasi: 'TPS Lama' }, { tps_id: 'a', lokasi: 'TPS Baru' }), true);
  assert.equal(api.cocokTps({ tps_id: 'a', lokasi: 'TPS A' }, { tps_id: 'b', lokasi: 'TPS A' }), false);
  assert.equal(api.cocokTps({ lokasi: ' TPS A ' }, { lokasi: 'tps a' }), true);
  assert.equal(api.cocokTps({ lokasi: 'TPS A' }, { lokasi: 'TPS AB' }), false);
  assert.equal(api.cocokTps({ lokasi: '' }, { lokasi: '' }), false);
});

test('nama TPS ambigu tanpa relasi tidak dicocokkan berdasarkan nama saja', () => {
  assert.equal(api.cocokTps({ lokasi: 'TPS Sama', nama_ambigu: true }, { lokasi: 'TPS Sama', tps_id: 'a' }), false);
});

for (const [bulan, akhir] of [['2026-02', '2026-02-28'], ['2028-02', '2028-02-29'], ['2026-04', '2026-04-30'], ['2026-12', '2026-12-31']]) {
  test(`periode bulan ${bulan} tidak melewati akhir bulan`, () => {
    assert.ok(api);
    assert.deepEqual(api.rentangBulan(bulan), { from: `${bulan}-01`, to: akhir });
    assert.equal(api.rentangBulan('2026-13'), null);
  });
}
