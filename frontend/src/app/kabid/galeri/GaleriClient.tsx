'use client';

import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { validasiBuktiAction } from '../actions';
import { Select } from '@/components/ui/Select';
import { Input } from '@/components/ui/Input';
import { SearchableSelect } from '@/components/ui/SearchableSelect';
import { formatWIB } from '@/lib/format/date';

export interface BuktiItem {
  id: string;
  foto_path: string;
  signed_url: string;
  created_at: string;
  keterangan: string | null;
  lat: number | null;
  lng: number | null;
  plat_nomor: string;
  jenis: string;
  sopir_nama: string;
  status_validasi: 'menunggu' | 'valid' | 'tidak_valid';
  catatan_validasi: string | null;
  diverifikasi_at: string | null;
  verifikator_nama: string | null;
}

interface GaleriClientProps {
  items: BuktiItem[];
  armadaList: { id: string; plat_nomor: string; jenis: string }[];
  sopirList: { id: string; nama_lengkap: string }[];
  tpsList?: { id: string; nama: string; kecamatan: string }[];
  initialFilters: {
    tanggal?: string;
    armadaId?: string;
    sopirId?: string;
    tps?: string;
    status?: string;
    urutan?: 'terbaru' | 'terlama';
  };
}

function StatusValidasiBadge({ status }: { status: BuktiItem['status_validasi'] }) {
  if (status === 'valid') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border border-emerald-200 text-xs font-semibold bg-primary-light text-primary-dark">
        ✓ Valid
      </span>
    );
  }
  if (status === 'tidak_valid') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border border-red-200 text-xs font-semibold bg-danger-bg text-danger-text">
        ✕ Tidak Valid
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border border-amber-200 text-xs font-semibold bg-warning-bg text-warning-text">
      Menunggu
    </span>
  );
}

