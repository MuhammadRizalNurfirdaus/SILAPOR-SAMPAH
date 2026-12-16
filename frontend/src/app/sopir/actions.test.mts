import assert from 'node:assert/strict';
import test from 'node:test';
const { loadTs }: typeof import('../kabid/test-helpers.mjs') = await import(new URL('../kabid/test-helpers.mts', import.meta.url).href);

function setup(rpcError = false) {
  const invalidated: unknown[][] = [];
  const calls: unknown[][] = [];
  const redirect = new Error('redirect');
  const supabase = {
    from: () => {
      const query = {
        select: () => query, eq: () => query, gte: () => query, lt: () => query,
        then: (resolve: (value: unknown) => unknown) => Promise.resolve({ data: [], error: null }).then(resolve),
      };
      return query;
    },
    rpc: async (...args: unknown[]) => {
      calls.push(args);
      return rpcError ? { error: { message: 'RPC gagal' }, data: null } : { data: 'trip', error: null };
    },
  };
  const jadwal = { lokasi: 'TPS Uji', keterangan: 'Pagi' };
  const jadwalQuery = {
    eq: () => jadwalQuery,
    then: (resolve: (value: unknown) => unknown) => Promise.resolve({ data: [jadwal], error: null }).then(resolve),
  };
  const actions = loadTs<{
    mulaiPerjalananAction: (form: FormData) => Promise<{ error: string }>;
    akhiriPerjalananAction: (form: FormData) => Promise<{ error: string }>;
  }>(new URL('./actions.ts', import.meta.url), {
    'next/cache': { revalidatePath: (...args: unknown[]) => invalidated.push(args) },
    'next/navigation': { redirect: () => { throw redirect; } },
    '@/lib/auth/guard': { requireRole: async () => ({ user: { id: 'sopir' } }) },
    '@/lib/supabase/server': { createClient: async () => supabase },
    '@/lib/sopir/jadwal': { ambilJadwalSopir: () => jadwalQuery },
    '@/lib/sopir/bukti': { normalisasiLokasi: (v: string) => v.trim().toLowerCase(), lokasiBukti: () => '' },
    '@/lib/format/date': { resolveTanggalFilter: () => '2026-12-12', getTodayJadwalColumnWib: () => ({ key: 'sabtu', label: 'Sabtu' }) },
    '@/lib/jadwal': { getCurrentSesiWib: () => 'Pagi', isJadwalSesuaiWaktuWib: () => true },
    '@/lib/image-check': {}, '@/lib/storage/idrive': {}, '@/lib/validation/gps': {}, '@/lib/sopir/tracking': {},
    '@/lib/sopir/garasi': loadTs(new URL('../../lib/sopir/garasi.ts', import.meta.url)),
  });
  const form = new FormData();
  form.set('armada_id', 'armada');
  form.set('perjalanan_id', 'trip');
  form.set('lat', '-6.9709325');
  form.set('lng', '108.5182266');
  return { actions, form, invalidated, calls, redirect };
}

for (const action of ['mulaiPerjalananAction', 'akhiriPerjalananAction'] as const) {
  test(`${action}: menolak jika GPS tidak aktif atau di luar area garasi`, async () => {
    const s = setup();
    const noGps = new FormData();
    noGps.set('armada_id', 'armada');
    noGps.set('perjalanan_id', 'trip');
    const resNoGps = await s.actions[action](noGps);
    assert.match(resNoGps.error, /GPS belum aktif/i);

    const outside = new FormData();
    outside.set('armada_id', 'armada');
    outside.set('perjalanan_id', 'trip');
    outside.set('lat', '-6.9');
    outside.set('lng', '108.4');
    const resOutside = await s.actions[action](outside);
    assert.match(resOutside.error, /area garasi/i);
    assert.equal(s.calls.length, 0);
  });
}

for (const action of ['mulaiPerjalananAction', 'akhiriPerjalananAction'] as const) {
  test(`${action}: sukses memperbarui layout agar pelacak mengikuti perjalanan aktif`, async () => {
    const s = setup();
    await assert.rejects(s.actions[action](s.form), error => error === s.redirect);
    assert.deepEqual(s.invalidated, [['/sopir', 'layout']]);
    assert.equal(s.calls.length, 1);
  });
  test(`${action}: RPC gagal tidak mengubah layout atau mengalihkan pengguna`, async () => {
    const s = setup(true);
    assert.deepEqual(await s.actions[action](s.form), { error: 'RPC gagal' });
    assert.deepEqual(s.invalidated, []);
  });
}
