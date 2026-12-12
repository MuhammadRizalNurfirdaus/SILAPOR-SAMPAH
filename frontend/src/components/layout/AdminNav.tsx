'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export function AdminNav() {
  const pathname = usePathname();
  const isAdminPanel = pathname.startsWith('/admin');

  return (
    <nav aria-label="Navigasi Admin" className="flex items-center">
      <Link
        href="/admin"
        aria-current={isAdminPanel ? 'page' : undefined}
        className={`flex min-h-[44px] items-center rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-primary ${
          isAdminPanel
            ? 'bg-primary-light text-primary-dark font-semibold'
            : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
        }`}
      >
        Kelola Data
      </Link>
    </nav>
  );
}