export function GaleriClient({
  items: initialItems,
  armadaList,
  sopirList,
  tpsList = [],
  initialFilters,
}: GaleriClientProps) {
  const router = useRouter();

  const [itemOverrides, setItemOverrides] = useState<Record<string, Partial<BuktiItem>>>({});
  const items = useMemo(
    () => initialItems.map((item) => ({ ...item, ...itemOverrides[item.id] })),
    [initialItems, itemOverrides]
  );
  const [tanggal, setTanggal] = useState(initialFilters.tanggal || '');
  const [armadaId, setArmadaId] = useState(initialFilters.armadaId || '');
  const [sopirId, setSopirId] = useState(initialFilters.sopirId || '');
  const [tpsFilter, setTpsFilter] = useState(initialFilters.tps || '');
  const [statusFilter, setStatusFilter] = useState(initialFilters.status || '');
  const [urutan, setUrutan] = useState<'terbaru' | 'terlama'>(initialFilters.urutan || 'terbaru');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  // Lightbox & validasi state
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const foundIndex = items.findIndex((item) => item.id === selectedId);
  const selectedIndex = foundIndex < 0 ? null : foundIndex;
  const [catatanValidasi, setCatatanValidasi] = useState('');
  const [isValidating, setIsValidating] = useState(false);
  const [validasiMsg, setValidasiMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );
  const touchStartX = useRef<number | null>(null);
  const lightboxRef = useRef<HTMLDialogElement>(null);

  const openPreview = useCallback((idx: number) => {
    if (isValidating || !items[idx]) return;
    setSelectedId(items[idx].id);
    setCatatanValidasi(items[idx].catatan_validasi ?? '');
    setValidasiMsg(null);
  }, [items, isValidating]);

  const navigateWithFilters = (next: {
    tanggal: string;
    armadaId: string;
    sopirId: string;
    tps: string;
    status: string;
    urutan: 'terbaru' | 'terlama';
  }) => {
    const params = new URLSearchParams();
    params.set('tanggal', next.tanggal);
    if (next.armadaId) params.set('armadaId', next.armadaId);
    if (next.sopirId) params.set('sopirId', next.sopirId);
    if (next.tps) params.set('tps', next.tps);
    if (next.status) params.set('status', next.status);
    if (next.urutan && next.urutan !== 'terbaru') params.set('urutan', next.urutan);
    const qs = params.toString();
    router.push(qs ? `/kabid/galeri?${qs}` : '/kabid/galeri');
  };

  const tpsOptions = [
    { value: '', label: 'Semua TPS' },
    ...tpsList.map((t) => ({
      value: t.nama,
      label: `${t.nama} (${t.kecamatan})`,
    })),
  ];

  const armadaOptions = [
    { value: '', label: 'Semua Armada' },
    ...armadaList.map((a) => ({
      value: a.id,
      label: `${a.plat_nomor} (${a.jenis})`,
    })),
  ];

  const sopirOptions = [
    { value: '', label: 'Semua Sopir' },
    ...sopirList.map((s) => ({
      value: s.id,
      label: s.nama_lengkap,
    })),
  ];

  const handlePrev = useCallback(() => {
    if (selectedIndex === null) return;
    openPreview(selectedIndex > 0 ? selectedIndex - 1 : items.length - 1);
  }, [selectedIndex, items.length, openPreview]);

  const handleNext = useCallback(() => {
    if (selectedIndex === null) return;
    openPreview(selectedIndex < items.length - 1 ? selectedIndex + 1 : 0);
  }, [selectedIndex, items.length, openPreview]);

  // Keyboard navigation untuk lightbox
  useEffect(() => {
    if (selectedIndex === null) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target;
      if (target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))) return;
      if (e.key === 'ArrowLeft') handlePrev();
      if (e.key === 'ArrowRight') handleNext();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedIndex, handlePrev, handleNext]);

  // Touch swipe handling
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const diff = e.changedTouches[0].clientX - touchStartX.current;
    if (Math.abs(diff) > 50) {
      if (diff > 0) handlePrev();
      else handleNext();
    }
    touchStartX.current = null;
  };

  const selectedItem = selectedIndex !== null ? items[selectedIndex] : null;
  const lightboxOpen = Boolean(selectedItem);

  useEffect(() => {
    const dialog = lightboxRef.current;
    if (!lightboxOpen || !dialog) return;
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
  }, [lightboxOpen]);

  const handleValidasi = async (statusBaru: 'valid' | 'tidak_valid') => {
    if (!selectedItem || selectedItem.status_validasi !== 'menunggu' || isValidating) return;
    setIsValidating(true);
    setValidasiMsg(null);

    try {
      const res = await validasiBuktiAction({
        bukti_id: selectedItem.id,
        status_validasi: statusBaru,
        catatan_validasi: catatanValidasi.trim() || undefined,
      });

      if (!res.success) {
        setValidasiMsg({ type: 'err', text: res.error || 'Gagal menyimpan validasi.' });
        return;
      }

      setItemOverrides((prev) => ({
        ...prev,
        [selectedItem.id]: {
          status_validasi: statusBaru,
          catatan_validasi: catatanValidasi.trim() || null,
          diverifikasi_at: new Date().toISOString(),
        },
      }));
      setValidasiMsg({ type: 'ok', text: res.message || 'Status validasi diperbarui.' });
      setSelectedId(null);
      router.refresh();
    } catch {
      setValidasiMsg({ type: 'err', text: 'Terjadi gangguan jaringan saat memvalidasi.' });
    } finally {
      setIsValidating(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Filter Bar Otomatis */}
      <div className="min-w-0 border-y border-primary/20 py-3 space-y-3 [&_input]:text-base [&_button]:min-h-[44px] [&_button]:text-sm [&_li_button_span]:whitespace-normal [&_li_button_span]:break-words [&_li_button_span]:text-left">
        <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3 [&>div]:min-w-0 [&_label]:text-sm [&_label]:font-medium">
          <div>
            <label htmlFor="galeri-tanggal" className="block text-xs font-semibold text-gray-700 mb-1">
              Tanggal
            </label>
            <Input
              id="galeri-tanggal"
              type="date"
              value={tanggal}
              onChange={(e) => {
                const val = e.target.value;
                setTanggal(val);
                navigateWithFilters({ tanggal: val, armadaId, sopirId, tps: tpsFilter, status: statusFilter, urutan });
              }}
              className="min-w-0 text-base"
            />
          </div>

          <div>
            <label htmlFor="galeri-tps" className="block text-xs font-semibold text-gray-700 mb-1">
              TPS
            </label>
            <SearchableSelect
              id="galeri-tps"
              value={tpsFilter}
              onChange={(val) => {
                setTpsFilter(val);
                navigateWithFilters({ tanggal, armadaId, sopirId, tps: val, status: statusFilter, urutan });
              }}
              options={tpsOptions}
              placeholder="Semua TPS"
              searchPlaceholder="Cari nama TPS..."
              emptyText="TPS tidak ditemukan."
            />
          </div>

          <div>
            <label htmlFor="galeri-armada" className="block text-xs font-semibold text-gray-700 mb-1">
              Armada
            </label>
            <SearchableSelect
              id="galeri-armada"
              value={armadaId}
              onChange={(val) => {
                setArmadaId(val);
                navigateWithFilters({ tanggal, armadaId: val, sopirId, tps: tpsFilter, status: statusFilter, urutan });
              }}
              options={armadaOptions}
              placeholder="Semua Armada"
              searchPlaceholder="Cari plat nomor / jenis armada..."
              emptyText="Armada tidak ditemukan."
            />
          </div>

          <div>
            <label htmlFor="galeri-sopir" className="block text-xs font-semibold text-gray-700 mb-1">
              Sopir
            </label>
            <SearchableSelect
              id="galeri-sopir"
              value={sopirId}
              onChange={(val) => {
                setSopirId(val);
                navigateWithFilters({ tanggal, armadaId, sopirId: val, tps: tpsFilter, status: statusFilter, urutan });
              }}
              options={sopirOptions}
              placeholder="Semua Sopir"
              searchPlaceholder="Cari nama sopir..."
              emptyText="Sopir tidak ditemukan."
            />
          </div>

          <div>
            <label htmlFor="galeri-status" className="block text-xs font-semibold text-gray-700 mb-1">
              Validasi
            </label>
            <Select
              id="galeri-status"
              value={statusFilter}
              onChange={(e) => {
                const val = e.target.value;
                setStatusFilter(val);
                navigateWithFilters({ tanggal, armadaId, sopirId, tps: tpsFilter, status: val, urutan });
              }}
              className="min-w-0 text-base"
            >
              <option value="">Semua Status</option>
              <option value="menunggu">Menunggu Validasi</option>
              <option value="valid">Valid</option>
              <option value="tidak_valid">Tidak Valid</option>
            </Select>
          </div>

          <div>
            <label htmlFor="galeri-urutan" className="block text-xs font-semibold text-gray-700 mb-1">
              Urutkan
            </label>
            <Select
              id="galeri-urutan"
              value={urutan}
              onChange={(e) => {
                const val = e.target.value === 'terlama' ? 'terlama' : 'terbaru';
                setUrutan(val);
                navigateWithFilters({ tanggal, armadaId, sopirId, tps: tpsFilter, status: statusFilter, urutan: val });
              }}
              className="min-w-0 text-base"
            >
              <option value="terbaru">Terbaru</option>
              <option value="terlama">Terlama</option>
            </Select>
          </div>
        </div>

      </div>
      <div className="space-y-2 text-sm text-gray-600">
        <details className="max-w-xl">
          <summary className="min-h-[44px] cursor-pointer rounded py-3 font-semibold focus-visible:outline-2 focus-visible:outline-primary">Petunjuk verifikasi</summary>
          <p className="pb-3 leading-relaxed">Pilih foto untuk memeriksa dan menandainya Valid atau Tidak Valid. Keputusan hanya dapat dibuat sekali. Tambahkan catatan bila diperlukan. Muat ulang halaman jika foto tidak terbuka.</p>
        </details>
        <p>{items.length} foto bukti</p>
      </div>

      {/* Grid Foto Bukti */}
      {items.length === 0 ? (
        <div className="text-center py-16 px-4 bg-surface rounded-xl border border-gray-200">
          <svg className="w-12 h-12 text-gray-300 mx-auto mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
          <p className="text-sm font-semibold text-gray-700">Tidak ada foto bukti ditemukan</p>
          <p className="text-xs text-gray-500 mt-1">Coba sesuaikan tanggal atau pilihan armada di atas.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
          {items.map((item, idx) => (
            <div
              key={item.id}
              role="button"
              tabIndex={0}
              onClick={() => openPreview(idx)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  openPreview(idx);
                }
              }}
              className="min-w-0 relative bg-surface rounded-lg border border-gray-200 overflow-hidden cursor-pointer text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <div className="aspect-square w-full relative bg-gray-100 overflow-hidden">
                {!failedImages[item.id] ? (
                  <Image
                    src={item.signed_url}
                    alt={`Bukti armada ${item.plat_nomor}`}
                    fill
                    unoptimized
                    sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
                    className="object-cover"
                    loading={idx < 2 ? 'eager' : 'lazy'}
                    onError={() =>
                      setFailedImages((prev) => ({ ...prev, [item.id]: true }))
                    }
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center text-gray-400 p-3 text-center">
                    <svg className="w-8 h-8 mb-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                    <span className="text-xs">Foto tidak tersedia</span>
                  </div>
                )}
                <div className="absolute top-2 right-2 z-10">
                  <StatusValidasiBadge status={item.status_validasi} />
                </div>
              </div>

              <div className="space-y-1 p-2 text-xs text-gray-600">
                <p className="break-words text-sm font-semibold text-gray-900">{item.plat_nomor}</p>
                <p className="break-words line-clamp-2">{item.sopir_nama}</p>
                <p className="break-words">{formatWIB(item.created_at)}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Lightbox Modal */}
      {selectedItem && (
        <dialog
          ref={lightboxRef}
          role="dialog"
          aria-modal="true"
          aria-label="Pratinjau dan validasi bukti pengangkutan"
          className="fixed inset-0 z-50 m-0 h-dvh max-h-none w-full max-w-none border-0 bg-black/95 flex flex-col overflow-y-auto overscroll-contain py-3 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] sm:py-6 sm:pl-[max(1.5rem,env(safe-area-inset-left))] sm:pr-[max(1.5rem,env(safe-area-inset-right))] backdrop-blur-sm animate-in fade-in duration-200"
          onCancel={(event) => {
            event.preventDefault();
            setSelectedId(null);
          }}
          onKeyDown={(event) => {
            if (event.key !== 'Tab') return;
            const controls = event.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], input:not(:disabled)');
            const first = controls[0];
            const last = controls[controls.length - 1];
            if (event.shiftKey && document.activeElement === first) {
              event.preventDefault();
              last?.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
              event.preventDefault();
              first?.focus();
            }
          }}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          {/* Top Bar Lightbox */}
          <div className="shrink-0 flex items-center justify-between text-white/90 pb-2">
            <span className="text-xs sm:text-sm font-medium">
              {selectedIndex! + 1} dari {items.length} foto
            </span>
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              className="p-2 rounded-full hover:bg-white/20 text-white min-w-[44px] min-h-[44px] flex items-center justify-center focus:outline-none focus:ring-2 focus:ring-white"
              aria-label="Tutup lightbox"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Main Image with Navigation Buttons */}
          <div className="relative h-[40dvh] sm:h-[50dvh] min-h-[180px] shrink-0 flex items-center justify-center">
            {/* Prev Button */}
            {items.length > 1 && (
              <button
                type="button"
                onClick={handlePrev}
                disabled={isValidating}
                className="absolute left-2 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-black/50 text-white hover:bg-black/75 z-10 min-w-[44px] min-h-[44px] flex items-center justify-center focus:outline-none focus:ring-2 focus:ring-white"
                aria-label="Foto sebelumnya"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
              </button>
            )}

            <div className="relative min-w-0 w-full h-full flex items-center justify-center">
              {!failedImages[selectedItem.id] ? (
                <Image
                  src={selectedItem.signed_url}
                  alt={`Foto bukti ${selectedItem.plat_nomor}`}
                  fill
                  unoptimized
                  priority
                  className="object-contain"
                  sizes="100vw"
                  onError={() =>
                    setFailedImages((prev) => ({ ...prev, [selectedItem.id]: true }))
                  }
                />
              ) : (
                <div className="min-w-0 text-center text-gray-300 p-4 sm:p-6 border border-dashed border-gray-600 rounded-xl break-words">
                  <p className="text-sm font-semibold">Foto belum dapat ditampilkan</p>
                  <p className="text-xs text-gray-300 mt-1">Muat ulang halaman untuk mencoba lagi.</p>
                </div>
              )}
            </div>

            {/* Next Button */}
            {items.length > 1 && (
              <button
                type="button"
                onClick={handleNext}
                disabled={isValidating}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-black/50 text-white hover:bg-black/75 z-10 min-w-[44px] min-h-[44px] flex items-center justify-center focus:outline-none focus:ring-2 focus:ring-white"
                aria-label="Foto selanjutnya"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </button>
            )}
          </div>

          {/* Detail Keterangan & Validasi Bukti */}
          <div className="min-w-0 shrink-0 bg-gray-900/90 text-white p-4 sm:p-6 rounded-xl max-w-2xl mx-auto w-full text-sm space-y-3 mt-3 break-words">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
              <div className="min-w-0 flex items-center gap-2 flex-wrap">
                <span className="font-bold text-base text-emerald-400">
                  {selectedItem.plat_nomor}
                </span>
                <span className="text-gray-300">({selectedItem.jenis})</span>
                <StatusValidasiBadge status={selectedItem.status_validasi} />
              </div>
              <span className="text-gray-300 text-xs">
                {formatWIB(selectedItem.created_at)}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-300">
              <span>Sopir: <strong className="text-white">{selectedItem.sopir_nama}</strong></span>
              {selectedItem.lat && selectedItem.lng ? (
                <a
                  href={`https://www.openstreetmap.org/?mlat=${selectedItem.lat}&mlon=${selectedItem.lng}#map=16/${selectedItem.lat}/${selectedItem.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-emerald-400 hover:underline flex items-center gap-1 min-h-[44px] rounded-lg focus-visible:outline-2 focus-visible:outline-emerald-400"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                  {selectedItem.lat.toFixed(5)}, {selectedItem.lng.toFixed(5)}
                </a>
              ) : (
                <span className="text-gray-500">Koordinat tidak tersedia</span>
              )}
            </div>

            {selectedItem.keterangan && (
              <p className="text-gray-200 text-xs italic bg-white/5 p-2 rounded">
                &ldquo;{selectedItem.keterangan}&rdquo;
              </p>
            )}

            {/* Kontrol Validasi Bukti (Valid / Tidak Valid) */}
            <div className="pt-2 border-t border-white/10 space-y-2">
              {validasiMsg && (
                <div
                  className={`text-xs px-3 py-1.5 rounded-lg ${
                    validasiMsg.type === 'ok'
                      ? 'bg-emerald-900/70 text-emerald-200 border border-emerald-700'
                      : 'bg-red-900/70 text-red-200 border border-red-700'
                  }`}
                >
                  {validasiMsg.text}
                </div>
              )}

              {selectedItem.status_validasi === 'menunggu' ? (
              <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2">
                <input
                  type="text"
                  value={catatanValidasi}
                  onChange={(e) => setCatatanValidasi(e.target.value)}
                  placeholder="Catatan validasi (opsional, mis. foto jelas / foto buram)"
                  aria-label="Catatan validasi bukti pengangkutan"
                  maxLength={300}
                  disabled={isValidating}
                  className="min-w-0 min-h-[44px] flex-1 px-3 py-2 text-base rounded-lg bg-white/10 border border-white/20 text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-emerald-400"
                />
                <div className="grid grid-cols-2 sm:flex gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={isValidating}
                    onClick={() => handleValidasi('valid')}
                    className="px-3.5 py-2 rounded-lg text-sm font-bold bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-50 min-h-[44px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
                  >
                    ✓ Valid
                  </button>
                  <button
                    type="button"
                    disabled={isValidating}
                    onClick={() => handleValidasi('tidak_valid')}
                    className="px-3.5 py-2 rounded-lg text-sm font-bold bg-red-600 hover:bg-red-500 text-white disabled:opacity-50 min-h-[44px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400"
                  >
                    ✕ Tidak Valid
                  </button>
                </div>
              </div>
              ) : (
                <div className="space-y-2 text-sm text-gray-300">
                  <p>Keputusan validasi final tidak dapat diubah.</p>
                  {selectedItem.catatan_validasi && <p>Catatan: {selectedItem.catatan_validasi}</p>}
                </div>
              )}
            </div>
          </div>
        </dialog>
      )}
    </div>
  );
}
