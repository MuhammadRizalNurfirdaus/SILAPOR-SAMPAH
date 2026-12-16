import { redirect } from 'next/navigation';
import Link from 'next/link';
import { requireRole } from '@/lib/auth/guard';
import { createClient } from '@/lib/supabase/server';
import { Card } from '@/components/ui/Card';
import { FormAkhiriPerjalanan } from './FormAkhiriPerjalanan';
import { formatWIB } from '@/lib/format/date';
import { SopirQueryError } from '@/lib/sopir/query-error';

export default async function AkhiriPerjalananPage() {
  const { user } = await requireRole(['sopir']);
  const supabase = await createClient();

  // Pastikan sopir sedang memiliki perjalanan aktif
  const { data: trip, error: tripError } = await supabase
    .from('perjalanan')
    .select('id, mulai_at, armada:armada_id(plat_nomor, jenis)')
    .eq('sopir_id', user.id)
    .eq('status', 'berjalan')
    .maybeSingle();

  if (tripError) return <SopirQueryError message="Gagal memuat perjalanan aktif." href="/sopir/perjalanan/akhiri" />;
  if (!trip) {
    redirect('/sopir');
  }

  interface JoinedArmada {
    plat_nomor: string;
    jenis: string;
  }
  const armada = trip.armada as unknown as JoinedArmada | null;

  // Hitung jumlah foto bukti
  const { count: jumlahBukti, error: buktiError } = await supabase
    .from('bukti_pengangkutan')
    .select('id', { count: 'exact', head: true })
    .eq('perjalanan_id', trip.id);
  if (buktiError || jumlahBukti === null) return <SopirQueryError message="Gagal memuat jumlah foto bukti." href="/sopir/perjalanan/akhiri" />;

  return (
    <div className="space-y-6">
      {/* Breadcrumb ringkas */}
      <nav aria-label="Jejak halaman" className="text-xs text-gray-500 flex flex-wrap items-center gap-x-2">
        <Link href="/sopir" className="inline-flex min-h-[44px] items-center hover:text-primary focus-visible:outline-2 focus-visible:outline-primary">
          Dashboard
        </Link>
        <span>/</span>
        <Link href="/sopir/perjalanan" className="inline-flex min-h-[44px] items-center hover:text-primary focus-visible:outline-2 focus-visible:outline-primary">
          Perjalanan
        </Link>
        <span>/</span>
        <span className="text-gray-800 font-medium">Akhiri Perjalanan</span>
      </nav>

      <div className="space-y-1">
        <h1 className="text-xl sm:text-2xl font-bold text-primary-dark tracking-tight">
          Akhiri Tugas Perjalanan
        </h1>
        <p className="text-sm text-gray-600">
          Armada: <span className="font-mono font-bold text-gray-900">{armada?.plat_nomor}</span> ({armada?.jenis})
        </p>
      </div>

      {/* Ringkasan Perjalanan */}
      <div className="bg-gray-50 rounded-xl p-4 border border-gray-200 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
        <div>
          <span className="text-gray-500 block">Waktu Mulai:</span>
          <span className="font-semibold text-gray-800">{formatWIB(trip.mulai_at)}</span>
        </div>
        <div>
          <span className="text-gray-500 block">Foto Bukti:</span>
          <span className={`font-bold ${Number(jumlahBukti) > 0 ? 'text-primary' : 'text-danger'}`}>
            {jumlahBukti} Foto Terunggah
          </span>
        </div>
      </div>

      <Card padding="none" className="p-4 sm:p-6 shadow-sm border-gray-200">
        <FormAkhiriPerjalanan perjalananId={trip.id} jumlahBukti={jumlahBukti} />
      </Card>
    </div>
  );
}
