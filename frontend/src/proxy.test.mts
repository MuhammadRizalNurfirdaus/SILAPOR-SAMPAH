import assert from 'node:assert/strict';
import test from 'node:test';

const { loadTs }: typeof import('./app/kabid/test-helpers.mjs') = await import(new URL('./app/kabid/test-helpers.mts', import.meta.url).href);

test('authenticated Kabid visiting login is redirected to Jadwal Armada', async () => {
  const destinations: string[] = [];
  const profile = { select: () => profile, eq: () => profile, single: async () => ({ data: { role: 'kabid', is_active: true } }) };
  const { proxy } = loadTs<{ proxy: (request: unknown) => Promise<unknown> }>(new URL('./proxy.ts', import.meta.url), {
    'next/server': { NextResponse: {
      next: () => ({ cookies: { set() {} } }),
      redirect: (url: URL) => { destinations.push(url.pathname); return { destination: url.pathname }; },
    } },
    '@supabase/ssr': { createServerClient: () => ({
      auth: { getUser: async () => ({ data: { user: { id: 'kabid' } } }) },
      from: () => profile,
    }) },
    '@upstash/ratelimit': { Ratelimit: class { static slidingWindow() { return {}; } } },
    '@upstash/redis': { Redis: class { static fromEnv() { return {}; } } },
  });
  const response = await proxy({
    nextUrl: { pathname: '/login' }, url: 'http://localhost:3002/login', headers: new Headers(),
    cookies: { getAll: () => [] },
  });
  assert.deepEqual(destinations, ['/kabid/jadwal']);
  assert.deepEqual(response, { destination: '/kabid/jadwal' });
});
