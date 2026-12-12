'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';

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
    <Card padding="none" className="w-full min-w-0 max-w-lg p-4 sm:p-8 text-center space-y-4 sm:space-y-6 shadow-md border-emerald-200">
      {/* Icon Centang Sukses */}
      <div className="w-12 h-12 sm:w-16 sm:h-16 mx-auto rounded-full bg-emerald-100 text-primary flex items-center justify-center">
        <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
        </svg>
      </div>

      <div className="space-y-2">
        <h1 className="text-xl sm:text-2xl font-bold text-gray-900">
          Aduan Berhasil Dikirim!
        </h1>
        <p className="text-sm text-gray-600 leading-relaxed max-w-md mx-auto">
          Terima kasih atas kepedulian Anda terhadap kebersihan lingkungan di Kabupaten Kuningan. Laporan Anda telah masuk ke sistem operasional DLH.
        </p>
      </div>

      {/* Box Nomor Laporan Aduan */}
      <div className="min-w-0 bg-emerald-50/80 border border-emerald-200 rounded-xl p-3 sm:p-5 space-y-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-primary-dark">
          Nomor Laporan Aduan
        </span>
        <div className="text-xl sm:text-3xl font-extrabold font-mono text-primary tracking-normal sm:tracking-wider [overflow-wrap:anywhere] select-all">
          {kode}
        </div>
        <div>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center justify-center gap-1.5 text-sm font-semibold text-primary hover:text-primary-dark transition-colors py-2 px-2 sm:px-3 rounded-md hover:bg-emerald-100 min-h-[44px] focus-visible:outline-2 focus-visible:outline-primary"
          >
            {copied ? (
              <>
                <svg className="w-4 h-4 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                <span>Tersalin ke Clipboard!</span>
              </>
            ) : (
              <>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                </svg>
                <span>Salin Nomor Laporan</span>
              </>
            )}
          </button>
          {copyError && (
            <p role="alert" className="mt-2 text-sm text-danger">
              Nomor laporan gagal disalin. Pilih nomor laporan di atas, lalu salin secara manual.
            </p>
          )}
        </div>
      </div>

      <div className="text-sm text-gray-600 bg-gray-50 p-3 rounded-lg border border-gray-100 text-left space-y-1">
        <p className="font-semibold text-gray-700">Catatan untuk Pelapor:</p>
        <p>
          Simpan nomor laporan aduan di atas untuk mengecek perkembangan penanganan dan respon resmi petugas pengangkut TPS.
        </p>
      </div>

      {/* Navigasi Aksi */}
      <div className="flex flex-col sm:flex-row gap-3 pt-2">
        <Link href={`/cek-status?kode=${kode}`} className="flex-1">
          <Button variant="primary" fullWidth className="min-h-[44px]">
            Cek Status Aduan
          </Button>
        </Link>
        <Link href="/" className="flex-1">
          <Button variant="outline" fullWidth className="min-h-[44px]">
            Kembali ke Beranda
          </Button>
        </Link>
      </div>
    </Card>
  );
}
