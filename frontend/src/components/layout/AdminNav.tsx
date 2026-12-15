'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export function AdminNav() {
  const pathname = usePathname();
  const activeHref = pathname === '/admin/retensi' ? '/admin/retensi' : '/admin';

  return (
    <nav aria-label="Navigasi Admin" className="flex flex-wrap items-center">
      {[
        { href: '/admin', label: 'Kelola Data' },
        { href: '/admin/retensi', label: 'Retensi' },
      ].map(({ href, label }) => (
        <Link
          key={href}
          href={href}
          aria-current={activeHref === href ? 'page' : undefined}
          className={`flex min-h-[44px] items-center rounded-lg px-3 py-2 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-primary ${
            activeHref === href
              ? 'bg-primary-light text-primary-dark font-semibold'
              : 'font-medium text-gray-600 hover:text-gray-900 hover:bg-gray-100'
          }`}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
