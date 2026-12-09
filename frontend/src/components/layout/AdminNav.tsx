'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export function AdminNav() {
  const pathname = usePathname();
  const isAdminPanel = pathname.startsWith('/admin');

  return (
    <nav className="flex items-center gap-1.5 sm:gap-2">
      <Link
        href="/admin"
        className={`px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors min-h-[38px] flex items-center ${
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
