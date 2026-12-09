import { Metadata } from 'next';
import { KelolaDataClient } from '../KelolaDataClient';
import { loadAdminData } from '../loadAdminData';

export const metadata: Metadata = {
  title: 'Kelola Armada | SILAPOR SAMPAH DLH Kuningan',
  description: 'Manajemen unit kendaraan operasional pengangkutan sampah DLH Kabupaten Kuningan.',
};

export const dynamic = 'force-dynamic';

export default async function AdminArmadaPage() {
  const data = await loadAdminData();
  return <KelolaDataClient {...data} initialTab="armada" />;
}
