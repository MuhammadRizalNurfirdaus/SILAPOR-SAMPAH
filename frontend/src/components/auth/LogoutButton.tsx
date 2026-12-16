'use client';

import { useState } from 'react';
import { Dialog } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';

export function LogoutButton({ className = '' }: { className?: string }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className}>
        Keluar
      </button>

      <Dialog
        isOpen={open}
        onClose={() => setOpen(false)}
        title="Konfirmasi Keluar"
        description="Apakah Anda yakin ingin keluar dari sistem SILAPOR SAMPAH?"
      >
        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
            Batal
          </Button>
          <a
            href="/api/auth/logout"
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-danger px-4 py-2 text-sm font-semibold text-white transition-colors hover:opacity-90 focus-visible:outline-2 focus-visible:outline-danger"
          >
            Ya, Keluar
          </a>
        </div>
      </Dialog>
    </>
  );
}
