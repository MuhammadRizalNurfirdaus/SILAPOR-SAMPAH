import { Suspense } from 'react';
import { Metadata } from 'next';
import Link from 'next/link';
import { requireRole } from '@/lib/auth/guard';
import HeaderDLH from '@/components/layout/HeaderDLH';
import { AdminNav } from '@/components/layout/AdminNav';
import { AdminUserMenu } from '@/components/layout/AdminUserMenu';
import { QueryAlert } from '@/components/ui/QueryAlert';

export const metadata: Metadata = {
  title: 'Kelola Data Admin | SILAPOR SAMPAH DLH Kuningan',
  description: 'Kelola data armada, TPS, pengguna, jadwal pengangkutan, dan sopir DLH Kabupaten Kuningan.',
};

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { profile } = await requireRole(['admin']);

  return (
    <div className="min-h-dvh bg-bg flex flex-col antialiased">
      {/* Official DLH Header Banner */}
      <HeaderDLH />

      <header className="w-full bg-primary-dark border-b border-green-900/30 shadow-xs sticky top-0 z-30">
        <div className="mx-auto flex min-h-16 w-full max-w-7xl items-center justify-between gap-2 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 flex-wrap items-center gap-x-4">
            <Link
              href="/"
              className="flex min-h-[44px] items-center text-base font-bold tracking-tight text-white hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:text-lg"
            >
              SILAPOR SAMPAH
            </Link>
            <AdminNav />
          </div>

          <div className="flex items-center shrink-0">
            <AdminUserMenu
              name={profile.nama_lengkap || 'Admin DLH'}
              username={profile.username}
            />
          </div>
        </div>
      </header>

      {/* Konten Halaman Admin */}
      <main className="min-w-0 flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6">
        <div className="mb-4">
          <Suspense fallback={null}>
            <QueryAlert param="login" />
          </Suspense>
        </div>
        {children}
      </main>
    </div>
  );
}
