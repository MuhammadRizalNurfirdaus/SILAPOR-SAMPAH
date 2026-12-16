import { Suspense } from 'react';
import { Metadata } from 'next';
import { requireRole } from '@/lib/auth/guard';
import HeaderDLH from '@/components/layout/HeaderDLH';
import { KabidNav } from '@/components/layout/KabidNav';
import { QueryAlert } from '@/components/ui/QueryAlert';

export const metadata: Metadata = {
  title: 'Pemantauan Operasional | SILAPOR SAMPAH DLH Kuningan',
  description: 'Portal pemantauan operasional pengangkutan sampah dan respons aduan masyarakat untuk Kepala Bidang.',
};

export default async function KabidLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { profile } = await requireRole(['kabid', 'admin']);

  return (
    <div className="min-h-dvh min-w-0 bg-bg flex flex-col antialiased">
      <HeaderDLH />
      <KabidNav namaPetugas={profile.nama_lengkap} isAdmin={profile.role === 'admin'} />

      <main className="flex-1 min-w-0 max-w-7xl w-full mx-auto pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] sm:pl-[max(1.5rem,env(safe-area-inset-left))] sm:pr-[max(1.5rem,env(safe-area-inset-right))] lg:pl-[max(2rem,env(safe-area-inset-left))] lg:pr-[max(2rem,env(safe-area-inset-right))] py-5 sm:py-6 break-words [&_input:not([type=checkbox])]:min-w-0 [&_input:not([type=checkbox])]:min-h-[44px] [&_input:not([type=checkbox])]:text-base [&_select]:min-h-[44px] [&_select]:text-base [&_textarea]:text-base [&_button]:min-h-[44px]">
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
