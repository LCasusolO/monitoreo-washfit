'use client';

import React from 'react';
import { Search } from 'lucide-react';
import { FilterChips, type FilterChipItem } from './FilterChips';

export interface CountryOption {
  label: string;
  value: string;
}

export interface FilterBarProps {
  search?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  country?: string;
  onCountryChange?: (value: string) => void;
  countries?: Array<CountryOption | string>;
  secondarySlot?: React.ReactNode;
  shownCount?: number;
  totalCount?: number;
  countUnit?: string;
  chips?: FilterChipItem[];
  onClearAll?: () => void;
  sticky?: boolean;
  className?: string;
}

export function FilterBar({
  search,
  onSearchChange,
  searchPlaceholder = 'Buscar establecimiento o país...',
  country,
  onCountryChange,
  countries = [],
  secondarySlot,
  shownCount,
  totalCount,
  countUnit = 'registros',
  chips = [],
  onClearAll,
  sticky = false,
  className = '',
}: FilterBarProps) {
  const normalizedCountries: CountryOption[] = countries.map((c) =>
    typeof c === 'string' ? { label: c, value: c } : c
  );

  return (
    <section
      aria-label="Filtros"
      className={`no-print ${
        sticky ? 'sticky top-0 z-30' : ''
      } border-b border-[var(--border)] bg-[var(--surface)] ${className}`}
    >
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-3 space-y-2.5">
        <div className="flex flex-wrap items-center gap-2.5">
          {onSearchChange && (
            <div className="relative flex-1 min-w-[200px] sm:max-w-xs">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-subtle)]"
                aria-hidden="true"
              />
              <label htmlFor="global-filter-search" className="visually-hidden">
                {searchPlaceholder}
              </label>
              <input
                id="global-filter-search"
                type="search"
                value={search ?? ''}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={searchPlaceholder}
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] pl-9 pr-3 py-1.5 text-sm text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:border-[var(--brand-accent)] focus:outline-none min-h-[36px]"
              />
            </div>
          )}

          {onCountryChange && normalizedCountries.length > 0 && (
            <div className="min-w-[150px]">
              <label htmlFor="global-filter-country" className="visually-hidden">
                Filtrar por país
              </label>
              <select
                id="global-filter-country"
                value={country ?? ''}
                onChange={(e) => onCountryChange(e.target.value)}
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-sm text-[var(--text)] focus:border-[var(--brand-accent)] focus:outline-none min-h-[36px]"
              >
                <option value="">Todos los países</option>
                {normalizedCountries.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {secondarySlot && (
            <div className="flex flex-wrap items-center gap-2">{secondarySlot}</div>
          )}

          {typeof shownCount === 'number' && typeof totalCount === 'number' && (
            <p className="ml-auto text-xs font-normal text-[var(--text-muted)] tabular-nums whitespace-nowrap">
              Mostrando <span className="font-semibold text-[var(--text)]">{shownCount}</span> de{' '}
              <span className="font-semibold text-[var(--text)]">{totalCount}</span> {countUnit}
            </p>
          )}
        </div>

        <FilterChips chips={chips} onClearAll={onClearAll} />
      </div>
    </section>
  );
}
