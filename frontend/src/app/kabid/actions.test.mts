import assert from 'node:assert/strict';
import test from 'node:test';
import type { ReportPayload } from './actions-test-support.mjs';

const { ids, setup }: typeof import('./actions-test-support.mjs') = await import(
  new URL('./actions-test-support.mts', import.meta.url).href
);

const responseInput = { aduan_id: ids.aduan, status_baru: 'diproses', catatan: '  Pengangkutan dijadwalkan.  ' };
const proofInput = { bukti_id: ids.bukti, status_validasi: 'valid', catatan_validasi: '  Foto jelas  ' };
const item = { id: ids.laporan, lokasi: '  TPS Fixture  ', biaya_bbm: 150000 };
const item2 = { id: ids.laporan2, lokasi: 'TPS Kedua', biaya_bbm: 0 };

function form(overrides: Record<string, string | null> = {}) {
  const data = new FormData();
  for (const [key, value] of Object.entries({
    id: ids.laporan, tanggal_operasional: '2026-12-12T14:30', armada_id: ids.armada,
    personil: '  Sopir Uji dan Kru  ', lokasi: '  TPS Fixture  ', biaya_bbm: '150000',
    catatan: '  Sesuai jadwal  ', ...overrides,
  })) if (value !== null) data.set(key, value);
  return data;
}

function batch(items: unknown = [item, item2], overrides: Record<string, string | null> = {}) {
  return form({ lokasi: null, biaya_bbm: null, items: JSON.stringify(items), ...overrides });
}

function assertNoEffects(s: ReturnType<typeof setup>) {
  assert.deepEqual(s.hits, [], 'Input invalid must not reach the database');
  assert.deepEqual(s.stored, []);
  assert.deepEqual(s.invalidated, []);
  assert.deepEqual(s.storage, []);
  assert.deepEqual(s.fixtureErrors, []);
}

function assertReportRpc(s: ReturnType<typeof setup>) {
  assert.deepEqual(s.fixtureErrors, []);
  assert.equal(s.hits.length, 1, 'One report submission must use exactly one database call');
  assert.equal(s.hits[0].method, 'POST');
  assert.equal(s.hits[0].url.pathname, '/rest/v1/rpc/simpan_laporan_operasional_batch');
  assert.deepEqual(Object.keys(s.hits[0].body), ['p_laporan']);
  return s.hits[0].body.p_laporan as ReportPayload[];
}

for (const status of ['diproses', 'selesai', 'ditolak']) {
  test(`respon sukses: status ${status}, catatan trim, default publik dan petugas dari sesi`, async () => {
    const s = setup();
    const result = await s.kirimResponAduanAction({ ...responseInput, status_baru: status, petugas_id: ids.sopir });
    assert.equal(result.success, true);
    assert.deepEqual(s.stored, [{ aduan_id: ids.aduan, petugas_id: ids.kabid,
      status_baru: status, catatan: 'Pengangkutan dijadwalkan.', tampil_ke_publik: true,
      bukti_id: null, foto_path: null }]);
    assert.deepEqual(s.invalidated, ['/kabid/aduan', `/kabid/aduan/${ids.aduan}`, '/kabid', '/cek-status']);
    assert.deepEqual(s.roles, [['kabid', 'admin']]);
  });
}

test('respon privat selesai memakai ID dan foto bukti yang sudah valid', async () => {
  const s = setup({ proofStatus: 'valid' });
  const result = await s.kirimResponAduanAction({ ...responseInput, status_baru: 'selesai',
    tampil_ke_publik: false, bukti_id: ids.bukti, foto_path: 'client/untrusted.jpg' });
  assert.equal(result.success, true);
  assert.equal(s.stored[0].tampil_ke_publik, false);
  assert.equal(s.stored[0].bukti_id, ids.bukti);
  assert.equal(s.stored[0].foto_path, 'fixture/trip/tps.jpg');
  assert.equal(s.hits[0].url.searchParams.get('status_validasi'), 'eq.valid');
});

