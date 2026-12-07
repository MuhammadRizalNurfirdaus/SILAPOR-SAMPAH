import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/auth/guard';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  await requireRole(['kabid', 'admin']);
  const supabase = await createClient();

  const [{ data, error }, { data: activeTrips }] = await Promise.all([
    supabase.rpc('posisi_armada_terbaru'),
    supabase.from('perjalanan').select('id, armada_id').eq('status', 'berjalan'),
  ]);

  if (error) {
    console.error('Error fetching kabid armada positions:', error);
    return NextResponse.json([], { status: 500 });
  }

  const activeTripIds = (activeTrips ?? []).map((t) => t.id);
  const trailByArmada = new Map<string, Array<{ lat: number; lng: number; direkam_at: string }>>();

  if (activeTripIds.length > 0) {
    const { data: trailRows } = await supabase
      .from('lokasi_armada')
      .select('armada_id, lat, lng, direkam_at')
      .in('perjalanan_id', activeTripIds)
      .order('direkam_at', { ascending: true })
      .limit(1000);

    for (const row of trailRows ?? []) {
      const list = trailByArmada.get(row.armada_id) ?? [];
      list.push({ lat: row.lat, lng: row.lng, direkam_at: row.direkam_at });
      trailByArmada.set(row.armada_id, list);
    }
  }

  // Untuk Kabid dan Admin, plat nomor ditampilkan utuh/resmi
  const formatted = (data ?? []).map((a) => ({
    id: a.armada_id,
    plat_nomor: a.plat_nomor,
    jenis: a.jenis,
    lat: a.lat,
    lng: a.lng,
    direkam_at: a.direkam_at,
    trail: trailByArmada.get(a.armada_id) ?? [
      { lat: a.lat, lng: a.lng, direkam_at: a.direkam_at },
    ],
  }));

  return NextResponse.json(formatted);
}
