import assert from 'node:assert/strict';
import test from 'node:test';

const { aduanSchema } = await import(new URL('./aduan.ts', import.meta.url).href);
const valid = {
  nama_pelapor: '  Pelapor Warga  ',
  no_telepon: '  081234567890  ',
  deskripsi_lokasi: '  Sampah menumpuk di depan TPS pasar.  ',
  tps_id: '11111111-1111-4111-8111-111111111111',
  pernyataan_keabsahan: 'true',
};

test('aduan menerima persetujuan eksplisit true dan memangkas spasi teks', () => {
  assert.deepEqual(aduanSchema.parse(valid), {
    nama_pelapor: 'Pelapor Warga', no_telepon: '081234567890',
    deskripsi_lokasi: 'Sampah menumpuk di depan TPS pasar.', tps_id: valid.tps_id,
    pernyataan_keabsahan: 'true',
  });
});

test('persetujuan wajib berupa string true, bukan nilai kosong, boolean, atau truthy lain', () => {
  for (const pernyataan_keabsahan of [undefined, null, '', 'false', 'on', '1', 'TRUE', ' true ', true, false, 1]) {
    const parsed = aduanSchema.safeParse({ ...valid, pernyataan_keabsahan });
    assert.equal(parsed.success, false, `Persetujuan ${JSON.stringify(pernyataan_keabsahan)} wajib ditolak`);
    assert.match(parsed.error?.flatten().fieldErrors.pernyataan_keabsahan?.[0] ?? '', /pernyataan.*(wajib|setuju)/i);
  }
});

test('nomor telepon Indonesia berawalan 08, 628, atau +628 diterima', () => {
  for (const no_telepon of ['081234567890', '6281234567890', '+6281234567890', '081234567', '08123456789012']) {
    assert.equal(aduanSchema.safeParse({ ...valid, no_telepon }).success, true, no_telepon);
  }
});

test('nomor telepon kosong, prefix salah, terlalu pendek/panjang, dan tanda baca ditolak', () => {
  for (const no_telepon of ['', '08123456', '081234567890123', '021234567890', '080123456789', '+638123456789', '0812-3456-7890', '+62 81234567890']) {
    const parsed = aduanSchema.safeParse({ ...valid, no_telepon });
    assert.equal(parsed.success, false, no_telepon);
    assert.ok(parsed.error?.flatten().fieldErrors.no_telepon?.length);
  }
});