test('respon diproses mengabaikan lampiran bukti tanpa membaca foto', async () => {
  const s = setup();
  assert.equal((await s.kirimResponAduanAction({ ...responseInput, bukti_id: ids.bukti })).success, true);
  assert.equal(s.stored[0].bukti_id, null);
  assert.equal(s.hits.length, 1);
});

for (const [label, patch] of [
  ['catatan hilang', { catatan: undefined }], ['catatan kosong', { catatan: '' }],
  ['catatan spasi', { catatan: '   ' }], ['catatan 2', { catatan: 'ab' }],
  ['catatan 1001', { catatan: 'a'.repeat(1001) }], ['catatan bukan teks', { catatan: 123 }],
  ['ID aduan salah', { aduan_id: 'bukan-uuid' }], ['ID aduan hilang', { aduan_id: undefined }],
  ['status baru', { status_baru: 'baru' }], ['status asing', { status_baru: 'invalid' }],
  ['ID bukti salah', { bukti_id: 'invalid' }], ['publik bukan boolean', { tampil_ke_publik: 'true' }],
] as const) test(`respon invalid: ${label} ditolak sebelum database`, async () => {
  const s = setup();
  const result = await s.kirimResponAduanAction({ ...responseInput, ...patch });
  assert.equal(result.success, false);
  assert.ok(result.error);
  assertNoEffects(s);
});

for (const size of [3, 1000]) test(`respon batas catatan ${size} diterima`, async () => {
  const s = setup();
  assert.equal((await s.kirimResponAduanAction({ ...responseInput, catatan: 'a'.repeat(size) })).success, true);
});

for (const [code, expected] of [['XX000', /fixture insert failed/], ['23505', /aduan aktif lain/], ['23503', /fixture insert failed/]] as const) {
  test(`respon DB gagal ${code} dilaporkan tanpa revalidasi`, async () => {
    const s = setup({ insertFail: 'fixture insert failed', insertCode: code });
    const result = await s.kirimResponAduanAction(responseInput);
    assert.equal(result.success, false);
    assert.match(result.error ?? '', expected);
    assert.deepEqual(s.stored, []);
    assert.deepEqual(s.invalidated, []);
  });
}

for (const [label, options] of [
  ['lookup gagal', { proofLookupFail: true }], ['tidak ditemukan', { proofMissing: true }],
  ['masih menunggu', { proofStatus: 'menunggu' }], ['ditolak', { proofStatus: 'tidak_valid' }],
] as const) test(`respon selesai: bukti ${label} gagal tanpa insert respon`, async () => {
  const s = setup(options);
  const result = await s.kirimResponAduanAction({ ...responseInput, status_baru: 'selesai', bukti_id: ids.bukti });
  assert.equal(result.success, false, 'Lampiran yang gagal diverifikasi harus menolak respon');
  assert.ok(result.error);
  assert.deepEqual(s.stored, []);
  assert.deepEqual(s.hits.map((hit) => hit.method), ['GET']);
  assert.deepEqual(s.invalidated, []);
});

for (const status of ['valid', 'tidak_valid']) test(`validasi bukti sukses ${status}, catatan trim, verifikator dan timestamp`, async () => {
  const s = setup();
  const result = await s.validasiBuktiAction({ ...proofInput, status_validasi: status, diverifikasi_oleh: ids.sopir });
  assert.equal(result.success, true);
  const saved = s.proofs.get(ids.bukti)!;
  assert.equal(saved.status_validasi, status);
  assert.equal(saved.catatan_validasi, 'Foto jelas');
  assert.equal(saved.diverifikasi_oleh, ids.kabid);
  assert.ok(!Number.isNaN(new Date(saved.diverifikasi_at).getTime()));
  assert.equal(s.hits[0].url.searchParams.get('id'), `eq.${ids.bukti}`);
  assert.equal(s.hits[0].url.searchParams.get('status_validasi'), 'eq.menunggu');
  assert.deepEqual(s.invalidated, ['/kabid/galeri', '/kabid/laporan']);
});

