import { Metadata } from 'next';
import { createClient } from '@/lib/supabase/server';
import { createSignedObjectUrl } from '@/lib/storage/idrive';
import { lokasiBukti } from '@/lib/sopir/bukti';
import { hitungPengangkutanMingguan } from '@/lib/jadwal';
import { ambilBarisLaporan } from '@/lib/kabid/laporan';
import { resolveTanggalFilter } from '@/lib/format/date';
import Link from 'next/link';
import { Alert } from '@/components/ui/Alert';
import { FormLaporan } from './FormLaporan';
import {
  BuktiSopirOption,
  InputLaporanOperasional,
  LaporanOperasionalItem,
} from './InputLaporanOperasional';

export const metadata: Metadata = {
  title: 'Laporan & Ekspor Excel | SILAPOR SAMPAH DLH Kuningan',
  description:
    'Input laporan operasional & biaya BBM oleh Kepala Bidang Pengelolaan Sampah serta verifikasi foto bukti pengangkutan dari Sopir.',
};

export const dynamic = 'force-dynamic';

export default async function KabidLaporanPage({ searchParams }: { searchParams?: Promise<{ tanggal?: string; halaman?: string }> } = {}) {
  const supabase = await createClient();
  const params = await searchParams;
  const tanggal = resolveTanggalFilter(params?.tanggal) || resolveTanggalFilter(undefined);
  const halaman = Math.max(1, Math.min(200000, Number(params?.halaman) || 1));
  const pageSize = 50;
  const sopirRes = await ambilBarisLaporan(supabase.from('profiles')
    .select('id, nama_lengkap, username, is_active').eq('role', 'sopir').order('nama_lengkap').order('id'));

  const result = await Promise.all([
    ambilBarisLaporan(supabase
      .from('armada')
      .select('id, plat_nomor, jenis, wilayah')
      .eq('is_active', true)
      .order('plat_nomor').order('id')),
    supabase
      .from('laporan_operasional')
      .select(`
        id,
        tanggal_operasional,
        personil,
        sopir_id,
        pengangkut,
        lokasi,
        biaya_bbm,
        foto_path,
        bukti_id,
        catatan,
        armada:armada_id (plat_nomor, jenis),
        pembuat:dibuat_oleh (nama_lengkap),
        sopir:sopir_id (nama_lengkap),
        bukti:bukti_id (foto_path, keterangan, status_validasi, created_at)
       `, { count: 'exact' })
      .gte('tanggal_operasional', `${tanggal}T00:00:00+07:00`)
      .lte('tanggal_operasional', `${tanggal}T23:59:59.999+07:00`)
      .order('tanggal_operasional', { ascending: false })
      .order('id').range((halaman - 1) * pageSize, halaman * pageSize - 1),
    ambilBarisLaporan(supabase
      .from('bukti_pengangkutan')
      .select(`
        id,
        foto_path,
        keterangan,
        lokasi_nama,
        created_at,
        status_validasi,
        sopir_id,
        tps_id,
        laporan_operasional (id),
        sopir:sopir_id (nama_lengkap),
        perjalanan:perjalanan_id (
          armada_id,
          armada:armada_id (plat_nomor, jenis)
        )
      `)
      .eq('status_validasi', 'valid')
      .gte('created_at', `${tanggal}T00:00:00+07:00`)
      .lte('created_at', `${tanggal}T23:59:59.999+07:00`)
      .order('created_at', { ascending: false })
      .order('id')),
    ambilBarisLaporan(supabase
      .from('jadwal_pengangkutan')
      .select('*, sopir:sopir_id(profile_id)')
      .order('nomor_urut', { ascending: true })
      .order('lokasi', { ascending: true }).order('id')),
    ambilBarisLaporan(supabase.from('tps').select('id,nama').order('id')),
  ]).then(data => ({ data }), error => ({ error: error instanceof Error ? error.message : 'Coba muat ulang halaman.' }));
  if ('error' in result) return <>
    <Alert type="error" title="Gagal memuat laporan operasional">{result.error}</Alert>
    <FormLaporan sopirList={sopirRes.data || []} />
  </>;
  const results = result.data;
  const [armadaRes, logsRes, buktiRes, jadwalRes, tpsRes] = results;
  if ([armadaRes, sopirRes, logsRes, buktiRes, jadwalRes, tpsRes].some(result => result.error)) {
    return <>
      <Alert type="error" title="Gagal memuat laporan operasional">Data belum dapat dimuat lengkap. Muat ulang halaman untuk mencoba lagi.</Alert>
      <FormLaporan sopirList={sopirRes.data || []} />
    </>;
  }

  interface RawLaporanRow {
    id: string;
    tanggal_operasional: string;
    personil: string;
    sopir_id: string | null;
    pengangkut: string | null;
    lokasi: string;
    biaya_bbm: number;
    foto_path: string | null;
    bukti_id: string | null;
    catatan: string | null;
    armada: { plat_nomor: string; jenis: string } | null;
    pembuat: { nama_lengkap: string } | null;
    sopir: { nama_lengkap: string } | null;
    bukti: { foto_path: string; keterangan: string | null; status_validasi: string; created_at: string } | null;
  }

  interface RawBuktiRow {
    id: string;
    foto_path: string;
    keterangan: string | null;
    lokasi_nama: string | null;
    created_at: string;
    status_validasi: string;
    sopir_id: string;
    tps_id: string | null;
    laporan_operasional: { id: string }[];
    sopir: { nama_lengkap: string } | null;
    perjalanan: {
      armada_id: string;
      armada: { plat_nomor: string; jenis: string } | null;
    } | null;
  }

  const rawLogs = (logsRes.data || []) as unknown as RawLaporanRow[];
  const rawBukti = (buktiRes.data || []) as unknown as RawBuktiRow[];

  const jadwalList = jadwalRes.data || [];

  const [initialLogs, buktiSopirList] = await Promise.all([
    Promise.all(
      rawLogs.map(async (row): Promise<LaporanOperasionalItem> => {
        let signedFotoUrl: string | null = null;
        if (row.bukti?.foto_path) {
          try {
            signedFotoUrl = await createSignedObjectUrl('bukti-pengangkutan', row.bukti.foto_path, 300);
          } catch (error) {
            console.error('Failed to create signed URL for report evidence:', error);
          }
        } else if (row.foto_path) {
          try {
            signedFotoUrl = await createSignedObjectUrl('laporan-operasional', row.foto_path, 300);
          } catch (error) {
            console.error('Failed to create signed URL for operational report photo:', error);
          }
        }

        return {
          id: row.id,
          tanggal_operasional: row.bukti?.created_at || row.tanggal_operasional,
          plat_nomor: row.armada?.plat_nomor || '-',
          jenis_armada: row.armada?.jenis || 'Armada',
          personil: row.personil,
          sopir_id: row.sopir_id,
          sopir_nama: row.sopir?.nama_lengkap || row.personil,
          pengangkut: row.pengangkut,
          lokasi: row.lokasi,
          biaya_bbm: row.biaya_bbm,
          signed_foto_url: signedFotoUrl,
          is_verified_sopir: row.bukti?.status_validasi === 'valid',
          catatan: row.catatan,
          pembuat_nama: row.pembuat?.nama_lengkap || 'Kabid',
        };
      })
    ),
    Promise.all(
        rawBukti.map(async (b): Promise<BuktiSopirOption> => {
          let signedUrl = '';
          try {
            signedUrl = await createSignedObjectUrl('bukti-pengangkutan', b.foto_path, 300);
          } catch (error) {
            console.error('Failed to create signed URL for driver evidence:', error);
          }

        const lokasi = lokasiBukti({
          lokasi_nama: b.lokasi_nama,
          keterangan: b.keterangan,
        });

        return {
          id: b.id,
          signed_url: signedUrl,
          created_at: b.created_at,
          keterangan: b.keterangan,
          sopir_id: b.sopir_id,
          sopir_nama: b.sopir?.nama_lengkap || 'Sopir',
          armada_id: b.perjalanan?.armada_id || '',
          plat_nomor: b.perjalanan?.armada?.plat_nomor || '-',
          jenis_armada: b.perjalanan?.armada?.jenis || 'Armada',
          status_validasi: b.status_validasi || 'menunggu',
          lokasi,
          kecamatan: null,
          tps_id: b.tps_id,
          sudah_dilaporkan: Boolean(b.laporan_operasional?.length),
        };
      })
    ),
  ]);


  return (
    <div className="min-w-0 space-y-6 sm:space-y-8 break-words">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold text-gray-900 tracking-tight">
          Laporan Operasional, Biaya BBM &amp; Ekspor Excel
        </h1>
        <p className="text-sm text-gray-500 mt-1">
          Catat BBM dari bukti Valid sesuai sopir, penugasan, dan TPS, lalu unduh rekap bulanan.
        </p>
      </div>

       <InputLaporanOperasional
         key={tanggal}
         initialTanggal={tanggal}
        armadaList={armadaRes.data || []}
        sopirList={sopirRes.data || []}
        buktiSopirList={buktiSopirList}
        jadwalList={jadwalList.map((j) => ({
           profile_id: j.sopir?.profile_id ?? null,
          armada_id: j.armada_id,
          plat_nomor: j.plat_nomor,
          pengemudi: j.pengemudi,
          pengangkut: j.pengangkut,
          lokasi: j.lokasi,
          tahun: j.tahun,
           tps_id: j.tps_id || (tpsRes.data?.filter(t => t.nama.trim().toLowerCase() === j.lokasi.trim().toLowerCase()).length === 1
             ? tpsRes.data.find(t => t.nama.trim().toLowerCase() === j.lokasi.trim().toLowerCase())!.id : null),
           nama_ambigu: (tpsRes.data?.filter(t => t.nama.trim().toLowerCase() === j.lokasi.trim().toLowerCase()).length || 0) > 1,
        }))}
        initialLogs={initialLogs}
       />

       <nav aria-label="Halaman riwayat laporan" className="flex flex-wrap gap-4 text-sm">
         {halaman > 1 && <Link className="inline-flex min-h-11 items-center underline" href={`?tanggal=${tanggal}&halaman=${halaman - 1}`}>Riwayat sebelumnya</Link>}
         {(logsRes.count || 0) > halaman * pageSize && <Link className="inline-flex min-h-11 items-center underline" href={`?tanggal=${tanggal}&halaman=${halaman + 1}`}>Riwayat berikutnya</Link>}
       </nav>

      <FormLaporan sopirList={sopirRes.data || []} />

      {jadwalList.length > 0 && (
        <section className="min-w-0 bg-surface rounded-xl border border-gray-200 shadow-2xs overflow-hidden">
          <div className="p-4 sm:p-6 border-b border-gray-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-base font-bold text-gray-900">
                Jadwal Armada Tahun 2026
              </h2>
              <p className="text-xs text-gray-500 mt-0.5">
                No. 1–7 Arm Roll &bull; No. 8–22 Dump Truck ({jadwalList.length} titik lokasi terjadwal)
              </p>
            </div>
          </div>
          <div className="min-w-0 md:overflow-x-auto md:max-h-[520px] md:overflow-y-auto">
            <table className="block md:table w-full text-left text-sm md:text-xs text-gray-700 border-collapse max-md:[&_td]:px-0 max-md:[&_td]:py-1 max-md:[&_td]:whitespace-normal max-md:[&_td]:text-left max-md:[&_td]:before:block max-md:[&_td]:before:mb-1 max-md:[&_td]:before:text-xs max-md:[&_td]:before:font-normal max-md:[&_td]:before:text-gray-500 max-md:[&_td]:before:content-[attr(data-label)]">
              <thead className="sr-only md:not-sr-only bg-gray-50 border-b border-gray-200 text-[11px] font-semibold text-gray-600 uppercase md:sticky md:top-0 z-10">
                <tr>
                  <th className="px-3 py-2.5 text-center">No</th>
                  <th className="px-3 py-2.5">Pengemudi</th>
                  <th className="px-3 py-2.5">Pengangkut / Kru</th>
                  <th className="px-3 py-2.5">Armada</th>
                  <th className="px-3 py-2.5">Jenis</th>
                  <th className="px-3 py-2.5 min-w-[240px]">Lokasi</th>
                  <th className="px-3 py-2.5 text-center">Jml/Mgg</th>
                  <th className="px-2 py-2.5 text-center">Sen</th>
                  <th className="px-2 py-2.5 text-center">Sel</th>
                  <th className="px-2 py-2.5 text-center">Rab</th>
                  <th className="px-2 py-2.5 text-center">Kam</th>
                  <th className="px-2 py-2.5 text-center">Jum</th>
                  <th className="px-2 py-2.5 text-center">Sab</th>
                  <th className="px-2 py-2.5 text-center">Min</th>
                  <th className="px-3 py-2.5">Ket</th>
                </tr>
              </thead>
              <tbody className="grid grid-cols-1 gap-3 p-4 md:table-row-group md:divide-y md:divide-gray-100 md:p-0">
                {jadwalList.map((j) => (
                  <tr key={j.id} className="grid min-w-0 grid-cols-2 gap-x-3 gap-y-1 rounded-xl border border-gray-200 p-3 md:table-row md:rounded-none md:border-0 md:p-0 hover:bg-gray-50/80">
                    <td data-label="No" className="px-3 py-2 text-center font-semibold text-gray-600">{j.nomor_urut}</td>
                    <td data-label="Pengemudi" className="min-w-0 px-3 py-2 font-semibold text-gray-900 whitespace-nowrap">{j.pengemudi}</td>
                    <td data-label="Pengangkut / Kru" className="min-w-0 px-3 py-2 text-gray-600 md:max-w-[200px]">{j.pengangkut || '-'}</td>
                    <td data-label="Armada" className="min-w-0 px-3 py-2 font-mono font-bold text-gray-900 whitespace-nowrap">{j.plat_nomor}</td>
                    <td data-label="Jenis" className="px-3 py-2 whitespace-nowrap">
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                        j.jenis_armada === 'Arm Roll'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-blue-50 text-blue-700'
                      }`}>
                        {j.jenis_armada}
                      </span>
                    </td>
                    <td data-label="Lokasi" className="min-w-0 col-span-2 px-3 py-2 text-gray-800 break-words">{j.lokasi}</td>
                    <td data-label="Jumlah / Minggu" className="px-3 py-2 text-center font-bold text-gray-900">{hitungPengangkutanMingguan(j)}</td>
                    <td data-label="Senin" className="px-2 py-2 text-center">{j.senin ? '✓' : '-'}</td>
                    <td data-label="Selasa" className="px-2 py-2 text-center">{j.selasa ? '✓' : '-'}</td>
                    <td data-label="Rabu" className="px-2 py-2 text-center">{j.rabu ? '✓' : '-'}</td>
                    <td data-label="Kamis" className="px-2 py-2 text-center">{j.kamis ? '✓' : '-'}</td>
                    <td data-label="Jumat" className="px-2 py-2 text-center">{j.jumat ? '✓' : '-'}</td>
                    <td data-label="Sabtu" className="px-2 py-2 text-center">{j.sabtu ? '✓' : '-'}</td>
                    <td data-label="Minggu" className="px-2 py-2 text-center">{j.minggu ? '✓' : '-'}</td>
                    <td data-label="Keterangan" className="min-w-0 col-span-2 px-3 py-2 text-gray-500 whitespace-nowrap">{j.keterangan || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
