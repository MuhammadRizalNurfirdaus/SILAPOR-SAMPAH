import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import ts from 'typescript';
import { createClient } from '@supabase/supabase-js';

const require = createRequire(import.meta.url);
const { toEmail } = await import(new URL('../../lib/auth/username.ts', import.meta.url).href);
const { jadwalSchema, tambahJadwalSchema } = await import(new URL('../../lib/validation/jadwal.ts', import.meta.url).href);
const { tpsSchema } = await import(new URL('../../lib/validation/tps.ts', import.meta.url).href);
const { sopirSchema } = await import(new URL('../../lib/validation/sopir.ts', import.meta.url).href);
const { hitungPengangkutanMingguan } = await import(new URL('../../lib/jadwal.ts', import.meta.url).href);
const compiled = ts.transpileModule(readFileSync(new URL('./actions.ts', import.meta.url), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;
const adminId = '11111111-1111-4111-8111-111111111111';
const targetId = '22222222-2222-4222-8222-222222222222';
const input = { username: 'staf.baru', nama_lengkap: 'Staf Uji', role: 'sopir', is_active: true };

function setup(options: { profileFails?: boolean; authFails?: boolean; rollbackFails?: boolean; denied?: boolean } = {}) {
  const profile = { id: targetId, username: 'staf.lama', nama_lengkap: 'Staf Uji', role: 'sopir', is_active: true, password_plain: 'password-lama' };
  const auth = { id: targetId, email: 'staf.lama@silapor.local', user_metadata: { username: 'staf.lama', role: 'sopir', lain: 'tetap' }, password: 'password-lama' };
  const authUpdates: Record<string, unknown>[] = [];
  const audits: Record<string, unknown>[] = [];
  const invalidated: string[] = [];
  let writes = 0;
  const client = createClient('https://supabase.example.test', 'test-server-key', {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: async (url, init) => {
      const parsed = new URL(String(url));
      const method = init?.method ?? 'GET';
      const body = init?.body ? JSON.parse(String(init.body)) : {};
      const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json' } });
      if (method !== 'GET') writes++;
      if (parsed.pathname === `/auth/v1/admin/users/${targetId}` && method === 'PUT') {
        authUpdates.push(body);
        if (options.authFails || (options.rollbackFails && authUpdates.length === 2)) {
          return json({ code: 'email_exists', msg: 'Email already registered' }, 422);
        }
        const { user_metadata, ...attributes } = body;
        Object.assign(auth, attributes);
        Object.assign(auth.user_metadata, user_metadata);
        return json(auth);
      }
      if (parsed.pathname === '/rest/v1/profiles') {
        let rows: Record<string, unknown>[] = [profile, { id: adminId, username: 'admin', role: 'admin', is_active: true }];
        for (const field of ['id', 'username']) {
          const filter = parsed.searchParams.get(field);
          if (filter?.startsWith('eq.')) rows = rows.filter(row => row[field] === filter.slice(3));
          if (filter?.startsWith('neq.')) rows = rows.filter(row => row[field] !== filter.slice(4));
        }
        if (method === 'PATCH') {
          if (options.profileFails) return json({ code: '23505', message: 'Profile update failed' }, 409);
          rows.forEach(row => Object.assign(row, body));
        }
        const single = new Headers(init?.headers).get('Accept')?.includes('vnd.pgrst.object');
        return json(single ? rows[0] ?? null : rows);
      }
      if (parsed.pathname === '/rest/v1/audit_log' && method === 'POST') {
        audits.push(body);
        return json(null, 201);
      }
      throw new Error(`Permintaan uji tak terduga: ${method} ${parsed.pathname}`);
    } },
  });
  const dependencies: Record<string, unknown> = {
    'next/cache': { revalidatePath: (path: string) => invalidated.push(path) },
    '@/lib/auth/guard': { requireRole: async (roles: string[]) => {
      assert.deepEqual(roles, ['admin']);
      if (options.denied) throw new Error('Akses ditolak');
      return { user: { id: adminId } };
    } },
    '@/lib/supabase/admin': { supabaseAdmin: client },
    '@/lib/auth/username': { toEmail },
    '@/lib/validation/jadwal': { jadwalSchema, tambahJadwalSchema },
  '@/lib/validation/tps': { tpsSchema },
     '@/lib/validation/sopir': { sopirSchema },
    '@/lib/jadwal': { hitungPengangkutanMingguan },
  };
  const actionModule = { exports: {} as { ubahPenggunaAction: (id: string, input: unknown) => Promise<{ success: boolean; error?: string; message?: string }> } };
  new Function('require', 'module', 'exports', compiled)(
    (id: string) => dependencies[id] ?? require(id), actionModule, actionModule.exports
  );
  return { action: actionModule.exports.ubahPenggunaAction, profile, auth, authUpdates, audits, invalidated, writes: () => writes };
}

test('ubah username: normalisasi, profil dan login memakai username baru dengan ID tetap', async () => {
  const s = setup();
  const result = await s.action(targetId, { ...input, username: '  Staf.Baru  ' });
  assert.equal(result.success, true);
  assert.equal(s.profile.username, 'staf.baru');
  assert.equal(s.auth.email, 'staf.baru@silapor.local');
  assert.equal(s.auth.user_metadata.username, 'staf.baru');
  assert.equal(s.auth.user_metadata.lain, 'tetap');
  assert.equal(s.profile.id, targetId);
  assert.equal(s.auth.id, targetId);
  assert.equal(s.auth.password, 'password-lama');
  assert.deepEqual(s.authUpdates, [{ email: 'staf.baru@silapor.local', email_confirm: true, user_metadata: { username: 'staf.baru' } }]);
  assert.equal(s.audits[0].entitas_id, targetId);
  assert.deepEqual(s.audits[0].detail, { username_lama: 'staf.lama', username: 'staf.baru', role: 'sopir', is_active: true });
  assert.ok(s.invalidated.includes('/admin/pengguna'));
});

test('ubah username: username duplikat ditolak sebelum akun login atau profil berubah', async () => {
  const s = setup();
  const result = await s.action(targetId, { ...input, username: 'admin' });
  assert.equal(result.success, false);
  assert.match(result.error ?? '', /sudah digunakan/);
  assert.equal(s.writes(), 0);
  assert.equal(s.profile.username, 'staf.lama');
});

test('ubah username: format salah, kosong, terlalu pendek dan terlalu panjang ditolak', async () => {
  for (const username of ['', 'ab', 'nama staf', 'staf@example.test', 'a'.repeat(31)]) {
    const s = setup();
    assert.equal((await s.action(targetId, { ...input, username })).success, false, username);
    assert.equal(s.writes(), 0);
  }
});

test('ubah username: username sama atau tidak dikirim tetap bisa mengubah profil tanpa rename Auth', async () => {
  for (const username of ['staf.lama', undefined]) {
    const s = setup();
    assert.equal((await s.action(targetId, { ...input, username, nama_lengkap: 'Nama Baru' })).success, true);
    assert.equal(s.profile.nama_lengkap, 'Nama Baru');
    assert.equal(s.profile.username, 'staf.lama');
    assert.equal(s.authUpdates.length, 0);
  }
});

test('ubah username: kegagalan Auth tidak mengubah profil', async () => {
  const s = setup({ authFails: true });
  const result = await s.action(targetId, input);
  assert.equal(result.success, false);
  assert.equal(s.profile.username, 'staf.lama');
  assert.equal(s.auth.email, 'staf.lama@silapor.local');
});

test('ubah username: kegagalan profil memulihkan username login semula', async () => {
  const s = setup({ profileFails: true });
  const result = await s.action(targetId, input);
  assert.equal(result.success, false);
  assert.equal(s.authUpdates.length, 2);
  assert.equal(s.profile.username, 'staf.lama');
  assert.equal(s.auth.email, 'staf.lama@silapor.local');
  assert.equal(s.auth.user_metadata.username, 'staf.lama');
});

test('ubah username: kegagalan pemulihan dilaporkan beserta username login yang sudah berubah', async () => {
  const s = setup({ profileFails: true, rollbackFails: true });
  const result = await s.action(targetId, input);
  assert.equal(result.success, false);
  assert.match(result.error ?? '', /staf\.baru/);
  assert.match(result.error ?? '', /pemulihan.*gagal/i);
});

test('ubah username: rename dan ganti password bersama tetap menyimpan keduanya', async () => {
  const s = setup();
  assert.equal((await s.action(targetId, { ...input, password: 'password-baru' })).success, true);
  assert.equal(s.auth.email, 'staf.baru@silapor.local');
  assert.equal(s.auth.password, 'password-baru');
  assert.equal(s.profile.password_plain, 'password-baru');
});

test('validasi sopir: akun login, nama, armada, dan HP valid diterima', () => {
  assert.deepEqual(sopirSchema.parse({
    profile_id: '33333333-3333-4333-8333-333333333333',
    nama: '  AHMAD NURYANTO  ',
    armada_id: '44444444-4444-4444-8444-444444444444',
    no_hp: ' 081234567890 ',
  }), {
    profile_id: '33333333-3333-4333-8333-333333333333',
    nama: 'AHMAD NURYANTO',
    armada_id: '44444444-4444-4444-8444-444444444444',
    no_hp: '081234567890',
    personil: [],
    is_active: true,
  });
});

test('validasi sopir: HP kosong opsional dan disimpan sebagai null', () => {
  assert.equal(sopirSchema.parse({
    profile_id: '33333333-3333-4333-8333-333333333333',
    nama: 'Ahmad',
    armada_id: '44444444-4444-4444-8444-444444444444',
    no_hp: '   ',
  }).no_hp, null);
});

test('validasi sopir: akun dan armada wajib serta HP harus berformat 08 Indonesia', () => {
  const valid = {
    profile_id: '33333333-3333-4333-8333-333333333333',
    nama: 'Ahmad',
    armada_id: '44444444-4444-4444-8444-444444444444',
  };
  for (const input of [
    { ...valid, profile_id: '' },
    { ...valid, armada_id: '' },
    { ...valid, no_hp: '621234567890' },
    { ...valid, no_hp: '+6281234567890' },
    { ...valid, no_hp: '0812345678-ab' },
    { ...valid, no_hp: '081234567' },
  ]) {
    assert.equal(sopirSchema.safeParse(input).success, false, JSON.stringify(input));
  }
});

test('ubah username: nonadmin dan perubahan role/status akun sendiri tetap ditolak', async () => {
  const denied = setup({ denied: true });
  assert.equal((await denied.action(targetId, input)).success, false);
  assert.equal(denied.writes(), 0);
  for (const payload of [{ ...input, role: 'admin', is_active: false }, { ...input, is_active: true }]) {
    const s = setup();
    assert.equal((await s.action(adminId, payload)).success, false);
    assert.equal(s.writes(), 0);
  }
});
