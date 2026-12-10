import { Metadata } from 'next';
import { KelolaDataClient } from './KelolaDataClient';
import { loadAdminData } from './loadAdminData';

export const metadata: Metadata = {
  title: 'Kelola Data Admin | SILAPOR SAMPAH DLH Kuningan',
  description: 'Pengelolaan data armada, TPS, pengguna, jadwal pengangkutan, dan sopir DLH Kabupaten Kuningan.',
};

export const dynamic = 'force-dynamic';

export default async function AdminIndexPage() {
  const data = await loadAdminData();
  return <KelolaDataClient {...data} initialTab="armada" />;
}
