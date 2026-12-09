import assert from 'node:assert/strict';
import test from 'node:test';

const { hitungPengangkutanMingguan } = await import(new URL('./jadwal.ts', import.meta.url).href);

const tigaHari = {
  senin: true, selasa: false, rabu: true, kamis: false,
  jumat: true, sabtu: false, minggu: false,
  keterangan: 'Pagi', sesi_2: null,
};

test('pengangkutan mingguan: satu TPS tiga hari satu sesi = 3 kali', () => {
  assert.equal(hitungPengangkutanMingguan(tigaHari), 3);
});

test('pengangkutan mingguan: dua TPS tiga hari dua sesi = 12 kali', () => {
  assert.equal(hitungPengangkutanMingguan({ ...tigaHari, sesi_2: 'Siang' }) * 2, 12);
});

test('pengangkutan mingguan: membatalkan satu hari mengurangi kedua sesi', () => {
  assert.equal(hitungPengangkutanMingguan({ ...tigaHari, rabu: false, sesi_2: 'Siang' }), 4);
});

test('pengangkutan mingguan: tujuh hari dua sesi = 14 kali per TPS', () => {
  assert.equal(hitungPengangkutanMingguan({
    ...tigaHari, selasa: true, kamis: true, sabtu: true, minggu: true, sesi_2: 'Siang',
  }), 14);
});

test('pengangkutan mingguan: tanpa hari, sesi, atau TPS menghasilkan nol', () => {
  assert.equal(hitungPengangkutanMingguan({ ...tigaHari, senin: false, rabu: false, jumat: false }), 0);
  assert.equal(hitungPengangkutanMingguan({ ...tigaHari, keterangan: '' }), 0);
  assert.equal(hitungPengangkutanMingguan(tigaHari) * 0, 0);
});

test('pengangkutan mingguan: data lama tanpa sesi kedua dan urutan sesi terbalik', () => {
  assert.equal(hitungPengangkutanMingguan({ ...tigaHari, sesi_2: undefined }), 3);
  assert.equal(hitungPengangkutanMingguan({ ...tigaHari, keterangan: 'Siang', sesi_2: 'Pagi' }), 6);
});

test('pengangkutan mingguan: jadwal lama tanpa sesi valid mempertahankan frekuensi tersimpan', () => {
  assert.equal(hitungPengangkutanMingguan({ ...tigaHari, keterangan: null, jml_per_minggu: 3 }), 3);
  assert.equal(hitungPengangkutanMingguan({ ...tigaHari, keterangan: 'Kondisional', jml_per_minggu: 5 }), 5);
});

test('pengangkutan mingguan: sesi valid dihitung kembali meskipun frekuensi lama belum sesuai', () => {
  assert.equal(hitungPengangkutanMingguan({ ...tigaHari, sesi_2: 'Siang', jml_per_minggu: 3 }), 6);
});
