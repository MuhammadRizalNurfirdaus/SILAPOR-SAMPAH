'use client';

import { useActionState, Suspense } from 'react';
import Link from 'next/link';
import { login, LoginState } from './actions';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { QueryAlert } from '@/components/ui/QueryAlert';

export function LoginForm() {
  const [state, formAction, isPending] = useActionState<LoginState, FormData>(
    login,
    {}
  );

  return (
    <form action={formAction} noValidate className="space-y-5">
      <Suspense fallback={null}>
        <QueryAlert param="logout" />
      </Suspense>
      {state.error && <Alert type="error">{state.error}</Alert>}

      <div>
        <Input
          label="Username"
          id="username"
          name="username"
          type="text"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          requiredIndicator
          required
          placeholder="Username"
          disabled={isPending}
        />
      </div>

      <div>
        <Input
          label="Password"
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          requiredIndicator
          required
          placeholder="Password"
          disabled={isPending}
        />
      </div>

      <Button
        type="submit"
        fullWidth
        isLoading={isPending}
        className="mt-2 min-h-[48px] text-base"
      >
        {isPending ? 'Memproses...' : 'Login'}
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
