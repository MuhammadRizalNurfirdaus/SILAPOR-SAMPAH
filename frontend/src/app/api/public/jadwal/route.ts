import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { resolveTanggalFilter } from '@/lib/format/date';
import { getJadwalHariWib } from '@/lib/kabid/jadwal';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const tanggalValues = new URL(request.url).searchParams.getAll('tanggal');
  const tanggal = resolveTanggalFilter(tanggalValues.length > 1 ? tanggalValues : tanggalValues[0]);
  const hari = getJadwalHariWib(tanggal);
  if (!hari) {
    return NextResponse.json({ error: 'Pilih tanggal kalender yang valid.' }, { status: 400 });
  }

  try {
    const { data, error } = await supabaseAdmin
      .from('jadwal_pengangkutan')
      .select('lokasi,jenis_armada,keterangan,sesi_2')
      .eq('tahun', hari.tahun)
      .eq(hari.hariKey, true)
      .order('nomor_urut', { ascending: true })
      .order('lokasi', { ascending: true });
    if (error) throw error;

    return NextResponse.json({
      tanggal,
      jadwal: (data ?? []).map(({ lokasi, jenis_armada, keterangan, sesi_2 }) => ({
        lokasi, jenis_armada, keterangan, sesi_2,
      })),
    }, { headers: { 'Cache-Control': 'public, max-age=60, s-maxage=60' } });
  } catch (error) {
    console.error('Error fetching public schedule:', error);
    return NextResponse.json({ error: 'Jadwal gagal dimuat. Coba lagi nanti.' }, { status: 500 });
  }
}
