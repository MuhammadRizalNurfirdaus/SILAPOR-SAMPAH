'use client';

import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import imageCompression from 'browser-image-compression';
import { Turnstile, type TurnstileInstance } from '@marsidev/react-turnstile';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { aduanSchema } from '@/lib/validation/aduan';

interface FormErrors {
  global?: string;
  nama_pelapor?: string[];
  no_telepon?: string[];
  deskripsi_lokasi?: string[];
  foto?: string;
  pernyataan?: string;
}

const isDevelopment = process.env.NODE_ENV === 'development';
const turnstileSiteKey = (
  process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ||
  (isDevelopment ? '1x00000000000000000000AA' : '')
).trim();

export function FormAduan() {
  const router = useRouter();

  // Form states
  const [namaPelapor, setNamaPelapor] = useState('');
  const [noTelepon, setNoTelepon] = useState('');
  const [teleponTouched, setTeleponTouched] = useState(false);
  const [deskripsiLokasi, setDeskripsiLokasi] = useState('');
  const [fotoFile, setFotoFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState<string>('');
  const [turnstileError, setTurnstileError] = useState<string | null>(null);
  const [honeypot, setHoneypot] = useState('');
  const [pernyataanBenar, setPernyataanBenar] = useState(false);

  // TPS (lokasi)
  interface TpsItem {
    id: string;
    nama: string;
    alamat: string | null;
  }
  const [tpsList, setTpsList] = useState<TpsItem[]>([]);
  const [isLoadingTps, setIsLoadingTps] = useState(true);
  const [tpsError, setTpsError] = useState(false);
  const [tpsLoadAttempt, setTpsLoadAttempt] = useState(0);
  const [selectedTpsId, setSelectedTpsId] = useState('');
  const [tpsSearch, setTpsSearch] = useState('');

  // UI status states
  const [isLoading, setIsLoading] = useState(false);
  const [isCompressing, setIsCompressing] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});
  const [duplicateTps, setDuplicateTps] = useState(false);
  const [triedSubmit, setTriedSubmit] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const errorSummaryRef = useRef<HTMLDivElement>(null);
  const turnstileRef = useRef<TurnstileInstance>(null);

  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      try {
        const res = await fetch('/api/public/tps', {
          cache: 'no-store',
          signal: controller.signal,
        });
        if (!res.ok) throw new Error('gagal');
        const data = (await res.json()) as TpsItem[];
        if (!Array.isArray(data)) throw new Error('Data TPS tidak valid');
        if (!controller.signal.aborted) {
          setTpsList(data);
          setTpsError(false);
        }
      } catch {
        if (!controller.signal.aborted) {
          setTpsList([]);
          setTpsError(true);
        }
      } finally {
        if (!controller.signal.aborted) setIsLoadingTps(false);
      }
    })();
    return () => {
      controller.abort();
    };
  }, [tpsLoadAttempt]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const resetTurnstile = (message: string | null = null) => {
    setTurnstileToken('');
    setTurnstileError(message);
    turnstileRef.current?.reset();
  };

  // Kompresi foto otomatis di klien sebelum kirim
  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    e.target.value = '';
    setFotoFile(null);
    setPreviewUrl(null);
    setErrors((prev) => ({ ...prev, foto: undefined }));

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size === 0) {
      setErrors((prev) => ({ ...prev, foto: 'Pilih foto dalam format JPG, PNG, atau WebP yang valid.' }));
      return;
    }

    // Cek batas kasar awal sebelum kompresi (misal max 15MB file kamera mentah)
    if (file.size > 15 * 1024 * 1024) {
      setErrors((prev) => ({
        ...prev,
        foto: 'Ukuran file foto terlalu besar (maksimal 15 MB sebelum kompresi)',
      }));
      return;
    }

    setIsCompressing(true);
    const sourceUrl = URL.createObjectURL(file);
    try {
      const image = new window.Image();
      image.src = sourceUrl;
      try {
        await image.decode();
        if (!image.naturalWidth || !image.naturalHeight) throw new Error('Gambar kosong');
      } catch {
        throw new Error('File tidak dapat dibaca sebagai foto. Pilih foto JPG, PNG, atau WebP yang valid.');
      }

      const options = {
        maxSizeMB: 1.5,
        maxWidthOrHeight: 1920,
        useWebWorker: false, // worker blob diblokir CSP; kompresi tetap berjalan di main thread
      };

      let compressedBlob: Blob;
      try {
        compressedBlob = await imageCompression(file, options);
      } catch {
        if (file.size > 5 * 1024 * 1024) {
          throw new Error('Foto gagal dikompres. Pilih foto lain dengan ukuran maksimal 5 MB.');
        }
        compressedBlob = file;
      }
      if (compressedBlob.size === 0 || compressedBlob.size > 5 * 1024 * 1024) {
        throw new Error('Ukuran foto setelah kompresi harus maksimal 5 MB. Pilih foto lain.');
      }
      const processedFile = new File([compressedBlob], file.name, {
        type: compressedBlob.type,
      });

      setFotoFile(processedFile);
      setPreviewUrl(URL.createObjectURL(processedFile));
    } catch (err) {
      setErrors((prev) => ({
        ...prev,
        foto: err instanceof Error ? err.message : 'Foto gagal diproses. Silakan pilih foto lain.',
      }));
    } finally {
      URL.revokeObjectURL(sourceUrl);
      setIsCompressing(false);
    }
  };

  const validateTelepon = (input: HTMLInputElement, showError: boolean) => {
    const result = aduanSchema.shape.no_telepon.safeParse(input.value);
    const message = result.error?.issues[0].message;
    input.setCustomValidity(message ?? '');
    if (showError) {
      setErrors((prev) => ({ ...prev, no_telepon: message ? [message] : undefined }));
    }
  };

  const showTeleponError = (e: React.SyntheticEvent<HTMLInputElement>) => {
    setTeleponTouched(true);
    validateTelepon(e.currentTarget, true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading || isCompressing) return;
    setIsLoading(true);
    setErrors({});
    setDuplicateTps(false);
    setTriedSubmit(true);

    // Validasi dasar klien
    if (!fotoFile) {
      setErrors({
        global: 'Data atau ukuran foto tidak valid',
        foto: 'Foto lokasi sampah wajib dilampirkan',
      });
      setIsLoading(false);
      errorSummaryRef.current?.scrollIntoView({ behavior: 'smooth' });
      return;
    }

    if (!pernyataanBenar) {
      setErrors({
        global: 'Pernyataan keabsahan wajib disetujui',
        pernyataan: 'Centang kotak pernyataan bahwa data dan foto yang Anda kirimkan adalah benar.',
      });
      setIsLoading(false);
      errorSummaryRef.current?.scrollIntoView({ behavior: 'smooth' });
      return;
    }

    if (isLoadingTps || tpsError || !selectedTpsId) {
      setErrors({
        global: 'Pilih TPS yang belum diangkut terlebih dahulu.',
      });
      setIsLoading(false);
      errorSummaryRef.current?.scrollIntoView({ behavior: 'smooth' });
      return;
    }

    const captchaToken = turnstileToken || (isDevelopment ? 'XXXX.DUMMY.TOKEN.XXXX' : '');
    if (!captchaToken) {
      setErrors({ global: 'Selesaikan verifikasi keamanan sebelum mengirim aduan.' });
      setIsLoading(false);
      errorSummaryRef.current?.scrollIntoView({ behavior: 'smooth' });
      return;
    }

    const formData = new FormData();
    formData.append('nama_pelapor', namaPelapor);
    formData.append('no_telepon', noTelepon);
    formData.append('deskripsi_lokasi', deskripsiLokasi);
    formData.append('tps_id', selectedTpsId);
    formData.append('foto', fotoFile);
    formData.append('pernyataan_keabsahan', 'true');
    formData.append('cf-turnstile-response', captchaToken);
    if (honeypot) {
      formData.append('website', honeypot);
    }

    try {
      const res = await fetch('/api/aduan', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();

      if (!res.ok) {
        if (data.code === 'TPS_AKTIF') {
          setDuplicateTps(true);
          setErrors({
            global: data.message || 'Masih ada aduan aktif di TPS ini. Silakan cek status penanganannya.',
          });
          errorSummaryRef.current?.scrollIntoView({ behavior: 'smooth' });
          setIsLoading(false);
          return;
        }
        // Layar 04b: Data atau ukuran foto tidak valid
        setErrors({
          global: data.message || 'Data atau ukuran foto tidak valid',
          nama_pelapor: data.fields?.nama_pelapor,
          no_telepon: data.fields?.no_telepon,
          deskripsi_lokasi: data.fields?.deskripsi_lokasi,
          foto: data.foto,
          pernyataan: data.fields?.pernyataan_keabsahan?.[0],
        });
        errorSummaryRef.current?.scrollIntoView({ behavior: 'smooth' });
        setIsLoading(false);
        return;
      }

      // Berhasil -> arahkan ke Layar 05 (Aduan Berhasil)
      if (data.ok && data.kode) {
        router.push(`/aduan/berhasil/${data.kode}`);
      } else {
        router.push('/');
      }
    } catch (err) {
      console.error('Submission error:', err);
      setErrors({
        global: 'Gagal menghubungi server. Periksa koneksi internet Anda.',
      });
      errorSummaryRef.current?.scrollIntoView({ behavior: 'smooth' });
      setIsLoading(false);
      resetTurnstile('Silakan selesaikan verifikasi keamanan kembali sebelum mengirim ulang.');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="min-w-0 space-y-5 sm:space-y-6 [overflow-wrap:anywhere]">
      {/* Layar 04b: Ringkasan pesan error di bagian atas formulir */}
      {errors.global && (
        <div ref={errorSummaryRef} tabIndex={-1} className="outline-none">
          <Alert type="error" title="Pengiriman Gagal">
            <p className="font-semibold">{errors.global}</p>
            <ul className="mt-1 list-disc list-inside text-xs space-y-0.5">
              {errors.nama_pelapor && <li>{errors.nama_pelapor[0]}</li>}
              {errors.no_telepon && <li>{errors.no_telepon[0]}</li>}
              {errors.deskripsi_lokasi && <li>{errors.deskripsi_lokasi[0]}</li>}
              {errors.foto && <li>{errors.foto}</li>}
              {errors.pernyataan && <li>{errors.pernyataan}</li>}
            </ul>
          </Alert>
        </div>
      )}

      {/* Honeypot anti-spam (tersembunyi dari warga) */}
      <div style={{ display: 'none' }} aria-hidden="true">
        <label htmlFor="website">Website (abaikan field ini)</label>
        <input
          id="website"
          name="website"
          type="text"
          value={honeypot}
          onChange={(e) => setHoneypot(e.target.value)}
          tabIndex={-1}
          autoComplete="off"
        />
      </div>

      {/* Field: Nama Pelapor */}
      <div>
        <Input
          label="Nama Pelapor"
          id="nama_pelapor"
          name="nama_pelapor"
          type="text"
          autoComplete="name"
          className="min-w-0 sm:text-base"
          value={namaPelapor}
          onChange={(e) => {
            const val = e.target.value;
            setNamaPelapor(val);
            if (/\d/.test(val)) {
              setErrors((prev) => ({
                ...prev,
                nama_pelapor: ['Nama pelapor hanya boleh berisi huruf tanpa angka.'],
              }));
            } else if (errors.nama_pelapor?.[0] === 'Nama pelapor hanya boleh berisi huruf tanpa angka.') {
              setErrors((prev) => ({ ...prev, nama_pelapor: undefined }));
            }
          }}
          placeholder="Contoh: Ahmad Hidayat"
          requiredIndicator
          required
          minLength={2}
          maxLength={100}
          error={errors.nama_pelapor?.[0]}
          disabled={isLoading}
        />
      </div>

      {/* Field: No. Telepon */}
      <div>
        <Input
          label="Nomor WhatsApp / Telepon"
          id="no_telepon"
          name="no_telepon"
          type="tel"
          className="min-w-0 sm:text-base"
          inputMode="tel"
          autoComplete="tel"
          value={noTelepon}
          onChange={(e) => {
            setNoTelepon(e.currentTarget.value);
            validateTelepon(e.currentTarget, teleponTouched);
          }}
          onBlur={showTeleponError}
          onInvalid={showTeleponError}
          placeholder="Contoh: 081234567890"
          requiredIndicator
          required
          error={errors.no_telepon?.[0]}
          helperText="Format nomor Indonesia (08..., 62..., atau +62...)"
          disabled={isLoading}
        />
      </div>

      {/* Field: Lokasi TPS */}
      <div className="min-w-0 space-y-2">
        <Input
          id="tps_search"
          type="search"
          label="Lokasi TPS"
          requiredIndicator
          placeholder="Cari nama atau alamat TPS..."
          value={tpsSearch}
          onChange={(e) => setTpsSearch(e.target.value)}
          disabled={isLoading || isLoadingTps || tpsError || tpsList.length === 0}
          className="text-base sm:text-base"
        />
        {(() => {
          const q = tpsSearch.trim().toLowerCase();
          const filteredTps = q
            ? tpsList.filter(
                (t) =>
                  t.nama.toLowerCase().includes(q) ||
                  (t.alamat || '').toLowerCase().includes(q) ||
                  t.id === selectedTpsId
              )
            : tpsList;
          return (
            <Select
              aria-label="Pilih Lokasi TPS"
              id="tps_id"
              name="tps_id"
              className="min-w-0 sm:text-base"
              value={selectedTpsId}
              onChange={(e) => setSelectedTpsId(e.target.value)}
              required
              disabled={isLoading || isLoadingTps || tpsError || tpsList.length === 0}
              error={triedSubmit && !selectedTpsId ? 'Pilih TPS' : undefined}
              helperText={
                isLoadingTps
                  ? 'Memuat data TPS...'
                  : tpsError
                  ? 'Data TPS gagal dimuat. Silakan coba muat ulang.'
                  : tpsList.length === 0
                  ? 'Belum ada TPS yang dapat dipilih'
                  : selectedTpsId
                  ? tpsList.find((t) => t.id === selectedTpsId)?.alamat || 'Alamat TPS belum tersedia'
                  : q && filteredTps.length === 0
                  ? 'TPS tidak ditemukan untuk kata kunci tersebut'
                  : 'Pilih TPS yang ingin dilaporkan'
              }
            >
              <option value="">
                {q
                  ? filteredTps.length > 0
                    ? `Pilih TPS (${filteredTps.length} hasil)`
                    : 'TPS tidak ditemukan'
                  : 'Pilih TPS'}
              </option>
              {filteredTps.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nama}
                </option>
              ))}
            </Select>
          );
        })()}
      </div>

      {!isLoadingTps && (tpsError || tpsList.length === 0) && (
        <Alert type={tpsError ? 'error' : 'info'} title={tpsError ? 'Gagal Memuat Data TPS' : 'Data TPS Belum Tersedia'}>
          <p>{tpsError
            ? 'Data TPS gagal dimuat. Periksa koneksi internet Anda, lalu coba lagi.'
            : 'Belum ada TPS yang dapat dipilih. Silakan coba muat ulang data.'}</p>
          <Button
            type="button"
            variant="outline"
            className="mt-2"
            disabled={isLoading}
            onClick={() => {
              setIsLoadingTps(true);
              setSelectedTpsId('');
              setTpsLoadAttempt((attempt) => attempt + 1);
            }}
          >
            Coba Muat Ulang TPS
          </Button>
        </Alert>
      )}

      {/* Pesan khusus jika TPS masih punya aduan aktif */}
      {duplicateTps && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 space-y-3">
          <p className="text-sm font-semibold text-amber-900">
            {errors.global || 'Masih ada aduan aktif di TPS ini. Silakan cek status penanganannya.'}
          </p>
          <button
            type="button"
            onClick={() => router.push('/cek-status')}
            className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700"
          >
            Cek Status Aduan
          </button>
        </div>
      )}

      {/* Field: Deskripsi Lokasi */}
      <div>
        <Textarea
          label="Keterangan Kondisi TPS"
          id="deskripsi_lokasi"
          name="deskripsi_lokasi"
          className="min-w-0 sm:text-base"
          rows={3}
          value={deskripsiLokasi}
          onChange={(e) => setDeskripsiLokasi(e.target.value)}
          placeholder="Contoh: TPS penuh sejak 3 hari, sampah meluber ke jalan, bau menyengat..."
          requiredIndicator
          required
          minLength={10}
          maxLength={500}
          error={errors.deskripsi_lokasi?.[0]}
          helperText="10–500 karakter. Jelaskan kondisi sampah di TPS."
          disabled={isLoading}
        />
      </div>

      {/* Field: Unggah Foto Sampah */}
      <div className="space-y-2">
        <label htmlFor="foto-aduan" className="text-sm font-semibold text-gray-800 flex items-center gap-1">
          Foto Kondisi TPS
          <span className="text-danger">*</span>
        </label>

        <input
          ref={fileInputRef}
          id="foto-aduan"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={handleFileSelect}
          disabled={isLoading || isCompressing}
        />

        {!previewUrl ? (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isLoading || isCompressing}
            className={`
              w-full min-h-[88px] border border-dashed rounded-lg p-4 flex items-center justify-center
              text-gray-600 hover:border-primary hover:text-primary transition-colors bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary
              ${errors.foto ? 'border-danger bg-danger-bg/20' : 'border-gray-300'}
            `}
          >
            <div className="text-center">
              <span className="font-semibold text-base text-gray-900">
                Pilih atau Ambil Foto
              </span>
              <p className="text-xs text-gray-500 mt-0.5">
                Format JPG, PNG, atau WebP (maksimal 5 MB)
              </p>
            </div>
          </button>
        ) : (
          <div className="space-y-3">
            <div className="relative w-full aspect-video sm:aspect-4/3 rounded-xl overflow-hidden border border-gray-200 bg-gray-100">
              <Image
                src={previewUrl}
                alt="Pratinjau foto sampah"
                fill
                className="object-cover"
                sizes="(max-width: 640px) 100vw, 520px"
              />
            </div>
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2 text-xs text-gray-500">
              <span className="min-w-0 [overflow-wrap:anywhere]">{fotoFile?.name} ({( (fotoFile?.size ?? 0) / 1024 / 1024).toFixed(2)} MB)</span>
              <button
                type="button"
                disabled={isLoading || isCompressing}
                onClick={() => {
                  setFotoFile(null);
                  setPreviewUrl(null);
                }}
                className="text-danger hover:underline font-medium min-h-[44px] px-2 flex items-center justify-center self-start rounded focus-visible:outline-2 focus-visible:outline-danger"
              >
                Ganti Foto
              </button>
            </div>
          </div>
        )}

        {errors.foto && (
          <p role="alert" className="text-xs text-danger font-medium mt-1">{errors.foto}</p>
        )}
      </div>

      {/* Cloudflare Turnstile CAPTCHA */}
      <div className="pt-2 space-y-2">
        {turnstileSiteKey ? (
          <div className="flex justify-center min-h-[140px]">
            <Turnstile
              ref={turnstileRef}
              siteKey={turnstileSiteKey}
              options={{
                size: 'compact',
                refreshExpired: 'auto',
                refreshTimeout: 'auto',
                retry: 'auto',
                language: 'id',
              }}
              onSuccess={(token) => {
                setTurnstileToken(token);
                setTurnstileError(null);
              }}
              onExpire={() => {
                setTurnstileToken('');
                setTurnstileError(null);
                turnstileRef.current?.reset();
              }}
              onError={() => {
                setTurnstileToken('');
                setTurnstileError('Verifikasi keamanan gagal. Klik "Ulangi Verifikasi" atau periksa koneksi internet Anda.');
              }}
            />
          </div>
        ) : (
          <p role="alert" className="text-sm text-danger">Verifikasi keamanan belum tersedia. Silakan coba lagi nanti.</p>
        )}
        {turnstileError ? (
          <Alert type="warning">
            <p>{turnstileError}</p>
            <Button type="button" variant="outline" className="mt-2" disabled={isLoading} onClick={() => resetTurnstile(null)}>
              Ulangi Verifikasi
            </Button>
          </Alert>
        ) : !turnstileToken && turnstileSiteKey ? (
          <p role="status" className="text-sm text-gray-600 text-center">Menunggu verifikasi keamanan...</p>
        ) : null}
      </div>

      {/* Pernyataan Keabsahan Laporan */}
      <div className="border-t border-gray-200 pt-4 text-gray-800 space-y-2 text-sm">
        <p className="leading-relaxed text-gray-700">
          Kirim data dan foto sesuai kondisi sebenarnya. Laporan palsu dapat ditolak dan dikenai sanksi sesuai peraturan perundang-undangan.
        </p>

        <label className="flex min-h-[44px] items-start gap-3 py-2 cursor-pointer select-none">
          <input
            type="checkbox"
            name="pernyataan_keabsahan"
            id="pernyataan_keabsahan"
            checked={pernyataanBenar}
            onChange={(e) => {
              setPernyataanBenar(e.target.checked);
              if (errors.pernyataan) {
                setErrors((prev) => ({ ...prev, pernyataan: undefined }));
              }
            }}
            disabled={isLoading || isCompressing}
            className="mt-0.5 h-5 w-5 rounded border-gray-300 text-primary focus:ring-primary cursor-pointer shrink-0"
            required
          />
          <span className="font-semibold text-gray-900 text-sm">
            Saya menyatakan data dan foto yang saya kirim benar.
          </span>
        </label>

        {errors.pernyataan && (
          <p className="text-xs text-danger font-medium">{errors.pernyataan}</p>
        )}

        <p className="text-sm text-gray-600">
          Nama dan nomor telepon Anda tidak dipublikasikan, hanya digunakan untuk verifikasi dan tindak lanjut aduan.
        </p>
      </div>

      {/* Tombol Aksi Submit */}
      <div className="pt-2">
        <Button
          type="submit"
          fullWidth
          size="lg"
          isLoading={isLoading || isCompressing}
          disabled={isLoadingTps || tpsError || tpsList.length === 0 || (!isDevelopment && !turnstileToken)}
          className="min-h-[48px] text-base"
        >
          {isCompressing
            ? 'Mengompres Foto...'
            : isLoading
            ? 'Mengirim Aduan...'
            : 'Kirim Aduan'}
        </Button>
      </div>
    </form>
  );
}
