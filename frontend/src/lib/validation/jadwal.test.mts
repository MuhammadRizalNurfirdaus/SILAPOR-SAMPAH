import assert from 'node:assert/strict';
import test from 'node:test';
const { jadwalSchema, tambahJadwalSchema } = await import(
  new URL('./jadwal.ts', import.meta.url).href
);

const base = {
  sopir_id: '38a76250-f1ea-4892-8315-29f7cd0ddc70',
  armada_id: '28a76250-f1ea-4892-8315-29f7cd0ddc70',
  pengemudi: 'Sopir Uji',
  senin: true,
  keterangan: 'Pagi',
};

test('jadwal: penugasan wajib memakai ID master sopir', () => {
  for (const sopir_id of [undefined, null, '', 'Sopir Uji']) {
    assert.equal(jadwalSchema.safeParse({ ...base, sopir_id, lokasi: 'TPS A' }).success, false);
  }
});

for (const [name, schema, lokasi] of [
  ['tambah', tambahJadwalSchema, ['TPS A', 'TPS B']],
  ['ubah', jadwalSchema, 'TPS A'],
] as const) {
  test(`${name}: Sesi 1 saja diterima ketika Sesi 2 kosong atau tidak dikirim`, () => {
    assert.equal(schema.safeParse({ ...base, lokasi }).success, true);
    assert.equal(schema.safeParse({ ...base, lokasi, sesi_2: null }).success, true);
  });

  test(`${name}: kedua urutan sesi berbeda diterima`, () => {
    assert.equal(schema.safeParse({ ...base, lokasi, sesi_2: 'Siang' }).success, true);
    assert.equal(schema.safeParse({
      ...base, lokasi, keterangan: 'Siang', sesi_2: 'Pagi',
    }).success, true);
  });

  test(`${name}: Sesi 1 wajib meskipun Sesi 2 diisi`, () => {
    for (const keterangan of [undefined, null, '', 'Malam']) {
      const result = schema.safeParse({ ...base, lokasi, keterangan, sesi_2: 'Siang' });
      assert.equal(result.success, false);
      if (!result.success) assert.equal(result.error.issues[0]?.path[0], 'keterangan');
    }
  });

  test(`${name}: sesi yang sama ditolak dengan pesan pada Sesi 2`, () => {
    for (const sesi of ['Pagi', 'Siang']) {
      const result = schema.safeParse({ ...base, lokasi, keterangan: sesi, sesi_2: sesi });
      assert.equal(result.success, false);
      if (!result.success) {
        assert.deepEqual(result.error.issues[0]?.path, ['sesi_2']);
        assert.equal(result.error.issues[0]?.message, 'Sesi 2 harus berbeda dari Sesi 1.');
      }
    }
  });

  test(`${name}: nilai Sesi 2 di luar pilihan ditolak`, () => {
    assert.equal(schema.safeParse({ ...base, lokasi, sesi_2: 'Malam' }).success, false);
  });
}

test('tambah: beberapa TPS dinormalisasi tanpa kehilangan kedua sesi dan hari', () => {
  const result = tambahJadwalSchema.parse({
    ...base, lokasi: ['  TPS A  ', 'TPS B'], sesi_2: 'Siang', sabtu: true,
  });
  assert.deepEqual(result.lokasi, ['TPS A', 'TPS B']);
  assert.equal(result.keterangan, 'Pagi');
  assert.equal(result.sesi_2, 'Siang');
  assert.equal(result.senin, true);
  assert.equal(result.sabtu, true);
  assert.equal(result.selasa, false);
});

test('tambah: TPS kosong, duplikat, dan kontrak lokasi tunggal ditolak', () => {
  for (const lokasi of [[], ['  TPS A ', 'tps a'], [' '], 'TPS A']) {
    assert.equal(tambahJadwalSchema.safeParse({ ...base, lokasi }).success, false);
  }
});

test('ubah: tetap menerima satu TPS dan menolak daftar TPS', () => {
  assert.equal(jadwalSchema.safeParse({ ...base, lokasi: ['TPS A', 'TPS B'] }).success, false);
});
