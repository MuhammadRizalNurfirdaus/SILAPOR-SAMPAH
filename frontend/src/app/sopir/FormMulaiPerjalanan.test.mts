import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import type { Element } from '../kabid/test-helpers.mjs';

const { find, hooks, loadTs, text }: typeof import('../kabid/test-helpers.mjs') = await import(new URL('../kabid/test-helpers.mts', import.meta.url).href);
const { Alert } = loadTs<{ Alert: (props: unknown) => Element }>(new URL('../../components/ui/Alert.tsx', import.meta.url));
const settle = () => new Promise<void>(resolve => setImmediate(resolve));
type Result = { error: string } | undefined;
type GpsRequest = { success: PositionCallback; error: PositionErrorCallback; options: PositionOptions };
const position = {
  timestamp: Date.now(),
  coords: { latitude: -6.9709325, longitude: 108.5182266, accuracy: 10, altitude: null, altitudeAccuracy: null, heading: null, speed: null },
} as GeolocationPosition;
const positionOutside = {
  timestamp: Date.now(),
  coords: { latitude: -6.9, longitude: 108.4, accuracy: 10, altitude: null, altitudeAccuracy: null, heading: null, speed: null },
} as GeolocationPosition;
const gpsFailure = (code: number) => ({ code, message: 'GPS unavailable', PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 }) as GeolocationPositionError;
const fixtures = {
  assignedArmada: { id: 'armada-a', plat_nomor: 'E 1234 AB', jenis: 'Arm Roll', wilayah: null, status: 'garasi' },
  jadwalList: [{ id: 'jadwal-a', lokasi: 'TPS A', jml_per_minggu: 1, senin: false, selasa: false, rabu: false,
    kamis: false, jumat: false, sabtu: true, minggu: false, keterangan: 'Pagi', sesi_2: null, pengangkut: null }],
  semuaTpsSelesaiHariIni: false,
};

async function setup(t: TestContext, action: (form: FormData) => Promise<Result> = async () => undefined,
  overrides: Record<string, unknown> = {}, waktuAktif = true) {
  const h = hooks();
  const requests: GpsRequest[] = [];
  const submissions: FormData[] = [];
  let initialCheck = () => {};
  for (const [name, value] of Object.entries({ window: {}, navigator: {
    geolocation: { getCurrentPosition(success: PositionCallback, error: PositionErrorCallback, options: PositionOptions) {
      requests.push({ success, error, options });
    } },
  } })) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { value, configurable: true });
    t.after(() => {
      if (previous) Object.defineProperty(globalThis, name, previous);
      else Reflect.deleteProperty(globalThis, name);
    });
  }
  t.mock.method(globalThis, 'setTimeout', (callback: () => void) => { initialCheck = callback; return 1; });
  t.mock.method(globalThis, 'clearTimeout', () => {});
  const { FormMulaiPerjalanan } = loadTs<{ FormMulaiPerjalanan: (props: unknown) => Element }>(new URL('./FormMulaiPerjalanan.tsx', import.meta.url), {
    react: { ...h.react, useCallback(callback: unknown) { return (h.react.useRef(callback) as { current: unknown }).current; } },
    './actions': { mulaiPerjalananAction: (form: FormData) => { submissions.push(form); return action(form); } },
    '@/components/ui/Button': { Button: 'button' },
    '@/components/ui/Alert': { Alert },
    '@/lib/format/date': { getTodayJadwalColumnWib: () => ({ key: 'sabtu', label: 'Sabtu' }) },
    '@/lib/jadwal': { getCurrentSesiWib: () => 'Pagi', isJadwalSesuaiWaktuWib: () => waktuAktif, formatSesiLabel: (s: string) => `Sesi ${s}` },
    '@/lib/sopir/garasi': loadTs(new URL('../../lib/sopir/garasi.ts', import.meta.url)),
  });
  t.after(() => h.dispose());
  const render = () => h.render(() => FormMulaiPerjalanan({ ...fixtures, ...overrides }));
  const handler = () => find(render(), node => node.type === 'form')!.props!.onSubmit as (event: unknown) => Promise<void>;
  const button = () => find(render(), node => node.type === 'button' && node.props?.type === 'submit')!.props!;
  const retry = () => find(render(), node => node.type === 'button' && text(node).includes('Cek Ulang GPS'))!.props!.onClick as () => unknown;
  render();
  initialCheck();
  requests[0].success(position);
  await settle();
  return { requests, submissions, render, handler, button, retry, submit: () => handler()({ preventDefault() {} }) };
}

