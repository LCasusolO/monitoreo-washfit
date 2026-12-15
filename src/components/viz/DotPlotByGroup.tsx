'use client';

import React from 'react';
import { formatPercent, getRatingLevel } from '../ui/formatters';
import { RatingSymbol } from '../ui/RatingSymbol';
import { ViewAsTable } from './ViewAsTable';

export interface DotPlotGroup {
  group: string;
  code?: string;
  values: number[];
  average?: number | null;
  median?: number | null;
  n: number;
}

function getGroupStat(g: DotPlotGroup): number | null {
  if (g.average !== undefined) return g.average;
  if (g.values.length > 0) {
    const valid = g.values.filter((v) => Number.isFinite(v));
    if (valid.length > 0) {
      return valid.reduce((acc, v) => acc + v, 0) / valid.length;
    }
  }
  return g.median ?? null;
}

export interface DotPlotByGroupProps {
  groups: DotPlotGroup[];
  target?: number;
  title?: string;
  subtitle?: string;
  tableDecimals?: 0 | 1;
  className?: string;
}

export function DotPlotByGroup({
  groups,
  target = 75,
  title = 'Distribución de cumplimiento por país',
  subtitle,
  tableDecimals = 0,
  className = '',
}: DotPlotByGroupProps) {
  const sorted = groups.slice().sort((a, b) => {
    const aStat = getGroupStat(a);
    const bStat = getGroupStat(b);
    if (aStat === null && bStat === null) return a.group.localeCompare(b.group, 'es');
    if (aStat === null) return 1;
    if (bStat === null) return -1;
    return bStat - aStat;
  });

  const clampedTarget = Math.max(0, Math.min(100, target));

  const tableRows = sorted.map((g) => {
    const valid = g.values.filter((v) => Number.isFinite(v));
    const statVal = getGroupStat(g);
    if (g.n === 0 || valid.length === 0 || statVal === null) {
      return [g.group, 0, 'Sin dato', 'Sin dato', 'Sin dato'];
    }
    const minVal = Math.min(...valid);
    const maxVal = Math.max(...valid);
    return [
      g.code ? `${g.group} (${g.code})` : g.group,
      g.n,
      formatPercent(statVal, { decimals: tableDecimals, evaluatedCount: g.n }),
      formatPercent(minVal, { decimals: tableDecimals, evaluatedCount: g.n }),
      formatPercent(maxVal, { decimals: tableDecimals, evaluatedCount: g.n }),
    ];
  });

  return (
    <section
      aria-label={title}
      className={`rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 print-break-inside-avoid ${className}`}
    >
      <div className="mb-4">
        <h3 className="text-base font-semibold text-[var(--text)]">{title}</h3>
        {subtitle && (
          <p className="mt-0.5 text-xs font-normal text-[var(--text-muted)]">
            {subtitle}
          </p>
        )}
      </div>

      <div
        aria-label="Niveles de cumplimiento por país"
        className="mb-3 flex flex-wrap items-center gap-3 text-[11px] font-normal text-[var(--text-muted)]"
      >
        <span className="inline-flex items-center gap-1">
          <span className="text-[var(--rating-low-text)] inline-flex items-center">
            <RatingSymbol level="prioritaria" size={11} />
          </span>
          <span>Prioritaria (&lt;55 %)</span>
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="text-[var(--rating-mid-text)] inline-flex items-center">
            <RatingSymbol level="proceso" size={11} />
          </span>
          <span>En proceso (55–74 %)</span>
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="text-[var(--rating-good-text)] inline-flex items-center">
            <RatingSymbol level="avanzada" size={11} />
          </span>
          <span>Avanzada (≥75 %)</span>
        </span>
      </div>

      {sorted.length === 0 ? (
        <p className="py-6 text-sm text-[var(--text-subtle)] text-center">
          Sin datos agrupados disponibles
        </p>
      ) : (
        <div className="space-y-3">
          {sorted.map((g) => {
            const statVal = getGroupStat(g);
            const isNoData = g.n === 0 || statVal === null || g.values.length === 0;
            const pctVal = isNoData ? 0 : Math.max(0, Math.min(100, statVal));
            const avgRating = getRatingLevel(isNoData ? null : pctVal, g.n);

            return (
              <div
                key={g.group}
                className="grid grid-cols-1 sm:grid-cols-[120px_1fr_92px] items-center gap-2 sm:gap-3"
              >
                <div className="min-w-0">
                  <span className="text-xs font-semibold text-[var(--text)] truncate block">
                    {g.group}
                  </span>
                </div>

                {isNoData ? (
                  <div
                    aria-label={`${g.group}: Sin dato`}
                    className="h-5 w-full rounded border border-[var(--rating-nodata-border)] striped-nodata"
                  />
                ) : (
                  <div
                    role="img"
                    aria-label={`${g.group}: promedio ${Math.round(pctVal)}%, ${avgRating.label}`}
                    className="relative h-5 w-full rounded overflow-hidden flex"
                  >
                    <div
                      className="h-full"
                      style={{ width: '55%', backgroundColor: 'var(--rating-low-bg)' }}
                    />
                    <div
                      className="h-full"
                      style={{ width: '20%', backgroundColor: 'var(--rating-mid-bg)' }}
                    />
                    <div
                      className="h-full"
                      style={{ width: '25%', backgroundColor: 'var(--rating-good-bg)' }}
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute top-0 bottom-0 border-l border-dashed border-[var(--border)]"
                      style={{ left: '55%' }}
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute top-0 bottom-0 border-l border-dashed border-[var(--text-subtle)]"
                      style={{ left: `${clampedTarget}%` }}
                    />
                    <div
                      aria-hidden="true"
                      className="absolute top-1/2 -translate-y-1/2 left-0 h-[7px] rounded-r-full"
                      style={{
                        width: `${pctVal}%`,
                        backgroundColor: avgRating.color,
                      }}
                    />
                    <span
                      aria-hidden="true"
                      className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-3 w-3 rounded-full border-[1.5px] border-[var(--surface)]"
                      style={{
                        left: `${Math.max(2, Math.min(98, pctVal))}%`,
                        backgroundColor: avgRating.color,
                      }}
                    />
                  </div>
                )}

                <div className="flex items-center justify-end gap-1.5 tabular-nums">
                  <span
                    className="inline-flex items-center"
                    style={{ color: avgRating.textColor }}
                  >
                    <RatingSymbol level={avgRating.key} size={12} />
                  </span>
                  <span className="text-xs font-semibold text-[var(--text)]">
                    {isNoData
                      ? 'Sin dato'
                      : formatPercent(pctVal, {
                          decimals: 0,
                          evaluatedCount: g.n,
                        })}
                  </span>
                </div>
              </div>
            );
          })}

          <div className="hidden sm:grid grid-cols-[120px_1fr_92px] gap-3 pt-1">
            <span />
            <div className="relative h-4 text-[10px] text-[var(--text-subtle)] tabular-nums">
              <span className="absolute left-0">0%</span>
              <span className="absolute left-[55%] -translate-x-1/2">55%</span>
              <span
                className="absolute -translate-x-1/2 font-semibold text-[var(--text-muted)]"
                style={{ left: `${clampedTarget}%` }}
              >
                {clampedTarget}% meta
              </span>
              <span className="absolute right-0">100%</span>
            </div>
            <span />
          </div>
        </div>
      )}

      <ViewAsTable
        caption="Resumen estadístico por país (promedio, mínimo y máximo)"
        columns={['País', 'Establecimientos', 'Promedio', 'Mínimo', 'Máximo']}
        rows={tableRows}
      />
    </section>
  );
}
