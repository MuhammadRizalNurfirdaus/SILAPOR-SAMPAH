import { NextRequest, NextResponse } from 'next/server';
import { requireRole } from '@/lib/auth/guard';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  await requireRole(['kabid', 'admin']);
  const supabase = await createClient();
  const tanggal = req.nextUrl.searchParams.get('tanggal')?.trim();

  // Mode riwayat rute berdasarkan tanggal WIB (YYYY-MM-DD)
  if (tanggal && /^\d{4}-\d{2}-\d{2}$/.test(tanggal)) {
    const startIso = new Date(`${tanggal}T00:00:00+07:00`).toISOString();
    const endIso = new Date(new Date(`${tanggal}T00:00:00+07:00`).getTime() + 86_400_000).toISOString();

    const { data: trips, error: tripsErr } = await supabase
      .from('perjalanan')
      .select('id, armada_id, armada:armada_id(plat_nomor, jenis)')
      .gte('mulai_at', startIso)
      .lt('mulai_at', endIso)
      .order('mulai_at', { ascending: true });

    if (tripsErr) {
      console.error('Error fetching historical trips:', tripsErr);
      return NextResponse.json([], { status: 500 });
    }

    const tripIds = (trips ?? []).map((t) => t.id);
    if (tripIds.length === 0) {
      return NextResponse.json([]);
    }

    const { data: trailRows, error: trailErr } = await supabase
      .from('lokasi_armada')
      .select('armada_id, lat, lng, direkam_at')
      .in('perjalanan_id', tripIds)
      .order('direkam_at', { ascending: true })
      .limit(2000);

    if (trailErr) {
      console.error('Error fetching historical trail:', trailErr);
      return NextResponse.json([], { status: 500 });
    }

    const byArmada = new Map<
      string,
      {
        id: string;
        plat_nomor: string;
        jenis: string;
        trail: Array<{ lat: number; lng: number; direkam_at: string }>;
      }
    >();

    for (const t of trips ?? []) {
      const arm = Array.isArray(t.armada) ? t.armada[0] : t.armada;
      if (!byArmada.has(t.armada_id)) {
        byArmada.set(t.armada_id, {
          id: t.armada_id,
          plat_nomor: arm?.plat_nomor || '-',
          jenis: arm?.jenis || 'Truk',
          trail: [],
        });
      }
    }

    for (const row of trailRows ?? []) {
      const entry = byArmada.get(row.armada_id);
      if (entry) {
        entry.trail.push({ lat: row.lat, lng: row.lng, direkam_at: row.direkam_at });
      }
    }

    const result = Array.from(byArmada.values())
      .filter((a) => a.trail.length > 0)
      .map((a) => {
        const last = a.trail[a.trail.length - 1];
        return {
          id: a.id,
          plat_nomor: a.plat_nomor,
          jenis: a.jenis,
          lat: last.lat,
          lng: last.lng,
          direkam_at: last.direkam_at,
          trail: a.trail,
        };
      });

    return NextResponse.json(result);
  }

  // Mode Live (armada sedang berjalan)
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
