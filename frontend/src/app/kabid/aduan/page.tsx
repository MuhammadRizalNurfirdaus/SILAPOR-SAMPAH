import { Metadata } from 'next';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { deleteObject } from '@/lib/storage/idrive';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { TableCard, Column } from '@/components/ui/TableCard';
import { Alert } from '@/components/ui/Alert';
import { AduanFilterBar } from './AduanFilterBar';
import { formatWIBShort, resolveTanggalFilter } from '@/lib/format/date';
import { hapusAduanLebihSeminggu, isAduanExpired } from '@/lib/kabid/aduan-expiry';

export const metadata: Metadata = {
  title: 'Daftar Aduan Masyarakat | SILAPOR SAMPAH DLH Kuningan',
  description: 'Pengelolaan dan respon terhadap laporan TPS yang belum diangkut masyarakat Kabupaten Kuningan.',
};

export const dynamic = 'force-dynamic';

interface PageProps {
  searchParams: Promise<{
    status?: string;
    from?: string | string[];
    to?: string | string[];
    tpsId?: string;
    page?: string;
  }>;
}

interface AduanListItem {
  id: string;
  kode_tiket: string;
  nama_pelapor: string;
  no_telepon: string;
  deskripsi_lokasi: string;
  status: 'baru' | 'diproses' | 'selesai' | 'ditolak';
  created_at: string;
  tps: { id: string; nama: string; kecamatan: string } | null;
}