for (const status of ['valid', 'tidak_valid'] as const) {
  test(`validasi final ${status} tidak dapat diubah atau disimpan ulang`, async () => {
    const s = setup({ proofStatus: status });
    const saved = structuredClone(s.proofs.get(ids.bukti));
    for (const next of ['valid', 'tidak_valid']) {
      const result = await s.validasiBuktiAction({ ...proofInput, status_validasi: next });
      assert.equal(result.success, false);
      assert.match(result.error ?? '', /sudah divalidasi|final/i);
      assert.deepEqual(s.proofs.get(ids.bukti), saved);
    }
    assert.deepEqual(s.invalidated, []);
  });
}

test('dua keputusan bersamaan hanya menyimpan keputusan pertama', async () => {
  const s = setup();
  const results = await Promise.all([
    s.validasiBuktiAction(proofInput),
    s.validasiBuktiAction({ ...proofInput, status_validasi: 'tidak_valid' }),
  ]);
  assert.equal(results.filter(result => result.success).length, 1);
  assert.equal(s.proofs.get(ids.bukti)!.status_validasi, 'valid');
  assert.deepEqual(s.invalidated, ['/kabid/galeri', '/kabid/laporan']);
});

for (const [label, patch] of [
  ['ID salah', { bukti_id: 'invalid' }], ['status menunggu', { status_validasi: 'menunggu' }],
  ['status asing', { status_validasi: 'salah' }], ['catatan 301', { catatan_validasi: 'a'.repeat(301) }],
  ['catatan angka', { catatan_validasi: 123 }],
] as const) test(`validasi bukti invalid: ${label} ditolak sebelum database`, async () => {
  const s = setup();
  const result = await s.validasiBuktiAction({ ...proofInput, ...patch });
  assert.equal(result.success, false);
  assert.ok(result.error);
  assertNoEffects(s);
});

for (const note of [undefined, '   ', 'a'.repeat(300)]) test(`validasi bukti catatan ${note === undefined ? 'opsional' : note.length} diterima`, async () => {
  const s = setup();
  assert.equal((await s.validasiBuktiAction({ ...proofInput, catatan_validasi: note })).success, true);
  assert.equal(s.proofs.get(ids.bukti)!.catatan_validasi, note?.trim() || null);
});

for (const [label, options] of [
  ['DB gagal', { proofUpdateFail: true }], ['UPDATE nol baris', { proofUpdateMissing: true }],
] as const) test(`validasi bukti ${label} gagal tanpa revalidasi`, async () => {
  const s = setup(options);
  const result = await s.validasiBuktiAction(proofInput);
  assert.equal(result.success, false, 'Tidak ada foto diperbarui harus mengembalikan success=false');
  assert.ok(result.error);
  assert.equal(s.proofs.get(ids.bukti)!.status_validasi, 'menunggu');
  assert.deepEqual(s.invalidated, []);
});

for (const [date, iso] of [
  ['2026-12-12', '2026-12-12T01:00:00.000Z'],
  ['2026-12-12T14:30', '2026-12-12T07:30:00.000Z'],
  ['2026-12-12T14:30:15', '2026-12-12T07:30:15.000Z'],
  ['2024-02-29', '2024-02-29T01:00:00.000Z'],
  ['2026-01-01T00:00', '2025-12-31T17:00:00.000Z'],
] as const) test(`laporan form lama ${date} menjadi satu RPC dengan waktu WIB`, async () => {
  const s = setup();
  const result = await s.tambahLaporanOperasionalAction(form({ tanggal_operasional: date, dibuat_oleh: ids.sopir }));
  assert.equal(result.success, true);
  const rows = assertReportRpc(s);
  assert.equal(rows.length, 1);
  assert.deepEqual(rows[0], {
    id: ids.laporan, tanggal_operasional: iso, armada_id: ids.armada,
    personil: 'Sopir Uji dan Kru', lokasi: 'TPS Fixture', biaya_bbm: 150000, bukti_id: null, catatan: 'Sesuai jadwal',
  });
  assert.equal(s.stored[0].dibuat_oleh, ids.kabid);
  assert.deepEqual(s.invalidated, ['/kabid/laporan', '/kabid/galeri']);
});

