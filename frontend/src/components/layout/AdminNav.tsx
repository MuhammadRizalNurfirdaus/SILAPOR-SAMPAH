'use client';

import Link from 'next/link';

export function AdminNav() {
  return (
    <nav aria-label="Navigasi Admin" className="flex flex-wrap items-center">
      <Link
        href="/admin"
        aria-current="page"
        className="flex min-h-[44px] items-center rounded-lg px-3 py-2 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white bg-primary-light text-primary-dark font-semibold shadow-xs"
      >
        Kelola Data
      </Link>
    </nav>
  );
}
