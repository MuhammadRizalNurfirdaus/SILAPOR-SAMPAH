import type { Json } from '@/types/database.types';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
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
    <div className="space-y-6">
      {/* Header Halaman */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-gray-200 pb-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900 leading-tight">
              Retensi Data Identitas Warga
            </h1>
            <Badge status="primary" size="sm">
              UU PDP No. 27/2022
            </Badge>
          </div>
          <p className="text-xs sm:text-sm text-gray-600 max-w-3xl leading-relaxed">
            Menjaga privasi warga dengan menyamarkan nama dan nomor telepon pelapor pada aduan
            yang sudah selesai lebih dari 2 tahun, sesuai aturan UU Pelindungan Data Pribadi.
          </p>
        </div>
      </div>

      {initialLoadError && (
        <Alert type="error" title="Gagal memuat data retensi">
          {initialLoadError}
        </Alert>
      )}

      {/* 4 Kartu Metrik Ringkasan */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs sm:text-sm font-medium text-gray-500">
              Total Aduan Selesai
            </span>
            <span className="w-8 h-8 rounded-lg bg-blue-50 text-primary flex items-center justify-center text-xs font-bold">
              ∑
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-extrabold text-gray-900">
              {initialStats.totalSelesai}
            </span>
            <span className="text-xs text-gray-500">aduan</span>
          </div>
          <p className="mt-1 text-[11px] text-gray-500">
            Seluruh aduan yang telah dituntaskan
          </p>
        </Card>

        <Card className="p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs sm:text-sm font-medium text-gray-500">
              Perlu Anonimisasi (&gt; 2 Thn)
            </span>
            <Badge
              status={initialStats.perluAnonim > 0 ? 'warning' : 'gray'}
              size="sm"
            >
              {initialStats.perluAnonim > 0 ? 'Perlu Tindakan' : 'Nihil'}
            </Badge>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span
              className={`text-2xl sm:text-3xl font-extrabold ${
                initialStats.perluAnonim > 0 ? 'text-amber-600' : 'text-gray-900'
              }`}
            >
              {initialStats.perluAnonim}
            </span>
            <span className="text-xs text-gray-500">aduan</span>
          </div>
          <p className="mt-1 text-[11px] text-gray-500">
            Aduan selesai berusia lebih dari 2 tahun
          </p>
        </Card>

        <Card className="p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs sm:text-sm font-medium text-gray-500">
              Telah Dianonimkan
            </span>
            <Badge status="selesai" size="sm">
              Terlindungi
            </Badge>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-extrabold text-success">
              {initialStats.sudahAnonim}
            </span>
            <span className="text-xs text-gray-500">aduan</span>
          </div>
          <p className="mt-1 text-[11px] text-gray-500">
            Data pribadi disamarkan (Anonim UU PDP)
          </p>
        </Card>

        <Card className="p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs sm:text-sm font-medium text-gray-500">
              Status Retensi
            </span>
            <Badge status="warning" size="sm">
              Ditunda
            </Badge>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-lg sm:text-xl font-bold text-gray-900">
              Menunggu keputusan
            </span>
          </div>
          <p className="mt-1 text-[11px] text-gray-500">
            Tidak ada aduan yang akan diubah atau dihapus.
          </p>
        </Card>
      </div>

      {/* Retensi ditahan sampai ada kebijakan resmi */}
      <Card className="p-4 sm:p-6 border border-gray-200">
        <Alert type="info" title="Pembersihan retensi dinonaktifkan sementara">
          Sesuai PRD, kebijakan penyimpanan aduan masih menunggu keputusan DLH. Data aduan, foto,
          respon, dan riwayat audit dipertahankan sampai kebijakan ditetapkan.
        </Alert>
      </Card>

      {/* Riwayat Audit Retensi */}
      <Card className="p-4 sm:p-6 border border-gray-200">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-gray-900">
              Riwayat Pembersihan Data
            </h2>
            <p className="text-xs text-gray-500">
              Catatan kapan pembersihan identitas pelapor terakhir kali dijalankan
            </p>
          </div>
          <Badge status="info" size="sm">Riwayat dipertahankan</Badge>
        </div>

        {initialLogs.length === 0 ? (
          <div className="text-center py-8 text-gray-500 text-xs sm:text-sm bg-gray-50 rounded-xl border border-dashed border-gray-200">
            Belum ada catatan pembersihan data pribadi yang tercatat di audit log.
          </div>
        ) : (
          <div className="overflow-x-auto -mx-4 sm:mx-0">
            <div className="inline-block min-w-full align-middle">
              <table className="min-w-full divide-y divide-gray-200 text-left text-xs sm:text-sm">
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
                        <td className="px-4 py-3 whitespace-nowrap font-mono text-xs text-gray-600">
                          {waktu} WIB
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <Badge
                            status={isManual ? 'warning' : 'beroperasi'}
                            size="sm"
                          >
                            {isManual ? 'Manual Admin' : 'Cron Otomatis'}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap font-bold text-gray-900">
                          {count} aduan
                        </td>
                        <td className="px-4 py-3 text-xs text-gray-600 max-w-xs truncate">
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