for (const id of [null, '', 'invalid']) test(`laporan form tunggal ID ${JSON.stringify(id)} ditolak sebelum DB`, async () => {
  const s = setup();
  const result = await s.tambahLaporanOperasionalAction(form({ id }));
  assert.equal(result.success, false);
  assert.ok(result.error);
  assert.equal(s.clients(), 0);
  assertNoEffects(s);
});

test('laporan form tunggal retry memakai ID stabil tanpa duplikasi biaya BBM', async () => {
  const s = setup();
  const data = form();
  for (let attempt = 0; attempt < 2; attempt++) {
    assert.equal((await s.tambahLaporanOperasionalAction(data)).success, true);
  }
  assert.equal(s.hits.length, 2);
  assert.deepEqual(s.hits.map((hit) => (hit.body.p_laporan as ReportPayload[]).map((row) => row.id)), [
    [ids.laporan], [ids.laporan],
  ]);
  assert.equal(s.stored.length, 1);
  assert.equal(s.stored[0].biaya_bbm, 150000);
});

test('laporan batch caller FormData memakai nilai umum dan semua item dalam satu RPC', async () => {
  const s = setup();
  const result = await s.tambahLaporanOperasionalAction(batch([{ ...item, bukti_id: ids.bukti }, item2]));
  assert.equal(result.success, true);
  assert.deepEqual(assertReportRpc(s), [
    { id: ids.laporan, tanggal_operasional: '2026-12-12T07:30:00.000Z', armada_id: ids.armada,
      personil: 'Sopir Uji dan Kru', lokasi: 'TPS Fixture', biaya_bbm: 150000, bukti_id: ids.bukti, catatan: 'Sesuai jadwal' },
    { id: ids.laporan2, tanggal_operasional: '2026-12-12T07:30:00.000Z', armada_id: ids.armada,
      personil: 'Sopir Uji dan Kru', lokasi: 'TPS Kedua', biaya_bbm: 0, bukti_id: null, catatan: 'Sesuai jadwal' },
  ]);
  assert.equal(s.stored.length, 2);
  assert.equal(s.proofs.get(ids.bukti)!.status_validasi, 'valid');
  assert.equal(s.proofs.get(ids.bukti)!.diverifikasi_oleh, ids.kabid);
  assert.deepEqual(s.invalidated, ['/kabid/laporan', '/kabid/galeri']);
});

test('laporan batch tidak meneruskan pemilik atau metadata verifikasi dari klien', async () => {
  const s = setup();
  const result = await s.tambahLaporanOperasionalAction(batch([
    { ...item, dibuat_oleh: ids.sopir, diverifikasi_oleh: ids.sopir, foto_path: 'client.jpg',
      armada_id: ids.sopir, personil: 'Klien', tanggal_operasional: '2000-01-01' },
  ], { dibuat_oleh: ids.sopir, diverifikasi_oleh: ids.sopir }));
  assert.equal(result.success, true);
  assert.deepEqual(assertReportRpc(s), [{
    id: ids.laporan, tanggal_operasional: '2026-12-12T07:30:00.000Z', armada_id: ids.armada,
    personil: 'Sopir Uji dan Kru', lokasi: 'TPS Fixture', biaya_bbm: 150000, bukti_id: null, catatan: 'Sesuai jadwal',
  }]);
  assert.equal(s.stored[0].dibuat_oleh, ids.kabid);
});

test('laporan 500 item diterima sekaligus dalam satu RPC', async () => {
  const s = setup();
  const items = Array.from({ length: 500 }, (_, i) => ({
    id: `90000000-0000-4000-8000-${i.toString(16).padStart(12, '0')}`, lokasi: `TPS ${i}`, biaya_bbm: 0,
  }));
  assert.equal((await s.tambahLaporanOperasionalAction(batch(items))).success, true);
  assert.equal(assertReportRpc(s).length, 500);
  assert.equal(s.stored.length, 500);
});

