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
      className="min-w-0 border-y border-primary/20 py-3 [&_input]:text-base [&_button]:min-h-[44px] [&_button]:text-sm [&_li_button_span]:whitespace-normal [&_li_button_span]:break-words [&_li_button_span]:text-left"
      aria-busy={isPending}
    >
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 [&>div]:min-w-0">
        <div>
          <label htmlFor="cari-lokasi-tps" className="block text-sm font-medium text-gray-700 mb-1">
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
          <label htmlFor="filter-status" className="block text-sm font-medium text-gray-700 mb-1">
            Status
          </label>
          <Select
            id="filter-status"
            value={filters.status}
            onChange={(e) => update({ status: e.target.value })}
            className="min-w-0 text-base"
          >
            <option value="semua">Semua Status</option>
            <option value="baru">Baru</option>
            <option value="diproses">Diproses</option>
            <option value="selesai">Selesai</option>
            <option value="ditolak">Ditolak</option>
          </Select>
        </div>

        <div>
          <label htmlFor="filter-from" className="block text-sm font-medium text-gray-700 mb-1">
            Dari tanggal
          </label>
          <Input
            id="filter-from"
            type="date"
            value={filters.from}
            max={filters.to || undefined}
            onChange={(e) => update({ from: e.target.value })}
            className="min-w-0 text-base"
          />
        </div>

        <div>
          <label htmlFor="filter-to" className="block text-sm font-medium text-gray-700 mb-1">
            Sampai tanggal
          </label>
          <Input
            id="filter-to"
            type="date"
            value={filters.to}
            min={filters.from || undefined}
            onChange={(e) => update({ to: e.target.value })}
            className="min-w-0 text-base"
          />
        </div>
      </div>
      {isFiltered && (
        <div className="flex flex-wrap justify-end items-center gap-3 mt-3">
          {isPending && (
            <span className="text-xs text-gray-500" role="status">
              Memuat…
            </span>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="min-h-[44px] sm:min-h-[44px] w-full sm:w-auto"
            onClick={() => apply(EMPTY)}
          >
            Atur Ulang Filter
          </Button>
        </div>
      )}
    </div>
  );
}
