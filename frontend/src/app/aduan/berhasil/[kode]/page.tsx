import { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import HeaderDLH from '@/components/layout/HeaderDLH';
import Navbar from '@/components/layout/Navbar';
import { Alert } from '@/components/ui/Alert';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { ClientSuccessCard } from './ClientSuccessCard';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Konfirmasi Aduan | SILAPOR SAMPAH DLH Kuningan',
  description: 'Periksa nomor laporan aduan TPS yang tercatat di sistem.',
};

type Props = {
  params: Promise<{ kode: string }>;
};

export default async function AduanBerhasilPage({ params }: Props) {
  const kode = (await params).kode.trim().toUpperCase();
  if (!/^SLP-\d{4}-[A-F0-9]{8}$/.test(kode)) notFound();
  const { data, error } = await supabaseAdmin
    .from('aduan')
    .select('kode_tiket')
    .eq('kode_tiket', kode)
    .maybeSingle();

  if (!error && !data) notFound();

  return (
    <div className="min-h-dvh bg-bg flex flex-col">
      <HeaderDLH />
      <Navbar />

      <main className="max-w-screen-xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 flex-1 w-full min-w-0 flex items-start justify-center">
        {error ? (
          <div className="w-full max-w-lg space-y-5">
            <h1 className="text-2xl font-bold text-primary-dark tracking-tight">Konfirmasi Aduan</h1>
            <Alert type="error" title="Konfirmasi Belum Dapat Dimuat">
              <p>Nomor laporan belum dapat diperiksa. Silakan coba lagi tanpa mengirim ulang aduan.</p>
              <Link href={`/aduan/berhasil/${encodeURIComponent(kode)}`} className="inline-flex min-h-[44px] items-center rounded underline focus-visible:outline-2 focus-visible:outline-primary">
                Coba Lagi
              </Link>
            </Alert>
          </div>
        ) : (
          <ClientSuccessCard kode={data!.kode_tiket} />
        )}
      </main>
    </div>
  );
}
