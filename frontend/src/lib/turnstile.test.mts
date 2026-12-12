import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';

const { verifyTurnstile } = await import(new URL('./turnstile.ts', import.meta.url).href);
const realSecret = 'server-secret-for-tests';
const dummyToken = 'XXXX.DUMMY.TOKEN.XXXX';
const testSecrets = [
  '1x0000000000000000000000000000000AA',
  '2x0000000000000000000000000000000AA',
  '3x0000000000000000000000000000000AA',
];

function setup(t: TestContext, environment = 'production', secret: string | undefined = realSecret) {
  const previous = { NODE_ENV: process.env.NODE_ENV, TURNSTILE_SECRET_KEY: process.env.TURNSTILE_SECRET_KEY };
  Object.assign(process.env, { NODE_ENV: environment });
  if (secret === undefined) delete process.env.TURNSTILE_SECRET_KEY;
  else process.env.TURNSTILE_SECRET_KEY = secret;
  t.after(() => {
    for (const [name, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  });
  const requests: { url: string; init?: RequestInit }[] = [];
  const logs: unknown[][] = [];
  t.mock.method(console, 'error', (...args: unknown[]) => logs.push(args));
  const fetch = t.mock.method(globalThis, 'fetch', async (url: string | URL | Request, init?: RequestInit) => {
    requests.push({ url: String(url), init });
    return Response.json({ success: true });
  });
  return { requests, fetch, logs };
}

for (const secret of ['', '   ', ...testSecrets]) {
  test(`produksi menolak secret kosong atau uji (${JSON.stringify(secret)}) tanpa jaringan`, async (t) => {
    const s = setup(t, 'production', secret);
    assert.equal(await verifyTurnstile('real-token', '203.0.113.8'), false);
    assert.equal(s.requests.length, 0);
  });
}

test('produksi menolak secret yang tidak dikonfigurasi', async (t) => {
  const s = setup(t, 'production');
  delete process.env.TURNSTILE_SECRET_KEY;
  assert.equal(await verifyTurnstile('real-token', '203.0.113.8'), false);
  assert.equal(s.requests.length, 0);
});

for (const environment of ['production', 'development']) {
  test(`${environment}: secret asli menolak token dummy meskipun penyedia mengembalikan sukses`, async (t) => {
    const s = setup(t, environment);
    assert.equal(await verifyTurnstile(dummyToken, '203.0.113.8'), false);
    assert.equal(s.requests.length, 0);
  });

  test(`${environment}: secret asli menolak token kosong sebelum jaringan`, async (t) => {
    const s = setup(t, environment);
    for (const token of ['', '   ']) assert.equal(await verifyTurnstile(token, '203.0.113.8'), false);
    assert.equal(s.requests.length, 0);
  });

  test(`${environment}: token asli diverifikasi dengan secret, IP, dan batas waktu`, async (t) => {
    const s = setup(t, environment);
    assert.equal(await verifyTurnstile('real-token', '203.0.113.8'), true);
    assert.equal(s.requests.length, 1);
    const { url, init } = s.requests[0];
    assert.equal(url, 'https://challenges.cloudflare.com/turnstile/v0/siteverify');
    assert.equal(init?.method, 'POST');
    assert.deepEqual(Object.fromEntries(new URLSearchParams(String(init?.body))), {
      secret: realSecret, response: 'real-token', remoteip: '203.0.113.8',
    });
    assert.ok(init?.signal instanceof AbortSignal, 'Verifikasi wajib mempunyai batas waktu');
  });

  test(`${environment}: respons HTTP gagal tetap ditolak walaupun body sukses`, async (t) => {
    const s = setup(t, environment);
    s.fetch.mock.mockImplementation(async () => Response.json({ success: true }, { status: 503 }));
    assert.equal(await verifyTurnstile('real-token', '203.0.113.8'), false);
  });

  test(`${environment}: kegagalan jaringan ditolak tanpa membocorkan secret ke log`, async (t) => {
    const s = setup(t, environment);
    s.fetch.mock.mockImplementation(async () => { throw new Error(`request failed: ${realSecret}`); });
    assert.equal(await verifyTurnstile('real-token', '203.0.113.8'), false);
    assert.ok(s.logs.every((args) => args.every((value) => !String(value).includes(realSecret))));
  });

  test(`${environment}: JSON tidak valid ditolak`, async (t) => {
    const s = setup(t, environment);
    s.fetch.mock.mockImplementation(async () => new Response('not-json'));
    assert.equal(await verifyTurnstile('real-token', '203.0.113.8'), false);
  });
}

for (const body of [{ success: false }, { success: 'true' }, {}, null]) {
  test(`hasil penyedia ${JSON.stringify(body)} ditolak`, async (t) => {
    const s = setup(t);
    s.fetch.mock.mockImplementation(async () => Response.json(body));
    assert.equal(await verifyTurnstile('real-token', '203.0.113.8'), false);
  });
}

test('permintaan yang melewati batas waktu ditolak', async (t) => {
  const s = setup(t, 'development');
  t.mock.method(AbortSignal, 'timeout', (milliseconds: number) => {
    assert.ok(milliseconds > 0 && milliseconds <= 15_000);
    return AbortSignal.abort(new DOMException('Verification timed out', 'TimeoutError'));
  });
  s.fetch.mock.mockImplementation(async (_url: string | URL | Request, init?: RequestInit) => {
    init?.signal?.throwIfAborted();
    return Response.json({ success: true });
  });
  assert.equal(await verifyTurnstile('real-token', '203.0.113.8'), false);
});

test('pengembangan tanpa secret tetap mengizinkan pengujian lokal tanpa jaringan', async (t) => {
  const s = setup(t, 'development', '');
  assert.equal(await verifyTurnstile('', '203.0.113.8'), true);
  assert.equal(await verifyTurnstile(dummyToken, '203.0.113.8'), true);
  assert.equal(s.requests.length, 0);
});

test('pengembangan dengan secret uji sukses mengizinkan token dummy lokal', async (t) => {
  const s = setup(t, 'development', testSecrets[0]);
  assert.equal(await verifyTurnstile(dummyToken, '203.0.113.8'), true);
  assert.equal(s.requests.length, 0);
});

for (const secret of testSecrets.slice(1)) {
  test(`pengembangan dengan secret uji gagal ${secret[0]} menolak token dummy`, async (t) => {
    const s = setup(t, 'development', secret);
    assert.equal(await verifyTurnstile(dummyToken, '203.0.113.8'), false);
    assert.equal(s.requests.length, 0);
  });
}
