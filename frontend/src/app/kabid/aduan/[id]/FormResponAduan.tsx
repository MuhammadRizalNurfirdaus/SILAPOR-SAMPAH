'use client';

import { useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Textarea } from '@/components/ui/Textarea';
import { Select } from '@/components/ui/Select';
import { Alert } from '@/components/ui/Alert';
import { kirimResponAduanAction } from '@/app/kabid/actions';
import { formatWIB } from '@/lib/format/date';

export interface VerifiedBuktiPreview {
  id: string;
  foto_path: string;
  signed_url: string;
  lokasi_nama: string | null;
  created_at: string;
}

interface FormResponAduanProps {
  aduanId: string;
  currentStatus: 'baru' | 'diproses' | 'selesai' | 'ditolak';
  verifiedBukti?: VerifiedBuktiPreview | null;
}

const NETWORK_ERROR_MESSAGE = 'Status pengiriman respons belum dapat dipastikan. Periksa koneksi internet dan riwayat respons sebelum mencoba lagi.';

export function FormResponAduan({
  aduanId,
  currentStatus,
  verifiedBukti = null,
}: FormResponAduanProps) {
  const router = useRouter();

  const defaultNextStatus: 'diproses' | 'selesai' | 'ditolak' =
    currentStatus === 'baru' ? 'diproses' : currentStatus;

  const [statusBaru, setStatusBaru] = useState<'diproses' | 'selesai' | 'ditolak'>(
    defaultNextStatus
  );
  const [catatan, setCatatan] = useState('');
  const [tampilKePublik, setTampilKePublik] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (catatan.trim().length < 3) {
      setError('Catatan tindak lanjut minimal 3 karakter.');
      return;
    }

    setIsLoading(true);
    try {
      const submittedCatatan = catatan.trim();
      const res = await kirimResponAduanAction({
        aduan_id: aduanId,
        status_baru: statusBaru,
        catatan: submittedCatatan,
        tampil_ke_publik: tampilKePublik,
        bukti_id: statusBaru === 'selesai' && verifiedBukti ? verifiedBukti.id : null,
      });

      if (!res.success) {
        setError(/failed to fetch|fetch failed|networkerror|load failed/i.test(res.error || '')
          ? NETWORK_ERROR_MESSAGE : res.error || 'Gagal mengirim respons aduan.');
      } else {
        setSuccess('Respons berhasil dicatat dan status aduan diperbarui.');
        setCatatan('');
        router.refresh();
      }
    } catch {
      setError(NETWORK_ERROR_MESSAGE);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <Alert type="error" title="Gagal Menyimpan">
          {error}
        </Alert>
      )}

      {success && (
        <Alert type="success" title="Respons Berhasil Disimpan">
          <p className="text-sm text-emerald-800 pt-1">{success}</p>
        </Alert>
      )}

      <div>
        <label htmlFor="status-respon-aduan" className="block text-sm font-semibold text-gray-700 mb-1.5">
          Status aduan <span className="text-danger">*</span>
        </label>
        <Select
          id="status-respon-aduan"
          value={statusBaru}
          onChange={(e) => setStatusBaru(e.target.value as 'diproses' | 'selesai' | 'ditolak')}
          disabled={isLoading}
          className="min-w-0 text-base font-medium"
        >
          <option value="diproses">Diproses</option>
          <option value="selesai">Selesai</option>
          <option value="ditolak">Ditolak</option>
        </Select>
      </div>

      {/* Otomatis tampilkan bukti foto terverifikasi saat memilih Selesai */}
      {statusBaru === 'selesai' && (
        <div className="border-y border-primary/20 py-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-emerald-900">
              Bukti TPS terverifikasi
            </span>
            {verifiedBukti && (
              <span className="text-xs font-medium text-emerald-700">
                Disertakan dalam respons
              </span>
            )}
          </div>
          {verifiedBukti ? (
            <div className="flex flex-col sm:flex-row gap-3 items-start">
              <div className="relative w-full sm:w-44 aspect-video rounded-md overflow-hidden border border-emerald-200 bg-white shrink-0">
                <Image
                  src={verifiedBukti.signed_url}
                  alt="Bukti foto TPS terverifikasi"
                  fill
                  unoptimized
                  className="object-cover"
                  sizes="176px"
                />
              </div>
              <div className="min-w-0 text-sm text-emerald-900 space-y-1 break-words">
                <p className="font-medium">
                  {verifiedBukti.lokasi_nama || 'TPS Terkait'}
                </p>
                <p className="text-xs text-emerald-700">
                  Diunggah pada {formatWIB(verifiedBukti.created_at)}
                </p>
              </div>
            </div>
          ) : (
            <p className="text-sm text-amber-800">
              Belum ada foto bukti terverifikasi (Valid) untuk TPS ini pada halaman Bukti Pengangkutan.
            </p>
          )}
        </div>
      )}

      <div>
        <label htmlFor="catatan-respon-aduan" className="block text-sm font-semibold text-gray-700 mb-1.5">
          Catatan tindak lanjut <span className="text-danger">*</span>
        </label>
        <Textarea
          id="catatan-respon-aduan"
          rows={3}
          value={catatan}
          onChange={(e) => setCatatan(e.target.value)}
          placeholder="Tuliskan keterangan tindakan, estimasi waktu penjemputan, atau alasan penolakan..."
          disabled={isLoading}
          className="text-base"
          maxLength={1000}
          required
        />
        <div className="flex justify-between items-center text-xs text-gray-600 mt-1">
          <span>Minimal 3 karakter</span>
          <span>{catatan.length}/1000</span>
        </div>
      </div>

      {/* Opsi tampil ke publik */}
      <div className="flex items-start gap-3">
        <input
          type="checkbox"
          id="tampil_ke_publik"
          checked={tampilKePublik}
          onChange={(e) => setTampilKePublik(e.target.checked)}
          disabled={isLoading}
          className="mt-0.5 h-5 w-5 shrink-0 rounded border-gray-300 text-primary focus:ring-primary"
        />
        <label htmlFor="tampil_ke_publik" className="min-h-[44px] min-w-0 text-sm text-gray-700 select-none cursor-pointer">
          <strong className="block font-semibold text-gray-900">
            Tampilkan kepada warga
          </strong>
          <span className="text-gray-500 text-xs">
            Warga dapat membaca catatan dan melihat foto respons melalui cek status aduan.
          </span>
        </label>
      </div>

      <div className="pt-2">
        <Button
          type="submit"
          variant="primary"
          isLoading={isLoading}
          className="w-full min-h-[48px] text-base font-semibold"
        >
          Kirim Respons
        </Button>
      </div>
    </form>
  );
}
