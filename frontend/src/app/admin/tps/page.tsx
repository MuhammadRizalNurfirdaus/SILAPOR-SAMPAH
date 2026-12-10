import { Metadata } from 'next';
import { KelolaDataClient } from '../KelolaDataClient';
import { loadAdminData } from '../loadAdminData';

export const metadata: Metadata = {
  title: 'Kelola TPS | SILAPOR SAMPAH DLH Kuningan',
  description: 'Manajemen daftar Tempat Pembuangan Sementara (TPS) DLH Kabupaten Kuningan.',
};

export const dynamic = 'force-dynamic';

export default async function AdminTpsPage() {
  const data = await loadAdminData();
  return <KelolaDataClient {...data} initialTab="tps" />;
}
