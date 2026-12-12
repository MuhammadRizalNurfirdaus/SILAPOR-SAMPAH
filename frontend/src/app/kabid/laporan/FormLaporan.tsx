'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';
import { Alert } from '@/components/ui/Alert';

interface SopirOption {
  id: string;
  nama_lengkap: string;
}

interface FormLaporanProps {
  sopirList?: SopirOption[];
}

const DOWNLOAD_ERROR_MESSAGE = 'Laporan gagal diunduh. Periksa koneksi internet Anda, lalu coba lagi.';

export function FormLaporan({ sopirList = [] }: FormLaporanProps) {
  // Hitung default tanggal (30 hari terakhir sampai hari ini dalam WIB)
  const today = new Date();
  const past30 = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);

  const formatIsoDate = (d: Date) =>
    new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(d);

  const [sopirId, setSopirId] = useState<string>('semua');
  const [from, setFrom] = useState(formatIsoDate(past30));
  const [to, setTo] = useState(formatIsoDate(today));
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
      const url = `/api/laporan?jenis=semua&from=${encodeURIComponent(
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
    <div className="min-w-0 space-y-6 break-words">
      {/* State Layar 15b: Error Banner yang dapat ditindaklanjuti */}
      {errorState && (
        <Alert
          type="error"
          title="Laporan Gagal Dibuat (Layar 15b)"
          className="border-red-300 bg-red-50"
        >
          <div className="space-y-2 mt-1">
            <p className="text-sm font-medium text-red-900">{errorState}</p>
            <div className="text-xs text-red-700 bg-red-100/60 p-2.5 rounded-lg border border-red-200">
              <strong className="block font-semibold mb-1">Saran Perbaikan:</strong>
              <ul className="list-disc list-inside space-y-0.5">
                <li>Pastikan tanggal awal tidak melebihi tanggal akhir.</li>
                <li>Pilih rentang tanggal yang memiliki data aktivitas operasional/aduan.</li>
                <li>Jika data terlalu banyak (&gt;10.000 baris), perpendek rentang tanggal menjadi mingguan atau bulanan.</li>
              </ul>
            </div>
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
      <Card padding="none" className="min-w-0 p-4 sm:p-6 border border-gray-200 shadow-2xs">
        <form onSubmit={handleDownload} className="space-y-5">
          <div className="border-b border-gray-100 pb-3">
            <h2 className="text-base font-bold text-gray-900">
              Ekspor Laporan Lengkap (.xlsx)
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Seluruh data (Operasional &amp; BBM dengan foto, Aduan Masyarakat, Perjalanan &amp; Bukti, serta Jadwal Armada 2026) langsung disatukan dalam satu file Excel.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 [&>div]:min-w-0">
            {/* 1. Filter Supir */}
            <div className="sm:col-span-2 lg:col-span-1">
              <label htmlFor="ekspor-sopir" className="block text-sm font-semibold text-gray-700 mb-1.5">
                Supir / Pengemudi <span className="text-danger">*</span>
              </label>
              <Select
                id="ekspor-sopir"
                value={sopirId}
                onChange={(e) => setSopirId(e.target.value)}
                disabled={isLoading}
                className="min-w-0 text-base sm:text-sm"
              >
                <option value="semua">Semua Supir ({sopirList.length})</option>
                {sopirList.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nama_lengkap}
                  </option>
                ))}
              </Select>
              <span className="text-[11px] text-gray-400 block mt-1">
                {sopirId === 'semua'
                  ? 'Semua supir aktif disatukan'
                  : 'Filter operasional & perjalanan supir terpilih'}
              </span>
            </div>

            {/* 2. Tanggal Mulai */}
            <div>
              <label htmlFor="ekspor-dari" className="block text-sm font-semibold text-gray-700 mb-1.5">
                Tanggal Mulai (Dari) <span className="text-danger">*</span>
              </label>
              <Input
                id="ekspor-dari"
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                disabled={isLoading}
                className="min-w-0 text-base sm:text-sm"
                required
              />
              <span className="text-[11px] text-gray-400 block mt-1">
                Waktu awal 00:00:00 WIB
              </span>
            </div>

            {/* 3. Tanggal Selesai */}
            <div>
              <label htmlFor="ekspor-sampai" className="block text-sm font-semibold text-gray-700 mb-1.5">
                Tanggal Selesai (Sampai) <span className="text-danger">*</span>
              </label>
              <Input
                id="ekspor-sampai"
                type="date"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                disabled={isLoading}
                className="min-w-0 text-base sm:text-sm"
                required
              />
              <span className="text-[11px] text-gray-400 block mt-1">
                Waktu akhir 23:59:59 WIB
              </span>
            </div>
          </div>

          <div className="pt-3 border-t border-gray-100 flex flex-col sm:flex-row sm:flex-wrap items-start sm:items-center justify-between gap-3">
            <span className="text-xs text-gray-500">
              Maksimal 10.000 baris data per unduhan file Excel.
            </span>

            <Button
              type="submit"
              variant="primary"
              size="md"
              isLoading={isLoading}
              className="w-full sm:w-auto min-w-0 sm:min-w-[200px] min-h-[46px] font-semibold text-sm shadow-xs"
            >
              {isLoading ? 'Menyiapkan Excel...' : 'Unduh Laporan (.xlsx)'}
            </Button>
          </div>
        </form>
      </Card>

      {/* Panduan & Struktur Kolom Laporan */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs text-gray-600">
        <Card padding="none" className="min-w-0 p-4 sm:p-6 border border-gray-200">
          <div className="font-semibold text-gray-900 mb-1 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-amber-600" />
            Sheet 1: Operasional &amp; BBM
          </div>
          <p className="text-gray-500 mb-2 text-[11px]">
            Laporan operasional &amp; BBM yang diinput Kepala Bidang:
          </p>
          <ul className="list-disc list-inside space-y-0.5 text-gray-700 font-mono text-[11px]">
            <li>Waktu Operasional (WIB)</li>
            <li>Armada Pengangkut (Plat &amp; Jenis)</li>
            <li>Personil Bertugas</li>
            <li>Lokasi Pengangkutan</li>
            <li>Biaya BBM (Rp) + Total</li>
            <li>Tautan Foto Dokumentasi</li>
          </ul>
        </Card>

        <Card padding="none" className="min-w-0 p-4 sm:p-6 border border-gray-200">
          <div className="font-semibold text-gray-900 mb-1 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-600" />
            Sheet 2: Aduan Masyarakat
          </div>
          <p className="text-gray-500 mb-2 text-[11px]">
            Memuat data seluruh aduan masyarakat dalam rentang tanggal terpilih:
          </p>
          <ul className="list-disc list-inside space-y-0.5 text-gray-700 font-mono text-[11px]">
            <li>Nomor Laporan Aduan</li>
            <li>Tanggal &amp; Waktu (WIB)</li>
            <li>Nama Pelapor &amp; Telepon</li>
            <li>Deskripsi Lokasi Sampah</li>
            <li>Status (BARU / DIPROSES / SELESAI / DITOLAK)</li>
            <li>Petugas Penanggung Jawab</li>
          </ul>
        </Card>

        <Card padding="none" className="min-w-0 p-4 sm:p-6 border border-gray-200">
          <div className="font-semibold text-gray-900 mb-1 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-blue-600" />
            Sheet 3: Perjalanan &amp; Bukti
          </div>
          <p className="text-gray-500 mb-2 text-[11px]">
            Memuat data ritasi pengangkutan sampah oleh armada DLH:
          </p>
          <ul className="list-disc list-inside space-y-0.5 text-gray-700 font-mono text-[11px]">
            <li>Plat Nomor &amp; Jenis Armada</li>
            <li>Nama Sopir / Pengemudi</li>
            <li>Waktu Mulai &amp; Selesai (WIB)</li>
            <li>Status Perjalanan (BERJALAN / SELESAI)</li>
            <li>Jumlah Foto Bukti Diunggah</li>
            <li>Ringkasan Akhir Perjalanan</li>
          </ul>
        </Card>
      </div>
    </div>
  );
}