for (const [label, value] of [
  ['JSON rusak', '[{'], ['JSON kosong', ''], ['bukan array', '{}'], ['null', 'null'],
  ['array kosong', '[]'], ['501 item', JSON.stringify(Array.from({ length: 501 }, (_, i) => ({ ...item, id: `90000000-0000-4000-8000-${i.toString(16).padStart(12, '0')}` })))],
  ['ID duplikat', JSON.stringify([item, item])],
  ['ID tidak valid', JSON.stringify([item, { ...item2, id: 'invalid' }])],
  ['ID hilang', JSON.stringify([{ lokasi: 'TPS Kedua', biaya_bbm: 0 }])],
  ['ID null', JSON.stringify([item, { ...item2, id: null }])],
  ['lokasi kosong di item terakhir', JSON.stringify([item, { ...item2, lokasi: '  ' }])],
  ['lokasi bukan teks', JSON.stringify([item, { ...item2, lokasi: 123 }])],
  ['lokasi panjang', JSON.stringify([item, { ...item2, lokasi: 'a'.repeat(1501) }])],
  ['biaya negatif', JSON.stringify([item, { ...item2, biaya_bbm: -1 }])],
  ['biaya pecahan', JSON.stringify([item, { ...item2, biaya_bbm: 1.5 }])],
  ['biaya besar', JSON.stringify([item, { ...item2, biaya_bbm: 100000001 }])],
  ['biaya bukan angka', JSON.stringify([item, { ...item2, biaya_bbm: 'abc' }])],
  ['biaya null', JSON.stringify([item, { ...item2, biaya_bbm: null }])],
  ['biaya boolean', JSON.stringify([item, { ...item2, biaya_bbm: true }])],
  ['biaya array', JSON.stringify([item, { ...item2, biaya_bbm: [] }])],
  ['biaya hilang', JSON.stringify([item, { id: ids.laporan2, lokasi: 'TPS Kedua' }])],
  ['bukti tidak valid', JSON.stringify([item, { ...item2, bukti_id: 'invalid' }])],
  ['bukti null', JSON.stringify([item, { ...item2, bukti_id: null }])],
  ['item null', JSON.stringify([item, null])],
] as const) test(`laporan batch invalid ${label}: seluruh input ditolak tanpa panggilan DB`, async () => {
  const s = setup();
  const result = await s.tambahLaporanOperasionalAction(form({ items: value }));
  assert.equal(result.success, false);
  assert.ok(result.error);
  assertNoEffects(s);
});

for (const [label, overrides] of [
  ['personil kosong', { personil: '  ' }], ['personil terlalu panjang', { personil: 'a'.repeat(301) }],
  ['personil hilang', { personil: null }], ['armada invalid', { armada_id: 'invalid' }],
  ['armada hilang', { armada_id: null }], ['catatan terlalu panjang', { catatan: 'a'.repeat(501) }],
] as const) test(`laporan batch field umum ${label} ditolak sebelum RPC`, async () => {
  const s = setup();
  const result = await s.tambahLaporanOperasionalAction(batch([item, item2], overrides));
  assert.equal(result.success, false);
  assert.ok(result.error);
  assertNoEffects(s);
});

for (const value of ['0', '100000000']) test(`laporan BBM batas ${value} diterima`, async () => {
  const s = setup();
  assert.equal((await s.tambahLaporanOperasionalAction(form({ biaya_bbm: value }))).success, true);
  assert.equal(assertReportRpc(s)[0].biaya_bbm, Number(value));
});

