'use client';

import dynamic from 'next/dynamic';

const ArmadaMapClient = dynamic(
  () => import('./ArmadaMapClient'),
  {
    ssr: false,
    loading: () => (
      <div className="w-full min-h-[320px] h-[60dvh] md:h-[65vh] rounded-2xl border border-gray-200 bg-gray-50 flex items-center justify-center px-4 text-center text-sm text-gray-500 font-medium">
        Memuat peta pemantauan...
      </div>
    ),
  }
);

export default function ArmadaMapWrapper() {
  return <ArmadaMapClient />;
}
