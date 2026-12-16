'use client';

import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Alert } from './Alert';

const MESSAGES: Record<string, { title: string; text: string }> = {
  login: {
    title: 'Login Berhasil',
    text: 'Login berhasil. Selamat datang di sistem SILAPOR SAMPAH.',
  },
  logout: {
    title: 'Logout Berhasil',
    text: 'Anda telah keluar dari sistem.',
  },
  mulai: {
    title: 'Perjalanan Dimulai',
    text: 'Perjalanan armada dimulai. Pelacakan GPS aktif.',
  },
  selesai: {
    title: 'Perjalanan Selesai',
    text: 'Perjalanan armada telah diakhiri dan armada kembali ke garasi.',
  },
};

export function QueryAlert({ param }: { param: keyof typeof MESSAGES }) {
  const searchParams = useSearchParams();
  const [dismissed, setDismissed] = useState(false);

  if (dismissed || searchParams.get(param) !== '1') return null;
  const info = MESSAGES[param];

  return (
    <Alert type="success" title={info.title}>
      <div className="flex items-center justify-between gap-2">
        <span>{info.text}</span>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="text-xs underline font-semibold cursor-pointer shrink-0"
        >
          Tutup
        </button>
      </div>
    </Alert>
  );
}
