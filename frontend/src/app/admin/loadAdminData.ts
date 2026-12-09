import { requireRole } from '@/lib/auth/guard';
import { createClient } from '@/lib/supabase/server';
import type {
  ArmadaItem,
  JadwalItem,
  ProfileItem,
  SopirItem,
  TpsItem,
} from './KelolaDataClient';

export async function loadAdminData() {
  const { user } = await requireRole(['admin']);
  const supabase = await createClient();

  const [armadaRes, profilesRes, jadwalRes, tpsRes, sopirRes] = await Promise.all([
    supabase.from('armada').select('*').order('plat_nomor', { ascending: true }),
    supabase.from('profiles').select('*').order('created_at', { ascending: false }),
    supabase.from('jadwal_pengangkutan').select('*').order('nomor_urut').order('lokasi'),
    supabase
      .from('tps')
      .select('*')
      .order('nama', { ascending: true }),
    supabase.from('sopir').select('*').order('nama', { ascending: true }),
  ]);

  if (armadaRes.error) console.error('Gagal memuat armada:', armadaRes.error.message);
  if (profilesRes.error) console.error('Gagal memuat pengguna:', profilesRes.error.message);
  if (jadwalRes.error) console.error('Gagal memuat jadwal pengangkutan:', jadwalRes.error.message);
  if (tpsRes.error) console.error('Gagal memuat TPS:', tpsRes.error.message);
  if (sopirRes.error) console.error('Gagal memuat sopir:', sopirRes.error.message);

  const tpsItems = (tpsRes.data || []) as TpsItem[];
  const tpsOptions = tpsItems
    .filter((t) => t.is_active)
    .map((t) => ({
      value: t.nama,
      label: t.nama,
    }));

  return {
    initialArmada: (armadaRes.data || []) as ArmadaItem[],
    initialUsers: (profilesRes.data || []) as ProfileItem[],
    initialJadwal: (jadwalRes.data || []) as JadwalItem[],
    initialTps: tpsItems,
    initialSopir: (sopirRes.data || []) as SopirItem[],
    armadaLoadError: armadaRes.error
      ? 'Data armada gagal dimuat. Muat ulang halaman setelah koneksi database pulih.'
      : null,
    usersLoadError: profilesRes.error
      ? 'Data pengguna gagal dimuat. Muat ulang halaman setelah koneksi database pulih.'
      : null,
    jadwalLoadError: jadwalRes.error
      ? 'Jadwal gagal dimuat. Periksa koneksi atau skema database, lalu muat ulang halaman.'
      : null,
    tpsLoadError: tpsRes.error ? 'Data TPS gagal dimuat.' : null,
    sopirLoadError: sopirRes.error ? 'Data sopir gagal dimuat.' : null,
    tpsOptions,
    currentAdminId: user.id,
  };
}
