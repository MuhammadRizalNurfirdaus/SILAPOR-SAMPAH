import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';
import { resolveTanggalFilter } from '@/lib/format/date';

export function ambilJadwalSopir(supabase: SupabaseClient<Database>, profileId: string, now = new Date()) {
  return supabase.from('jadwal_pengangkutan')
    .select('id, sopir_id, lokasi, pengemudi, armada_id, plat_nomor, jenis_armada, jml_per_minggu, senin, selasa, rabu, kamis, jumat, sabtu, minggu, keterangan, sesi_2, pengangkut, armada:armada_id(id, plat_nomor, jenis, wilayah, status), sopir:sopir_id!inner(profile_id)')
    .eq('sopir.profile_id', profileId)
    .eq('tahun', Number(resolveTanggalFilter(undefined, now).slice(0, 4)))
    .order('lokasi');
}
