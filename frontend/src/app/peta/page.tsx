import { Metadata } from 'next';
import HeaderDLH from '@/components/layout/HeaderDLH';
import Navbar from '@/components/layout/Navbar';
import ArmadaMapWrapper from '@/components/map/ArmadaMapWrapper';

export const metadata: Metadata = {
  title: 'Peta Pemantauan Armada | SILAPOR SAMPAH DLH Kuningan',
  description:
    'Pantau pergerakan armada pengangkut sampah DLH Kabupaten Kuningan yang sedang beroperasi.',
};

export default function PetaArmadaPage() {
  return (
    <div className="min-h-dvh bg-bg flex flex-col">
      <HeaderDLH />
      <Navbar />

      <main className="max-w-screen-xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 flex-1 w-full min-w-0 space-y-5">
        <div className="space-y-2">
          <h1 className="text-2xl font-bold text-primary-dark tracking-tight">
            Peta Armada
          </h1>
          <p className="text-base text-gray-700 leading-relaxed">
            Posisi terakhir armada yang sedang beroperasi.
          </p>
        </div>

        <ArmadaMapWrapper />
      </main>
    </div>
  );
}
