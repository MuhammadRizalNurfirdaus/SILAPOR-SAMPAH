'use client';

import { useState, useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import imageCompression from 'browser-image-compression';
import { unggahBuktiAction } from '../../actions';
import { Button } from '@/components/ui/Button';
import { Textarea } from '@/components/ui/Textarea';
import { Alert } from '@/components/ui/Alert';
import { formatWIBShort } from '@/lib/format/date';

interface TpsOption {
  id: string;
  nama: string;
  kecamatan: string;
}

interface JadwalHariIniItem {
  id: string;
  lokasi: string;
  keterangan: string | null;
}

interface UploadedBuktiItem {
  id: string;
  keterangan: string;
  signedUrl: string;
  createdAt: string;
}

export function FormUnggahBukti({
  perjalananId,
  tpsList,
  jadwalHariIni = [],
  uploadedBuktiList = [],
  todayLabel = 'Hari Ini',
  initialLokasi,
}: {
  perjalananId: string;
  tpsList: TpsOption[];
  jadwalHariIni?: JadwalHariIniItem[];
  uploadedBuktiList?: UploadedBuktiItem[];
  todayLabel?: string;
  initialLokasi?: string;
}) {
  const router = useRouter();
  const getBuktiForLokasi = (lokasi: string) =>
    uploadedBuktiList.filter((b) => b.keterangan.includes(`[Lokasi: ${lokasi}]`));
  const isUploaded = (lokasi: string) => getBuktiForLokasi(lokasi).length > 0;

  const defaultScheduledLokasi =
    initialLokasi ||
    jadwalHariIni.find((j) => !isUploaded(j.lokasi))?.lokasi ||
    jadwalHariIni[0]?.lokasi ||
    '';

  const [lokasiNama, setLokasiNama] = useState(defaultScheduledLokasi);
  const [tpsId, setTpsId] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [keterangan, setKeterangan] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isCompressing, setIsCompressing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setErrorMsg(null);

    // Layar 09b: Cek jika file mentah melebihi batas (misal 20 MB sebelum kompresi)
    if (file.size > 20 * 1024 * 1024) {
      setErrorMsg('Ukuran file foto terlalu besar (maksimal 20 MB)');
      return;
    }

    try {
      setIsCompressing(true);
      const options = {
        maxSizeMB: 1.5,
        maxWidthOrHeight: 1920,
        useWebWorker: true,
      };

      const compressedBlob = await imageCompression(file, options);

      // Cek apakah hasil kompresi masih melebihi 5 MB
      if (compressedBlob.size > 5 * 1024 * 1024) {
        setErrorMsg('Ukuran foto melebihi batas maksimal 5 MB. Silakan gunakan foto lain (Layar 09b).');
        return;
      }

      const processed = new File([compressedBlob], file.name, {
        type: compressedBlob.type,
      });

      setSelectedFile(processed);
      setPreviewUrl(URL.createObjectURL(processed));
    } catch (err) {
      console.warn('Gagal kompresi, memakai file asli:', err);
      if (file.size > 5 * 1024 * 1024) {
        setErrorMsg('Ukuran foto melebihi batas maksimal 5 MB (Layar 09b).');
        return;
      }
      setSelectedFile(file);
      setPreviewUrl(URL.createObjectURL(file));
    } finally {
      setIsCompressing(false);
    }
  };

  const activeLokasiNama =
    lokasiNama ||
    (tpsId
      ? (() => {
          const t = tpsList.find((item) => item.id === tpsId);
          return t ? `${t.nama} (${t.kecamatan})` : '';
        })()
      : '');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!activeLokasiNama) {
      setErrorMsg('Silakan pilih lokasi atau TPS pengangkutan terlebih dahulu');
      return;
    }

    if (!selectedFile) {
      setErrorMsg('Silakan ambil atau pilih foto bukti terlebih dahulu');
      return;
    }

    // Layar 09b: Verifikasi ukuran file
    if (selectedFile.size > 5 * 1024 * 1024) {
      setErrorMsg('Ukuran foto melebihi batas maksimal 5 MB (Layar 09b)');
      return;
    }

    setIsLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    const formData = new FormData();
    formData.append('perjalanan_id', perjalananId);
    formData.append('foto', selectedFile);
    formData.append('keterangan', keterangan);
    formData.append('lokasi_nama', activeLokasiNama);
    if (tpsId) formData.append('tps_id', tpsId);
    if (jadwalHariIni.length > 0) formData.append('stay_on_page', '1');

    // Ambil koordinat GPS saat unggah jika tersedia
    if ('geolocation' in navigator) {
      await new Promise<void>((resolve) => {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            formData.append('lat', String(pos.coords.latitude));
            formData.append('lng', String(pos.coords.longitude));
            resolve();
          },
          () => resolve(),
          { timeout: 3000 }
        );
      });
    }

    try {
      const res = await unggahBuktiAction(formData);
      if (res?.error) {
        setErrorMsg(res.error);
        setIsLoading(false);
        return;
      }
      if (res?.success) {
        setSuccessMsg(`Foto bukti untuk "${res.lokasi}" berhasil disimpan.`);
        setSelectedFile(null);
        setPreviewUrl(null);
        setKeterangan('');
        if (fileInputRef.current) fileInputRef.current.value = '';
        setIsLoading(false);

        const nextPending = jadwalHariIni.find(
          (j) => j.lokasi !== activeLokasiNama && !isUploaded(j.lokasi)
        );
        if (nextPending) {
          setLokasiNama(nextPending.lokasi);
        }
        router.refresh();
      }
    } catch (err: unknown) {
      if (err && typeof err === 'object' && 'digest' in err) {
        throw err;
      }
      setErrorMsg('Gagal mengunggah foto bukti');
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Layar 09b: Error banner jika ukuran melebihi batas */}
      {errorMsg && (
        <Alert type="error" title="Gagal Mengunggah Foto">
          {errorMsg}
        </Alert>
      )}
      {successMsg && (
        <Alert type="success" title="Berhasil">
          {successMsg}
        </Alert>
      )}

      {/* Checklist Lokasi Jadwal Hari Ini (jika ada) */}
      {jadwalHariIni.length > 0 ? (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="text-sm font-semibold text-gray-800 flex items-center gap-1">
              Pilih Lokasi Jadwal Hari {todayLabel}
              <span className="text-danger">*</span>
            </label>
            <span className="text-xs text-gray-500">
              {jadwalHariIni.filter((j) => isUploaded(j.lokasi)).length}/{jadwalHariIni.length} selesai
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2">
            {jadwalHariIni.map((j, idx) => {
              const done = isUploaded(j.lokasi);
              const selected = lokasiNama === j.lokasi;
              return (
                <button
                  key={j.id}
                  type="button"
                  onClick={() => {
                    if (lokasiNama !== j.lokasi) {
                      setLokasiNama(j.lokasi);
                      setTpsId('');
                      setSelectedFile(null);
                      setPreviewUrl(null);
                      setKeterangan('');
                      setErrorMsg(null);
                      setSuccessMsg(null);
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }
                  }}
                  disabled={isLoading || isCompressing}
                  className={`w-full text-left px-3.5 py-3 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                    selected
                      ? 'border-primary bg-emerald-50/70 ring-2 ring-primary/20'
                      : done
                      ? 'border-emerald-200 bg-emerald-50/30 hover:border-emerald-300'
                      : 'border-gray-200 bg-white hover:border-gray-300'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-semibold text-gray-900">
                      {idx + 1}. {j.lokasi}
                    </p>
                    {j.keterangan && (
                      <p className="text-[11px] text-amber-700 mt-0.5">Ket: {j.keterangan}</p>
                    )}
                  </div>
                  <span
                    className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                      done
                        ? 'bg-emerald-100 text-emerald-800'
                        : selected
                        ? 'bg-emerald-700 text-white'
                        : 'bg-amber-50 text-amber-800 border border-amber-200'
                    }`}
                  >
                    {done ? 'Sudah Diunggah ✓' : selected ? 'Dipilih' : 'Belum Diunggah'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        /* Fallback Pilih TPS lokasi pengangkutan jika sopir belum punya jadwal harian */
        <div className="space-y-2">
          <label htmlFor="tps_id" className="text-sm font-semibold text-gray-800 flex items-center gap-1">
            Lokasi TPS Pengangkutan
            <span className="text-danger">*</span>
          </label>
          <select
            id="tps_id"
            name="tps_id"
            value={tpsId}
            onChange={(e) => setTpsId(e.target.value)}
            disabled={isLoading || isCompressing}
            className="w-full min-h-[44px] rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-900"
          >
            <option value="">Pilih TPS...</option>
            {tpsList.map((t) => (
              <option key={t.id} value={t.id}>
                {t.nama} ({t.kecamatan})
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Foto Bukti yang Sudah Dikirim untuk Lokasi Terpilih */}
      {lokasiNama && getBuktiForLokasi(lokasiNama).length > 0 && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold text-emerald-900">
              Foto Bukti Terkirim — {lokasiNama}
            </p>
            <span className="text-[11px] font-semibold text-emerald-700">
              {getBuktiForLokasi(lokasiNama).length} foto
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {getBuktiForLokasi(lokasiNama).map((b) => {
              const cleanNote = b.keterangan
                .replace(`[Lokasi: ${lokasiNama}]`, '')
                .trim();
              return (
                <div
                  key={b.id}
                  className="rounded-lg overflow-hidden border border-emerald-200 bg-white"
                >
                  {b.signedUrl ? (
                    <button
                      type="button"
                      onClick={() => setLightboxUrl(b.signedUrl)}
                      className="relative w-full aspect-video bg-gray-100 block group cursor-zoom-in"
                      title="Klik untuk memperbesar foto"
                    >
                      <Image
                        src={b.signedUrl}
                        alt={`Bukti ${lokasiNama}`}
                        fill
                        unoptimized
                        className="object-cover group-hover:scale-105 transition-transform duration-200"
                        sizes="(max-width: 640px) 100vw, 300px"
                      />
                    </button>
                  ) : (
                    <div className="aspect-video bg-gray-100 flex items-center justify-center text-xs text-gray-400">
                      Foto tersimpan
                    </div>
                  )}
                  <div className="p-2.5 text-[11px] text-gray-600 space-y-0.5">
                    <p className="font-medium text-gray-800">
                      Diunggah: {formatWIBShort(b.createdAt)}
                    </p>
                    {cleanNote && <p className="text-gray-600">Catatan: {cleanNote}</p>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Input Foto Kamera */}
      <div className="space-y-2">
        <label className="text-sm font-semibold text-gray-800 flex items-center gap-1">
          Ambil Foto Bukti Pengangkutan
          <span className="text-danger">*</span>
        </label>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={handleFileChange}
          disabled={isLoading || isCompressing}
        />

        {!previewUrl ? (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isLoading || isCompressing}
            className="w-full border-2 border-dashed border-gray-300 rounded-xl p-8 flex flex-col items-center justify-center gap-3 bg-surface hover:border-primary transition-colors text-gray-600"
          >
            <div className="w-16 h-16 rounded-full bg-emerald-50 text-primary flex items-center justify-center">
              <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            </div>
            <div className="text-center">
              <span className="font-bold text-base text-gray-900 block">
                Buka Kamera / Pilih Foto
              </span>
              <span className="text-xs text-gray-500 mt-1 block">
                Format JPG/PNG/WebP, maksimal 5 MB
              </span>
            </div>
          </button>
        ) : (
          <div className="space-y-3">
            <div className="relative w-full aspect-video rounded-xl overflow-hidden border border-gray-200 bg-gray-100">
              <Image
                src={previewUrl}
                alt="Pratinjau foto bukti"
                fill
                className="object-cover"
                sizes="(max-width: 640px) 100vw, 600px"
              />
            </div>
            <div className="flex justify-between items-center text-xs text-gray-500">
              <span>{((selectedFile?.size ?? 0) / 1024 / 1024).toFixed(2)} MB</span>
              <button
                type="button"
                onClick={() => {
                  setSelectedFile(null);
                  setPreviewUrl(null);
                }}
                className="text-danger hover:underline font-semibold min-h-[36px] px-2 flex items-center"
              >
                Ambil Ulang Foto
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Input Keterangan Opsional */}
      <div>
        <Textarea
          label="Catatan / Keterangan (Opsional)"
          id="keterangan"
          name="keterangan"
          rows={2}
          value={keterangan}
          onChange={(e) => setKeterangan(e.target.value)}
          placeholder="Contoh: Pengangkutan sampah TPS Pasar Cilimus selesai"
          maxLength={300}
          helperText="Maksimal 300 karakter"
          disabled={isLoading || isCompressing}
        />
      </div>

      {/* Tombol Aksi */}
      <div className="space-y-3 pt-2">
        <Button
          type="submit"
          variant="primary"
          fullWidth
          size="lg"
          isLoading={isLoading || isCompressing}
          disabled={!activeLokasiNama || !selectedFile || isLoading || isCompressing}
          className="min-h-[56px] text-base font-bold shadow-md"
        >
          {isCompressing
            ? 'Mengompres Foto...'
            : isLoading
            ? 'Mengunggah Foto Bukti...'
            : 'Simpan Foto Bukti'}
        </Button>

        <Link href="/sopir/perjalanan" className="block w-full">
          <Button
            type="button"
            variant="outline"
            fullWidth
            size="md"
            className="min-h-[44px]"
            disabled={isLoading || isCompressing}
          >
            {jadwalHariIni.length > 0 ? 'Kembali ke Perjalanan' : 'Batal'}
          </Button>
        </Link>
      </div>

      {/* Modal Preview Foto Penuh */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <div
            className="relative max-w-3xl w-full max-h-[85vh] flex flex-col items-center gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={lightboxUrl}
              alt="Pratinjau foto bukti penuh"
              className="max-h-[78vh] w-auto rounded-xl object-contain shadow-2xl"
            />
            <button
              type="button"
              onClick={() => setLightboxUrl(null)}
              className="px-4 py-2 rounded-lg bg-white text-gray-900 text-xs font-semibold hover:bg-gray-100"
            >
              Tutup Pratinjau
            </button>
          </div>
        </div>
      )}
    </form>
  );
}
