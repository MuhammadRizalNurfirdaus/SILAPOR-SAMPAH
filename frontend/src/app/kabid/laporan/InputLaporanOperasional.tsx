'use client';

import { useState, useRef, useEffect } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import {
  tambahLaporanOperasionalAction,
  hapusLaporanOperasionalAction,
} from '../actions';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { Card } from '@/components/ui/Card';
import { Alert } from '@/components/ui/Alert';
import { formatWIBShort } from '@/lib/format/date';

export interface ArmadaOption {
  id: string;
  plat_nomor: string;
  jenis: string;
  wilayah: string | null;
}

export interface SopirOption {
  id: string;
  nama_lengkap: string;
}

export interface BuktiSopirOption {
  id: string;
  signed_url: string;
  created_at: string;
  keterangan: string | null;
  sopir_nama: string;
  armada_id: string;
  plat_nomor: string;
  jenis_armada: string;
  status_validasi: string;
  lokasi: string | null;
  kecamatan: string | null;
}

export interface LaporanOperasionalItem {
  id: string;
  tanggal_operasional: string;
  plat_nomor: string;
  jenis_armada: string;
  personil: string;
  lokasi: string;
  biaya_bbm: number;
  signed_foto_url: string | null;
  is_verified_sopir: boolean;
  catatan: string | null;
  pembuat_nama: string;
}

export interface JadwalSopirOption {
  armada_id: string | null;
  plat_nomor: string;
  pengemudi: string;
  pengangkut: string | null;
  lokasi: string;
}

const SEMUA_LOKASI = 'Semua Lokasi';

interface InputLaporanOperasionalProps {
  armadaList: ArmadaOption[];
  sopirList: SopirOption[];
  buktiSopirList: BuktiSopirOption[];
  jadwalList?: JadwalSopirOption[];
  initialLogs: LaporanOperasionalItem[];
}

interface SearchableDropdownProps {
  value: string;
  onChange: (val: string) => void;
  options: string[];
  placeholder: string;
  searchPlaceholder: string;
  emptyText: string;
  disabled?: boolean;
  allowCustom?: boolean;
}

