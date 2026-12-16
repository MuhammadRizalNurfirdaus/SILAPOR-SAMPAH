'use client';

import { useState, useRef, useEffect } from 'react';

export interface SearchableOption {
  value: string;
  label: string;
  disabled?: boolean;
}

interface SearchableSelectProps {
  id?: string;
  ariaLabel?: string;
  value: string;
  onChange: (value: string) => void;
  options: SearchableOption[];
  placeholder: string;
  searchPlaceholder: string;
  emptyText: string;
  disabled?: boolean;
  allowCustom?: boolean;
  compact?: boolean;
}

export function SearchableSelect({
  id,
  ariaLabel,
  value,
  onChange,
  options,
  placeholder,
  searchPlaceholder,
  emptyText,
  disabled = false,
  allowCustom = false,
  compact = false,
}: SearchableSelectProps) {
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

  const selectedOption = options.find((opt) => opt.value === value);
  const displayLabel = selectedOption ? selectedOption.label : value || placeholder;

  const trimmedQuery = query.trim();
  const filtered = trimmedQuery
    ? options.filter((opt) =>
        opt.label.toLowerCase().includes(trimmedQuery.toLowerCase())
      )
    : options;

  const exactMatch = options.some(
    (opt) => opt.label.toLowerCase() === trimmedQuery.toLowerCase()
  );

  const selectValue = (val: string) => {
    onChange(val);
    setQuery('');
    setOpen(false);
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        id={id}
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
        className={`w-full ${
          compact ? 'min-h-[42px] text-xs px-3' : 'min-h-[44px] text-sm px-3.5'
        } py-2 text-left bg-surface border border-gray-300 rounded-lg flex items-center justify-between gap-2 hover:border-gray-400 focus:outline-none focus:ring-2 focus:ring-primary disabled:bg-gray-100 disabled:cursor-not-allowed`}
      >
        <span
          className={
            selectedOption || value
              ? 'text-gray-900 truncate'
              : 'text-gray-400 truncate'
          }
        >
          {displayLabel}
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
        <div className="absolute z-30 mt-1 w-full bg-surface border border-gray-200 rounded-lg shadow-lg overflow-hidden">
          <div className="p-2 border-b border-gray-100 bg-gray-50">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                   if (filtered.length === 1 && !filtered[0].disabled) selectValue(filtered[0].value);
                }
              }}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              autoFocus
              className="w-full px-3 py-1.5 text-xs sm:text-sm bg-surface border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          <ul className="max-h-56 overflow-y-auto divide-y divide-gray-50">
            {filtered.map((opt) => (
              <li key={`${opt.value}-${opt.label}`}>
                <button
                  type="button"
                  disabled={opt.disabled}
                  onClick={() => selectValue(opt.value)}
                  className={`w-full text-left px-3.5 py-2 text-xs sm:text-sm transition-colors flex items-center justify-between ${
                    opt.disabled
                      ? 'text-gray-400 cursor-not-allowed'
                      : `hover:bg-emerald-50 hover:text-primary ${
                          value === opt.value ? 'bg-emerald-50 text-primary font-semibold' : 'text-gray-700'
                        }`
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  {value === opt.value && <span className="text-xs">✓</span>}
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
                  className="w-full text-left px-3.5 py-2.5 text-xs sm:text-sm text-primary font-medium bg-emerald-50/50 hover:bg-emerald-50"
                >
                  Gunakan: &ldquo;{trimmedQuery}&rdquo;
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
