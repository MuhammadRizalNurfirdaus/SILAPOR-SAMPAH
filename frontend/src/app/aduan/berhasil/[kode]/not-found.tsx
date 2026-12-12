import Link from 'next/link';
import HeaderDLH from '@/components/layout/HeaderDLH';
import Navbar from '@/components/layout/Navbar';
import { Alert } from '@/components/ui/Alert';

export default function AduanTidakDitemukan() {
  return (
    <div className="min-h-dvh bg-bg flex flex-col">
      <HeaderDLH />
      <Navbar />
      <main className="w-full max-w-xl mx-auto px-4 py-6 sm:px-6 sm:py-8 space-y-5">
        <h1 className="text-2xl font-bold text-primary-dark tracking-tight">Nomor Laporan Tidak Ditemukan</h1>
        <Alert type="warning">
          <p>Periksa kembali nomor laporan Anda melalui halaman Cek Status Aduan.</p>
          <Link href="/cek-status" className="inline-flex min-h-[44px] items-center rounded underline focus-visible:outline-2 focus-visible:outline-primary">
            Cek Status Aduan
          </Link>
        </Alert>
      </main>
    </div>
  );
}
