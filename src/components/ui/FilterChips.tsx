'use client';

import React from 'react';
import { X } from 'lucide-react';

export interface FilterChipItem {
  key: string;
  label: string;
  valueLabel: string;
  onRemove: () => void;
}

export interface FilterChipsProps {
  chips: FilterChipItem[];
  onClearAll?: () => void;
  className?: string;
}

export function FilterChips({
  chips,
  onClearAll,
  className = '',
}: FilterChipsProps) {
  if (chips.length === 0) return null;

  return (
    <div
      className={`flex flex-wrap items-center gap-2 ${className}`}
      aria-label="Filtros activos"
    >
      {chips.map((chip) => (
        <span
          key={chip.key}
          className="inline-flex items-center gap-1.5 rounded-full border border-[var(--brand-border)] bg-[var(--brand-soft)] px-2.5 py-1 text-xs text-[var(--brand)]"
        >
          <span className="text-[var(--text-muted)] font-normal">
            {chip.label}:
          </span>
          <span className="font-semibold">{chip.valueLabel}</span>
          <button
            type="button"
            onClick={chip.onRemove}
            aria-label={`Quitar filtro ${chip.label}: ${chip.valueLabel}`}
            className="ml-0.5 rounded-full p-0.5 text-[var(--brand)] hover:bg-[var(--surface)] transition-colors duration-150"
          >
            <X className="h-3 w-3" aria-hidden="true" />
          </button>
        </span>
      ))}

      {chips.length > 1 && onClearAll && (
        <button
          type="button"
          onClick={onClearAll}
          className="text-xs font-semibold text-[var(--brand)] hover:text-[var(--brand-hover)] px-2 py-1 rounded-md transition-colors duration-150"
        >
          Limpiar todos
        </button>
      )}
    </div>
  );
}
