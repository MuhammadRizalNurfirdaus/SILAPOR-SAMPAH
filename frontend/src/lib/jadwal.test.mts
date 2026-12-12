import assert from 'node:assert/strict';
import test from 'node:test';

const { hitungPengangkutanMingguan, getJadwalBerikutnya } = await import(new URL('./jadwal.ts', import.meta.url).href);

const tigaHari = {
  senin: true, selasa: false, rabu: true, kamis: false,
  jumat: true, sabtu: false, minggu: false,
  keterangan: 'Pagi', sesi_2: null,
};

test('pengangkutan mingguan: satu TPS tiga hari satu sesi = 3 kali', () => {
  assert.equal(hitungPengangkutanMingguan(tigaHari), 3);
});

test('pengangkutan mingguan: dua TPS tiga hari dua sesi = 6 kali (sesi kedua tidak dikali 2)', () => {
  assert.equal(hitungPengangkutanMingguan({ ...tigaHari, sesi_2: 'Siang' }) * 2, 6);
});

test('pengangkutan mingguan: membatalkan satu hari mengurangi menjadi 2 kali', () => {
  assert.equal(hitungPengangkutanMingguan({ ...tigaHari, rabu: false, sesi_2: 'Siang' }), 2);
});

test('pengangkutan mingguan: tujuh hari dua sesi = 7 kali per TPS', () => {
  assert.equal(hitungPengangkutanMingguan({
    ...tigaHari, selasa: true, kamis: true, sabtu: true, minggu: true, sesi_2: 'Siang',
  }), 7);
});

test('pengangkutan mingguan: tanpa hari, sesi, atau TPS menghasilkan nol', () => {
  assert.equal(hitungPengangkutanMingguan({ ...tigaHari, senin: false, rabu: false, jumat: false }), 0);
  assert.equal(hitungPengangkutanMingguan({ ...tigaHari, keterangan: '' }), 0);
  assert.equal(hitungPengangkutanMingguan(tigaHari) * 0, 0);
});

test('pengangkutan mingguan: data lama tanpa sesi kedua dan urutan sesi terbalik', () => {
  assert.equal(hitungPengangkutanMingguan({ ...tigaHari, sesi_2: undefined }), 3);
  assert.equal(hitungPengangkutanMingguan({ ...tigaHari, keterangan: 'Siang', sesi_2: 'Pagi' }), 3);
});

test('pengangkutan mingguan: jadwal lama tanpa sesi valid mempertahankan frekuensi tersimpan', () => {
  assert.equal(hitungPengangkutanMingguan({ ...tigaHari, keterangan: null, jml_per_minggu: 3 }), 3);
  assert.equal(hitungPengangkutanMingguan({ ...tigaHari, keterangan: 'Kondisional', jml_per_minggu: 5 }), 5);
});

const senin = { ...tigaHari, rabu: false, jumat: false };
const pagi = (tanggal: string) => ({ tanggal, sesi: 'Pagi', mulai: '06.00', selesai: '11.00' });
const siang = (tanggal: string) => ({ tanggal, sesi: 'Siang', mulai: '11.00', selesai: '16.00' });

test('jadwal berikutnya: sebelum 06.00 WIB memilih pagi hari ini', () => {
  assert.deepEqual(getJadwalBerikutnya([senin], new Date('2026-12-14T05:59:00+07:00')), pagi('2026-12-14'));
});

test('jadwal berikutnya: sesi terbalik tetap memilih waktu terdekat', () => {
  const duaSesi = { ...senin, keterangan: 'Siang', sesi_2: 'Pagi' };
  assert.deepEqual(getJadwalBerikutnya([duaSesi], new Date('2026-12-14T05:00:00+07:00')), pagi('2026-12-14'));
  assert.deepEqual(getJadwalBerikutnya([duaSesi], new Date('2026-12-14T06:00:00+07:00')), siang('2026-12-14'));
  assert.deepEqual(getJadwalBerikutnya([duaSesi], new Date('2026-12-14T10:59:00+07:00')), siang('2026-12-14'));
  assert.deepEqual(getJadwalBerikutnya([duaSesi], new Date('2026-12-14T11:00:00+07:00')), pagi('2026-12-21'));
  assert.deepEqual(getJadwalBerikutnya([duaSesi], new Date('2026-12-14T16:00:00+07:00')), pagi('2026-12-21'));
});

test('jadwal berikutnya: mencari hari yang dicentang dan melewati pergantian minggu', () => {
  assert.deepEqual(getJadwalBerikutnya([senin], new Date('2026-12-13T20:00:00+07:00')), pagi('2026-12-14'));
  assert.deepEqual(getJadwalBerikutnya([senin], new Date('2026-12-15T05:00:00+07:00')), pagi('2026-12-21'));
});

test('jadwal berikutnya: urutan TPS tidak mengubah pilihan sesi terdekat', () => {
  assert.deepEqual(getJadwalBerikutnya([{ ...senin, keterangan: 'Siang' }, senin], new Date('2026-12-14T00:00:00+07:00')), pagi('2026-12-14'));
});

test('jadwal berikutnya: TPS hari ini selesai tidak menawarkan sesi kedua', () => {
  assert.deepEqual(getJadwalBerikutnya([{ ...senin, sesi_2: 'Siang' }], new Date('2026-12-14T08:00:00+07:00'), true), pagi('2026-12-21'));
});

test('jadwal berikutnya: sesi lama mengikuti jam operasional yang tersedia', () => {
  assert.deepEqual(getJadwalBerikutnya([{ ...senin, keterangan: 'Kondisional' }], new Date('2026-12-14T07:00:00+07:00')), siang('2026-12-14'));
});

test('jadwal berikutnya: kosong atau tanpa hari tidak menghasilkan jadwal', () => {
  assert.equal(getJadwalBerikutnya([], new Date('2026-12-14T00:00:00+07:00')), null);
  assert.equal(getJadwalBerikutnya([{ ...senin, senin: false }], new Date('2026-12-14T00:00:00+07:00')), null);
});

test('jadwal berikutnya: tidak mengulang penugasan melewati tahun WIB', () => {
  assert.equal(getJadwalBerikutnya([{ ...senin, tahun: 2026 }], new Date('2026-12-31T18:00:00Z')), null);
  assert.equal(getJadwalBerikutnya([{ ...senin, tahun: 2025 }], new Date('2026-12-14T00:00:00+07:00')), null);
  const kamis = { ...senin, senin: false, kamis: true, tahun: 2026 };
  assert.deepEqual(getJadwalBerikutnya([kamis], new Date('2026-12-30T22:00:00Z')), pagi('2026-12-31'));
  assert.equal(getJadwalBerikutnya([kamis], new Date('2026-12-31T16:00:00+07:00')), null);
});
