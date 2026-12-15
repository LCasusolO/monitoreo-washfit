'use client';

import React from 'react';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  count?: number;
  icon?: React.ReactNode;
}

export interface SegmentedControlProps<T extends string> {
  options: Array<SegmentedOption<T>>;
  value: T;
  onChange: (value: T) => void;
  ariaLabel?: string;
  size?: 'sm' | 'md';
  className?: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel = 'Selector de vista',
  size = 'md',
  className = '',
}: SegmentedControlProps<T>) {
  const padding = size === 'sm' ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-1.5 text-xs sm:text-sm';

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={`inline-flex items-center rounded-lg border border-[var(--border)] bg-[var(--bg)] p-0.5 gap-0.5 ${className}`}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(opt.value)}
            className={`inline-flex items-center gap-1.5 rounded-md ${padding} transition-colors duration-150 whitespace-nowrap min-h-[30px] ${
              active
                ? 'bg-[var(--surface)] text-[var(--brand)] font-semibold border border-[var(--border)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text)] font-normal border border-transparent'
            }`}
          >
            {opt.icon && (
              <span aria-hidden="true" className="shrink-0">
                {opt.icon}
              </span>
            )}
            <span>{opt.label}</span>
            {typeof opt.count === 'number' && (
              <span className="tabular-nums text-[var(--text-subtle)] text-[11px]">
                ({opt.count})
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