for (const [label, overrides] of [
  ['BBM negatif', { biaya_bbm: '-1' }], ['BBM pecahan', { biaya_bbm: '1.5' }],
  ['BBM di atas batas', { biaya_bbm: '100000001' }], ['BBM teks', { biaya_bbm: 'abc' }],
  ['BBM Infinity', { biaya_bbm: 'Infinity' }],
  ['personil 1', { personil: 'a' }], ['personil spasi', { personil: '  ' }],
  ['personil 301', { personil: 'a'.repeat(301) }], ['personil hilang', { personil: null }],
  ['lokasi 1', { lokasi: 'a' }], ['lokasi spasi', { lokasi: '  ' }],
  ['lokasi 1501', { lokasi: 'a'.repeat(1501) }], ['lokasi hilang', { lokasi: null }],
  ['armada UUID salah', { armada_id: 'invalid' }], ['bukti UUID salah', { bukti_id: 'invalid' }],
  ['catatan 501', { catatan: 'a'.repeat(501) }],
] as const) test(`laporan invalid ${label} ditolak sebelum mutasi`, async () => {
  const s = setup();
  const result = await s.tambahLaporanOperasionalAction(form(overrides));
  assert.equal(result.success, false);
  assert.ok(result.error);
  assertNoEffects(s);
});

for (const date of [
  '', 'not-a-date-value', '2026-13-01', '2026-12-32', '2026-02-29', '2026-02-30', '2026-04-31',
  '2026-02-30T14:30', '2026-12-12T24:00', '2026-12-12T14:60', '2026-12-12T14:30:60',
  '2026-12-12T14:30Z', '2026-12-12T14:30+07:00', '2026-12-12junk', '2026-1-01',
]) test(`laporan tanggal ketat ${JSON.stringify(date)} ditolak tanpa DB`, async () => {
  for (const makeForm of [form, (patch: Record<string, string | null>) => batch([item, item2], patch)]) {
    const s = setup();
    const result = await s.tambahLaporanOperasionalAction(makeForm({ tanggal_operasional: date }));
    assert.equal(result.success, false, 'Tanggal mustahil/format asing tidak boleh dinormalisasi diam-diam');
    assert.ok(result.error);
    assertNoEffects(s);
  }
});

test('laporan batas personil, lokasi dan catatan tetap diterima', async () => {
  for (const [personil, lokasi] of [['ab', 'cd'], ['a'.repeat(300), 'b'.repeat(1500)]]) {
    const s = setup();
    assert.equal((await s.tambahLaporanOperasionalAction(form({ personil, lokasi, catatan: 'c'.repeat(500) }))).success, true);
    assertReportRpc(s);
  }
});

test('laporan form lama BBM kosong atau hilang tetap nol', async () => {
  for (const biaya_bbm of ['', null]) {
    const s = setup();
    assert.equal((await s.tambahLaporanOperasionalAction(form({ biaya_bbm }))).success, true);
    assert.equal(assertReportRpc(s)[0].biaya_bbm, 0);
  }
});

test('laporan tanpa catatan atau foto mengirim null dan tidak mengklaim verifikasi foto', async () => {
  const s = setup();
  const result = await s.tambahLaporanOperasionalAction(form({ catatan: null }));
  assert.equal(result.success, true);
  assert.equal(assertReportRpc(s)[0].catatan, null);
  assert.equal(s.proofs.get(ids.bukti)!.status_validasi, 'menunggu');
  assert.doesNotMatch(result.message ?? '', /verifikasi|validasi|foto.*berhasil/i);
});

test('laporan RPC gagal tidak menyimpan laporan, mengubah bukti atau revalidasi', async () => {
  const s = setup({ insertFail: 'fixture report RPC failed' });
  const result = await s.tambahLaporanOperasionalAction(batch([{ ...item, bukti_id: ids.bukti }, item2]));
  assert.equal(result.success, false);
  assert.match(result.error ?? '', /fixture report RPC failed/);
  assertReportRpc(s);
  assert.deepEqual(s.stored, []);
  assert.equal(s.proofs.get(ids.bukti)!.status_validasi, 'menunggu');
  assert.deepEqual(s.invalidated, []);
});

