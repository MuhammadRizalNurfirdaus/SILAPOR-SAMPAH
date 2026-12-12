'use client';

import { useActionState } from 'react';
import Link from 'next/link';
import { login, LoginState } from './actions';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';

export function LoginForm() {
  const [state, formAction, isPending] = useActionState<LoginState, FormData>(
    login,
    {}
  );

  return (
    <form action={formAction} className="space-y-5">
      {state.error && (
        <Alert type="error" title="Gagal Masuk">
          {state.error}
        </Alert>
      )}

      <div>
        <Input
          label="Nama Pengguna"
          id="username"
          name="username"
          type="text"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          requiredIndicator
          required
          placeholder="Masukkan nama pengguna staf"
          disabled={isPending}
        />
      </div>

      <div>
        <Input
          label="Kata Sandi"
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          requiredIndicator
          required
          placeholder="••••••••"
          disabled={isPending}
        />
      </div>

      <Button
        type="submit"
        fullWidth
        isLoading={isPending}
        className="mt-2 min-h-[48px] text-base"
      >
        {isPending ? 'Memproses...' : 'Masuk'}
      </Button>

      <div className="pt-2 text-center">
        <Link
          href="/"
          className="inline-flex min-h-[44px] items-center rounded text-sm font-semibold text-primary-dark hover:underline focus-visible:outline-2 focus-visible:outline-primary"
        >
          Kembali ke Beranda
        </Link>
      </div>
    </form>
  );
}
