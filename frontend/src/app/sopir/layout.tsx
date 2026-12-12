import { Suspense } from 'react';
import { Metadata } from 'next';
import Link from 'next/link';
import { requireRole } from '@/lib/auth/guard';
import { Badge } from '@/components/ui/Badge';
import { SopirNav } from '@/components/layout/SopirNav';
import { createClient } from '@/lib/supabase/server';
import { SopirQueryError } from '@/lib/sopir/query-error';
import { PelacakGPS } from './perjalanan/PelacakGPS';

export const metadata: Metadata = {
  title: 'Portal Sopir | SILAPOR SAMPAH DLH Kuningan',
  description: 'Aplikasi operasional pengangkutan sampah untuk pengemudi armada DLH Kuningan.',
};

export default async function SopirLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, profile } = await requireRole(['sopir']);
  const supabase = await createClient();
  const { data: trip, error: tripError } = await supabase.from('perjalanan')
    .select('id, armada_id')
    .eq('sopir_id', user.id)
    .eq('status', 'berjalan')
    .maybeSingle();

  return (
    <div className="min-h-dvh bg-bg flex flex-col antialiased">
      {/* Top Header Khusus Petugas Lapangan */}
      <header className="bg-surface border-b border-gray-200 sticky top-0 z-30 shadow-2xs">
        <div className="max-w-screen-md mx-auto [padding-left:max(1rem,env(safe-area-inset-left))] [padding-right:max(1rem,env(safe-area-inset-right))] py-3 flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1 flex items-center gap-2.5">
            <div className="w-8 h-8 shrink-0 rounded-full bg-primary flex items-center justify-center text-white font-bold text-xs">
              DLH
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="min-w-0 break-words [overflow-wrap:anywhere] font-bold text-sm sm:text-base text-gray-900 leading-tight">
                  {profile.nama_lengkap}
                </span>
                <Badge status="primary" size="sm">
                  Sopir
                </Badge>
              </div>
              <span className="text-xs text-gray-500 block break-all leading-relaxed">
                @{profile.username}
              </span>
            </div>
          </div>

          <div className="shrink-0 flex items-center gap-2">
            <Link
              href="/api/auth/logout"
              className="text-sm font-semibold text-danger hover:bg-danger-bg px-3 py-2 rounded-lg border border-red-200 min-h-[44px] flex items-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger focus-visible:ring-offset-2"
            >
              Keluar
            </Link>
          </div>
        </div>
        <Suspense fallback={null}>
          <SopirNav desktop />
        </Suspense>
      </header>

      {/* Konten Utama */}
      <main className="flex-1 min-w-0 max-w-screen-md mx-auto w-full [padding-left:max(1rem,env(safe-area-inset-left))] [padding-right:max(1rem,env(safe-area-inset-right))] py-6 pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-12 [overflow-wrap:anywhere] [&_[role=alert]>div]:min-w-0 [&_[role=alert]>div>div]:text-sm">
        {tripError ? (
          <SopirQueryError message="Gagal memuat perjalanan aktif." href="/sopir" />
        ) : (
          <>
            {trip && <div className="mb-6"><PelacakGPS key={trip.id} perjalananId={trip.id} armadaId={trip.armada_id} /></div>}
            {children}
          </>
        )}
      </main>

      {/* Bottom Navigation Lekat di Bawah */}
      <Suspense fallback={null}>
        <SopirNav />
      </Suspense>
    </div>
  );
}