export default async function KabidDaftarAduanPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const statusFilter = params.status || 'semua';
  const fromFilter = typeof params.from === 'string' ? params.from : '';
  const toFilter = typeof params.to === 'string' ? params.to : '';
  const dateFilterError = (params.from && !resolveTanggalFilter(params.from)) || (params.to && !resolveTanggalFilter(params.to))
    ? 'Tanggal filter tidak valid. Pilih satu tanggal kalender yang benar untuk setiap batas tanggal.'
    : fromFilter && toFilter && fromFilter > toFilter
      ? 'Rentang tanggal tidak valid. Tanggal awal tidak boleh melebihi tanggal akhir.'
      : null;
  const currentPage = Math.max(1, parseInt(params.page || '1', 10) || 1);
  const pageSize = 15;

  const supabase = await createClient();

  try {
    await hapusAduanLebihSeminggu(supabaseAdmin, (bucket, path) =>
      deleteObject(bucket as 'aduan-foto', path)
    );
  } catch (cleanupErr) {
    console.error('Gagal menghapus aduan lebih dari 7 hari:', cleanupErr);
  }

  const { data: tpsRows, error: tpsError } = await supabase
    .from('tps')
    .select('id, nama, kecamatan')
    .eq('is_active', true)
    .order('kecamatan')
    .order('nama');

  if (tpsError) {
    console.error('Error fetching TPS options:', tpsError);
  }

  const tpsList = tpsRows || [];
  const tpsFilter = tpsList.some((tps) => tps.id === params.tpsId) ? params.tpsId! : '';

  let query = supabase
    .from('aduan')
    .select(
      'id, kode_tiket, nama_pelapor, no_telepon, deskripsi_lokasi, status, created_at, tps(id, nama, kecamatan)',
      { count: 'exact' }
    );

  const validStatuses = ['baru', 'diproses', 'selesai', 'ditolak'] as const;
  type AduanStatusType = (typeof validStatuses)[number];
  if (statusFilter && validStatuses.includes(statusFilter as AduanStatusType)) {
    query = query.eq('status', statusFilter as AduanStatusType);
  }

  if (tpsFilter) {
    query = query.eq('tps_id', tpsFilter);
  }

  if (!dateFilterError && fromFilter) {
    const startIso = new Date(`${fromFilter}T00:00:00+07:00`).toISOString();
    query = query.gte('created_at', startIso);
  }

  if (!dateFilterError && toFilter) {
    const endIso = new Date(`${toFilter}T23:59:59.999+07:00`).toISOString();
    query = query.lte('created_at', endIso);
  }

  const offset = (currentPage - 1) * pageSize;
  const { data: aduanRows, count, error } = dateFilterError ? { data: [], count: 0, error: null } : await query
    .order('created_at', { ascending: false })
    .range(offset, offset + pageSize - 1);

  if (error) {
    console.error('Error fetching aduan list:', error);
  }

  const items = (aduanRows || []) as AduanListItem[];
  const totalCount = count || 0;
  const totalPages = Math.ceil(totalCount / pageSize) || 1;

  // Build query string helper for pagination
  const buildPageUrl = (targetPage: number) => {
    const p = new URLSearchParams();
    if (statusFilter && statusFilter !== 'semua') p.set('status', statusFilter);
    if (fromFilter) p.set('from', fromFilter);
    if (toFilter) p.set('to', toFilter);
    if (tpsFilter) p.set('tpsId', tpsFilter);
    p.set('page', String(targetPage));
    return `/kabid/aduan?${p.toString()}`;
  };

  const columns: Column<AduanListItem>[] = [
    {
      key: 'kode_tiket',
      header: 'Nomor Laporan',
      render: (item) => (
        <span className="font-mono font-bold text-gray-900 tracking-wide">
          {item.kode_tiket}
        </span>
      ),
    },
    {
      key: 'created_at',
      header: 'Tanggal',
      render: (item) => (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-gray-500 whitespace-nowrap">
            {formatWIBShort(item.created_at)}
          </span>
          {isAduanExpired(item.status, item.created_at) && (
            <span className="inline-flex min-h-6 items-center rounded-full border border-amber-300 bg-warning-bg px-2 text-xs font-semibold text-warning-text">
              Kedaluwarsa
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'nama_pelapor',
      header: 'Pelapor',
      render: (item) => (
        <span className="font-medium text-gray-800">{item.nama_pelapor}</span>
      ),
    },
    {
      key: 'no_telepon',
      header: 'Telepon',
      isSecondary: true,
      render: (item) => (
        <span className="text-xs text-gray-500">{item.no_telepon}</span>
      ),
    },
    {
      key: 'deskripsi_lokasi',
      header: 'TPS & Lokasi Sampah',
      render: (item) => (
        <div className="space-y-0.5 max-w-xs">
          {item.tps && (
            <span className="inline-block text-[11px] font-semibold text-primary-dark bg-emerald-50 px-2 py-0.5 rounded-full">
              {item.tps.nama} ({item.tps.kecamatan})
            </span>
          )}
          <span className="text-xs text-gray-600 line-clamp-2 block">
            {item.deskripsi_lokasi}
          </span>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (item) => <Badge status={item.status} size="sm" />,
    },
    {
      key: 'aksi',
      header: 'Aksi',
      className: 'text-right',
      render: (item) => (
        <div className="flex items-center justify-end gap-1.5 flex-wrap">
          <Link
            href={`/kabid/aduan/${item.id}`}
            className="inline-flex items-center justify-center px-3 py-2 rounded-lg text-xs font-semibold bg-primary text-white hover:bg-primary-dark transition-colors min-h-[44px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Lihat &amp; Respon
          </Link>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-primary-dark tracking-tight">
            Daftar Aduan Masyarakat
          </h1>
          <p className="text-sm text-gray-700 mt-1">
            Kelola laporan TPS yang belum diangkut dari warga dan berikan respon tindak lanjut.
          </p>
        </div>
        {!dateFilterError && <div className="shrink-0 text-xs font-medium text-gray-600 bg-surface px-3 py-2 rounded-lg border border-gray-200 self-start sm:self-auto">
          Total: <strong className="text-gray-900">{totalCount}</strong> aduan
        </div>}
      </div>

      {/* Filter Bar */}
      <AduanFilterBar
        initialStatus={statusFilter}
        initialFrom={fromFilter}
        initialTo={toFilter}
        initialTpsId={tpsFilter}
        tpsOptions={tpsList.map((tps) => ({
          value: tps.id,
          label: `${tps.nama} — ${tps.kecamatan}`,
        }))}
      />

      {/* Tabel Aduan (Desktop) / Kartu Aduan (Mobile < 768px) */}
      {dateFilterError ? <Alert type="error" title="Filter Tanggal Tidak Valid">{dateFilterError}</Alert> : <TableCard
        data={items}
        columns={columns}
        keyExtractor={(item) => item.id}
        emptyMessage="Tidak ada data aduan masyarakat yang sesuai dengan filter."
        renderCard={(item) => (
          <Card padding="none" className="min-w-0 p-4 sm:p-6 space-y-3 border border-gray-200 shadow-2xs">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <span className="font-mono font-bold text-base text-gray-900 tracking-wide block break-words">
                  {item.kode_tiket}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-gray-500">
                    {formatWIBShort(item.created_at)}
                  </span>
                  {isAduanExpired(item.status, item.created_at) && (
                    <span className="inline-flex min-h-6 items-center rounded-full border border-amber-300 bg-warning-bg px-2 text-xs font-semibold text-warning-text">
                      Kedaluwarsa
                    </span>
                  )}
                </div>
              </div>
              <Badge status={item.status} size="sm" />
            </div>

            <div className="text-sm text-gray-700 space-y-3 pt-3 border-t border-gray-100">
              <div>
                <span className="text-gray-500 block text-xs">Pelapor:</span>
                <span className="font-medium text-gray-900">
                  {item.nama_pelapor} ({item.no_telepon})
                </span>
              </div>
              <div>
                <span className="text-gray-500 block text-xs">TPS &amp; Lokasi:</span>
                {item.tps && (
                  <span className="inline-block max-w-full text-xs font-semibold text-primary-dark bg-emerald-50 px-2 py-1 rounded-lg mb-1 break-words">
                    {item.tps.nama} ({item.tps.kecamatan})
                  </span>
                )}
                <p className="text-gray-800 line-clamp-2">{item.deskripsi_lokasi}</p>
              </div>
            </div>

            <div className="pt-2 border-t border-gray-100 flex items-center gap-2">
              <Link
                href={`/kabid/aduan/${item.id}`}
                className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-primary hover:bg-primary-dark text-white text-sm font-semibold min-h-[44px] transition-colors shadow-xs text-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <span>Lihat &amp; Respon</span>
                <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </Link>
            </div>
          </Card>
        )}
      />}

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-gray-200">
          <span className="text-xs text-gray-500">
            Halaman <strong className="text-gray-900">{currentPage}</strong> dari{' '}
            <strong className="text-gray-900">{totalPages}</strong> (total {totalCount} data)
          </span>

          <div className="grid w-full grid-cols-2 sm:flex sm:w-auto items-center gap-2">
            {currentPage > 1 ? (
              <Link
                href={buildPageUrl(currentPage - 1)}
                className="px-3 py-2 rounded-lg text-xs font-semibold bg-surface border border-gray-300 text-gray-700 hover:bg-gray-50 min-h-[44px] flex items-center justify-center focus-visible:outline-2 focus-visible:outline-primary"
              >
                &larr; Sebelumnya
              </Link>
            ) : (
              <button
                disabled
                className="px-3 py-2 rounded-lg text-xs font-semibold bg-gray-100 border border-gray-200 text-gray-400 cursor-not-allowed min-h-[44px] flex items-center justify-center"
              >
                &larr; Sebelumnya
              </button>
            )}

            {currentPage < totalPages ? (
              <Link
                href={buildPageUrl(currentPage + 1)}
                className="px-3 py-2 rounded-lg text-xs font-semibold bg-surface border border-gray-300 text-gray-700 hover:bg-gray-50 min-h-[44px] flex items-center justify-center focus-visible:outline-2 focus-visible:outline-primary"
              >
                Selanjutnya &rarr;
              </Link>
            ) : (
              <button
                disabled
                className="px-3 py-2 rounded-lg text-xs font-semibold bg-gray-100 border border-gray-200 text-gray-400 cursor-not-allowed min-h-[44px] flex items-center justify-center"
              >
                Selanjutnya &rarr;
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
