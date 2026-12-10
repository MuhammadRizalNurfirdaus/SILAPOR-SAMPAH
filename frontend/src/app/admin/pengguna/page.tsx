import { Metadata } from 'next';
import { KelolaDataClient } from '../KelolaDataClient';
import { loadAdminData } from '../loadAdminData';

export const metadata: Metadata = {
  title: 'Kelola Pengguna | SILAPOR SAMPAH DLH Kuningan',
  description: 'Manajemen akun pengguna sistem DLH Kabupaten Kuningan.',
};

export const dynamic = 'force-dynamic';

export default async function AdminPenggunaPage() {
  const data = await loadAdminData();
  return <KelolaDataClient {...data} initialTab="pengguna" />;
}
