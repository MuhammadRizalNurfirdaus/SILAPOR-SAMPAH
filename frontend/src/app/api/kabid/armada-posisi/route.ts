import { NextRequest, NextResponse } from 'next/server';
import { requireRole } from '@/lib/auth/guard';
import { createClient } from '@/lib/supabase/server';
import { groupTrailByTrip, summarizeGpsMetrics, type GpsTrip, type StoredGpsPoint } from '@/lib/sopir/tracking';
import { resolveTanggalFilter } from '@/lib/format/date';

export const dynamic = 'force-dynamic';
const GPS_PAGE_SIZE = 1000;

async function ambilTitikGps(
  supabase: Awaited<ReturnType<typeof createClient>>,
  perjalananIds: string[],
) {
  const points: StoredGpsPoint[] = [];
  for (let from = 0; ; from += GPS_PAGE_SIZE) {
    const to = from + GPS_PAGE_SIZE - 1;
    const { data, error } = await supabase
      .from('lokasi_armada')
      .select('*')
      .in('perjalanan_id', perjalananIds)
      .order('direkam_at', { ascending: true })
      .order('id', { ascending: true })
      .range(from, to);

    if (error) return { data: null, error };
    for (const row of data ?? []) {
      points.push({
        id: row.id,
        perjalanan_id: row.perjalanan_id,
        direkam_at: row.direkam_at,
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
  return { data: points, error: null };
}

function addTrackMetrics<T extends { trail: StoredGpsPoint[] }>(tracks: T[]) {
  return tracks.map((track) => {
    const metrics = summarizeGpsMetrics(track.trail);
    const last = track.trail.at(-1);
    return { ...track, ...metrics, lat: last?.lat ?? null, lng: last?.lng ?? null, direkam_at: last?.direkam_at ?? null };
  });
}

export async function GET(req: NextRequest) {
  await requireRole(['kabid', 'admin']);
  const tanggalValues = req.nextUrl.searchParams.getAll('tanggal');
  const tanggal = tanggalValues.length
    ? resolveTanggalFilter(tanggalValues.length > 1 ? tanggalValues : tanggalValues[0])
    : '';
  if (tanggalValues.length && !tanggal) {
    return NextResponse.json({ error: 'Pilih satu tanggal kalender yang valid.' }, { status: 400 });
  }
  const supabase = await createClient();

  // Mode riwayat rute berdasarkan tanggal WIB (YYYY-MM-DD)
  if (tanggal) {
    const startIso = new Date(`${tanggal}T00:00:00+07:00`).toISOString();
    const endIso = new Date(new Date(`${tanggal}T00:00:00+07:00`).getTime() + 86_400_000).toISOString();

    const { data: tripRows, error: tripsErr } = await supabase
      .from('perjalanan')
      .select('id, armada_id, mulai_at, selesai_at, armada:armada_id(plat_nomor, jenis)')
      .gte('mulai_at', startIso)
      .lt('mulai_at', endIso)
      .order('mulai_at', { ascending: true });

    if (tripsErr) {
      console.error('Error fetching historical trips:', tripsErr);
      return NextResponse.json([], { status: 500 });
    }

    const trips = (tripRows ?? []).map((trip) => {
      const armada = Array.isArray(trip.armada) ? trip.armada[0] : trip.armada;
      return {
        id: trip.id,
        armada_id: trip.armada_id,
        plat_nomor: armada?.plat_nomor || '-',
        jenis: armada?.jenis || 'Truk',
        mulai_at: trip.mulai_at,
        selesai_at: trip.selesai_at,
      };
    });
    const tripIds = trips.map((trip) => trip.id);
    if (tripIds.length === 0) {
      return NextResponse.json([]);
    }

    const { data: trailRows, error: trailErr } = await ambilTitikGps(supabase, tripIds);

    if (trailErr) {
      console.error('Error fetching historical trail:', trailErr);
      return NextResponse.json([], { status: 500 });
    }

    return NextResponse.json(addTrackMetrics(groupTrailByTrip(
      trips as GpsTrip[],
      trailRows ?? [],
    )));
  }

  // Mode Live (armada sedang berjalan)
  const [{ data, error }, { data: activeTrips, error: activeTripsError }] = await Promise.all([
    supabase.rpc('posisi_armada_terbaru'),
    supabase.from('perjalanan').select('id, armada_id, mulai_at, selesai_at').eq('status', 'berjalan'),
  ]);

  if (error || activeTripsError) {
    console.error('Error fetching kabid armada positions:', error || activeTripsError);
    return NextResponse.json([], { status: 500 });
  }

  const activeTripIds = (activeTrips ?? []).map((t) => t.id);
  const trailByTrip = new Map<string, StoredGpsPoint[]>();

  if (activeTripIds.length > 0) {
    const { data: trailRows, error: trailError } = await ambilTitikGps(supabase, activeTripIds);
    if (trailError) {
      console.error('Error fetching live GPS trail:', trailError);
      return NextResponse.json([], { status: 500 });
    }

    for (const row of trailRows ?? []) {
      const list = trailByTrip.get(row.perjalanan_id) ?? [];
      list.push(row);
      trailByTrip.set(row.perjalanan_id, list);
    }
  }

  const tripByArmada = new Map((activeTrips ?? []).map((trip) => [trip.armada_id, trip]));
  const formatted = (data ?? []).flatMap((armada) => {
    const trip = tripByArmada.get(armada.armada_id);
    if (!trip) return [];
    const trail = trailByTrip.get(trip.id) ?? [];
    const metrics = summarizeGpsMetrics(trail);
    return [{
      id: armada.armada_id,
      perjalanan_id: trip.id,
      armada_id: armada.armada_id,
      plat_nomor: armada.plat_nomor,
      jenis: armada.jenis,
      mulai_at: trip.mulai_at,
      selesai_at: trip.selesai_at,
      lat: armada.lat,
      lng: armada.lng,
      direkam_at: armada.direkam_at,
      trail: trail.length ? trail : [{
        id: 0,
        perjalanan_id: trip.id,
        lat: armada.lat,
        lng: armada.lng,
        direkam_at: armada.direkam_at,
        timestampMs: new Date(armada.direkam_at).getTime(),
        accuracyM: null,
        speedMps: null,
        altitudeM: null,
      }],
      ...metrics,
    }];
  });

  return NextResponse.json(formatted);
}
