import { Metadata } from 'next';
import { requireRole } from '@/lib/auth/guard';
import { createClient } from '@/lib/supabase/server';
import { KelolaDataClient, ArmadaItem, ProfileItem, JadwalItem } from '../KelolaDataClient';

export const metadata: Metadata = {
  title: 'Kelola Data Armada dan Pengguna | SILAPOR SAMPAH DLH Kuningan',
  description: 'Manajemen akun pengguna sistem internal Dinas Lingkungan Hidup Kabupaten Kuningan.',
};

export const dynamic = 'force-dynamic';

export default async function AdminPenggunaPage() {
  const { user } = await requireRole(['admin']);
  const supabase = await createClient();

  const [armadaRes, profilesRes, jadwalRes, tpsRes] = await Promise.all([
    supabase.from('armada').select('*').order('plat_nomor', { ascending: true }),
    supabase.from('profiles').select('*').order('created_at', { ascending: false }),
    supabase.from('jadwal_pengangkutan').select('*').order('nomor_urut').order('lokasi'),
    supabase.from('tps').select('nama, kecamatan').eq('is_active', true).order('nama'),
  ]);

  const armadaItems = (armadaRes.data || []) as ArmadaItem[];
  const profileItems = (profilesRes.data || []) as ProfileItem[];
  const jadwalItems = (jadwalRes.data || []) as JadwalItem[];
  const tpsOptions = (tpsRes.data || []).map((t) => ({
    value: t.nama,
    label: `${t.nama} (${t.kecamatan})`,
  }));

  return (
    <KelolaDataClient
      initialArmada={armadaItems}
      initialUsers={profileItems}
      initialJadwal={jadwalItems}
      tpsOptions={tpsOptions}
      currentAdminId={user.id}
      initialTab="pengguna"
    />
  );
}
