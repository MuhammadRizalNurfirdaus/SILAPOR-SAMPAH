import Link from 'next/link';
import HeaderDLH from '@/components/layout/HeaderDLH';
import Navbar from '@/components/layout/Navbar';
import { Alert } from '@/components/ui/Alert';

export default function AduanTidakDitemukan() {
  return (
    <div className="min-h-dvh bg-bg flex flex-col">
      <HeaderDLH />
      <Navbar />
      <main className="w-full max-w-xl mx-auto px-4 py-8">
        <Alert type="warning" title="Nomor Laporan Tidak Ditemukan">
          <p>Periksa kembali nomor laporan Anda melalui halaman Melihat Aduan.</p>
          <Link href="/cek-status" className="inline-flex min-h-[44px] items-center underline">
            Melihat Aduan
          </Link>
        </Alert>
      </main>
    </div>
  );
}