for (const code of [1, 2, 3]) test(`GPS awal aktif lalu gagal (${code}) saat submit tidak memulai perjalanan dan dapat dicek ulang`, async (t) => {
  const s = await setup(t);
  assert.equal(s.button().disabled, false);
  const pending = s.submit();
  assert.equal(s.submissions.length, 0, 'Status GPS lama tidak boleh langsung memulai perjalanan');
  assert.equal(s.requests.length, 2, 'Submit harus meminta posisi baru');
  assert.equal(s.requests[1].options.maximumAge, 0);
  s.requests[1].error(gpsFailure(code));
  await pending;
  assert.equal(s.submissions.length, 0);
  assert.equal(s.button().isLoading, false);
  assert.equal(s.button().disabled, true);
  const warning = find(s.render(), node => node.type === Alert && node.props?.type === 'warning');
  assert.ok(warning);
  assert.match(text(Alert(warning.props)), code === 1 ? /izin.*ditolak.*izinkan/i : /GPS.*sinyal.*Nyalakan/i);
  s.retry()();
  s.requests[2].success(position);
  await settle();
  assert.equal(s.button().disabled, false);
  assert.equal(s.submissions.length, 0, 'Cek ulang GPS tidak boleh memulai perjalanan');
});

test('submit menunggu GPS baru dan mengirim armada tepat satu kali setelah berhasil', async (t) => {
  const s = await setup(t);
  const pending = s.submit();
  assert.equal(s.submissions.length, 0);
  assert.equal(s.button().isLoading, true);
  assert.equal(s.button().disabled, true);
  assert.match(text(s.render()), /Memeriksa Sinyal GPS/);
  assert.equal(s.requests[1].options.maximumAge, 0);
  s.requests[1].success(position);
  await pending;
  assert.equal(s.submissions.length, 1);
  assert.deepEqual([...s.submissions[0]], [['armada_id', 'armada-a'], ['lat', '-6.9709325'], ['lng', '108.5182266']]);
});

test('posisi di luar area garasi memunculkan alert dan menonaktifkan tombol mulai', async (t) => {
  const s = await setup(t);
  const pending = s.submit();
  s.requests[1].success(positionOutside);
  await pending;
  assert.equal(s.submissions.length, 0);
  assert.equal(s.button().disabled, true);
  assert.match(text(s.render()), /Harus Berada di Area Garasi/);
  const warning = find(s.render(), node => node.type === Alert && node.props?.type === 'warning');
  assert.ok(warning);
  assert.match(text(Alert(warning.props)), /Di Luar Area Garasi/);
});

test('submit ganda saat GPS diperiksa atau action berjalan hanya mengirim satu perjalanan dan bisa retry setelah gagal', async (t) => {
  let finish!: (result: Result) => void;
  const action = new Promise<Result>(resolve => { finish = resolve; });
  const s = await setup(t, () => action);
  const submit = s.handler();
  const first = submit({ preventDefault() {} });
  const second = submit({ preventDefault() {} });
  assert.equal(s.requests.length, 2, 'Submit kedua tidak boleh memulai pemeriksaan GPS lain');
  assert.equal(s.submissions.length, 0);
  s.requests[1].success(position);
  await settle();
  assert.equal(s.submissions.length, 1);
  const third = submit({ preventDefault() {} });
  assert.equal(s.requests.length, 2);
  finish({ error: 'Perjalanan belum dapat dimulai. Coba lagi.' });
  await Promise.all([first, second, third]);
  assert.equal(s.submissions.length, 1);
  assert.equal(s.button().isLoading, false);
  assert.match(text(s.render()), /Perjalanan belum dapat dimulai/);
  const retry = s.submit();
  assert.equal(s.requests.length, 3);
  s.requests[2].error(gpsFailure(2));
  await retry;
  assert.equal(s.button().isLoading, false);
  assert.equal(s.submissions.length, 1);
});

test('klik cek ulang berulang tidak membuat permintaan GPS bersaing', async (t) => {
  const s = await setup(t);
  const pending = s.submit();
  assert.equal(s.requests.length, 2);
  s.requests[1].error(gpsFailure(2));
  await pending;
  const retry = s.retry();
  retry();
  retry();
  assert.equal(s.requests.length, 3, 'Satu pemeriksaan GPS harus selesai sebelum permintaan lain');
  s.requests[2].success(position);
  await settle();
  assert.equal(s.button().disabled, false);
  assert.equal(s.submissions.length, 0);
});

test('tombol mulai nonaktif di luar sesi jadwal walaupun GPS sudah aktif', async (t) => {
  const s = await setup(t, undefined, {}, false);
  assert.equal(s.button().disabled, true);
  assert.equal(s.submissions.length, 0);
});

for (const [name, overrides, waktuAktif] of [
  ['semua TPS selesai', { semuaTpsSelesaiHariIni: true }, true],
  ['tanpa armada', { assignedArmada: null }, true],
  ['tanpa jadwal hari ini', { jadwalList: [] }, true],
  ['di luar sesi jadwal', {}, false],
] as const) test(`${name} tetap memblokir perjalanan sebelum pemeriksaan GPS submit`, async (t) => {
  const s = await setup(t, undefined, overrides, waktuAktif);
  await s.submit();
  assert.equal(s.requests.length, 1);
  assert.equal(s.submissions.length, 0);
  assert.ok(find(s.render(), node => node.type === Alert && node.props?.type === 'error'));
});
