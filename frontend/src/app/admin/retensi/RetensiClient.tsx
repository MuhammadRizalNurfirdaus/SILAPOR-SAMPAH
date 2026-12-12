import type { Json } from '@/types/database.types';
import { Card } from '@/components/ui/Card';
import { Alert } from '@/components/ui/Alert';

interface RetensiClientProps {
  initialStats: {
    totalSelesai: number;
    sudahAnonim: number;
    perluAnonim: number;
  };
  initialLogs: Array<{
    id: number;
    actor_id: string | null;
    aksi: string;
    detail: Json;
    created_at: string;
  }>;
  initialLoadError?: string | null;
}

export default function RetensiClient({
  initialStats,
  initialLogs,
  initialLoadError = null,
}: RetensiClientProps) {
  return (
    <div className="min-w-0 space-y-5">
      <div className="space-y-2">
        <h1 className="text-2xl font-bold text-primary-dark tracking-tight">Retensi Data Identitas Warga</h1>
        <p className="max-w-3xl text-base text-gray-700">
          Ringkasan aduan selesai dan identitas pelapor yang telah disamarkan.
        </p>
      </div>

      {initialLoadError && (
        <Alert type="error" title="Gagal memuat data retensi">
          {initialLoadError}
        </Alert>
      )}

      <Card padding="none" className="p-4 sm:p-5">
        <dl className="grid gap-4 sm:grid-cols-3">
          <div className="flex items-baseline justify-between gap-3 sm:block">
            <dt className="text-sm text-gray-600">Aduan selesai</dt>
            <dd className="text-2xl font-bold text-gray-900">{initialStats.totalSelesai}</dd>
          </div>
          <div className="flex items-baseline justify-between gap-3 sm:block">
            <dt className="text-sm text-gray-600">Belum anonim (&gt; 2 tahun)</dt>
            <dd className={`text-2xl font-bold ${initialStats.perluAnonim > 0 ? 'text-amber-800' : 'text-gray-900'}`}>
              {initialStats.perluAnonim}
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-3 sm:block">
            <dt className="text-sm text-gray-600">Sudah anonim</dt>
            <dd className="text-2xl font-bold text-primary-dark">{initialStats.sudahAnonim}</dd>
          </div>
        </dl>
      </Card>

      {/* Retensi ditahan sampai ada kebijakan resmi */}
      <Alert type="warning" title="Pembersihan retensi dinonaktifkan sementara">
        Kebijakan penyimpanan aduan masih menunggu keputusan DLH. Data aduan, foto, respons,
        dan riwayat audit dipertahankan sampai kebijakan ditetapkan.
      </Alert>

      <details className="border-t border-primary/20 text-gray-700">
        <summary className="min-h-[44px] cursor-pointer rounded py-3 text-base font-semibold focus-visible:outline-2 focus-visible:outline-primary">
          Tentang retensi data
        </summary>
        <p className="max-w-3xl pb-3 text-sm leading-relaxed">
          Anonimisasi menyamarkan nama dan nomor telepon pelapor. Hitungan di atas memakai acuan
          aduan selesai lebih dari 2 tahun; pelaksanaannya menunggu kebijakan resmi DLH dengan
          mengacu pada UU Pelindungan Data Pribadi No. 27/2022.
        </p>
      </details>

      {/* Riwayat Audit Retensi */}
      <Card padding="none" className="p-4 sm:p-5">
        <h2 className="mb-4 text-lg font-semibold text-gray-900">Riwayat Pembersihan Data</h2>

        {initialLogs.length === 0 ? (
          <p className="py-3 text-sm text-gray-600">Belum ada catatan pembersihan data pribadi.</p>
        ) : (
          <div className="min-w-0 overflow-x-auto">
            <div className="inline-block min-w-full align-middle">
              <table className="min-w-full divide-y divide-gray-200 text-left text-sm">
                <thead className="bg-gray-50 text-gray-700 font-semibold">
                  <tr>
                    <th scope="col" className="px-4 py-3">Waktu (WIB)</th>
                    <th scope="col" className="px-4 py-3">Metode</th>
                    <th scope="col" className="px-4 py-3">Jumlah Baris</th>
                    <th scope="col" className="px-4 py-3">Keterangan / Detail</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 bg-white">
                  {initialLogs.map((log) => {
                    const isManual = log.aksi.includes('manual');
                    const waktu = new Date(log.created_at).toLocaleString('id-ID', {
                      timeZone: 'Asia/Jakarta',
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    });

                    const detailObj =
                      log.detail && typeof log.detail === 'object' && !Array.isArray(log.detail)
                        ? (log.detail as Record<string, unknown>)
                        : {};

                    const count = Number(
                      detailObj.jumlah_baris ?? detailObj.jumlah_dianonimkan ?? 0
                    );

                    const keterangan =
                      typeof detailObj.keterangan === 'string'
                        ? detailObj.keterangan
                        : `Pembersihan retensi ${typeof detailObj.tahun_retensi === 'number' ? detailObj.tahun_retensi : 2} tahun`;

                    return (
                      <tr key={log.id} className="hover:bg-gray-50/80">
                        <td className="px-4 py-3 whitespace-nowrap text-gray-700">
                          {waktu} WIB
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          {isManual ? 'Manual Admin' : 'Otomatis'}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap font-bold text-gray-900">
                          {count} aduan
                        </td>
                        <td className="min-w-[14rem] max-w-xs px-4 py-3 text-gray-600 [overflow-wrap:anywhere]">
                          {keterangan}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Card>

    </div>
  );
}
