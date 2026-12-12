'use client';

import { useEffect, useState } from 'react';
import { Alert } from '@/components/ui/Alert';
import { Card } from '@/components/ui/Card';
import { TableCard, type Column } from '@/components/ui/TableCard';
import { formatSesiLabel } from '@/lib/jadwal';

interface JadwalItem {
  lokasi: string;
  jenis_armada: string;
  keterangan: string | null;
  sesi_2: string | null;
}

const columns: Column<JadwalItem>[] = [
  { key: 'lokasi', header: 'TPS / Lokasi', className: '[overflow-wrap:anywhere]',
    render: (item) => <span className="font-semibold text-gray-900">{item.lokasi}</span> },
  { key: 'jenis_armada', header: 'Jenis Armada', className: '[overflow-wrap:anywhere]' },
  { key: 'sesi', header: 'Sesi', className: '[overflow-wrap:anywhere]', render: (item) =>
    [item.keterangan, item.sesi_2].filter(Boolean).map(formatSesiLabel).join(' dan ') || 'Belum ditentukan' },
];

export default function JadwalPublik({ tanggal }: { tanggal: string }) {
  const [hasil, setHasil] = useState<{
    jadwal: (JadwalItem & { key: string })[];
    error?: string;
  } | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    async function muatJadwal() {
      try {
        const response = await fetch(`/api/public/jadwal?tanggal=${encodeURIComponent(tanggal)}`, {
          signal: controller.signal,
          cache: 'no-store',
        });
        if (controller.signal.aborted) return;
        if (!response.ok) {
          setHasil({ jadwal: [], error: response.status === 400
            ? 'Pilih tanggal kalender yang valid.' : 'Jadwal gagal dimuat. Coba lagi nanti.' });
          return;
        }
        const data: { jadwal: JadwalItem[] } = await response.json();
        if (!controller.signal.aborted) {
          setHasil({ jadwal: data.jadwal.map((item, index) => ({ ...item, key: String(index) })) });
        }
      } catch {
        if (!controller.signal.aborted) {
          setHasil({ jadwal: [], error: 'Jadwal gagal dimuat. Coba lagi nanti.' });
        }
      }
    }

    void muatJadwal();
    return () => controller.abort();
  }, [tanggal]);

  return (
    <div aria-busy={hasil === null} className="min-w-0 space-y-3">
      {hasil === null ? (
        <p role="status" className="text-sm text-gray-600">Memuat jadwal pengangkutan...</p>
      ) : hasil.error ? (
        <Alert type="error">{hasil.error}</Alert>
      ) : (
        <>
          <p role="status" className="text-sm text-gray-600">{hasil.jadwal.length} jadwal pengangkutan</p>
          <TableCard data={hasil.jadwal} columns={columns} keyExtractor={(item) => item.key} className="min-w-0"
            emptyMessage="Tidak ada jadwal pengangkutan pada tanggal ini. Pilih tanggal lain."
            renderCard={(item) => (
              <Card padding="none" className="min-w-0 p-4 sm:p-6 space-y-3 [overflow-wrap:anywhere]">
                <h3 className="text-sm sm:text-base font-semibold text-gray-900">{item.lokasi}</h3>
                <dl className="space-y-2 text-sm">
                  <div><dt className="text-gray-600">Jenis Armada</dt><dd className="text-gray-900">{item.jenis_armada}</dd></div>
                  <div><dt className="text-gray-600">Sesi</dt><dd className="text-gray-900">{[item.keterangan, item.sesi_2].filter(Boolean).map(formatSesiLabel).join(' dan ') || 'Belum ditentukan'}</dd></div>
                </dl>
              </Card>
            )} />
        </>
      )}
    </div>
  );
}
