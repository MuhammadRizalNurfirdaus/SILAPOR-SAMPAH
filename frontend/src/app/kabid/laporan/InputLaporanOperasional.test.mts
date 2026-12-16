import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const compiled = ts.transpileModule(readFileSync(new URL('./InputLaporanOperasional.tsx', import.meta.url), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX },
}).outputText;

type Element = { type?: unknown; props?: Record<string, unknown> & { children?: unknown } };
type Result = { success: boolean; message?: string; error?: string };
type Item = { id: string; lokasi: string; biaya_bbm: string; bukti_id?: string };
type Field = 'waktu' | 'armada' | 'personil' | 'lokasi' | 'bbm' | 'catatan';
const armadaId = '10000000-0000-4000-8000-000000000001';
const armadaLainId = '10000000-0000-4000-8000-000000000002';
const buktiA = '20000000-0000-4000-8000-000000000001';
const buktiB = '20000000-0000-4000-8000-000000000002';
const serverMessage = 'Seluruh laporan berhasil disimpan.';
const laporan = await import(new URL('../../../lib/kabid/laporan.ts', import.meta.url).href).catch(() => ({}));
const failed: Result = { success: false, error: 'Laporan belum dapat disimpan.' };
const success: Result = { success: true, message: serverMessage };

const photo = (id: string, lokasi: string) => ({
  id, lokasi, signed_url: '/test.png', created_at: '2026-12-12T01:00:00Z', keterangan: null as string | null,
  sopir_id: 'sopir-a', sopir_nama: 'Pengemudi', armada_id: armadaId, plat_nomor: 'E 1234 AB', jenis_armada: 'Arm Roll',
  status_validasi: 'valid', kecamatan: null, tps_id: null as string | null, sudah_dilaporkan: false,
});
const fixtures = {
  armadaList: [armadaId, armadaLainId].map(id => ({ id, plat_nomor: 'E 1234 AB', jenis: 'Arm Roll', wilayah: null })),
  sopirList: [{ id: 'sopir-a', username: 'satu', nama_lengkap: 'Pengemudi' }, { id: 'sopir-b', username: 'dua', nama_lengkap: 'Pengemudi Lain' }],
  buktiSopirList: [photo(buktiA, 'TPS A'), photo(buktiB, 'TPS B')],
  jadwalList: ['Pengemudi', 'Pengemudi Lain'].flatMap(pengemudi => ['TPS A', 'TPS B'].map(lokasi => ({
    pengemudi, lokasi, profile_id: null as string | null, tps_id: null as string | null,
    armada_id: armadaId, plat_nomor: 'E 1234 AB', pengangkut: null,
  }))),
  initialLogs: [],
};

test('pilihan TPS senama mempertahankan identitas dan hanya foto ID yang dipilih', () => {
  const form = setup(undefined, { buktiSopirList: [
    { ...photo(buktiA, 'TPS Sama'), tps_id: 'tps-a' }, { ...photo(buktiB, 'TPS Sama'), tps_id: 'tps-b' },
  ] });
  form.set('lokasi', 'TPS Sama [tps-a]');
  assert.match(text(form.render()), /Foto Bukti Pengangkutan \(\s*1\s*\)/);
});

function find(root: unknown, predicate: (node: Element) => boolean): Element | undefined {
  if (Array.isArray(root)) return root.map(node => find(node, predicate)).find(Boolean);
  if (!root || typeof root !== 'object') return;
  const node = root as Element;
  return predicate(node) ? node : find(node.props?.children, predicate);
}

function text(root: unknown): string {
  if (Array.isArray(root)) return root.map(text).join(' ');
  if (!root || typeof root === 'boolean') return '';
  if (typeof root === 'object') return text((root as Element).props?.children);
  return String(root);
}

