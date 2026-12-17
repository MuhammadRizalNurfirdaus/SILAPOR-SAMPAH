// Uji jalur independen (basis path) untuk analisis white box.
// Jalankan: node scripts/whitebox-paths.mjs
import assert from 'node:assert/strict';

const { isUsableGpsPoint } = await import(
  new URL('../src/lib/sopir/tracking.ts', import.meta.url).href
);
const { cocokTps } = await import(
  new URL('../src/lib/kabid/laporan.ts', import.meta.url).href
);

const hasil = [];
function jalur(kode, nama, fn) {
  try {
    fn();
    hasil.push({ kode, nama, status: 'LULUS' });
    console.log(`${kode}  ${nama}  LULUS`);
  } catch (error) {
    hasil.push({ kode, nama, status: 'GAGAL' });
    console.log(`${kode}  ${nama}  GAGAL: ${error.message}`);
  }
}

// ---------- isUsableGpsPoint ----------
const titikDasar = {
  lat: -6.9, lng: 108.5, accuracyM: 10, speedMps: null, altitudeM: 500, timestampMs: 120_000,
};
const sebelumnya = {
  lat: -6.9, lng: 108.5, accuracyM: 10, speedMps: null, altitudeM: 500, timestampMs: 110_000,
};
const gps = (ubah = {}, prev = sebelumnya) => isUsableGpsPoint({ ...titikDasar, ...ubah }, prev);

jalur('P1', 'Semua syarat terpenuhi, selang 10 detik', () => assert.equal(gps(), true));
jalur('P2', 'Titik sebelumnya tidak ada', () => assert.equal(gps({}, null), true));
jalur('P3', 'Selang waktu lebih dari 60 detik', () => assert.equal(gps({ timestampMs: 200_000 }), true));
jalur('P4', 'Lintang di luar jangkauan', () => assert.equal(gps({ lat: -91 }), false));
jalur('P5', 'Bujur di luar jangkauan', () => assert.equal(gps({ lng: 181 }), false));
jalur('P6', 'Akurasi lebih dari 35 meter', () => assert.equal(gps({ accuracyM: 35.1 }), false));
jalur('P7', 'Timestamp tidak terhingga', () => assert.equal(gps({ timestampMs: Number.NaN }), false));
jalur('P8', 'Kecepatan sensor melebihi 130 km/jam', () => assert.equal(gps({ speedMps: 40 }), false));
jalur('P9', 'Ketinggian tidak terhingga', () => assert.equal(gps({ altitudeM: Number.POSITIVE_INFINITY }), false));
jalur('P10', 'Selang waktu nol', () => assert.equal(gps({ timestampMs: 110_000 }), false));
jalur('P11', 'Kecepatan tempuh lebih dari 130 km/jam', () => assert.equal(gps({ lat: -6.89 }), false));

jalur('X1', 'Akurasi tepat 35 meter', () => assert.equal(gps({ accuracyM: 35 }), true));
jalur('X2', 'Kecepatan sensor tepat 130 km/jam', () => assert.equal(gps({ speedMps: 130 / 3.6 }), true));
jalur('X3', 'Selang waktu tepat 60 detik', () => assert.equal(gps({ timestampMs: 170_000 }), true));
jalur('X4', 'Lintang tepat -90 tanpa titik sebelumnya', () => assert.equal(gps({ lat: -90 }, null), true));

// ---------- cocokTps ----------
const tps = (a, b, harap) => assert.equal(cocokTps(a, b), harap);

jalur('Q1', 'ID TPS sama', () => tps({ tps_id: 'a', lokasi: 'TPS Lama' }, { tps_id: 'a', lokasi: 'TPS Baru' }, true));
jalur('Q2', 'ID TPS berbeda', () => tps({ tps_id: 'a', lokasi: 'TPS A' }, { tps_id: 'b', lokasi: 'TPS A' }, false));
jalur('Q3', 'Nama TPS ambigu', () => tps({ lokasi: 'TPS Sama', nama_ambigu: true }, { lokasi: 'TPS Sama', tps_id: 'a' }, false));
jalur('Q4', 'Lokasi pertama kosong', () => tps({ lokasi: '' }, { lokasi: '' }, false));
jalur('Q5', 'Nama sama setelah normalisasi', () => tps({ lokasi: ' TPS A ' }, { lokasi: 'tps a' }, true));
jalur('Q6', 'Nama berbeda', () => tps({ lokasi: 'TPS A' }, { lokasi: 'TPS AB' }, false));

jalur('Y1', 'Hanya satu ID tersedia lalu nama sama', () => tps({ tps_id: 'a', lokasi: 'TPS A' }, { lokasi: 'tps a' }, true));
jalur('Y2', 'Nama kedua ambigu tanpa ID', () => tps({ tps_id: 'a', lokasi: 'TPS A' }, { lokasi: 'TPS A', nama_ambigu: true }, false));
jalur('Y3', 'Lokasi hanya spasi', () => tps({ lokasi: '   ' }, { lokasi: '   ' }, false));
jalur('Y4', 'Lokasi kedua null', () => tps({ lokasi: 'TPS A' }, { lokasi: null }, false));

const gagal = hasil.filter((h) => h.status !== 'LULUS').length;
console.log(`\nTotal ${hasil.length} kasus, ${hasil.length - gagal} lulus, ${gagal} gagal.`);
process.exitCode = gagal ? 1 : 0;
