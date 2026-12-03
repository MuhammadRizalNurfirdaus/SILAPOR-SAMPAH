import { Metadata } from 'next';
import { createClient } from '@/lib/supabase/server';
import { createSignedObjectUrl } from '@/lib/storage/idrive';
import { KECAMATAN_OPTIONS } from '@/lib/wilayah/kecamatan';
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

export default async function KabidLaporanPage() {
  const supabase = await createClient();

  const [armadaRes, sopirRes, logsRes, tpsRes, buktiRes, jadwalRes] = await Promise.all([
    supabase
      .from('armada')
      .select('id, plat_nomor, jenis, wilayah')
      .eq('is_active', true)
      .order('plat_nomor'),
    supabase
      .from('profiles')
      .select('id, nama_lengkap')
      .eq('role', 'sopir')
      .eq('is_active', true)
      .order('nama_lengkap'),
    supabase
      .from('laporan_operasional')
      .select(`
        id,
        tanggal_operasional,
        personil,
        lokasi,
        biaya_bbm,
        foto_path,
        bukti_id,
        catatan,
        armada:armada_id (plat_nomor, jenis),
        pembuat:dibuat_oleh (nama_lengkap),
        bukti:bukti_id (foto_path, keterangan)
      `)
      .order('tanggal_operasional', { ascending: false })
      .limit(50),
    supabase
      .from('tps')
      .select('nama, kecamatan')
      .eq('is_active', true)
      .order('nama'),
    supabase
      .from('bukti_pengangkutan')
      .select(`
        id,
        foto_path,
        keterangan,
        created_at,
        status_validasi,
        sopir:sopir_id (nama_lengkap),
        perjalanan:perjalanan_id (
          armada_id,
          armada:armada_id (plat_nomor, jenis)
        )
      `)
      .neq('status_validasi', 'tidak_valid')
      .order('created_at', { ascending: false })
      .limit(60),
    supabase
      .from('jadwal_pengangkutan')
      .select('*')
      .order('nomor_urut', { ascending: true })
      .order('lokasi', { ascending: true }),
  ]);

  interface RawLaporanRow {
    id: string;
    tanggal_operasional: string;
    personil: string;
    lokasi: string;
    biaya_bbm: number;
    foto_path: string | null;
    bukti_id: string | null;
    catatan: string | null;
    armada: { plat_nomor: string; jenis: string } | null;
    pembuat: { nama_lengkap: string } | null;
    bukti: { foto_path: string; keterangan: string | null } | null;
  }

  interface RawBuktiRow {
    id: string;
    foto_path: string;
    keterangan: string | null;
    created_at: string;
    status_validasi: string;
    sopir: { nama_lengkap: string } | null;
    perjalanan: {
      armada_id: string;
      armada: { plat_nomor: string; jenis: string } | null;
    } | null;
  }

  const rawLogs = (logsRes.data || []) as unknown as RawLaporanRow[];
  const rawBukti = (buktiRes.data || []) as unknown as RawBuktiRow[];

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
          tanggal_operasional: row.tanggal_operasional,
          plat_nomor: row.armada?.plat_nomor || '-',
          jenis_armada: row.armada?.jenis || 'Armada',
          personil: row.personil,
          lokasi: row.lokasi,
          biaya_bbm: row.biaya_bbm,
          signed_foto_url: signedFotoUrl,
          is_verified_sopir: Boolean(row.bukti_id),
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

        const lokasiMatch = b.keterangan?.match(/\[Lokasi:\s*([^\]]+)\]/i);
        const extractedLokasi = lokasiMatch ? lokasiMatch[1].trim() : null;

        return {
          id: b.id,
          signed_url: signedUrl,
          created_at: b.created_at,
          keterangan: b.keterangan,
          sopir_nama: b.sopir?.nama_lengkap || 'Sopir',
          armada_id: b.perjalanan?.armada_id || '',
          plat_nomor: b.perjalanan?.armada?.plat_nomor || '-',
          jenis_armada: b.perjalanan?.armada?.jenis || 'Armada',
          status_validasi: b.status_validasi || 'menunggu',
          lokasi: extractedLokasi,
          kecamatan: null,
        };
      })
    ),
  ]);

  const lokasiSet = new Set<string>();
  if (!tpsRes.error && Array.isArray(tpsRes.data)) {
    for (const t of tpsRes.data) {
      if (t.nama) lokasiSet.add(`${t.nama} (${t.kecamatan})`);
    }
  }
  for (const a of armadaRes.data || []) {
    if (a.wilayah?.trim()) lokasiSet.add(a.wilayah.trim());
  }
  for (const kec of KECAMATAN_OPTIONS) {
    lokasiSet.add(`Kecamatan ${kec}`);
  }
  for (const l of rawLogs) {
    if (l.lokasi?.trim()) lokasiSet.add(l.lokasi.trim());
  }
  const jadwalList = jadwalRes.data || [];
  for (const j of jadwalList) {
    if (j.lokasi?.trim()) lokasiSet.add(j.lokasi.trim());
  }
  const lokasiOptions = Array.from(lokasiSet).sort((a, b) => a.localeCompare(b, 'id'));

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 tracking-tight">
          Laporan Operasional, Biaya BBM &amp; Ekspor Excel
        </h1>
        <p className="text-sm text-gray-500 mt-1">
          Verifikasi foto bukti pengangkutan dari Sopir serta input biaya BBM, personil, dan lokasi oleh Kepala Bidang.
        </p>
      </div>

      <InputLaporanOperasional
        armadaList={armadaRes.data || []}
        sopirList={sopirRes.data || []}
        lokasiOptions={lokasiOptions}
        buktiSopirList={buktiSopirList}
        jadwalList={jadwalList.map((j) => ({
          armada_id: j.armada_id,
          plat_nomor: j.plat_nomor,
          pengemudi: j.pengemudi,
          pengangkut: j.pengangkut,
          lokasi: j.lokasi,
        }))}
        initialLogs={initialLogs}
      />

      <FormLaporan sopirList={sopirRes.data || []} />

      {jadwalList.length > 0 && (
        <section className="bg-surface rounded-xl border border-gray-200 shadow-2xs overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-gray-900">
                Jadwal Layanan Pengangkutan Sampah Tahun 2026
              </h2>
              <p className="text-xs text-gray-500 mt-0.5">
                No. 1–7 Arm Roll &bull; No. 8–22 Dump Truck ({jadwalList.length} titik lokasi terjadwal)
              </p>
            </div>
          </div>
          <div className="overflow-x-auto max-h-[520px] overflow-y-auto">
            <table className="w-full text-left text-xs text-gray-700 border-collapse">
              <thead className="bg-gray-50 border-b border-gray-200 text-[11px] font-semibold text-gray-600 uppercase sticky top-0 z-10">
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
              <tbody className="divide-y divide-gray-100">
                {jadwalList.map((j) => (
                  <tr key={j.id} className="hover:bg-gray-50/80">
                    <td className="px-3 py-2 text-center font-semibold text-gray-600">{j.nomor_urut}</td>
                    <td className="px-3 py-2 font-semibold text-gray-900 whitespace-nowrap">{j.pengemudi}</td>
                    <td className="px-3 py-2 text-gray-600 max-w-[200px]">{j.pengangkut || '-'}</td>
                    <td className="px-3 py-2 font-mono font-bold text-gray-900 whitespace-nowrap">{j.plat_nomor}</td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                        j.jenis_armada === 'Arm Roll'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-blue-50 text-blue-700'
                      }`}>
                        {j.jenis_armada}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-gray-800">{j.lokasi}</td>
                    <td className="px-3 py-2 text-center font-bold text-gray-900">{j.jml_per_minggu}</td>
                    <td className="px-2 py-2 text-center">{j.senin ? '✓' : '-'}</td>
                    <td className="px-2 py-2 text-center">{j.selasa ? '✓' : '-'}</td>
                    <td className="px-2 py-2 text-center">{j.rabu ? '✓' : '-'}</td>
                    <td className="px-2 py-2 text-center">{j.kamis ? '✓' : '-'}</td>
                    <td className="px-2 py-2 text-center">{j.jumat ? '✓' : '-'}</td>
                    <td className="px-2 py-2 text-center">{j.sabtu ? '✓' : '-'}</td>
                    <td className="px-2 py-2 text-center">{j.minggu ? '✓' : '-'}</td>
                    <td className="px-3 py-2 text-gray-500 whitespace-nowrap">{j.keterangan || '-'}</td>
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
