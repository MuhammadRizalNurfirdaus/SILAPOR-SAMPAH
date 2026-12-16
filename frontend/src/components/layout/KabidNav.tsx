'use client';

import Link from 'next/link';
import { LogoutButton } from '@/components/auth/LogoutButton';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';

interface KabidNavProps {
  namaPetugas: string;
  isAdmin: boolean;
  className?: string;
}

export function KabidNav({ namaPetugas, isAdmin, className = '' }: KabidNavProps) {
  const pathname = usePathname();
  const mobileMenuRef = useRef<HTMLDetailsElement>(null);
  const desktopNavRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const handleResize = () => {
      const menu = mobileMenuRef.current;
      const desktop = desktopNavRef.current;
      if (window.innerWidth >= 1024) {
        const moveFocus = menu?.contains(document.activeElement);
        if (menu) menu.open = false;
        if (moveFocus) (desktop?.querySelector<HTMLAnchorElement>('a[aria-current="page"]') ?? desktop?.querySelector<HTMLAnchorElement>('a[href]'))?.focus();
      } else if (desktop?.contains(document.activeElement)) {
        menu?.querySelector('summary')?.focus();
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      const menu = mobileMenuRef.current;
      if (event.key !== 'Escape' || !menu?.open) return;
      event.preventDefault();
      menu.open = false;
      menu.querySelector('summary')?.focus();
    };
    window.addEventListener('resize', handleResize);
    window.addEventListener('keydown', handleEscape);
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const navItems = [
    { href: '/kabid/jadwal', label: 'Jadwal Armada' },
    { href: '/kabid', label: 'Pemantauan', exact: true },
    { href: '/kabid/galeri', label: 'Bukti Pengangkutan' },
    { href: '/kabid/aduan', label: 'Daftar Aduan' },
    { href: '/kabid/laporan', label: 'Laporan Operasional' },
  ];
  const renderLinks = (variant: 'desktop' | 'drawer') =>
    navItems.map((item) => {
      const isActive = item.exact ? pathname === item.href : pathname.startsWith(item.href);
      const colorClass =
        variant === 'desktop'
          ? isActive
            ? 'bg-primary-light text-primary-dark font-semibold shadow-xs focus-visible:outline-white'
            : 'text-green-50 hover:text-white hover:bg-white/15 focus-visible:outline-white'
          : isActive
            ? 'bg-primary-light text-primary-dark font-semibold focus-visible:outline-primary'
            : 'text-gray-800 hover:bg-gray-100 hover:text-primary-dark focus-visible:outline-primary';

      return (
        <Link key={item.href} href={item.href} aria-current={isActive ? 'page' : undefined}
          onClick={(event) => {
            const menu = event.currentTarget.closest('details');
            if (menu) {
              menu.open = false;
              menu.querySelector('summary')?.focus();
            }
          }}
          className={`flex min-h-[44px] items-center rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${colorClass}`}>
          {item.label}
        </Link>
      );
    });

  return (
    <header className={`sticky top-0 z-30 border-b border-green-900/30 bg-primary-dark shadow-xs ${className}`}>
      <div className="relative mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 sm:px-6 lg:px-8">
        <details ref={mobileMenuRef} className="min-w-0 max-w-full lg:hidden">
          <summary className="flex min-h-[44px] cursor-pointer list-none items-center gap-2 rounded-lg px-3 text-sm font-semibold text-white hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white [&::-webkit-details-marker]:hidden">
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
            Menu Kabid
          </summary>
          <div className="absolute inset-x-0 top-full border-b border-gray-200 bg-surface p-4 shadow-sm">
            <p className="mb-3 break-words text-sm text-gray-600">{namaPetugas} · {isAdmin ? 'Admin' : 'Kabid'}</p>
            <nav aria-label="Navigasi Bidang Pengelolaan Sampah" className="grid gap-2 sm:grid-cols-2">{renderLinks('drawer')}</nav>
          </div>
        </details>
        <nav ref={desktopNavRef} aria-label="Navigasi Bidang Pengelolaan Sampah" className="hidden min-w-0 flex-wrap gap-2 lg:flex">{renderLinks('desktop')}</nav>
        <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">
          <span className="hidden max-w-40 truncate text-sm text-green-50 xl:block" title={namaPetugas}>{namaPetugas}</span>
          {isAdmin && <Link href="/admin/armada" className="flex min-h-[44px] items-center rounded-lg px-3 text-sm font-semibold text-green-50 hover:bg-white/15 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">Admin</Link>}
          <LogoutButton className="flex min-h-[44px] items-center rounded-lg border border-white/40 px-3 text-sm font-semibold text-white transition-colors hover:bg-white hover:text-danger-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white" />
        </div>
      </div>
    </header>
  );
}
