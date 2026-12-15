'use client';

import React from 'react';
import { formatPercent, getRatingLevel } from '../ui/formatters';

export interface DumbbellItem {
  label: string;
  baseline: number | null;
  current: number | null;
}

export interface DumbbellProps {
  items: DumbbellItem[];
  baselineLabel?: string;
  currentLabel?: string;
  target?: number;
  className?: string;
}

export function Dumbbell({
  items,
  baselineLabel = 'Línea base',
  currentLabel = 'Actual',
  target = 75,
  className = '',
}: DumbbellProps) {
  const clampedTarget = Math.max(0, Math.min(100, target));

  return (
    <div className={`space-y-3 ${className}`}>
      <div className="flex flex-wrap items-center gap-4 text-[11px] font-normal text-[var(--text-muted)]">
        <span className="inline-flex items-center gap-1.5">
          <span
            className="inline-block h-2.5 w-2.5 rounded-full border-2 border-[var(--text-subtle)] bg-[var(--surface)]"
            aria-hidden="true"
          />
          <span>{baselineLabel}</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="inline-block h-2.5 w-2.5 rounded-full bg-[var(--brand)]"
            aria-hidden="true"
          />
          <span>{currentLabel}</span>
        </span>
      </div>

      <div className="space-y-3">
        {items.map((item) => {
          const hasBase =
            item.baseline !== null && Number.isFinite(item.baseline);
          const hasCurr =
            item.current !== null && Number.isFinite(item.current);

          if (!hasBase && !hasCurr) {
            return (
              <div
                key={item.label}
                className="flex items-center justify-between text-xs text-[var(--text-subtle)]"
              >
                <span className="font-semibold text-[var(--text)]">
                  {item.label}
                </span>
                <span>Sin dato</span>
              </div>
            );
          }

          const baseVal = hasBase
            ? Math.max(0, Math.min(100, Number(item.baseline)))
            : 0;
          const currVal = hasCurr
            ? Math.max(0, Math.min(100, Number(item.current)))
            : 0;
          const currMeta = getRatingLevel(hasCurr ? currVal : null);
          const delta =
            hasBase && hasCurr ? Math.round(currVal - baseVal) : null;
          const x1 = baseVal * 2;
          const x2 = currVal * 2;

          return (
            <div
              key={item.label}
              className="grid grid-cols-1 sm:grid-cols-[150px_1fr_110px] items-center gap-2 sm:gap-3"
            >
              <span className="text-xs font-semibold text-[var(--text)] truncate">
                {item.label}
              </span>

              <svg
                role="img"
                aria-label={`${item.label}: ${baselineLabel} ${
                  hasBase ? `${Math.round(baseVal)}%` : 'Sin dato'
                }, ${currentLabel} ${
                  hasCurr ? `${Math.round(currVal)}%` : 'Sin dato'
                }`}
                viewBox="0 0 200 22"
                preserveAspectRatio="none"
                className="w-full h-5 rounded bg-[var(--bg)] block overflow-visible"
              >
                <line
                  x1={0}
                  y1={11}
                  x2={200}
                  y2={11}
                  stroke="var(--border)"
                  strokeWidth={1}
                />
                <line
                  x1={clampedTarget * 2}
                  y1={2}
                  x2={clampedTarget * 2}
                  y2={20}
                  stroke="var(--text-subtle)"
                  strokeWidth={1}
                  strokeDasharray="2 2"
                />

                {hasBase && hasCurr && (
                  <line
                    x1={x1}
                    y1={11}
                    x2={x2}
                    y2={11}
                    stroke={currMeta.color}
                    strokeWidth={3}
                    strokeLinecap="round"
                  />
                )}

                {hasBase && (
                  <circle
                    cx={Math.max(4, Math.min(196, x1))}
                    cy={11}
                    r={4}
                    fill="var(--surface)"
                    stroke="var(--text-subtle)"
                    strokeWidth={2}
                  />
                )}

                {hasCurr && (
                  <circle
                    cx={Math.max(4, Math.min(196, x2))}
                    cy={11}
                    r={4.5}
                    fill={currMeta.color}
                    stroke="var(--surface)"
                    strokeWidth={1.2}
                  />
                )}
              </svg>

              <div className="flex items-center justify-end gap-1.5 text-xs tabular-nums whitespace-nowrap">
                <span className="text-[var(--text-subtle)]">
                  {hasBase ? formatPercent(baseVal, { decimals: 0 }) : '–'}
                </span>
                <span aria-hidden="true" className="text-[var(--text-subtle)]">
                  →
                </span>
                <span className="font-semibold text-[var(--text)]">
                  {hasCurr ? formatPercent(currVal, { decimals: 0 }) : 'Sin dato'}
                </span>
                {delta !== null && (
                  <span
                    className={`text-[11px] font-semibold ${
                      delta > 0
                        ? 'text-[var(--rating-good-text)]'
                        : delta < 0
                          ? 'text-[var(--rating-low-text)]'
                          : 'text-[var(--text-subtle)]'
                    }`}
                  >
                    ({delta > 0 ? `+${delta}` : delta})
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
