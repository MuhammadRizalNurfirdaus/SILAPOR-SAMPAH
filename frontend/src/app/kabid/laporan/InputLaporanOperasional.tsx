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
import { SearchableSelect } from '@/components/ui/SearchableSelect';
import { Textarea } from '@/components/ui/Textarea';
import { Card } from '@/components/ui/Card';
import { Alert } from '@/components/ui/Alert';
import { Dialog } from '@/components/ui/Dialog';
import { formatWIBShort } from '@/lib/format/date';
import { cocokTps, pemilikJadwal } from '@/lib/kabid/laporan';

export interface ArmadaOption {
  id: string;
  plat_nomor: string;
  jenis: string;
  wilayah: string | null;
}

export interface SopirOption {
  id: string;
  username: string;
  nama_lengkap: string;
  is_active?: boolean;
}

export interface BuktiSopirOption {
  id: string;
  signed_url: string;
  created_at: string;
  keterangan: string | null;
  sopir_nama: string;
  sopir_id: string;
  armada_id: string;
  plat_nomor: string;
  jenis_armada: string;
  status_validasi: string;
  lokasi: string | null;
  kecamatan: string | null;
  tps_id?: string | null;
  nama_ambigu?: boolean;
  sudah_dilaporkan?: boolean;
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
  sopir_id?: string | null;
  sopir_nama?: string;
  pengangkut?: string | null;
}

export interface JadwalSopirOption {
  profile_id: string | null;
  armada_id: string | null;
  plat_nomor: string;
  pengemudi: string;
  pengangkut: string | null;
  lokasi: string;
  tps_id?: string | null;
  nama_ambigu?: boolean;
  tahun?: number;
}

const SEMUA_LOKASI = 'Semua Lokasi';

interface InputLaporanOperasionalProps {
  initialTanggal?: string;
  armadaList: ArmadaOption[];
  sopirList: SopirOption[];
  buktiSopirList: BuktiSopirOption[];
  jadwalList?: JadwalSopirOption[];
  initialLogs: LaporanOperasionalItem[];
}

