'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Input } from '@/components/ui/Input';
import { SearchableSelect, type SearchableOption } from '@/components/ui/SearchableSelect';
import { buildAduanFilterUrl } from './filter-url';

type Filters = { status: string; from: string; to: string; tpsId: string };

interface AduanFilterBarProps {
  initialStatus?: string;
  initialFrom?: string;
  initialTo?: string;
  initialTpsId?: string;
  tpsOptions: SearchableOption[];
}

const EMPTY: Filters = { status: 'semua', from: '', to: '', tpsId: '' };

export function AduanFilterBar({
  initialStatus = 'semua',
  initialFrom = '',
  initialTo = '',
  initialTpsId = '',
  tpsOptions,
}: AduanFilterBarProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [filters, setFilters] = useState<Filters>({
    status: initialStatus,
    from: initialFrom,
    to: initialTo,
    tpsId: initialTpsId,
  });

  const apply = (next: Filters) => {
    setFilters(next);
    startTransition(() => router.replace(buildAduanFilterUrl(next), { scroll: false }));
  };
  const update = (patch: Partial<Filters>) => apply({ ...filters, ...patch });

  const isFiltered =
    filters.status !== 'semua' || filters.from || filters.to || filters.tpsId;

  return (
    <div
      className="bg-surface p-4 rounded-xl border border-gray-200 shadow-2xs"
      aria-busy={isPending}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div>
          <label htmlFor="cari-lokasi-tps" className="block text-xs font-semibold text-gray-700 mb-1">
            Lokasi TPS
          </label>
          <SearchableSelect
            id="cari-lokasi-tps"
            value={filters.tpsId}
            onChange={(tpsId) => update({ tpsId })}
            options={[{ value: '', label: 'Semua TPS' }, ...tpsOptions]}
            placeholder="Semua TPS"
            searchPlaceholder="Cari nama TPS / kecamatan..."
            emptyText="TPS tidak ditemukan."
          />
        </div>

        <div>
          <label htmlFor="filter-status" className="block text-xs font-semibold text-gray-700 mb-1">
            Status Aduan
          </label>
          <Select
            id="filter-status"
            value={filters.status}
            onChange={(e) => update({ status: e.target.value })}
            className="text-xs"
          >
            <option value="semua">Semua Status</option>
            <option value="baru">Baru</option>
            <option value="diproses">Diproses</option>
            <option value="selesai">Selesai</option>
            <option value="ditolak">Ditolak</option>
          </Select>
        </div>

        <div>
          <label htmlFor="filter-from" className="block text-xs font-semibold text-gray-700 mb-1">
            Dari Tanggal
          </label>
          <Input
            id="filter-from"
            type="date"
            value={filters.from}
            max={filters.to || undefined}
            onChange={(e) => update({ from: e.target.value })}
            className="text-xs"
          />
        </div>

        <div>
          <label htmlFor="filter-to" className="block text-xs font-semibold text-gray-700 mb-1">
            Sampai Tanggal
          </label>
          <Input
            id="filter-to"
            type="date"
            value={filters.to}
            min={filters.from || undefined}
            onChange={(e) => update({ to: e.target.value })}
            className="text-xs"
          />
        </div>

        <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-1">
          {isPending && (
            <span className="flex-1 text-xs text-gray-500 min-h-[42px] flex items-center" role="status">
              Memuat…
            </span>
          )}
          {isFiltered && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => apply(EMPTY)}
              className="min-h-[42px] flex-1"
            >
              Reset Filter
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