function SearchableDropdown({
  value,
  onChange,
  options,
  placeholder,
  searchPlaceholder,
  emptyText,
  disabled = false,
  allowCustom = false,
}: SearchableDropdownProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const trimmedQuery = query.trim();
  const filtered = trimmedQuery
    ? options.filter((opt) => opt.toLowerCase().includes(trimmedQuery.toLowerCase()))
    : options;

  const exactMatch = options.some(
    (opt) => opt.toLowerCase() === trimmedQuery.toLowerCase()
  );

  const selectValue = (val: string) => {
    onChange(val);
    setQuery('');
    setOpen(false);
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
        className="w-full min-h-[44px] px-3.5 py-2 text-left text-sm bg-white border border-gray-300 rounded-lg flex items-center justify-between gap-2 hover:border-gray-400 focus:outline-none focus:ring-2 focus:ring-primary disabled:bg-gray-100 disabled:cursor-not-allowed"
      >
        <span className={value ? 'text-gray-900 truncate' : 'text-gray-400 truncate'}>
          {value || placeholder}
        </span>
        <svg
          className={`w-4 h-4 text-gray-500 shrink-0 transition-transform ${
            open ? 'rotate-180' : ''
          }`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {open && (
        <div className="absolute z-30 mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-lg overflow-hidden">
          <div className="p-2 border-b border-gray-100 bg-gray-50">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={searchPlaceholder}
              autoFocus
              className="w-full px-3 py-1.5 text-sm bg-white border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          <ul className="max-h-56 overflow-y-auto divide-y divide-gray-50">
            {filtered.map((opt) => (
              <li key={opt}>
                <button
                  type="button"
                  onClick={() => selectValue(opt)}
                  className={`w-full text-left px-3.5 py-2 text-sm hover:bg-emerald-50 hover:text-primary transition-colors flex items-center justify-between ${
                    value === opt ? 'bg-emerald-50 text-primary font-semibold' : 'text-gray-700'
                  }`}
                >
                  <span className="truncate">{opt}</span>
                  {value === opt && <span className="text-xs">✓</span>}
                </button>
              </li>
            ))}

            {filtered.length === 0 && !allowCustom && (
              <li className="px-3.5 py-3 text-xs text-gray-500 text-center">{emptyText}</li>
            )}

            {allowCustom && trimmedQuery && !exactMatch && (
              <li>
                <button
                  type="button"
                  onClick={() => selectValue(trimmedQuery)}
                  className="w-full text-left px-3.5 py-2.5 text-sm text-primary font-medium bg-emerald-50/50 hover:bg-emerald-50"
                >
                  Gunakan lokasi: &ldquo;{trimmedQuery}&rdquo;
                </button>
              </li>
            )}

            {filtered.length === 0 && allowCustom && !trimmedQuery && (
              <li className="px-3.5 py-3 text-xs text-gray-500 text-center">{emptyText}</li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}

function getDefaultWibDateTime(): string {
  const now = new Date();
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);

  const get = (type: string) => parts.find((p) => p.type === type)?.value || '00';
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}`;
}

function formatRupiah(nominal: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(nominal);
}

export function InputLaporanOperasional({
  armadaList,
  sopirList,
  buktiSopirList,
  jadwalList = [],
  initialLogs,
}: InputLaporanOperasionalProps) {
  const router = useRouter();

  const [tanggalOperasional, setTanggalOperasional] = useState(getDefaultWibDateTime);
  const [armadaId, setArmadaId] = useState(armadaList[0]?.id || '');
  const [personil, setPersonil] = useState('');
  const [lokasi, setLokasi] = useState('');
  const [biayaBbm, setBiayaBbm] = useState('');
  const [selectedBuktiId, setSelectedBuktiId] = useState('');
  const [catatan, setCatatan] = useState('');
  const [riwayatSopirFilter, setRiwayatSopirFilter] = useState('semua');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const selectedBukti = buktiSopirList.find((b) => b.id === selectedBuktiId) || null;

  const formatBuktiLabel = (b: BuktiSopirOption) => {
    const tag = b.status_validasi === 'valid' ? '[Valid]' : '[Menunggu]';
    return `${tag} ${b.plat_nomor} • ${b.sopir_nama} • ${formatWIBShort(b.created_at)}${
      b.keterangan ? ` — ${b.keterangan}` : ''
    }`;
  };

  const cocokLokasi = (b: BuktiSopirOption, lok: string) => {
    if (!lok) return true;
    const normLok = lok.trim().toLowerCase();
    if (b.lokasi && b.lokasi.trim().toLowerCase() === normLok) return true;
    if (b.keterangan && b.keterangan.toLowerCase().includes(normLok)) return true;
    if (b.kecamatan !== null && lok === `Kecamatan ${b.kecamatan}`) return true;
    return false;
  };

  const sopirKey = personil.trim().toLowerCase();
  const lokasiSopir = personil
    ? Array.from(
        new Set(
          [
            ...buktiSopirList
              .filter((b) => b.sopir_nama.toLowerCase() === sopirKey)
              .map((b) => b.lokasi),
            ...initialLogs
              .filter((l) => l.personil.trim().toLowerCase() === sopirKey)
              .map((l) => l.lokasi),
          ]
            .map((l) => l?.trim())
            .filter((l): l is string => !!l)
        )
      ).sort((a, b) => a.localeCompare(b, 'id'))
    : [];

  const buktiSopir = personil
    ? buktiSopirList.filter((b) => b.sopir_nama.toLowerCase() === sopirKey)
    : [];
  const lokasiOptions = buktiSopir.length > 0 ? [SEMUA_LOKASI, ...lokasiSopir] : lokasiSopir;

  const buktiTersedia = lokasi
    ? buktiSopir
        .filter((b) => lokasi === SEMUA_LOKASI || cocokLokasi(b, lokasi))
        .sort((a, b) => (b.id === selectedBuktiId ? 1 : 0) - (a.id === selectedBuktiId ? 1 : 0))
    : [];

  const buktiOptionLabels = buktiTersedia.map((b) => ({
    id: b.id,
    label: formatBuktiLabel(b),
  }));

  const handleSelectBuktiLabel = (label: string) => {
    const found = buktiOptionLabels.find((item) => item.label === label);
    if (!found) return;
    setSelectedBuktiId(found.id);
    const bukti = buktiTersedia.find((b) => b.id === found.id);
    if (bukti) {
      if (bukti.armada_id && armadaList.some((a) => a.id === bukti.armada_id)) {
        setArmadaId(bukti.armada_id);
      }
      if (bukti.sopir_nama) {
        setPersonil(bukti.sopir_nama);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!armadaId) {
      setErrorMsg('Silakan pilih unit armada pengangkut terlebih dahulu.');
      return;
    }
    if (!personil.trim()) {
      setErrorMsg('Silakan pilih nama sopir pada Personil Bertugas.');
      return;
    }
    if (!biayaBbm || Number(biayaBbm) <= 0) {
      setErrorMsg('Biaya BBM wajib diisi dan tidak boleh 0.');
      return;
    }
    const lokasiLaporan =
      lokasi === SEMUA_LOKASI ? selectedBukti?.lokasi?.trim() || '' : lokasi.trim();
    if (!lokasiLaporan) {
      setErrorMsg(
        lokasi === SEMUA_LOKASI
          ? 'Pilih foto bukti sopir untuk menentukan Lokasi Pengangkutan.'
          : 'Silakan pilih Lokasi Pengangkutan.'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('tanggal_operasional', tanggalOperasional);
      formData.append('armada_id', armadaId);
      formData.append('personil', personil);
      formData.append('lokasi', lokasiLaporan);
      formData.append('biaya_bbm', biayaBbm);
      if (selectedBuktiId) formData.append('bukti_id', selectedBuktiId);
      if (catatan.trim()) formData.append('catatan', catatan.trim());

      const res = await tambahLaporanOperasionalAction(formData);
      if (!res.success) {
        setErrorMsg(res.error || 'Gagal menyimpan laporan operasional.');
        return;
      }

      setSuccessMsg(
        res.message || 'Laporan operasional, biaya BBM & verifikasi foto sopir berhasil disimpan.'
      );
      setPersonil('');
      setLokasi('');
      setBiayaBbm('');
      setSelectedBuktiId('');
      setCatatan('');
      router.refresh();
    } catch {
      setErrorMsg('Terjadi gangguan jaringan saat menyimpan laporan.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setDeletingId(id);
    try {
      const res = await hapusLaporanOperasionalAction(id);
      if (!res.success) {
        setErrorMsg(res.error || 'Gagal menghapus laporan.');
        return;
      }
      setSuccessMsg(res.message || 'Laporan operasional dihapus.');
      router.refresh();
    } finally {
      setDeletingId(null);
    }
  };

  const filteredLogs =
    riwayatSopirFilter === 'semua'
      ? initialLogs
      : initialLogs.filter(
          (item) => item.personil.toLowerCase() === riwayatSopirFilter.toLowerCase()
        );

  const totalBbm = filteredLogs.reduce((sum, item) => sum + (item.biaya_bbm || 0), 0);

  return (
    <div className="space-y-6">
      {errorMsg && (
        <Alert type="error" title="Gagal Menyimpan Laporan">
          <p className="text-sm">{errorMsg}</p>
        </Alert>
      )}
      {successMsg && (
        <Alert type="success" title="Berhasil">
          <p className="text-sm">{successMsg}</p>
        </Alert>
      )}

      {/* Form Input Kabid */}
      <Card className="p-5 sm:p-6 border border-gray-200 shadow-2xs">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="border-b border-gray-100 pb-3">
            <h2 className="text-base font-bold text-gray-900">
              Input Laporan Operasional &amp; Biaya BBM
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Diinput oleh Kepala Bidang Pengelolaan Sampah: foto, lokasi, biaya BBM, personil, dan armada pengangkut.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                Waktu Operasional (WIB) <span className="text-danger">*</span>
              </label>
              <Input
                type="datetime-local"
                value={tanggalOperasional}
                onChange={(e) => setTanggalOperasional(e.target.value)}
                disabled={isSubmitting}
                required
                className="text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                Armada Pengangkut <span className="text-danger">*</span>
              </label>
              <Select
                value={armadaId}
                onChange={(e) => setArmadaId(e.target.value)}
                disabled={isSubmitting || armadaList.length === 0}
                required
                className="text-sm"
              >
                {armadaList.length === 0 ? (
                  <option value="">Belum ada armada aktif</option>
                ) : (
                  armadaList.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.plat_nomor} — {a.jenis}
                    </option>
                  ))
                )}
              </Select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                Biaya BBM (Rp) <span className="text-danger">*</span>
              </label>
              <Input
                type="number"
                min={0}
                step={1000}
                placeholder="Contoh: 250000"
                value={biayaBbm}
                onChange={(e) => setBiayaBbm(e.target.value)}
                disabled={isSubmitting}
                required
                className="text-sm"
              />
              {biayaBbm && !isNaN(Number(biayaBbm)) && (
                <span className="text-[11px] text-emerald-700 font-medium block mt-1">
                  {formatRupiah(Number(biayaBbm))}
                </span>
              )}
            </div>

            <div className="sm:col-span-2 lg:col-span-1">
              <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                Personil Bertugas (Sopir) <span className="text-danger">*</span>
              </label>
              <SearchableDropdown
                value={personil}
                onChange={(val) => {
                  setPersonil(val);
                  setSelectedBuktiId('');
                  setLokasi('');
                }}
                options={sopirList.map((s) => s.nama_lengkap)}
                placeholder="Pilih 1 nama sopir..."
                searchPlaceholder="Cari nama sopir..."
                emptyText="Nama sopir tidak ditemukan."
                disabled={isSubmitting || sopirList.length === 0}
                allowCustom={false}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                Lokasi Pengangkutan <span className="text-danger">*</span>
              </label>
              <SearchableDropdown
                value={lokasi}
                onChange={(val) => {
                  setLokasi(val);
                  if (selectedBukti && val !== SEMUA_LOKASI && !cocokLokasi(selectedBukti, val)) {
                    setSelectedBuktiId('');
                  }
                }}
                options={lokasiOptions}
                placeholder={
                  personil ? 'Pilih lokasi yang pernah diangkut sopir ini...' : 'Pilih nama sopir terlebih dahulu'
                }
                searchPlaceholder="Cari lokasi..."
                emptyText={
                  personil
                    ? 'Sopir ini belum punya riwayat lokasi pengangkutan.'
                    : 'Pilih nama sopir terlebih dahulu.'
                }
                disabled={isSubmitting || !personil}
                allowCustom={false}
              />
              {lokasi === SEMUA_LOKASI && (
                <span className="text-[11px] text-gray-400 block mt-1">
                  Lokasi laporan mengikuti foto bukti yang dipilih.
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-gray-700">
                Verifikasi Foto Bukti Sopir
              </label>
              <SearchableDropdown
                value={selectedBukti ? formatBuktiLabel(selectedBukti) : ''}
                onChange={handleSelectBuktiLabel}
                options={buktiOptionLabels.map((b) => b.label)}
                placeholder={
                  !personil
                    ? 'Pilih nama sopir terlebih dahulu'
                    : !lokasi
                    ? 'Pilih lokasi pengangkutan terlebih dahulu'
                    : buktiTersedia.length > 0
                    ? 'Pilih & verifikasi foto unggahan Sopir...'
                    : 'Belum ada foto bukti untuk lokasi ini'
                }
                searchPlaceholder="Cari plat nomor, nama sopir, atau keterangan..."
                emptyText="Foto bukti sopir tidak ditemukan."
                disabled={isSubmitting || buktiTersedia.length === 0}
                allowCustom={false}
              />
              <span className="text-[11px] text-gray-400 block">
                Foto diambil otomatis dari unggahan Sopir di lapangan untuk diverifikasi Kepala Bidang.
              </span>

              {buktiTersedia.length > 0 && (
                <div className="mt-2 grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-[28rem] overflow-y-auto pr-1">
                  {buktiTersedia.map((b) => {
                    const isPicked = b.id === selectedBuktiId;
                    return (
                      <div
                        key={b.id}
                        className={`rounded-lg border overflow-hidden bg-white transition-all ${
                          isPicked
                            ? 'border-primary ring-2 ring-primary/25'
                            : 'border-gray-200 hover:border-gray-300'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedBuktiId(b.id);
                            if (b.signed_url) setLightboxUrl(b.signed_url);
                          }}
                          className="relative w-full aspect-video bg-gray-100 block cursor-zoom-in"
                          title="Klik untuk pilih & perbesar foto"
                        >
                          {b.signed_url ? (
                            <Image
                              src={b.signed_url}
                              alt={`Bukti ${b.sopir_nama}`}
                              fill
                              unoptimized
                              className="object-cover"
                            />
                          ) : null}
                        </button>
                        <div className="p-1.5 text-[10px] space-y-0.5">
                          <p className="font-semibold text-gray-800 truncate">
                            {b.lokasi || b.plat_nomor}
                          </p>
                          <button
                            type="button"
                            onClick={() => setSelectedBuktiId(b.id)}
                            className={`font-semibold ${
                              isPicked ? 'text-primary' : 'text-gray-500 hover:text-primary'
                            }`}
                          >
                            {isPicked ? '✓ Dipilih' : 'Pilih foto ini'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {selectedBukti && selectedBukti.signed_url && (
                <div className="mt-2 p-2.5 rounded-lg border border-emerald-200 bg-emerald-50/50 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setLightboxUrl(selectedBukti.signed_url)}
                    className="relative w-24 h-16 shrink-0 rounded-md overflow-hidden border border-gray-200 bg-gray-100"
                    title="Perbesar foto"
                  >
                    <Image
                      src={selectedBukti.signed_url}
                      alt="Foto bukti sopir"
                      fill
                      unoptimized
                      className="object-cover"
                    />
                  </button>
                  <div className="min-w-0 flex-1 text-xs space-y-1">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold text-[11px]">
                      ✓ Terverifikasi Kabid
                    </span>
                    <p className="text-gray-700 truncate">
                      {selectedBukti.plat_nomor} • {selectedBukti.sopir_nama}
                    </p>
                    <button
                      type="button"
                      onClick={() => setSelectedBuktiId('')}
                      className="text-[11px] text-danger hover:underline font-medium"
                    >
                      Batalkan pilihan foto
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div>
              <Textarea
                label="Catatan Tambahan (Opsional)"
                rows={2}
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
                placeholder="Keterangan ritasi, kendala lapangan, atau detail pengisian BBM"
                maxLength={500}
                disabled={isSubmitting}
              />
            </div>
          </div>

          <div className="pt-2 border-t border-gray-100 flex justify-end">
            <Button
              type="submit"
              variant="primary"
              size="md"
              isLoading={isSubmitting}
              disabled={isSubmitting || armadaList.length === 0}
              className="w-full sm:w-auto min-w-[220px] min-h-[44px] font-semibold text-sm"
            >
              {isSubmitting ? 'Menyimpan...' : 'Simpan & Verifikasi Laporan'}
            </Button>
          </div>
        </form>
      </Card>

      {/* Daftar Laporan Operasional & BBM */}
      <Card className="p-5 sm:p-6 border border-gray-200 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-100 pb-3">
          <div>
            <h2 className="text-base font-bold text-gray-900">
              Riwayat Input Laporan Operasional ({filteredLogs.length})
            </h2>
            <p className="text-xs text-gray-500">
              Data ini otomatis masuk ke file ekspor Excel Laporan Operasional &amp; BBM.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={riwayatSopirFilter}
              onChange={(e) => setRiwayatSopirFilter(e.target.value)}
              className="text-xs min-w-[180px]"
            >
              <option value="semua">Semua Sopir</option>
              {sopirList.map((s) => (
                <option key={s.id} value={s.nama_lengkap}>
                  {s.nama_lengkap}
                </option>
              ))}
            </Select>
            <div className="text-xs sm:text-sm font-bold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-lg border border-emerald-200">
              Total BBM Tercatat: {formatRupiah(totalBbm)}
            </div>
          </div>
        </div>

        {filteredLogs.length === 0 ? (
          <p className="text-sm text-gray-500 py-6 text-center">
            Belum ada data laporan operasional &amp; BBM untuk filter ini.
          </p>
        ) : (
          <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
            {filteredLogs.map((item) => (
              <div
                key={item.id}
                className="p-3.5 rounded-xl border border-gray-200 bg-gray-50/50 flex flex-col sm:flex-row gap-3 justify-between"
              >
                <div className="flex gap-3 min-w-0">
                  {item.signed_foto_url ? (
                    <button
                      type="button"
                      onClick={() => setLightboxUrl(item.signed_foto_url)}
                      className="relative w-20 h-20 shrink-0 rounded-lg overflow-hidden border border-gray-200 bg-gray-100 hover:opacity-90"
                      title="Perbesar foto"
                    >
                      <Image
                        src={item.signed_foto_url}
                        alt={`Foto ${item.plat_nomor}`}
                        fill
                        unoptimized
                        className="object-cover"
                        sizes="80px"
                      />
                    </button>
                  ) : (
                    <div className="w-20 h-20 shrink-0 rounded-lg border border-dashed border-gray-300 bg-white flex items-center justify-center text-[11px] text-gray-400 text-center px-1">
                      Tanpa Foto
                    </div>
                  )}

                  <div className="space-y-1 min-w-0 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-gray-900 text-sm">{item.plat_nomor}</span>
                      <span className="text-gray-500">({item.jenis_armada})</span>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold">
                        BBM: {formatRupiah(item.biaya_bbm)}
                      </span>
                      {item.is_verified_sopir && (
                        <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 font-semibold">
                          ✓ Foto Sopir Terverifikasi
                        </span>
                      )}
                    </div>
                    <p className="text-gray-700 break-words">
                      <span className="font-semibold">Lokasi:</span> {item.lokasi}
                    </p>
                    <p className="text-gray-700 break-words">
                      <span className="font-semibold">Personil:</span> {item.personil}
                    </p>
                    <p className="text-gray-500">
                      {formatWIBShort(item.tanggal_operasional)} • Diinput oleh {item.pembuat_nama}
                    </p>
                    {item.catatan && (
                      <p className="text-gray-600 italic break-words">&ldquo;{item.catatan}&rdquo;</p>
                    )}
                  </div>
                </div>

                <div className="flex sm:flex-col justify-end shrink-0">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    isLoading={deletingId === item.id}
                    disabled={deletingId === item.id}
                    onClick={() => handleDelete(item.id)}
                    className="text-danger border-red-200 hover:bg-red-50 min-h-[36px]"
                  >
                    Hapus
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Lightbox Foto */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <div
            className="relative max-w-3xl w-full max-h-[85vh] aspect-video bg-black rounded-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <Image src={lightboxUrl} alt="Foto Dokumentasi" fill unoptimized className="object-contain" />
            <button
              type="button"
              onClick={() => setLightboxUrl(null)}
              className="absolute top-3 right-3 bg-white/90 text-gray-900 rounded-full px-3 py-1 text-xs font-bold shadow"
            >
              Tutup
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
