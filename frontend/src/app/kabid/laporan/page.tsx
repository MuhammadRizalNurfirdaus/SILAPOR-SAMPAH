import { Metadata } from 'next';
import { createClient } from '@/lib/supabase/server';
import { createSignedObjectUrl } from '@/lib/storage/idrive';
import { lokasiBukti } from '@/lib/sopir/bukti';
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

export default async function KabidLaporanPage({ searchParams }: { searchParams?: Promise<{ tanggal?: string; halaman?: string; sopir?: string }> } = {}) {
  const supabase = await createClient();
  const params = await searchParams;
  const tanggal = resolveTanggalFilter(params?.tanggal) || resolveTanggalFilter(undefined);
  const halaman = Math.max(1, Math.min(200000, Math.floor(Number(params?.halaman)) || 1));
  const pageSize = 50;
  const sopirRes = await ambilBarisLaporan(supabase.from('profiles')
    .select('id, nama_lengkap, username, is_active').eq('role', 'sopir').order('nama_lengkap').order('id'));
  const riwayatSopir = sopirRes.data?.find(s => s.id === params?.sopir)?.id || 'semua';
  let logsQuery = supabase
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
    .lte('tanggal_operasional', `${tanggal}T23:59:59.999+07:00`);
  if (riwayatSopir !== 'semua') logsQuery = logsQuery.eq('sopir_id', riwayatSopir);
  const riwayatHref = (page: number) => `?${new URLSearchParams({ tanggal, sopir: riwayatSopir, halaman: String(page) })}`;

  const result = await Promise.all([
    ambilBarisLaporan(supabase
      .from('armada')
      .select('id, plat_nomor, jenis, wilayah')
      .eq('is_active', true)
      .order('plat_nomor').order('id')),
    logsQuery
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
        <h1 className="text-2xl font-bold text-primary-dark tracking-tight">
          Laporan Operasional, Biaya BBM &amp; Ekspor Excel
        </h1>
        <p className="text-sm text-gray-700 mt-1">
          Catat BBM dari bukti Valid sesuai sopir, penugasan, dan TPS, lalu unduh rekap bulanan.
        </p>
      </div>

       <InputLaporanOperasional
         key={tanggal}
          initialTanggal={tanggal}
          initialRiwayatSopir={riwayatSopir}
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
          {halaman > 1 && <Link className="inline-flex min-h-11 items-center underline" href={riwayatHref(halaman - 1)}>Riwayat sebelumnya</Link>}
          {(logsRes.count || 0) > halaman * pageSize && <Link className="inline-flex min-h-11 items-center underline" href={riwayatHref(halaman + 1)}>Riwayat berikutnya</Link>}
       </nav>

      <FormLaporan sopirList={sopirRes.data || []} />
    </div>
  );
}
