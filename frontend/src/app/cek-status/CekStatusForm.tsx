'use client';

import { useState, useMemo } from 'react';
import Image from 'next/image';
import { useSearchParams } from 'next/navigation';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Select } from '@/components/ui/Select';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { formatWIB } from '@/lib/format/date';

export interface ResponItem {
  status: string;
  catatan: string;
  waktu: string;
  foto_url?: string | null;
}

export interface PublicTpsOption {
  id: string;
  nama: string;
  kecamatan: string;
}

export interface PublicAduanItem {
  id: string;
  kode_tiket: string;
  status: 'baru' | 'diproses' | 'selesai' | 'ditolak';
  deskripsi_lokasi: string;
  tps_id: string | null;
  tps: PublicTpsOption | null;
  created_at: string;
  updated_at: string;
  respon: ResponItem[];
}

interface CekStatusFormProps {
  initialAduan?: PublicAduanItem[];
  tpsOptions?: PublicTpsOption[];
  loadError?: string | null;
}

export function CekStatusForm({
  initialAduan = [],
  tpsOptions = [],
  loadError = null,
}: CekStatusFormProps) {
  const searchParams = useSearchParams();
  const initialKode = searchParams.get('kode') ?? '';

  const [search, setSearch] = useState(initialKode);
  const [selectedTpsId, setSelectedTpsId] = useState('');

  const getStatusBadge = (status: PublicAduanItem['status']) => {
    switch (status) {
      case 'baru':
        return <Badge status="baru">Baru Dilaporkan</Badge>;
      case 'diproses':
        return <Badge status="diproses">Sedang Ditangani</Badge>;
      case 'selesai':
        return <Badge status="selesai">Selesai Diangkut</Badge>;
      case 'ditolak':
        return <Badge status="ditolak">Laporan Ditolak</Badge>;
      default:
        return <Badge status="gray">{status}</Badge>;
    }
  };

  const filteredAduan = useMemo(() => {
    const q = search.trim().toLowerCase();
    return initialAduan.filter((item) => {
      if (selectedTpsId === '__non_tps__' && item.tps_id !== null) return false;
      if (selectedTpsId && selectedTpsId !== '__non_tps__' && item.tps_id !== selectedTpsId) {
        return false;
      }
      if (!q) return true;
      return (
        item.kode_tiket.toLowerCase().includes(q) ||
        item.deskripsi_lokasi.toLowerCase().includes(q) ||
        (item.tps?.nama || '').toLowerCase().includes(q) ||
        (item.tps?.kecamatan || '').toLowerCase().includes(q)
      );
    });
  }, [initialAduan, search, selectedTpsId]);

  if (loadError) {
    return (
      <Alert type="error" title="Gagal Memuat Data">
        {loadError}
      </Alert>
    );
  }

  return (
    <div className="min-w-0 space-y-4 sm:space-y-5 [overflow-wrap:anywhere]">
      {/* Pencarian & Filter Dropdown TPS */}
      <Card padding="none" className="min-w-0 p-4 sm:p-5 bg-surface border border-gray-200/80 shadow-xs">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="min-w-0 flex-1">
            <input
              type="search"
              aria-label="Cari aduan"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama TPS, lokasi sampah, atau nomor laporan..."
              className="w-full min-w-0 min-h-[44px] px-3.5 py-2 text-base bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
          <div className="w-full min-w-0 sm:w-64 shrink-0">
            <Select
              value={selectedTpsId}
              onChange={(e) => setSelectedTpsId(e.target.value)}
              className="min-w-0 sm:text-base"
              aria-label="Filter berdasarkan TPS"
            >
              <option value="">Semua TPS ({initialAduan.length})</option>
              {tpsOptions.map((tps) => (
                <option key={tps.id} value={tps.id}>
                  {tps.nama}{tps.kecamatan?.trim() ? ` (${tps.kecamatan.trim()})` : ''}
                </option>
              ))}
              <option value="__non_tps__">Lokasi Umum / Non-TPS</option>
            </Select>
          </div>
        </div>

        {(search || selectedTpsId) && (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 text-xs text-gray-500">
            <span className="min-w-0">
              Menampilkan <strong className="text-gray-800">{filteredAduan.length}</strong> dari{' '}
              {initialAduan.length} aduan
            </span>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setSelectedTpsId('');
              }}
              className="min-h-[44px] px-2 text-sm text-primary font-semibold hover:underline cursor-pointer rounded focus-visible:outline-2 focus-visible:outline-primary"
            >
              Reset Filter
            </button>
          </div>
        )}
      </Card>

      {/* Daftar Seluruh Aduan */}
      {filteredAduan.length === 0 ? (
        <Card padding="none" className="p-4 py-6 sm:p-8 text-center space-y-3 border border-gray-200">
          <p className="text-sm font-medium text-gray-700">
            {initialAduan.length === 0
              ? 'Belum ada aduan yang masuk.'
              : 'Tidak ada aduan yang sesuai dengan pencarian atau filter TPS.'}
          </p>
          {(search || selectedTpsId) && (
            <Button
              type="button"
              variant="outline"
              className="min-h-[44px] w-full sm:w-auto"
              onClick={() => {
                setSearch('');
                setSelectedTpsId('');
              }}
            >
              Tampilkan Semua Aduan
            </Button>
          )}
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredAduan.map((aduan) => (
            <Card key={aduan.id} padding="none" className="min-w-0 p-4 sm:p-6 space-y-4 border border-gray-200/80 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-3 border-b border-gray-100">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="max-w-full font-mono font-bold text-xs sm:text-sm bg-gray-100 text-gray-800 px-2.5 py-0.5 rounded">
                      {aduan.kode_tiket}
                    </span>
                    {aduan.tps ? (
                      <span className="max-w-full text-xs font-semibold text-primary-dark bg-emerald-50 px-2.5 py-0.5 rounded-full">
                        TPS: {aduan.tps.nama}{aduan.tps.kecamatan?.trim() ? ` (${aduan.tps.kecamatan.trim()})` : ''}
                      </span>
                    ) : (
                      <span className="text-xs font-medium text-gray-600 bg-gray-100 px-2.5 py-0.5 rounded-full">
                        Lokasi Umum
                      </span>
                    )}
                  </div>
                  <p className="text-sm sm:text-base font-semibold text-gray-900 [overflow-wrap:anywhere] pt-1">
                    {aduan.deskripsi_lokasi}
                  </p>
                  <p className="text-xs text-gray-500">
                    Dilaporkan pada {formatWIB(aduan.created_at)}
                  </p>
                </div>
                <div className="shrink-0">{getStatusBadge(aduan.status)}</div>
              </div>

              {/* Riwayat Respon Resmi */}
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500">
                  Status &amp; Tindak Lanjut Petugas
                </h3>
                {aduan.respon.length === 0 ? (
                  <p className="text-sm text-gray-600 bg-gray-50 rounded-lg px-3 py-2.5">
                    Laporan telah diterima dan sedang menunggu peninjauan petugas DLH.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {aduan.respon.map((item, idx) => (
                      <div
                        key={idx}
                        className="min-w-0 rounded-lg border border-gray-200 bg-gray-50/70 px-3 sm:px-3.5 py-2.5 space-y-2"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="min-w-0 space-y-0.5">
                            <span className="inline-block text-xs font-bold uppercase tracking-wider text-primary-dark">
                              {item.status}
                            </span>
                            <p className="text-sm text-gray-800 [overflow-wrap:anywhere]">{item.catatan}</p>
                          </div>
                          <span className="text-xs text-gray-500 shrink-0">
                            {formatWIB(item.waktu)}
                          </span>
                        </div>
                        {item.foto_url && (
                          <a
                            href={item.foto_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block relative aspect-video w-full max-w-xs rounded-md overflow-hidden border border-emerald-200"
                          >
                            <Image
                              src={item.foto_url}
                              alt="Bukti foto penanganan aduan"
                              fill
                              unoptimized
                              className="object-cover"
                              sizes="320px"
                            />
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