function items(form: FormData): Item[] {
  const value = form.get('items');
  assert.equal(typeof value, 'string', 'Seluruh lokasi harus dikirim lewat items JSON');
  const parsed = JSON.parse(value as string) as Item[];
  for (const item of parsed) {
    assert.match(item.id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
  }
  assert.equal(new Set(parsed.map(item => item.id)).size, parsed.length, 'ID setiap laporan harus unik');
  return parsed;
}

function setup(action: (form: FormData) => Promise<Result> = async () => success, overrides: Partial<typeof fixtures> & { initialTanggal?: string; initialRiwayatSopir?: string } = {}) {
  const hooks: unknown[] = [];
  let cursor = 0;
  let refreshes = 0;
  const replaces: string[] = [];
  const submissions: FormData[] = [];
  let props = { ...fixtures, ...overrides };
  const react = {
    useState(initial: unknown) {
      const index = cursor++;
      if (!(index in hooks)) hooks[index] = typeof initial === 'function' ? initial() : initial;
      return [hooks[index], (value: unknown) => {
        hooks[index] = typeof value === 'function' ? value(hooks[index]) : value;
      }];
    },
    useRef(value: unknown) {
      const index = cursor++;
      if (!(index in hooks)) hooks[index] = { current: value };
      return hooks[index];
    },
    useEffect() {},
  };
  const dependencies: Record<string, unknown> = {
    react,
    'next/image': { default() {} },
    'next/navigation': { useRouter: () => ({ refresh() { refreshes++; }, replace(url: string) { replaces.push(url); } }) },
    '../actions': {
      tambahLaporanOperasionalAction: async (form: FormData) => {
        submissions.push(form);
        return action(form);
      },
      hapusLaporanOperasionalAction: async () => success,
    },
    '@/lib/format/date': { formatWIBShort: (value: string) => value },
    '@/lib/kabid/laporan': laporan,
  };
  const loaded = { exports: {} as { InputLaporanOperasional: (props: Record<string, unknown>) => Element } };
  new Function('require', 'module', 'exports', compiled)(
    (id: string) => dependencies[id] ?? (id.startsWith('@/components/')
      ? { Button() {}, Input() {}, Select() {}, Textarea() {}, Card() {}, Alert() {}, Dialog() {} }
      : require(id)),
    loaded, loaded.exports,
  );
  function render() {
    cursor = 0;
    return loaded.exports.InputLaporanOperasional(props);
  }
  function control(field: Field) {
    const node = find(render(), node => {
      if (field === 'personil') return node.props?.searchPlaceholder === 'Cari nama sopir...';
      if (field === 'lokasi') return node.props?.searchPlaceholder === 'Cari lokasi...';
      if (field === 'catatan') return node.props?.label === 'Catatan Tambahan (Opsional)';
      return node.props?.id === `operasional-${field}`;
    });
    assert.ok(node?.props, `Kontrol ${field} harus tersedia`);
    return node.props;
  }
  function set(field: Field, value: string) {
    (control(field).onChange as (value: unknown) => void)(
      field === 'personil' || field === 'lokasi' ? value : { target: { value } },
    );
  }
  function submit() {
    const form = find(render(), node => node.type === 'form');
    assert.ok(form?.props);
    return (form.props.onSubmit as (event: unknown) => Promise<void>)({ preventDefault() {} });
  }
  function fill() {
    set('waktu', '2026-12-12T08:15');
    set('personil', 'sopir-a');
    set('bbm', '250000');
    set('catatan', '  Ritasi pagi  ');
  }
  fill();
  return {
    submissions, submit, set, fill, render, control, replaces,
    refreshes: () => refreshes,
    updateProps: (updated: Partial<typeof fixtures>) => { props = { ...props, ...updated }; },
  };
}

test('sopir senama dapat dibedakan dan hanya bukti milik sopir terpilih yang dikirim', async () => {
  const form = setup(undefined, {
    sopirList: fixtures.sopirList.map(s => ({ ...s, nama_lengkap: 'Pengemudi' })),
    buktiSopirList: [photo(buktiA, 'TPS A'), { ...photo(buktiB, 'TPS B'), sopir_id: 'sopir-b' }],
  });
  const options = form.control('personil').options as { value: string; label: string }[];
  assert.deepEqual(options.map(o => o.value), ['sopir-a', 'sopir-b']);
  assert.notEqual(options[0].label, options[1].label);
  form.set('personil', options[1].value);
  await form.submit();
  assert.equal(form.submissions[0].get('personil'), 'Pengemudi');
  assert.deepEqual(items(form.submissions[0]).map(item => item.bukti_id), [buktiB]);
});

test('armada dibatasi penugasan dan bukti hanya Valid pada hari WIB terpilih', () => {
  const form = setup(undefined, { buktiSopirList: [
    photo(buktiA, 'TPS A'),
    { ...photo(buktiB, 'TPS B'), status_validasi: 'menunggu' },
    { ...photo('rejected', 'TPS B'), status_validasi: 'tidak_valid' },
    { ...photo('yesterday', 'TPS A'), created_at: '2026-12-11T16:59:59Z' },
    { ...photo('last-minute', 'TPS A'), created_at: '2026-12-12T16:59:59Z' },
    { ...photo('tomorrow', 'TPS A'), created_at: '2026-12-12T17:00:00Z' },
  ] });
  const options = form.control('armada').children;
  assert.ok(!JSON.stringify(options).includes(armadaLainId));
  const photos: string[] = [];
  find(form.render(), node => { if (node.props?.title === 'Klik untuk perbesar foto') photos.push(String(node.props['aria-label'])); return false; });
  assert.equal(photos.length, 2);
  form.set('waktu', '2026-12-13T08:15');
  assert.match(text(form.render()), /Foto Bukti Pengangkutan \(\s*1\s*\)/);
});

test('TPS A tidak mengambil foto TPS AB dari keterangan dan pemilihan foto mengikuti TPS-nya', () => {
  const form = setup(undefined, { buktiSopirList: [photo(buktiA, 'TPS A'), { ...photo(buktiB, 'TPS AB'), keterangan: 'Dekat TPS A' }] });
  form.set('lokasi', 'TPS A');
  assert.match(text(form.render()), /Foto Bukti Pengangkutan \(\s*1\s*\)/);
  form.set('lokasi', 'Semua Lokasi');
  const buttons: Element[] = [];
  find(form.render(), node => { if (node.props?.title === 'Klik untuk perbesar foto') buttons.push(node); return false; });
  (buttons[1].props!.onClick as () => void)();
  assert.equal(form.control('lokasi').value, 'TPS AB');
});

test('TPS yang berganti nama tetap mengirim snapshot lokasi dari bukti yang sama', async () => {
  const form = setup(undefined, {
    buktiSopirList: [{ ...photo(buktiA, 'TPS Lama'), tps_id: 'tps-a' }],
    jadwalList: [{ ...fixtures.jadwalList[0], lokasi: 'TPS Baru', tps_id: 'tps-a' }],
  });
  form.set('lokasi', 'TPS Baru');
  assert.match(text(form.render()), /Foto Bukti Pengangkutan \(\s*1\s*\)/);
  await form.submit();
  assert.equal(form.submissions.length, 1);
  assert.deepEqual(items(form.submissions[0]).map(({ lokasi, bukti_id }) => ({ lokasi, bukti_id })),
    [{ lokasi: 'TPS Lama', bukti_id: buktiA }]);
});

test('tanpa bukti Valid tidak dapat membuat realisasi dan foto yang sudah dilaporkan tidak dihitung dua kali', async () => {
  const form = setup(undefined, { buktiSopirList: [{ ...photo(buktiA, 'TPS A'), sudah_dilaporkan: true }] });
  await form.submit();
  assert.equal(form.submissions.length, 0);
  assert.match(text(form.render()), /bukti.*[Vv]alid|bukti terverifikasi/);
});

test('jadwal sopir senama menentukan armada dan lokasi berdasarkan profil', () => {
  const [a, b] = fixtures.jadwalList;
  const form = setup(undefined, {
    sopirList: fixtures.sopirList.map(s => ({ ...s, nama_lengkap: 'Pengemudi' })),
    buktiSopirList: [],
    jadwalList: [
      { ...a, profile_id: 'sopir-a' },
      { ...b, profile_id: 'sopir-b', armada_id: armadaLainId },
      { ...a, lokasi: 'TPS tanpa profil' },
    ],
  });
  assert.deepEqual(form.control('lokasi').options, ['Semua Lokasi', 'TPS A']);
  assert.equal(form.control('armada').value, armadaId);
  form.set('personil', 'sopir-b');
  assert.equal(form.control('armada').value, armadaLainId);
  assert.deepEqual(form.control('lokasi').options, ['Semua Lokasi', 'TPS B']);
  form.updateProps({ jadwalList: [a] });
  form.set('personil', 'sopir-a');
  assert.equal(form.control('armada').value, '');
  assert.deepEqual(form.control('lokasi').options, []);
});

test('nama unik hanya mencocokkan jadwal tanpa profil', () => {
  const [a, b] = fixtures.jadwalList;
  const form = setup(undefined, { buktiSopirList: [], jadwalList: [
    { ...a, pengemudi: ' PENGEMUDI ' }, { ...b, profile_id: 'sopir-b' },
  ] });
  assert.deepEqual(form.control('lokasi').options, ['Semua Lokasi', 'TPS A']);
});

test('dua foto disimpan melalui satu batch dan BBM hanya dibebankan pada item pertama', async () => {
  const form = setup();
  await form.submit();
  assert.equal(form.submissions.length, 1, 'Dua foto harus disimpan dengan satu panggilan Server Action');
  const sent = form.submissions[0];
  assert.deepEqual(Object.fromEntries([...sent].filter(([key]) => key !== 'items')), {
    tanggal_operasional: '2026-12-12T08:15', armada_id: armadaId, sopir_id: 'sopir-a', personil: 'Pengemudi', catatan: 'Ritasi pagi',
  });
  assert.deepEqual(items(sent).map(item => ({ lokasi: item.lokasi, biaya_bbm: item.biaya_bbm, bukti_id: item.bukti_id })), [
    { lokasi: 'TPS A', biaya_bbm: '250000', bukti_id: buktiA },
    { lokasi: 'TPS B', biaya_bbm: '0', bukti_id: buktiB },
  ]);
});

test('kegagalan server mempertahankan seluruh isian dan ID untuk retry yang sama', async () => {
  const form = setup(async () => failed);
  const values = ['waktu', 'armada', 'personil', 'lokasi', 'bbm', 'catatan'] as const;
  const before = values.map(field => form.control(field).value);
  await form.submit();
  const firstItems = items(form.submissions[0]);
  assert.deepEqual(values.map(field => form.control(field).value), before);
  assert.match(text(form.render()), /Laporan belum dapat disimpan/);
  assert.equal(form.refreshes(), 0);
  await form.submit();
  assert.equal(form.submissions.length, 2);
  assert.deepEqual(items(form.submissions[1]), firstItems, 'Retry harus menggunakan ID laporan semula');
});

test('gangguan jaringan menjelaskan retry aman dan mempertahankan payload beserta ID', async () => {
  let attempts = 0;
  const form = setup(async () => {
    if (attempts++ === 0) throw new Error('connection reset');
    return success;
  });
  await form.submit();
  const firstItems = items(form.submissions[0]);
  assert.match(text(form.render()), /aman.*data yang sama/i);
  assert.equal(form.control('personil').value, 'sopir-a');
  assert.equal(form.control('bbm').value, '250000');
  assert.equal(form.refreshes(), 0);
  await form.submit();
  assert.equal(form.submissions.length, 2);
  assert.deepEqual([...form.submissions[1]], [...form.submissions[0]]);
  assert.deepEqual(items(form.submissions[1]), firstItems);
  assert.equal(form.refreshes(), 1);
});

for (const [field, changed] of [
  ['waktu', '2026-12-12T09:15'],
  ['armada', armadaLainId],
  ['personil', 'sopir-b'],
  ['catatan', 'Ritasi sore'],
  ['bbm', '300000'],
  ['lokasi', 'TPS A'],
] as const) {
  test(`perubahan ${field} setelah gagal membuat ID baru untuk seluruh payload`, async () => {
    const form = setup(async () => failed);
    await form.submit();
    const previousId = items(form.submissions[0])[0].id;
    if (field === 'armada') form.updateProps({ buktiSopirList: [...fixtures.buktiSopirList, { ...photo('other-armada', 'TPS A'), armada_id: armadaLainId }] });
    if (field === 'personil') form.updateProps({ buktiSopirList: [...fixtures.buktiSopirList, { ...photo('other-driver', 'TPS A'), sopir_id: 'sopir-b' }] });
    form.set(field, changed);
    await form.submit();
    const nextId = items(form.submissions[1])[0].id;
    assert.notEqual(nextId, previousId, `Perubahan ${field} harus membuat ID baru`);
  });
}

test('perubahan foto bukti dengan lokasi sama membuat ID baru', async () => {
  const form = setup(async () => failed, { buktiSopirList: [photo(buktiA, 'TPS A')] });
  await form.submit();
  const previous = items(form.submissions[0])[0];
  form.updateProps({ buktiSopirList: [photo(buktiB, 'TPS A')] });
  await form.submit();
  const next = items(form.submissions[1])[0];
  assert.notEqual(next.id, previous.id);
  assert.equal(next.bukti_id, buktiB);
});

test('lokasi tunggal memakai foto tepat; tanpa foto tidak mengirim realisasi', async () => {
  for (const withProof of [true, false]) {
    const form = setup(async () => failed, { buktiSopirList: withProof ? fixtures.buktiSopirList : [] });
    form.set('lokasi', 'TPS B');
    await form.submit();
    assert.equal(form.submissions.length, withProof ? 1 : 0);
    if (!withProof) continue;
    const [item] = items(form.submissions[0]);
    assert.equal(items(form.submissions[0]).length, 1);
    assert.equal(item.lokasi, 'TPS B');
    assert.equal(item.biaya_bbm, '250000');
    assert.equal(item.bukti_id, withProof ? buktiB : undefined);
  }
});

test('submit cepat berulang hanya mengirim satu request selama penyimpanan berlangsung', async () => {
  let resolve!: (value: Result) => void;
  const pending = new Promise<Result>(done => { resolve = done; });
  const form = setup(() => pending);
  const onSubmit = find(form.render(), node => node.type === 'form')!.props!.onSubmit as (event: unknown) => Promise<void>;
  const first = onSubmit({ preventDefault() {} });
  const second = onSubmit({ preventDefault() {} });
  resolve(failed);
  await Promise.all([first, second]);
  assert.equal(form.submissions.length, 1, 'Submit kedua tidak boleh membuat request tambahan');
  assert.equal(form.control('bbm').disabled, false);
  await form.submit();
  assert.equal(form.submissions.length, 2, 'Kunci submit harus dilepas setelah gagal');
});

test('sukses memakai pesan server, mereset isian, dan memberi ID baru saat data sama diisi lagi', async () => {
  const form = setup();
  await form.submit();
  const previousId = items(form.submissions[0])[0].id;
  assert.match(text(form.render()), /Seluruh laporan berhasil disimpan/);
  for (const field of ['personil', 'lokasi', 'bbm', 'catatan'] as const) {
    assert.equal(form.control(field).value, '', `${field} harus dikosongkan setelah sukses`);
  }
  assert.equal(form.refreshes(), 1);
  form.fill();
  await form.submit();
  assert.notEqual(items(form.submissions[1])[0].id, previousId);
  assert.equal(form.refreshes(), 2);
});

test('filter riwayat meminta seluruh data sopir dari halaman pertama tanpa menghapus isian BBM', () => {
  const form = setup(undefined, { initialTanggal: '2026-12-12', initialRiwayatSopir: 'sopir-a' });
  const select = find(form.render(), node => node.props?.id === 'riwayat-sopir')!.props!;
  assert.equal(select.value, 'sopir-a');
  (select.onChange as (event: unknown) => void)({ target: { value: 'sopir-b' } });
  assert.deepEqual(form.replaces, ['/kabid/laporan?tanggal=2026-12-12&sopir=sopir-b']);
  assert.equal(form.control('bbm').value, '250000');
  assert.match(text(form.render()), /Total BBM halaman ini/);
});
