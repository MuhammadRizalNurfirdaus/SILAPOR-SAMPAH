'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';

export function SopirNav({ desktop = false }: { desktop?: boolean }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const tab = searchParams.get('tab');

  const isPerjalanan = pathname.startsWith('/sopir/perjalanan');
  const isJadwal = pathname === '/sopir' && tab === 'jadwal';
  const isMulai = pathname === '/sopir' && tab === 'mulai';
  const isDashboard = pathname === '/sopir' && !isJadwal && !isMulai;

  const navClass = (active: boolean) =>
    `min-w-0 flex flex-col items-center justify-center gap-0.5 min-h-[48px] px-1 py-1 text-center leading-4 rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-primary ${
      active
        ? 'text-primary font-bold bg-emerald-50/70'
        : 'text-gray-500 hover:text-gray-900 hover:bg-gray-50'
    }`;

  return (
    <nav
      aria-label="Navigasi Sopir"
      className={
        desktop
          ? 'hidden md:block bg-surface border-t border-gray-100'
          : 'fixed bottom-0 left-0 right-0 z-40 bg-surface border-t border-gray-200 shadow-lg pb-[env(safe-area-inset-bottom)] md:hidden'
      }
    >
      <div className={`grid grid-cols-4 max-w-screen-md mx-auto [padding-left:max(1rem,env(safe-area-inset-left))] [padding-right:max(1rem,env(safe-area-inset-right))] ${desktop ? 'gap-2 py-2' : 'min-h-16 gap-1'}`}>
        <Link href="/sopir" aria-current={isDashboard ? 'page' : undefined} className={navClass(isDashboard)}>
          <svg aria-hidden="true" className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
          </svg>
          <span className="text-xs leading-4">Dashboard</span>
        </Link>

        <Link href="/sopir?tab=jadwal" aria-current={isJadwal ? 'page' : undefined} className={navClass(isJadwal)}>
          <svg aria-hidden="true" className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 2v4m8-4v4M3 10h18M5 4h14a2 2 0 012 2v14H3V6a2 2 0 012-2z" />
          </svg>
          <span className="text-xs leading-4">Jadwal Saya</span>
        </Link>

        <Link href="/sopir?tab=mulai" aria-current={isMulai ? 'page' : undefined} className={navClass(isMulai)}>
          <svg aria-hidden="true" className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l10 7-10 7V5z" />
          </svg>
          <span className="text-xs leading-4">Mulai Perjalanan</span>
        </Link>

        <Link href="/sopir/perjalanan" aria-current={isPerjalanan ? 'page' : undefined} className={navClass(isPerjalanan)}>
          <svg aria-hidden="true" className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17a2 2 0 11-4 0 2 2 0 014 0zM19 17a2 2 0 11-4 0 2 2 0 014 0z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1m-6-1a1 1 0 001 1h2" />
          </svg>
          <span className="text-xs leading-4">Perjalanan</span>
        </Link>
      </div>
    </nav>
  );
}
