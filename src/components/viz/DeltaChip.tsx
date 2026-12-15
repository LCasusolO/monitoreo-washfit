'use client';

import React from 'react';

export interface DeltaChipProps {
  delta: number;
  suffix?: string;
  positiveIsGood?: boolean;
  label?: string;
  className?: string;
}

export function DeltaChip({
  delta,
  suffix = ' pts',
  positiveIsGood = true,
  label,
  className = '',
}: DeltaChipProps) {
  if (!Number.isFinite(delta)) return null;

  const rounded = Math.round(delta * 10) / 10;
  const isZero = rounded === 0;
  const isPositive = rounded > 0;
  const isGood = isZero ? null : positiveIsGood ? isPositive : !isPositive;

  const arrow = isZero ? '=' : isPositive ? '↑' : '↓';
  const sign = isPositive ? '+' : '';

  const styleClass =
    isGood === null
      ? 'bg-[var(--rating-nodata-bg)] text-[var(--rating-nodata-text)] border-[var(--rating-nodata-border)]'
      : isGood
        ? 'bg-[var(--rating-good-bg)] text-[var(--rating-good-text)] border-[var(--rating-good-border)]'
        : 'bg-[var(--rating-low-bg)] text-[var(--rating-low-text)] border-[var(--rating-low-border)]';

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-semibold tabular-nums whitespace-nowrap ${styleClass} ${className}`}
    >
      <span aria-hidden="true">{arrow}</span>
      <span>
        {isZero ? `0${suffix}` : `${sign}${rounded}${suffix}`}
      </span>
      {label && <span className="font-normal">· {label}</span>}
    </span>
  );
}