test('laporan RPC belum tersedia memberi petunjuk memperbarui sistem tanpa efek samping', async () => {
  const s = setup({ insertFail: 'fixture function missing from schema cache', insertCode: 'PGRST202' });
  const result = await s.tambahLaporanOperasionalAction(batch());
  assert.equal(result.success, false);
  assert.match(result.error ?? '', /belum tersedia/i);
  assert.match(result.error ?? '', /admin.*memperbarui sistem/i);
  assert.doesNotMatch(result.error ?? '', /schema cache/i);
  assertReportRpc(s);
  assert.deepEqual(s.stored, []);
  assert.deepEqual(s.invalidated, []);
});

for (const [label, options] of [
  ['verifikasi gagal', { proofUpdateFail: true }], ['verifikasi nol baris', { proofUpdateMissing: true }],
  ['bukti hilang', { proofMissing: true }], ['bukti ditolak', { proofStatus: 'tidak_valid' }],
] as const) test(`laporan ${label} gagal tanpa sukses palsu atau laporan parsial`, async () => {
  const s = setup(options);
  const result = await s.tambahLaporanOperasionalAction(batch([item2, { ...item, bukti_id: ids.bukti }]));
  assert.equal(result.success, false);
  assert.ok(result.error);
  assertReportRpc(s);
  assert.deepEqual(s.stored, []);
  assert.deepEqual(s.invalidated, []);
  assert.notEqual(s.proofs.get(ids.bukti)?.status_validasi, 'valid');
});

test('laporan dengan foto sudah valid tidak mengganti verifikator atau waktu sebelumnya', async () => {
  const s = setup({ proofStatus: 'valid' });
  const result = await s.tambahLaporanOperasionalAction(batch([{ ...item, bukti_id: ids.bukti }]));
  assert.equal(result.success, true);
  assertReportRpc(s);
  assert.equal(s.proofs.get(ids.bukti)!.diverifikasi_oleh, ids.sopir);
  assert.equal(s.proofs.get(ids.bukti)!.diverifikasi_at, '2026-12-11T01:00:00.000Z');
});

test('laporan meneruskan identitas sopir terpilih, bukan klaim pemilik/verifikator', async () => {
  const s = setup({ proofStatus: 'valid' });
  const result = await s.tambahLaporanOperasionalAction(batch([{ ...item, bukti_id: ids.bukti }], { sopir_id: ids.sopir }));
  assert.equal(result.success, true);
  assert.equal(assertReportRpc(s)[0].sopir_id, ids.sopir);
});

test('laporan ID sopir tidak valid ditolak sebelum database', async () => {
  const s = setup();
  const result = await s.tambahLaporanOperasionalAction(batch([item], { sopir_id: 'invalid' }));
  assert.equal(result.success, false);
  assertNoEffects(s);
});

test('laporan retry dengan ID dan payload sama tidak menggandakan catatan', async () => {
  const s = setup();
  for (let attempt = 0; attempt < 2; attempt++) {
    assert.equal((await s.tambahLaporanOperasionalAction(batch([{ ...item, bukti_id: ids.bukti }, item2]))).success, true);
  }
  assert.equal(s.hits.length, 2);
  assert.ok(s.hits.every((hit) => hit.url.pathname === '/rest/v1/rpc/simpan_laporan_operasional_batch'));
  assert.equal(s.stored.length, 2);
  assert.deepEqual(s.stored.map((row) => row.id), [ids.laporan, ids.laporan2]);
});

test('laporan konflik ID dengan payload berbeda menolak seluruh batch berikutnya', async () => {
  const s = setup();
  assert.equal((await s.tambahLaporanOperasionalAction(batch([item]))).success, true);
  s.invalidated.length = 0;
  const result = await s.tambahLaporanOperasionalAction(batch([item2, { ...item, biaya_bbm: 42 }]));
  assert.equal(result.success, false);
  assert.ok(result.error);
  assert.equal(s.stored.length, 1);
  assert.equal(s.stored[0].biaya_bbm, 150000);
  assert.deepEqual(s.invalidated, []);
});

