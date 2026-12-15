'use client';

import React from 'react';
import { formatPercent, getRatingLevel } from '../ui/formatters';
import { RatingSymbol } from '../ui/RatingSymbol';

export interface BulletGraphProps {
  label: string;
  value: number | null;
  evaluatedCount?: number;
  target?: number;
  thresholds?: [number, number];
  subtitle?: string;
  showValue?: boolean;
  onClick?: () => void;
  className?: string;
}

export function BulletGraph({
  label,
  value,
  evaluatedCount,
  target = 75,
  thresholds = [55, 75],
  subtitle,
  showValue = true,
  onClick,
  className = '',
}: BulletGraphProps) {
  const isNoData =
    value === null ||
    value === undefined ||
    !Number.isFinite(value) ||
    evaluatedCount === 0;

  const clamped = isNoData ? 0 : Math.max(0, Math.min(100, Number(value)));
  const rating = getRatingLevel(isNoData ? null : clamped, evaluatedCount);
  const [lowCut, midCut] = thresholds;
  const clampedTarget = Math.max(0, Math.min(100, target));

  const content = (
    <div className={`w-full space-y-1.5 text-left ${className}`}>
      <div className="flex items-baseline justify-between gap-3">
        <div className="min-w-0">
          <span className="text-xs sm:text-sm font-semibold text-[var(--text)] truncate block">
            {label}
          </span>
          {subtitle && (
            <span className="text-[11px] font-normal text-[var(--text-subtle)] block">
              {subtitle}
            </span>
          )}
        </div>
        {showValue && (
          <div className="inline-flex items-center gap-1.5 shrink-0 tabular-nums">
            <span
              className="inline-flex items-center"
              style={{ color: rating.textColor }}
            >
              <RatingSymbol level={rating.key} size={12} />
            </span>
            <span
              className={`text-xs sm:text-sm font-semibold ${
                isNoData ? 'text-[var(--text-subtle)]' : 'text-[var(--text)]'
              }`}
            >
              {isNoData
                ? 'Sin dato'
                : formatPercent(clamped, { decimals: 0, evaluatedCount })}
            </span>
          </div>
        )}
      </div>

      {isNoData ? (
        <div
          aria-label={`${label}: Sin dato`}
          className="h-3.5 w-full rounded border border-[var(--rating-nodata-border)] striped-nodata"
        />
      ) : (
        <svg
          role="img"
          aria-label={`${label}: ${Math.round(clamped)}%, ${rating.label}, meta ${clampedTarget}%`}
          viewBox="0 0 200 14"
          preserveAspectRatio="none"
          className="w-full h-3.5 rounded overflow-hidden block"
        >
          {/* Bandas cualitativas de fondo 0-55, 55-75, 75-100 */}
          <rect
            x={0}
            y={0}
            width={lowCut * 2}
            height={14}
            fill="var(--rating-low-bg)"
          />
          <rect
            x={lowCut * 2}
            y={0}
            width={(midCut - lowCut) * 2}
            height={14}
            fill="var(--rating-mid-bg)"
          />
          <rect
            x={midCut * 2}
            y={0}
            width={(100 - midCut) * 2}
            height={14}
            fill="var(--rating-good-bg)"
          />

          {/* Barra de cumplimiento actual */}
          <rect
            x={0}
            y={3.5}
            width={clamped * 2}
            height={7}
            rx={1.5}
            fill={rating.color}
          />

          {/* Línea de meta */}
          <line
            x1={clampedTarget * 2}
            y1={0.5}
            x2={clampedTarget * 2}
            y2={13.5}
            stroke="var(--text)"
            strokeWidth={1.5}
          />
        </svg>
      )}
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="w-full rounded-lg p-1.5 -m-1.5 hover:bg-[var(--bg)] transition-colors duration-150 text-left"
      >
        {content}
      </button>
    );
  }

  return content;
}
