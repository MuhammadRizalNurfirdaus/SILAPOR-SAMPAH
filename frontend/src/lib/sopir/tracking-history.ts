import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';
import type { GpsPoint } from './tracking';

const GPS_PAGE_SIZE = 1000;

export async function loadGpsHistory(supabase: SupabaseClient<Database>, perjalananId: string) {
  const points: GpsPoint[] = [];
  for (let from = 0; ; from += GPS_PAGE_SIZE) {
    const { data, error } = await supabase.from('lokasi_armada')
      .select('*')
      .eq('perjalanan_id', perjalananId)
      .order('direkam_at', { ascending: true })
      .order('id', { ascending: true })
      .range(from, from + GPS_PAGE_SIZE - 1);
    if (error) return { data: null, error };
    for (const row of data ?? []) {
      points.push({
        lat: row.lat,
        lng: row.lng,
        accuracyM: row.accuracy_m ?? null,
        speedMps: row.speed_mps ?? null,
        altitudeM: row.altitude_m ?? null,
        timestampMs: new Date(row.direkam_at).getTime(),
      });
    }
    if ((data?.length ?? 0) < GPS_PAGE_SIZE) return { data: points, error: null };
  }
}
