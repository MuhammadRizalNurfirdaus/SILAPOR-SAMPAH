import assert from 'node:assert/strict';
import test from 'node:test';
const { loadTs, find, text }: typeof import('../kabid/test-helpers.mjs') = await import(new URL('../kabid/test-helpers.mts', import.meta.url).href);

const error = 'Username atau password salah';

for (const kasus of ['username kosong', 'password kosong', 'salah', 'nonaktif']) {
  test(`Login ${kasus} menampilkan pesan yang sesuai`, async () => {
    const kosong = kasus.includes('kosong');
    let signedOut = false;
    const profile = {
      select: () => profile, eq: () => profile,
      single: () => ({ data: { is_active: false, role: 'admin' } }),
    };
    const { login } = loadTs<typeof import('./actions')>(new URL('./actions.ts', import.meta.url), {
      'next/navigation': { redirect: () => assert.fail('Login gagal tidak boleh mengalihkan halaman') },
      '@/lib/auth/username': { toEmail: () => 'uji@example.invalid' },
      '@/lib/supabase/server': { createClient: () => {
        assert.ok(!kosong);
        return {
          auth: {
            signInWithPassword: () => ({ data: { user: { id: 'uji' } }, error: kasus === 'salah' }),
            signOut: () => { signedOut = true; },
          },
          from: () => profile,
        };
      } },
    });
    const form = new FormData();
    form.set('username', kasus === 'username kosong' ? ' ' : 'uji');
    form.set('password', kasus === 'password kosong' ? '' : 'uji');
    assert.deepEqual(await login(null, form), { error: kosong ? 'Username atau password harus diisi' : error });
    assert.equal(signedOut, kasus === 'nonaktif');
  });
}

test('Login mempertahankan kolom wajib dan menampilkan satu pesan dari server', () => {
  const { LoginForm } = loadTs<typeof import('./LoginForm')>(new URL('./LoginForm.tsx', import.meta.url), {
    react: { useActionState: () => [{ error }, () => {}, false], Suspense: 'suspense' },
    'next/link': {}, './actions': {}, '@/components/ui/Input': { Input: 'input' },
    '@/components/ui/Button': { Button: 'button' }, '@/components/ui/Alert': { Alert: 'alert' },
    '@/components/ui/QueryAlert': { QueryAlert: 'query-alert' },
  });
  const root = LoginForm();
  assert.equal(find(root, n => n.type === 'form')?.props?.noValidate, true);
  for (const label of ['Username', 'Password']) {
    const input = find(root, n => n.props?.name === label.toLowerCase())?.props;
    assert.equal(input?.required, true);
    assert.equal(input?.label, label);
    assert.equal(input?.placeholder, label);
  }
  const alert = find(root, n => n.type === 'alert');
  assert.equal(alert?.props?.title, undefined);
  assert.equal(text(alert), error);
  assert.equal(text(find(root, n => n.type === 'button')), 'Login');
});

test('login Kabid membuka Jadwal Armada terlebih dahulu', async () => {
  let destination = '';
  const profile = {
    select: () => profile, eq: () => profile,
    single: async () => ({ data: { is_active: true, role: 'kabid' } }),
  };
  const { login } = loadTs<typeof import('./actions')>(new URL('./actions.ts', import.meta.url), {
    'next/navigation': { redirect: (url: string) => { destination = url; throw new Error('redirect'); } },
    '@/lib/auth/username': { toEmail: () => 'kabid@example.invalid' },
    '@/lib/supabase/server': { createClient: async () => ({
      auth: { signInWithPassword: async () => ({ data: { user: { id: 'kabid' } }, error: null }) },
      from: () => profile,
    }) },
  });
  const form = new FormData();
  form.set('username', 'kabid'); form.set('password', 'secret');
  await assert.rejects(login(null, form), /redirect/);
  assert.equal(destination, '/kabid/jadwal?login=1');
});
