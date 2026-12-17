'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { PageSkeleton } from '@/components/ui/PageSkeleton';

function RouteChangeWatcher({ onRouteSettled }: { onRouteSettled: () => void }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const routeKey = `${pathname}?${searchParams.toString()}`;

  useEffect(() => {
    onRouteSettled();
  }, [routeKey, onRouteSettled]);

  return null;
}

export function RouteSkeletonGuard({ children }: { children: React.ReactNode }) {
  const [navigating, setNavigating] = useState(false);
  const handleSettled = useCallback(() => setNavigating(false), []);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      const anchor = (e.target as HTMLElement | null)?.closest('a');
      if (!anchor) return;
      const href = anchor.getAttribute('href');
      if (!href || href.startsWith('#') || anchor.target === '_blank' || anchor.hasAttribute('download')) return;

      try {
        const target = new URL(href, window.location.href);
        if (target.origin !== window.location.origin) return;
        const current = `${window.location.pathname}${window.location.search}`;
        const next = `${target.pathname}${target.search}`;
        if (current !== next) {
          setNavigating(true);
        }
      } catch {
        // abaikan href non-URL
      }
    };

    document.addEventListener('click', handleClick, true);
    return () => document.removeEventListener('click', handleClick, true);
  }, []);

  useEffect(() => {
    if (!navigating) return;
    const timer = setTimeout(() => setNavigating(false), 6000);
    return () => clearTimeout(timer);
  }, [navigating]);

  return (
    <>
      <Suspense fallback={null}>
        <RouteChangeWatcher onRouteSettled={handleSettled} />
      </Suspense>
      {navigating ? (
        <div className="flex-1 bg-bg">
          <PageSkeleton label="Memuat halaman…" />
        </div>
      ) : (
        children
      )}
    </>
  );
}
