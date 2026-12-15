'use client';

import React from 'react';
import Link from 'next/link';
import { getRatingLevel, type RatingKey } from '../ui/formatters';
import { RatingSymbol } from '../ui/RatingSymbol';
import { DeltaChip } from './DeltaChip';
import { Sparkline } from './Sparkline';

export interface KpiStatProps {
  label: string;
  value: string | number | null | undefined;
  comparison?: React.ReactNode;
  delta?: {
    value: number;
    unit?: string;
    positiveIsGood?: boolean;
  };
  sparkline?: {
    values: number[];
    ariaLabel: string;
    color?: string;
  };
  visualSlot?: React.ReactNode;
  statusTone?: RatingKey;
  href?: string;
  className?: string;
}

export function KpiStat({
  label,
  value,
  comparison,
  delta,
  sparkline,
  visualSlot,
  statusTone,
  href,
  className = '',
}: KpiStatProps) {
  const displayValue =
    value === null ||
    value === undefined ||
    value === '' ||
    (typeof value === 'number' && !Number.isFinite(value))
      ? 'Sin dato'
      : value;

  const isNoData = displayValue === 'Sin dato';

  const toneMeta = statusTone
    ? getRatingLevel(
        statusTone === 'avanzada'
          ? 80
          : statusTone === 'proceso'
            ? 65
            : statusTone === 'prioritaria'
              ? 40
              : null
      )
    : null;

  const body = (
    <div
      className={`border border-[var(--border-grid)] bg-[var(--bg-card)] p-4 sm:p-5 h-full flex flex-col justify-between print-break-inside-avoid ${
        href
          ? 'hover:border-[var(--brand-accent)] transition-colors duration-150'
          : ''
      } ${className}`}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--text-muted-paho)] leading-snug">
          {label}
        </p>
        {toneMeta && (
          <span
            className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-semibold shrink-0 ${toneMeta.badgeClass}`}
          >
            <RatingSymbol level={toneMeta.key} size={11} />
            <span className="hidden sm:inline">{toneMeta.shortLabel}</span>
          </span>
        )}
      </div>

      <div className="mt-2.5 flex flex-wrap items-end justify-between gap-2">
        <div className="flex flex-wrap items-baseline gap-2">
          <p
            className={`text-3xl font-extrabold tracking-tight tabular-nums ${
              isNoData ? 'text-[var(--text-subtle)] text-xl sm:text-2xl' : 'text-[var(--brand-deep)]'
            }`}
          >
            {displayValue}
          </p>
          {delta && (
            <DeltaChip
              delta={delta.value}
              suffix={delta.unit ?? ' pts'}
              positiveIsGood={delta.positiveIsGood ?? true}
            />
          )}
        </div>
        {sparkline && (
          <Sparkline
            values={sparkline.values}
            ariaLabel={sparkline.ariaLabel}
            color={sparkline.color}
            width={92}
            height={26}
          />
        )}
      </div>

      {visualSlot && <div className="mt-2.5">{visualSlot}</div>}

      {comparison && (
        <p className="mt-2 text-xs font-normal text-[var(--text-subtle)] leading-snug">
          {comparison}
        </p>
      )}
    </div>
  );

  if (href) {
    return (
      <Link href={href} className="block h-full">
        {body}
      </Link>
    );
  }

  return body;
}
