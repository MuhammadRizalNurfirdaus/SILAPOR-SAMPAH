import { Metadata } from 'next';
import HeaderDLH from '@/components/layout/HeaderDLH';
import Navbar from '@/components/layout/Navbar';
import { Card } from '@/components/ui/Card';
import { FormAduan } from './FormAduan';

export const metadata: Metadata = {
  title: 'Buat Aduan Sampah | SILAPOR SAMPAH DLH Kuningan',
  description:
    'Laporkan TPS yang belum diangkut di lingkungan Anda kepada Dinas Lingkungan Hidup Kabupaten Kuningan.',
};

export default function BuatAduanPage() {
  return (
    <div className="min-h-dvh bg-bg flex flex-col">
      <HeaderDLH />
      <Navbar />

      <main className="max-w-screen-xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 flex-1 w-full min-w-0 flex flex-col items-center">
        <div className="w-full min-w-0 max-w-xl space-y-5">
          <div className="space-y-2">
            <h1 className="text-2xl font-bold text-primary-dark tracking-tight">Buat Aduan</h1>
            <p className="text-base text-gray-700 leading-relaxed">Pilih TPS yang belum diangkut dan lampirkan foto kondisinya.</p>
          </div>
          <Card padding="none" className="min-w-0 p-4 sm:p-6">
            <FormAduan />
          </Card>
        </div>
      </main>
    </div>
  );
}
