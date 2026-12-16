'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';
import { Alert } from '@/components/ui/Alert';
import { rentangBulan } from '@/lib/kabid/laporan';

interface SopirOption {
  id: string;
  username: string;
  nama_lengkap: string;
}

interface FormLaporanProps {
  sopirList?: SopirOption[];
}

const DOWNLOAD_ERROR_MESSAGE = 'Laporan gagal diunduh. Periksa koneksi internet Anda, lalu coba lagi.';

export function FormLaporan({ sopirList = [] }: FormLaporanProps) {
  const namaSopir = sopirList.map((s) => s.nama_lengkap.trim().toLowerCase());
  const namaGanda = new Set(namaSopir.filter((nama, i) => namaSopir.indexOf(nama) !== i));
  const bulanIni = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date()).slice(0, 7);
  const [bulan, setBulan] = useState(bulanIni);
  const [sopirId, setSopirId] = useState<string>('semua');
  const [from, setFrom] = useState(() => rentangBulan(bulanIni)!.from);
  const [to, setTo] = useState(() => rentangBulan(bulanIni)!.to);
  const [isLoading, setIsLoading] = useState(false);
  const [errorState, setErrorState] = useState<string | null>(null);
  const [successInfo, setSuccessInfo] = useState<string | null>(null);

  const handleDownload = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorState(null);
    setSuccessInfo(null);

    if (!from || !to) {
      setErrorState('Tanggal awal dan tanggal akhir wajib diisi.');
      return;
    }

    if (from > to) {
      setErrorState(
        'Rentang tanggal tidak valid. Tanggal awal tidak boleh melebihi tanggal akhir. Silakan periksa kembali rentang tanggal Anda.'
      );
      return;
    }

    setIsLoading(true);

    try {
      const url = `/api/laporan?jenis=supir&from=${encodeURIComponent(
        from
      )}&to=${encodeURIComponent(to)}&sopirId=${encodeURIComponent(sopirId)}`;

      const res = await fetch(url, {
        method: 'GET',
      });

      if (!res.ok) {
        // Layar 15b: Tangani response error JSON
        const contentType = res.headers.get('content-type') || '';
        let errorMsg = 'Gagal membuat file laporan.';
        if (contentType.includes('application/json')) {
          const json = await res.json();
          errorMsg = json.error || errorMsg;
        } else {
          errorMsg = `Gagal mengunduh laporan (Status ${res.status})`;
        }
        setErrorState(/failed to fetch|fetch failed|networkerror|load failed/i.test(errorMsg)
          ? DOWNLOAD_ERROR_MESSAGE : errorMsg);
        return;
      }

      // Format nama file: laporan-operasional-<tanggal>-<bulan>-<tahun>.xlsx (WIB)
      const tglParts = new Intl.DateTimeFormat('id-ID', {
        timeZone: 'Asia/Jakarta',
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      })
        .format(new Date())
        .replace(/\s+/g, '-');
      const fileName = `laporan-operasional-${tglParts}.xlsx`;

      // Ambil blob file Excel
      const blob = await res.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = downloadUrl;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(downloadUrl);

      setSuccessInfo(
        `Laporan operasional berhasil dibuat dan diunduh (${fileName}).`
      );
    } catch {
      setErrorState(DOWNLOAD_ERROR_MESSAGE);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <section id="ekspor-laporan" aria-labelledby="judul-ekspor" className="min-w-0 scroll-mt-24 space-y-4 break-words">
      {/* State Layar 15b: Error Banner yang dapat ditindaklanjuti */}
      {errorState && (
        <Alert
          type="error"
          title="Laporan Gagal Dibuat"
          className="border-red-300 bg-red-50"
        >
          <div className="space-y-2 mt-1">
            <p className="text-sm font-medium text-red-900">{errorState}</p>
            <p className="text-sm text-red-800">Periksa urutan tanggal dan pastikan ada data pada periode tersebut. Jika data melebihi 10.000 baris, gunakan rentang mingguan atau bulanan.</p>
            <button
              type="button"
              onClick={() => setErrorState(null)}
              className="min-h-[44px] text-sm font-semibold text-red-800 underline hover:text-red-950 mt-1 block rounded-lg focus-visible:outline-2 focus-visible:outline-red-800"
            >
              Tutup Pesan Peringatan
            </button>
          </div>
        </Alert>
      )}

      {/* State Berhasil */}
      {successInfo && (
        <Alert type="success" title="Ekspor Selesai">
          <p className="text-sm text-emerald-900">{successInfo}</p>
        </Alert>
      )}

      {/* Form Layar 15: Ekspor Laporan */}
      <Card padding="none" className="min-w-0 p-4 sm:p-6">
        <form onSubmit={handleDownload} className="space-y-4">
          <div>
            <h2 id="judul-ekspor" className="text-lg font-semibold text-gray-900">
              Ekspor Excel
            </h2>
            <p className="mt-1 text-sm text-gray-600">
              Unduh rekap bulanan berisi TPS, foto Valid, tanggal angkut, kru, armada, dan BBM per sopir (WIB).
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 [&>div]:min-w-0">
            {/* 1. Filter Supir */}
            <div>
              <label htmlFor="ekspor-sopir" className="block text-sm font-semibold text-gray-700 mb-1.5">
                Sopir <span className="text-danger">*</span>
              </label>
              <Select
                id="ekspor-sopir"
                value={sopirId}
                onChange={(e) => setSopirId(e.target.value)}
                disabled={isLoading}
                className="min-w-0 text-base"
              >
                <option value="semua">Semua Sopir ({sopirList.length})</option>
                {sopirList.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nama_lengkap}{namaGanda.has(s.nama_lengkap.trim().toLowerCase()) && ` (@${s.username})`}
                  </option>
                ))}
              </Select>
            </div>

            <div>
              <label htmlFor="ekspor-bulan" className="block text-sm font-semibold text-gray-700 mb-1.5">Bulan laporan</label>
              <Input id="ekspor-bulan" type="month" value={bulan} disabled={isLoading} className="min-w-0 text-base"
                onChange={(e) => {
                  setBulan(e.target.value);
                  const range = rentangBulan(e.target.value);
                  if (range) { setFrom(range.from); setTo(range.to); }
                }} />
            </div>

            {/* 2. Tanggal Mulai */}
            <div>
              <label htmlFor="ekspor-dari" className="block text-sm font-semibold text-gray-700 mb-1.5">
                Dari tanggal <span className="text-danger">*</span>
              </label>
              <Input
                id="ekspor-dari"
                type="date"
                value={from}
                onChange={(e) => { setFrom(e.target.value); setBulan(''); }}
                disabled={isLoading}
                className="min-w-0 text-base"
                required
              />
            </div>

            {/* 3. Tanggal Selesai */}
            <div>
              <label htmlFor="ekspor-sampai" className="block text-sm font-semibold text-gray-700 mb-1.5">
                Sampai tanggal <span className="text-danger">*</span>
              </label>
              <Input
                id="ekspor-sampai"
                type="date"
                value={to}
                onChange={(e) => { setTo(e.target.value); setBulan(''); }}
                disabled={isLoading}
                className="min-w-0 text-base"
                required
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap items-start sm:items-center justify-between gap-3">
            <p className="text-xs text-gray-600">Maksimal 10.000 baris per unduhan.</p>
            <Button
              type="submit"
              variant="primary"
              size="md"
              isLoading={isLoading}
              className="w-full sm:w-auto min-w-0 sm:min-w-[200px] min-h-[48px] font-semibold text-base"
            >
              {isLoading ? 'Menyiapkan Excel...' : 'Unduh Laporan (.xlsx)'}
            </Button>
          </div>
        </form>
      </Card>

      <details className="border-t border-primary/20 text-sm text-gray-700">
        <summary className="min-h-[44px] cursor-pointer rounded py-3 font-semibold focus-visible:outline-2 focus-visible:outline-primary">Petunjuk ekspor</summary>
        <p className="pb-3 leading-relaxed">Pilih Semua Sopir untuk ringkasan dan rincian tiap sopir, atau pilih satu sopir. Bulan laporan mengisi tanggal awal dan akhir secara otomatis; tanggal juga dapat diubah sendiri. TPS yang belum memiliki foto Valid ditandai belum terverifikasi, tanpa tanggal angkut atau BBM rekaan.</p>
      </details>
    </section>
  );
}
