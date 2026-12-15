'use client';

import React from 'react';
import Link from 'next/link';
import type { InsightChip } from '../../lib/insights';

export interface InsightHeaderProps {
  title: string;
  subtitle: string;
  chips?: InsightChip[];
  action?: React.ReactNode;
  className?: string;
}

function getChipToneClass(tone: InsightChip['tone']): string {
  switch (tone) {
    case 'good':
      return 'bg-[var(--rating-good-bg)] text-[var(--rating-good-text)] border-[var(--rating-good-border)]';
    case 'mid':
      return 'bg-[var(--rating-mid-bg)] text-[var(--rating-mid-text)] border-[var(--rating-mid-border)]';
    case 'low':
      return 'bg-[var(--rating-low-bg)] text-[var(--rating-low-text)] border-[var(--rating-low-border)]';
    case 'info':
      return 'bg-[var(--brand-soft)] text-[var(--brand)] border-[var(--brand-border)]';
    default:
      return 'bg-[var(--rating-nodata-bg)] text-[var(--rating-nodata-text)] border-[var(--rating-nodata-border)]';
  }
}

export function InsightHeader({
  title,
  subtitle,
  chips = [],
  action,
  className = '',
}: InsightHeaderProps) {
  return (
    <section
      aria-label="Resumen ejecutivo"
      className={`paho-callout p-5 sm:p-6 ${className}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1 space-y-1">
          <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-[var(--brand-deep)] leading-snug">
            {title}
          </h2>
          <p className="text-xs sm:text-sm font-normal text-[var(--text-main)]">
            {subtitle}
          </p>
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>

      {chips.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-extrabold tracking-wider text-[var(--brand-primary)] uppercase">
            Qué cambió
          </span>
          {chips.map((chip) => {
            const cls = `inline-flex items-center border px-2.5 py-0.5 text-xs font-semibold ${getChipToneClass(
              chip.tone
            )}`;
            return chip.href ? (
              <Link
                key={chip.id}
                href={chip.href}
                className={`${cls} hover:opacity-85 transition-opacity duration-150`}
              >
                {chip.label}
              </Link>
            ) : (
              <span key={chip.id} className={cls}>
                {chip.label}
              </span>
            );
          })}
        </div>
      )}
    </section>
  );
}