interface SearchableDropdownProps {
  id: string;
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
  id,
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
    <div ref={containerRef} className="relative min-w-0">
      <button
        id={id}
        type="button"
        aria-expanded={open}
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
        className="w-full min-w-0 min-h-[44px] px-3.5 py-2 text-left text-base bg-white border border-gray-300 rounded-lg flex items-center justify-between gap-2 hover:border-gray-400 focus:outline-none focus:ring-2 focus:ring-primary disabled:bg-gray-100 disabled:cursor-not-allowed"
      >
        <span className={value ? 'min-w-0 text-gray-900 break-words' : 'min-w-0 text-gray-400 break-words'}>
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
              aria-label={searchPlaceholder}
              className="w-full min-w-0 min-h-[44px] px-3 py-2 text-base bg-white border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          <ul className="max-h-56 overflow-y-auto divide-y divide-gray-50">
            {filtered.map((opt) => (
              <li key={opt}>
                <button
                  type="button"
                  onClick={() => selectValue(opt)}
                  className={`w-full min-h-[44px] text-left px-3.5 py-2 text-sm hover:bg-emerald-50 hover:text-primary transition-colors flex items-center justify-between gap-2 ${
                    value === opt ? 'bg-emerald-50 text-primary font-semibold' : 'text-gray-700'
                  }`}
                >
                  <span className="min-w-0 break-words">{opt}</span>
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
                  className="w-full min-h-[44px] break-words text-left px-3.5 py-2.5 text-sm text-primary font-medium bg-emerald-50/50 hover:bg-emerald-50"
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
  initialTanggal,
  armadaList,
  sopirList,
  buktiSopirList,
  jadwalList = [],
  initialLogs,
}: InputLaporanOperasionalProps) {
  const router = useRouter();

  const [tanggalOperasional, setTanggalOperasional] = useState(() => initialTanggal ? `${initialTanggal}T08:00` : getDefaultWibDateTime());
  const [armadaId, setArmadaId] = useState('');
  const [sopirId, setSopirId] = useState('');
  const personil = sopirList.find((s) => s.id === sopirId)?.nama_lengkap || '';
  const [lokasi, setLokasi] = useState('');
  const [biayaBbm, setBiayaBbm] = useState('');
  const [selectedBuktiId, setSelectedBuktiId] = useState('');
  const [catatan, setCatatan] = useState('');
  const [riwayatSopirFilter, setRiwayatSopirFilter] = useState('semua');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deletingLog, setDeletingLog] = useState<LaporanOperasionalItem | null>(null);
  const [deleteErrorMsg, setDeleteErrorMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const submittingRef = useRef(false);
  const submissionRef = useRef<{
    signature: string;
    items: { id: string; lokasi: string; biaya_bbm: string; bukti_id?: string }[];
  } | null>(null);
  const lightboxRef = useRef<HTMLDialogElement>(null);
  const backdropClickRef = useRef(false);

  useEffect(() => {
    const dialog = lightboxRef.current;
    if (!lightboxUrl || !dialog) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    dialog.showModal();
    dialog.querySelector('button')?.focus();
    document.body.style.overflow = 'hidden';
    return () => {
      dialog.close();
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, [lightboxUrl]);

  const hariWib = tanggalOperasional.slice(0, 10);
  const buktiHari = (id: string) => buktiSopirList.filter(b => {
    const time = new Date(b.created_at).getTime();
    return b.sopir_id === id && b.status_validasi === 'valid' && !b.sudah_dilaporkan
      && time >= new Date(`${hariWib}T00:00:00+07:00`).getTime()
      && time <= new Date(`${hariWib}T23:59:59.999+07:00`).getTime();
  });
  const jadwalUntuk = (id: string) => jadwalList.filter((j) =>
    pemilikJadwal(j, sopirList) === id && (!j.tahun || j.tahun === Number(hariWib.slice(0, 4)))
  );
  const armadaUntuk = (id: string) => armadaList.filter(a => jadwalUntuk(id).some(j =>
    j.armada_id ? j.armada_id === a.id : j.plat_nomor.trim().toUpperCase() === a.plat_nomor.trim().toUpperCase()
  ) || buktiHari(id).some(b => b.armada_id === a.id));
  const armadaTersedia = armadaUntuk(sopirId);
  const jadwalSopir = jadwalUntuk(sopirId).filter(j => j.armada_id ? j.armada_id === armadaId
    : j.plat_nomor === armadaList.find(a => a.id === armadaId)?.plat_nomor);
  const buktiSopir = buktiHari(sopirId).filter(b => b.armada_id === armadaId);
  const konteksTps = [...buktiSopir, ...jadwalSopir];
  const labelTps = (item: { lokasi: string | null; tps_id?: string | null }) => {
    const ids = new Set(konteksTps.filter(t => t.lokasi === item.lokasi).map(t => t.tps_id).filter(Boolean));
    return ids.size > 1 && item.tps_id ? `${item.lokasi} [${item.tps_id}]` : item.lokasi || '';
  };
  const tpsTerpilih = konteksTps.find(item => labelTps(item) === lokasi) || { lokasi };
  const kru = [...new Set(jadwalSopir.filter(j => lokasi === SEMUA_LOKASI || cocokTps(j, tpsTerpilih))
    .map(j => j.pengangkut).filter(Boolean))].join(', ');

  const lokasiSopir = personil
    ? Array.from(
        new Set(
          [
             ...konteksTps.map(labelTps),
          ]
            .map((l) => l?.trim())
            .filter((l): l is string => !!l)
        )
      ).sort((a, b) => a.localeCompare(b, 'id'))
    : [];

  const lokasiOptions = lokasiSopir.length > 0 ? [SEMUA_LOKASI, ...lokasiSopir] : lokasiSopir;

  const buktiTersedia = personil
    ? !lokasi || lokasi === SEMUA_LOKASI
      ? buktiSopir
      : buktiSopir.filter((b) => cocokTps(b, tpsTerpilih))
    : [];

  const handleSelectPersonil = (id: string) => {
    setSopirId(id);
    setSelectedBuktiId('');

    const jSopir = jadwalUntuk(id);
    const armada = armadaUntuk(id);
    setArmadaId(armada[0]?.id || '');
    setLokasi(armada.length > 0 && (buktiHari(id).length || jSopir.length) ? SEMUA_LOKASI : '');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!armadaId) {
      setErrorMsg('Silakan pilih unit armada pengangkut terlebih dahulu.');
      return;
    }
    if (!personil.trim()) {
      setErrorMsg('Silakan pilih Sopir Bertugas.');
      return;
    }
    if (!buktiTersedia.length) {
      setErrorMsg('Pilih bukti terverifikasi Valid yang belum dilaporkan untuk sopir, armada, tanggal, dan TPS ini.');
      return;
    }
    if (!biayaBbm || Number(biayaBbm) <= 0) {
      setErrorMsg('Biaya BBM wajib diisi dan tidak boleh 0.');
      return;
    }
    const lokasiLaporan =
      lokasi === SEMUA_LOKASI
        ? Array.from(
            new Set(buktiTersedia.map((b) => b.lokasi).filter((l): l is string => Boolean(l)))
          ).join(', ') || lokasiSopir.join(', ')
        : tpsTerpilih.lokasi?.trim() || '';
    if (!lokasiLaporan) {
      setErrorMsg('Silakan pilih Lokasi Pengangkutan.');
      return;
    }

    const buktiPilihan = buktiTersedia.find((b) => b.id === selectedBuktiId) || buktiTersedia[0];
    const itemsToSave =
      lokasi === SEMUA_LOKASI && buktiTersedia.length > 0
        ? buktiTersedia.map((b, idx) => ({
            lokasi: b.lokasi || lokasiLaporan,
            bukti_id: b.id,
            biaya_bbm: idx === 0 ? biayaBbm : '0',
          }))
        : [
            {
              lokasi: buktiPilihan?.lokasi || lokasiLaporan,
              bukti_id: buktiPilihan?.id,
              biaya_bbm: biayaBbm,
            },
          ];
    const sharedFields = {
      tanggal_operasional: tanggalOperasional,
      armada_id: armadaId,
      sopir_id: sopirId,
      personil,
      catatan: catatan.trim(),
    };
    const signature = JSON.stringify({ sopirId, ...sharedFields, items: itemsToSave });

    submittingRef.current = true;
    setIsSubmitting(true);
    try {
      if (submissionRef.current?.signature !== signature) {
        submissionRef.current = {
          signature,
          items: itemsToSave.map((item) => ({ ...item, id: crypto.randomUUID() })),
        };
      }
      const formData = new FormData();
      for (const [key, value] of Object.entries(sharedFields)) formData.append(key, value);
      formData.append('items', JSON.stringify(submissionRef.current.items));

      const res = await tambahLaporanOperasionalAction(formData);
      if (!res.success) {
        setErrorMsg(res.error || 'Gagal menyimpan laporan operasional.');
        return;
      }

      setSuccessMsg(res.message || 'Laporan operasional berhasil disimpan.');
      submissionRef.current = null;
      setSopirId('');
      setLokasi('');
      setBiayaBbm('');
      setSelectedBuktiId('');
      setCatatan('');
      router.refresh();
    } catch {
      setErrorMsg('Terjadi gangguan jaringan saat menyimpan laporan. Aman untuk mencoba lagi dengan data yang sama.');
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setDeleteErrorMsg(null);
    setDeletingId(id);
    try {
      const res = await hapusLaporanOperasionalAction(id);
      if (!res.success) {
        setDeleteErrorMsg(res.error || 'Gagal menghapus laporan.');
        return;
      }
      setSuccessMsg(res.message || 'Laporan operasional dihapus.');
      setDeletingLog(null);
      router.refresh();
    } catch {
      setDeleteErrorMsg('Terjadi gangguan jaringan saat menghapus laporan.');
    } finally {
      setDeletingId(null);
    }
  };

  const filteredLogs =
    riwayatSopirFilter === 'semua'
      ? initialLogs
      : initialLogs.filter(item => item.sopir_id === riwayatSopirFilter);

  const totalBbm = filteredLogs.reduce((sum, item) => sum + (item.biaya_bbm || 0), 0);

  return (
    <div className="min-w-0 space-y-5 break-words">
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
      <Card padding="none" className="min-w-0 overflow-visible p-4 sm:p-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">
              Catat pengangkutan dan BBM
            </h2>
            <p className="mt-1 text-sm text-gray-600">
              Pilih sopir, periksa bukti pengangkutan, lalu isi biaya BBM.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 [&>div]:min-w-0">
            <div>
              <label htmlFor="operasional-waktu" className="block text-sm font-semibold text-gray-700 mb-1.5">
                Waktu Operasional (WIB) <span className="text-danger">*</span>
              </label>
              <Input
                id="operasional-waktu"
                type="datetime-local"
                value={tanggalOperasional}
                onChange={(e) => {
                  const value = e.target.value;
                  setTanggalOperasional(value); setSelectedBuktiId(''); setLokasi(SEMUA_LOKASI);
                  if (initialTanggal && value.slice(0, 10) !== initialTanggal && /^\d{4}-\d{2}-\d{2}/.test(value)) {
                    router.replace(`/kabid/laporan?tanggal=${value.slice(0, 10)}`, { scroll: false });
                  }
                }}
                disabled={isSubmitting}
                required
                className="min-w-0 text-base"
              />
            </div>

            <div>
              <label htmlFor="operasional-armada" className="block text-sm font-semibold text-gray-700 mb-1.5">
                Armada Pengangkut <span className="text-danger">*</span>
              </label>
              <Select
                id="operasional-armada"
                value={armadaId}
                onChange={(e) => { setArmadaId(e.target.value); setSelectedBuktiId(''); setLokasi(SEMUA_LOKASI); }}
                disabled={isSubmitting || armadaTersedia.length === 0}
                required
                className="min-w-0 text-base"
              >
                <option value="">{armadaTersedia.length ? 'Pilih armada penugasan' : 'Pilih sopir dengan penugasan'}</option>
                {armadaTersedia.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.plat_nomor} — {a.jenis}
                  </option>
                ))}
              </Select>
            </div>

            <div>
              <label htmlFor="operasional-bbm" className="block text-sm font-semibold text-gray-700 mb-1.5">
                Biaya BBM (Rp) <span className="text-danger">*</span>
              </label>
              <Input
                id="operasional-bbm"
                type="number"
                min={0}
                step={1000}
                placeholder="Contoh: 250000"
                value={biayaBbm}
                onChange={(e) => setBiayaBbm(e.target.value)}
                disabled={isSubmitting}
                required
                className="min-w-0 text-base"
              />
              <p className="mt-1 text-sm text-gray-600">Personel / kru: {kru || 'Belum tercatat pada penugasan'}</p>
              {biayaBbm && !isNaN(Number(biayaBbm)) && (
                <span className="text-xs text-emerald-700 font-medium block mt-1">
                  {formatRupiah(Number(biayaBbm))}
                </span>
              )}
            </div>

            <div className="sm:col-span-2 lg:col-span-1">
              <label htmlFor="operasional-personil" className="block text-sm font-semibold text-gray-700 mb-1.5">
                Sopir Bertugas <span className="text-danger">*</span>
              </label>
              <SearchableSelect
                id="operasional-personil"
                value={sopirId}
                onChange={handleSelectPersonil}
                options={sopirList.filter(s => s.is_active !== false).map((s) => ({ value: s.id, label: `${s.nama_lengkap} (@${s.username})` }))}
                placeholder="Pilih 1 nama sopir..."
                searchPlaceholder="Cari nama sopir..."
                emptyText="Nama sopir tidak ditemukan."
                disabled={isSubmitting || sopirList.length === 0}
                allowCustom={false}
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="operasional-lokasi" className="block text-sm font-semibold text-gray-700 mb-1.5">
                Lokasi Pengangkutan <span className="text-danger">*</span>
              </label>
              <SearchableDropdown
                id="operasional-lokasi"
                value={lokasi}
                onChange={(val) => {
                  setLokasi(val);
                  const picked = buktiTersedia.find((b) => b.id === selectedBuktiId);
                    if (picked && val !== SEMUA_LOKASI && labelTps(picked) !== val) {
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
                <span className="text-xs text-gray-600 block mt-1">
                  Semua bukti Valid pada hari dan armada terpilih disertakan. Biaya BBM dicatat sekali.
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-gray-700">
                  Foto Bukti Pengangkutan ({buktiTersedia.length})
                </p>
                {buktiTersedia.length > 0 && (
                  <span className="text-xs font-medium text-emerald-700">
                    Klik foto untuk perbesar
                  </span>
                )}
              </div>

              {!personil ? (
                <p className="py-3 text-sm text-gray-600">
                  Pilih nama sopir terlebih dahulu untuk melihat foto bukti pengangkutan.
                </p>
              ) : buktiTersedia.length === 0 ? (
                <p className="py-3 text-sm text-gray-600">
                  Belum ada bukti terverifikasi Valid yang belum dilaporkan dari {personil} untuk tanggal, armada, dan TPS ini.
                </p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-[28rem] overflow-y-auto p-1">
                  {buktiTersedia.map((b) => {
                    const isPicked = (selectedBuktiId || buktiTersedia[0]?.id) === b.id;
                    return (
                      <div
                        key={b.id}
                        className={`min-w-0 rounded-lg border overflow-hidden bg-white transition-all ${
                          isPicked
                            ? 'border-primary ring-2 ring-primary/25'
                            : 'border-gray-200 hover:border-gray-300'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                             setSelectedBuktiId(b.id);
                              setLokasi(labelTps(b));
                            if (b.signed_url) setLightboxUrl(b.signed_url);
                          }}
                          className="relative block min-h-[44px] w-full aspect-video bg-gray-100 cursor-zoom-in focus-visible:outline-2 focus-visible:outline-primary"
                           title="Klik untuk perbesar foto"
                           aria-label={`Pilih foto ${b.lokasi || 'TPS'} — ${formatWIBShort(b.created_at)}`}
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
                        <div className="p-2 text-xs space-y-1">
                          <p className="font-semibold text-gray-800 break-words">
                            {b.lokasi || b.plat_nomor}
                          </p>
                          <p className="text-gray-500 break-words">
                            {formatWIBShort(b.created_at)}
                          </p>
                        </div>
                      </div>
                    );
                  })}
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

          <div className="pt-2 flex justify-end">
            <Button
              type="submit"
              variant="primary"
              size="md"
              isLoading={isSubmitting}
              disabled={isSubmitting || armadaList.length === 0}
              className="w-full sm:w-auto min-w-0 sm:min-w-[220px] min-h-[48px] font-semibold text-base"
            >
              {isSubmitting ? 'Menyimpan...' : 'Simpan Laporan'}
            </Button>
          </div>
        </form>
      </Card>

      {/* Daftar Laporan Operasional & BBM */}
      <section aria-labelledby="riwayat-laporan" className="min-w-0 border-t border-primary/20 pt-4 space-y-3">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 id="riwayat-laporan" className="text-base font-semibold text-gray-900">
              Riwayat laporan ({filteredLogs.length})
            </h2>
          </div>
          <div className="min-w-0 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3">
            <label htmlFor="riwayat-sopir" className="text-sm text-gray-700">Sopir</label>
            <Select
              id="riwayat-sopir"
              value={riwayatSopirFilter}
              onChange={(e) => setRiwayatSopirFilter(e.target.value)}
              aria-label="Filter riwayat laporan berdasarkan sopir"
              className="min-w-0 text-base"
            >
              <option value="semua">Semua Sopir</option>
              {sopirList.map((s) => (
                   <option key={s.id} value={s.id}>
                  {s.nama_lengkap}
                </option>
              ))}
            </Select>
            <p className="min-w-0 text-sm font-semibold text-primary-dark">Total BBM: {formatRupiah(totalBbm)}</p>
          </div>
        </div>

        {filteredLogs.length === 0 ? (
          <p className="text-sm text-gray-500 py-6 text-center">
            Belum ada data laporan operasional &amp; BBM untuk filter ini.
          </p>
        ) : (
          <div className="divide-y divide-primary/15 sm:max-h-[420px] sm:overflow-y-auto sm:pr-1">
            {filteredLogs.map((item) => (
              <div
                key={item.id}
                className="min-w-0 py-4 flex flex-col sm:flex-row gap-3 justify-between"
              >
                <div className="flex gap-3 min-w-0">
                  {item.signed_foto_url ? (
                    <button
                      type="button"
                      onClick={() => setLightboxUrl(item.signed_foto_url)}
                      className="relative h-16 w-16 sm:h-20 sm:w-20 shrink-0 rounded-lg overflow-hidden bg-gray-100 hover:opacity-90 focus-visible:outline-2 focus-visible:outline-primary"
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
                    <div className="h-16 w-16 sm:h-20 sm:w-20 shrink-0 rounded-lg bg-surface flex items-center justify-center text-xs text-gray-600 text-center px-1">
                      Tanpa Foto
                    </div>
                  )}

                  <div className="space-y-1 min-w-0 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-gray-900 text-sm">{item.plat_nomor}</span>
                      <span className="text-gray-500">({item.jenis_armada})</span>
                      <span className="font-semibold text-primary-dark">
                        BBM: {formatRupiah(item.biaya_bbm)}
                      </span>
                      {item.is_verified_sopir && (
                        <span className="text-xs text-gray-600">
                          ✓ Foto Sopir Terverifikasi
                        </span>
                      )}
                    </div>
                    <p className="text-gray-700 break-words">
                      <span className="font-semibold">Lokasi:</span> {item.lokasi}
                    </p>
                    <p className="text-gray-700 break-words">
                      <span className="font-semibold">Sopir:</span> {item.sopir_nama || item.personil}
                    </p>
                    <p className="text-gray-700 break-words"><span className="font-semibold">Personel / kru:</span> {item.pengangkut || 'Belum tercatat'}</p>
                    <p className="text-gray-500 break-words">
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
                    onClick={() => {
                      setDeletingLog(item);
                      setDeleteErrorMsg(null);
                    }}
                    className="w-full sm:w-auto text-danger border-red-200 hover:bg-red-50 min-h-[44px] sm:min-h-[44px]"
                  >
                    Hapus
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <Dialog
        isOpen={Boolean(deletingLog)}
        onClose={() => {
          if (deletingId) return;
          setDeletingLog(null);
          setDeleteErrorMsg(null);
        }}
        title="Konfirmasi Hapus Laporan"
        description="Laporan operasional yang dipilih akan dihapus permanen. Tindakan ini tidak dapat dibatalkan."
      >
        <div className="space-y-4">
          {deleteErrorMsg && (
            <Alert type="error" title="Gagal Menghapus Laporan">
              <p className="text-sm">{deleteErrorMsg}</p>
            </Alert>
          )}

          <div className="rounded-xl border border-gray-200 bg-gray-50 p-4">
            <p className="text-sm font-semibold text-gray-900">Laporan terpilih</p>
            <dl className="mt-3 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-gray-500">Armada</dt>
                <dd className="font-medium text-gray-900">
                  {deletingLog?.plat_nomor} — {deletingLog?.jenis_armada}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-gray-500">Waktu Operasional</dt>
                <dd className="font-medium text-gray-900">
                  {deletingLog ? formatWIBShort(deletingLog.tanggal_operasional) : '-'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-gray-500">Lokasi</dt>
                <dd className="font-medium text-gray-900 break-words">{deletingLog?.lokasi}</dd>
              </div>
              <div>
                <dt className="text-xs text-gray-500">Personel</dt>
                <dd className="font-medium text-gray-900 break-words">{deletingLog?.personil}</dd>
              </div>
            </dl>
          </div>

          <div className="grid grid-cols-1 gap-2 border-t border-gray-100 pt-4 sm:grid-cols-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setDeletingLog(null);
                setDeleteErrorMsg(null);
              }}
              disabled={Boolean(deletingId)}
              className="w-full min-h-[44px]"
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="danger"
              onClick={() => {
                if (deletingLog) void handleDelete(deletingLog.id);
              }}
              disabled={Boolean(deletingId)}
              isLoading={deletingId === deletingLog?.id}
              className="w-full min-h-[44px] font-semibold"
            >
              Ya, Hapus Laporan
            </Button>
          </div>
        </div>
      </Dialog>

      {/* Lightbox Foto */}
      {lightboxUrl && (
        <dialog
          ref={lightboxRef}
          role="dialog"
          aria-modal="true"
          aria-label="Foto dokumentasi laporan operasional"
          className="fixed inset-0 z-50 m-0 h-dvh max-h-none w-full max-w-none border-0 bg-black/75 flex items-center justify-center overflow-y-auto py-4 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))]"
          onCancel={(event) => {
            event.preventDefault();
            setLightboxUrl(null);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Tab') {
              event.preventDefault();
              event.currentTarget.querySelector('button')?.focus();
            }
          }}
          onPointerDownCapture={(event) => {
            backdropClickRef.current = event.target === event.currentTarget;
          }}
          onPointerUpCapture={(event) => {
            backdropClickRef.current = backdropClickRef.current && event.target === event.currentTarget;
          }}
          onClick={(event) => {
            const shouldClose = event.target === event.currentTarget && backdropClickRef.current;
            backdropClickRef.current = false;
            if (shouldClose) setLightboxUrl(null);
          }}
        >
          <div
            className="relative max-w-3xl w-full h-[70dvh] max-h-[85dvh] bg-black rounded-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <Image src={lightboxUrl} alt="Foto Dokumentasi" fill unoptimized className="object-contain" />
            <button
              type="button"
              onClick={() => setLightboxUrl(null)}
              className="absolute top-3 right-3 min-h-[44px] min-w-[44px] bg-white/90 text-gray-900 rounded-full px-3 py-2 text-sm font-bold shadow focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Tutup
            </button>
          </div>
        </dialog>
      )}
    </div>
  );
}