for (const noPhoto of [true, false]) test(`hapus laporan sukses ${noPhoto ? 'tanpa foto' : 'dengan foto'}`, async () => {
  const s = setup({ noPhoto });
  assert.equal((await s.hapusLaporanOperasionalAction(ids.laporan)).success, true);
  assert.deepEqual(s.hits.map((hit) => hit.method), ['GET', 'DELETE']);
  assert.equal(s.hits[1].url.searchParams.get('id'), `eq.${ids.laporan}`);
  assert.equal(s.report(), null);
  assert.deepEqual(s.storage, noPhoto ? [] : [{ bucket: 'laporan-operasional', path: 'fixture/report.jpg' }]);
  assert.deepEqual(s.invalidated, ['/kabid/laporan']);
});

test('hapus laporan ID salah ditolak sebelum database', async () => {
  const s = setup();
  assert.equal((await s.hapusLaporanOperasionalAction('invalid')).success, false);
  assertNoEffects(s);
});

test('hapus laporan DELETE gagal tidak menghapus foto atau revalidasi', async () => {
  const s = setup({ deleteFail: true });
  const result = await s.hapusLaporanOperasionalAction(ids.laporan);
  assert.equal(result.success, false);
  assert.match(result.error ?? '', /fixture report delete failed/);
  assert.ok(s.report());
  assert.deepEqual(s.storage, []);
  assert.deepEqual(s.invalidated, []);
});

for (const [label, options] of [
  ['SELECT gagal', { reportReadFail: true }], ['SELECT tidak menemukan baris', { reportMissing: true }],
] as const) test(`hapus laporan ${label} berhenti sebelum DELETE atau hapus objek`, async () => {
  const s = setup(options);
  const result = await s.hapusLaporanOperasionalAction(ids.laporan);
  assert.equal(result.success, false);
  assert.ok(result.error);
  assert.deepEqual(s.hits.map((hit) => hit.method), ['GET']);
  assert.deepEqual(s.storage, []);
  assert.deepEqual(s.invalidated, []);
});

test('hapus laporan DELETE nol baris gagal tanpa hapus objek atau revalidasi', async () => {
  const s = setup({ deleteMissing: true });
  const result = await s.hapusLaporanOperasionalAction(ids.laporan);
  assert.equal(result.success, false);
  assert.ok(result.error);
  assert.deepEqual(s.hits.map((hit) => hit.method), ['GET', 'DELETE']);
  assert.deepEqual(s.storage, []);
  assert.deepEqual(s.invalidated, []);
});

test('hapus laporan storage gagal tetap sukses setelah catatan terhapus dan error dicatat', async () => {
  const s = setup({ storageFail: true });
  const result = await s.hapusLaporanOperasionalAction(ids.laporan);
  assert.equal(result.success, true);
  assert.equal(s.report(), null);
  assert.equal(s.storage.length, 1);
  assert.equal(s.logs.length, 1);
});

for (const [name, invoke] of [
  ['respon', (s: ReturnType<typeof setup>) => s.kirimResponAduanAction(responseInput)],
  ['validasi bukti', (s: ReturnType<typeof setup>) => s.validasiBuktiAction(proofInput)],
  ['tambah laporan lama', (s: ReturnType<typeof setup>) => s.tambahLaporanOperasionalAction(form())],
  ['tambah laporan batch', (s: ReturnType<typeof setup>) => s.tambahLaporanOperasionalAction(batch())],
  ['hapus laporan', (s: ReturnType<typeof setup>) => s.hapusLaporanOperasionalAction(ids.laporan)],
] as const) test(`${name}: guard menolak role sebelum DB, storage atau revalidasi`, async () => {
  const s = setup({ denied: true });
  const result = await invoke(s);
  assert.equal(result.success, false);
  assert.match(result.error ?? '', /Akses ditolak/);
  assert.deepEqual(s.roles, [['kabid', 'admin']]);
  assert.equal(s.clients(), 0);
  assertNoEffects(s);
});
