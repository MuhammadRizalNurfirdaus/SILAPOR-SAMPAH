import { Metadata } from 'next';
import Link from 'next/link';
import { requireRole } from '@/lib/auth/guard';
import { Badge } from '@/components/ui/Badge';
import HeaderDLH from '@/components/layout/HeaderDLH';
import { KabidNav } from '@/components/layout/KabidNav';

export const metadata: Metadata = {
  title: 'Dashboard Pemantauan | SILAPOR SAMPAH DLH Kuningan',
  description: 'Portal pemantauan operasional pengangkutan sampah dan respon aduan masyarakat untuk Kepala Bidang.',
};

export default async function KabidLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { profile } = await requireRole(['kabid', 'admin']);

  return (
    <div className="min-h-dvh min-w-0 bg-bg flex flex-col antialiased">
      {/* Official DLH Header Banner */}
      <HeaderDLH />

      {/* Top Bar Informasi Petugas */}
      <header className="bg-surface border-b border-gray-200 lg:sticky lg:top-0 z-30 shadow-2xs">
        <div className="max-w-7xl mx-auto pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] sm:pl-[max(1.5rem,env(safe-area-inset-left))] sm:pr-[max(1.5rem,env(safe-area-inset-right))] lg:pl-[max(2rem,env(safe-area-inset-left))] lg:pr-[max(2rem,env(safe-area-inset-right))] py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0 sm:flex-1">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary font-bold text-xs sm:text-sm shrink-0">
              DLH
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="min-w-0 break-words font-bold text-sm text-gray-900 leading-snug">
                  {profile.nama_lengkap}
                </span>
                <Badge status={profile.role === 'admin' ? 'danger' : 'primary'} size="sm">
                  {profile.role === 'admin' ? 'Admin' : 'Kabid'}
                </Badge>
              </div>
              <span className="text-xs text-gray-500 block leading-snug break-words">
                @{profile.username} &bull; Dinas Lingkungan Hidup
              </span>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 shrink-0">
            {profile.role === 'admin' && (
              <Link
                href="/admin/armada"
                className="flex text-xs font-semibold text-gray-700 hover:text-primary hover:bg-gray-100 px-3 py-2 rounded-lg border border-gray-300 min-h-[44px] items-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <span className="sm:hidden">Admin</span>
                <span className="hidden sm:inline">Panel Admin</span>
              </Link>
            )}
            <Link
              href="/api/auth/logout"
              className="text-xs font-semibold text-danger hover:bg-danger-bg px-3 py-2 rounded-lg border border-red-200 min-h-[44px] flex items-center transition-colors text-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger"
            >
              Keluar
            </Link>
          </div>
        </div>
      </header>

      {/* Navigasi Modul Kabid */}
      <KabidNav />

      {/* Konten Halaman */}
      <main className="flex-1 min-w-0 max-w-7xl w-full mx-auto pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] sm:pl-[max(1.5rem,env(safe-area-inset-left))] sm:pr-[max(1.5rem,env(safe-area-inset-right))] lg:pl-[max(2rem,env(safe-area-inset-left))] lg:pr-[max(2rem,env(safe-area-inset-right))] py-5 sm:py-6 break-words max-lg:[&_input:not([type=checkbox])]:min-w-0 max-lg:[&_input:not([type=checkbox])]:min-h-[44px] max-lg:[&_input:not([type=checkbox])]:text-base max-lg:[&_select]:text-base max-lg:[&_textarea]:text-base max-lg:[&_button]:min-h-[44px]">
        {children}
      </main>
    </div>
  );
}
