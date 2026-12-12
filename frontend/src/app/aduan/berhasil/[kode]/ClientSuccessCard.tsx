'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Card } from '@/components/ui/Card';

interface ClientSuccessCardProps {
  kode: string;
}

export function ClientSuccessCard({ kode }: ClientSuccessCardProps) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);

  const handleCopy = async () => {
    setCopied(false);
    setCopyError(false);
    try {
      await navigator.clipboard.writeText(kode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopyError(true);
    }
  };

  return (
    <Card padding="none" className="w-full min-w-0 max-w-lg p-4 sm:p-6 space-y-5">
      <div className="space-y-2">
        <h1 className="text-2xl font-bold text-primary-dark tracking-tight">
          Aduan Berhasil Dikirim
        </h1>
        <p className="text-base text-gray-700 leading-relaxed">
          Simpan nomor laporan untuk melihat perkembangan penanganan aduan.
        </p>
      </div>

      {/* Box Nomor Laporan Aduan */}
      <div className="min-w-0 border-y border-gray-200 py-4 space-y-2">
        <p className="text-sm text-gray-600">
          Nomor Laporan Aduan
        </p>
        <p className="text-xl sm:text-2xl font-bold font-mono text-gray-900 [overflow-wrap:anywhere] select-all">
          {kode}
        </p>
        <div>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center justify-center gap-1.5 text-sm font-semibold text-primary hover:text-primary-dark transition-colors py-2 px-2 sm:px-3 rounded-md hover:bg-emerald-100 min-h-[44px] focus-visible:outline-2 focus-visible:outline-primary"
          >
            <span aria-live="polite">{copied ? 'Nomor Laporan Tersalin' : 'Salin Nomor Laporan'}</span>
          </button>
          {copyError && (
            <p role="alert" className="mt-2 text-sm text-danger">
              Nomor laporan gagal disalin. Pilih nomor laporan di atas, lalu salin secara manual.
            </p>
          )}
        </div>
      </div>

      {/* Navigasi Aksi */}
      <div className="flex flex-col sm:flex-row gap-3 pt-2">
        <Link href={`/cek-status?kode=${kode}`} className="flex min-h-[48px] flex-1 items-center justify-center rounded-lg bg-primary px-4 py-3 text-center text-base font-bold text-white hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
          Cek Status Aduan
        </Link>
        <Link href="/" className="flex min-h-[48px] flex-1 items-center justify-center rounded-lg border border-gray-300 px-4 py-3 text-center text-base font-semibold text-primary-dark hover:bg-primary-light focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
          Kembali ke Beranda
        </Link>
      </div>
    </Card>
  );
}
