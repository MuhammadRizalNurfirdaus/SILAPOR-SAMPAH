import { redirect } from 'next/navigation';
import Link from 'next/link';
import { requireRole } from '@/lib/auth/guard';
import { createClient } from '@/lib/supabase/server';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { DurasiPerjalanan } from './DurasiPerjalanan';
import { formatWIB, getTodayJadwalColumnWib } from '@/lib/format/date';
import { formatSesiLabel } from '@/lib/jadwal';
import { jadwalUntukArmada, lokasiBukti, normalisasiLokasi } from '@/lib/sopir/bukti';
import { ambilJadwalSopir } from '@/lib/sopir/jadwal';
import { SopirQueryError } from '@/lib/sopir/query-error';

export default async function PerjalananAktifPage() {
  const { user } = await requireRole(['sopir']);
  const supabase = await createClient();

  // 1. Ambil data perjalanan yang sedang berjalan
  const { data: trip, error: tripError } = await supabase
    .from('perjalanan')
    .select('id, mulai_at, armada_id, armada:armada_id(id, plat_nomor, jenis, wilayah)')
    .eq('sopir_id', user.id)
    .eq('status', 'berjalan')
    .maybeSingle();

  if (tripError) return <SopirQueryError message="Gagal memuat perjalanan aktif." href="/sopir/perjalanan" />;
  if (!trip) {
    redirect('/sopir');
  }

  // Helper typing for joined armada
  interface JoinedArmada {
    id: string;
    plat_nomor: string;
    jenis: string;
    wilayah: string | null;
  }
  const armada = trip.armada as unknown as JoinedArmada | null;

  const now = new Date();
  const today = getTodayJadwalColumnWib(now);

  // 2. Hitung foto bukti yang sudah diunggah & jadwal lokasi hari ini
  const [buktiRes, jadwalRes] = await Promise.all([
    supabase
      .from('bukti_pengangkutan')
      .select('id, lokasi_nama, keterangan')
      .eq('perjalanan_id', trip.id),
    ambilJadwalSopir(supabase, user.id, now).eq(today.key, true),
  ]);

  if (buktiRes.error || jadwalRes.error) {
    return <SopirQueryError message="Gagal memuat jadwal dan bukti pengangkutan." href="/sopir/perjalanan" />;
  }
  const buktiList = buktiRes.data ?? [];
  const buktiLokasi = new Set(buktiList.map((b) => normalisasiLokasi(lokasiBukti(b))));
  const jumlahBukti = buktiList.length;
  const jadwalHariIni = jadwalUntukArmada(
    jadwalRes.data ?? [], user.id, trip.armada_id, armada?.plat_nomor ?? ''
  );

  return (
    <div className="space-y-6">
      {/* Header Halaman */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight">
            Perjalanan Aktif
          </h1>
          <p className="text-sm text-gray-600">
            Armada sedang beroperasi di lapangan
          </p>
        </div>
        <Badge status="beroperasi" size="md">
          Beroperasi
        </Badge>
      </div>

      {/* Kartu Status Kendaraan & Durasi */}
      <Card padding="none" className="p-4 sm:p-6 shadow-sm border-gray-200 space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-gray-100 pb-5">
          <div className="min-w-0">
            <span className="text-xs text-gray-500 uppercase font-semibold">Unit Kendaraan</span>
            <div className="break-words text-2xl sm:text-3xl font-mono font-extrabold text-gray-900">
              {armada?.plat_nomor}
            </div>
            <div className="text-sm text-gray-600">
              {armada?.jenis} &bull; Wilayah {armada?.wilayah || 'Kuningan'}
            </div>
          </div>

          <div className="min-w-0 text-left sm:text-right">
            <span className="text-xs text-gray-500 uppercase font-semibold">Durasi Bertugas</span>
            <DurasiPerjalanan mulaiAt={trip.mulai_at} />
            <div className="text-xs text-gray-500">
              Mulai: {formatWIB(trip.mulai_at)}
            </div>
          </div>
        </div>

        {/* Counter Bukti Foto */}
        <div className="bg-gray-50 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 border border-gray-100">
          <div className="min-w-0 space-y-0.5">
            <span className="text-sm font-semibold text-gray-700">Foto Bukti Terunggah</span>
            <p className="text-sm leading-relaxed text-gray-600">
              Minimal 1 foto wajib diunggah sebelum mengakhiri perjalanan
            </p>
          </div>
          <div className="shrink-0 text-xl font-bold font-mono text-primary bg-white px-3 py-1 rounded-lg border border-gray-200">
            {jumlahBukti ?? 0} Foto
          </div>
        </div>

        {/* Checklist Lokasi Jadwal Hari Ini */}
        {jadwalHariIni.length > 0 && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-bold text-gray-700">
                Lokasi Jadwal Hari {today.label} ({jadwalHariIni.length} titik)
              </span>
              <span className="text-xs font-semibold text-emerald-700">
                {jadwalHariIni.filter((j) => buktiLokasi.has(normalisasiLokasi(j.lokasi))).length}
                /{jadwalHariIni.length} Diunggah
              </span>
            </div>
            <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200 bg-white">
              {jadwalHariIni.map((j, idx) => {
                const done = buktiLokasi.has(normalisasiLokasi(j.lokasi));
                return (
                  <li
                    key={j.id}
                    className="p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="break-words font-semibold text-gray-900">
                        {idx + 1}. {j.lokasi}
                      </p>
                      {j.keterangan && (
                        <p className="mt-1 text-xs text-amber-700">
                          Sesi: {[j.keterangan, j.sesi_2].filter(Boolean).map(formatSesiLabel).join(' / ')}
                        </p>
                      )}
                    </div>
                    <Link
                      href={`/sopir/perjalanan/bukti?lokasi=${encodeURIComponent(j.lokasi)}`}
                      className={`flex min-h-[48px] w-full sm:w-auto shrink-0 items-center justify-center px-4 py-2.5 rounded-lg text-center font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${
                        done
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-primary text-white hover:bg-primary-dark'
                      }`}
                    >
                      {done ? 'Sudah ✓' : 'Unggah Foto'}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {/* Tombol Aksi Sentuh Ramah HP (≥ 56 px) */}
        <div className="space-y-3 pt-2">
          <Link href="/sopir/perjalanan/akhiri" className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-lg border border-gray-300 bg-surface px-4 py-3 text-center text-base font-bold text-gray-700 transition-colors hover:bg-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">
            <svg aria-hidden="true" className="w-5 h-5 shrink-0 text-danger" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 10a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 01-1-1v-4z" />
            </svg>
            <span>Akhiri Perjalanan</span>
          </Link>
        </div>
      </Card>
    </div>
  );
}
