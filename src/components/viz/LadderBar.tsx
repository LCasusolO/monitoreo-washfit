'use client';

import React from 'react';
import { formatPercent, getRatingLevel } from '../ui/formatters';
import { RatingSymbol } from '../ui/RatingSymbol';
import { ViewAsTable } from './ViewAsTable';

export interface LadderBarItem {
  label: string;
  pct: number | null;
  evaluatedCount?: number;
  totalCount?: number;
  facilitiesCount?: number;
}

export interface LadderBarProps {
  items: LadderBarItem[];
  title?: string;
  subtitle?: string;
  showItemCount?: boolean;
  tableCaption?: string;
  tableDecimals?: 0 | 1;
  className?: string;
}

export function LadderBar({
  items,
  title = 'Escalera de cumplimiento por dominio WASH FIT',
  subtitle,
  showItemCount = false,
  tableCaption = 'Tabla de cumplimiento por dominio WASH FIT',
  tableDecimals = 0,
  className = '',
}: LadderBarProps) {
  const sorted = items.slice().sort((a, b) => {
    const aNoData =
      a.pct === null || !Number.isFinite(a.pct) || a.evaluatedCount === 0 || a.facilitiesCount === 0;
    const bNoData =
      b.pct === null || !Number.isFinite(b.pct) || b.evaluatedCount === 0 || b.facilitiesCount === 0;
    if (aNoData && !bNoData) return 1;
    if (!aNoData && bNoData) return -1;
    if (aNoData && bNoData) return a.label.localeCompare(b.label, 'es');
    return (a.pct ?? 0) - (b.pct ?? 0);
  });

  const tableRows = sorted.map((item) => {
    const evalCheck =
      item.facilitiesCount !== undefined
        ? item.facilitiesCount
        : item.evaluatedCount;
    const hasData =
      item.pct !== null &&
      Number.isFinite(item.pct) &&
      evalCheck !== 0;
    const rating = getRatingLevel(hasData ? item.pct : null, evalCheck);
    const nLabel =
      item.facilitiesCount !== undefined
        ? `${item.facilitiesCount} estab.`
        : item.evaluatedCount !== undefined
          ? `${item.evaluatedCount}${
              item.totalCount !== undefined ? ` / ${item.totalCount}` : ''
            }`
          : '—';
    return [
      item.label,
      hasData
        ? formatPercent(item.pct, { decimals: tableDecimals, evaluatedCount: evalCheck })
        : 'Sin dato',
      `${rating.symbol} ${rating.label}`,
      nLabel,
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

      {/* Leyenda de escalones WASH FIT */}
      <div
        aria-label="Niveles de la escalera WASH FIT"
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
          Sin dominios registrados
        </p>
      ) : (
        <div className="space-y-3">
          {sorted.map((item) => {
            const evalCheck =
              item.facilitiesCount !== undefined
                ? item.facilitiesCount
                : item.evaluatedCount;
            const isNoData =
              item.pct === null ||
              !Number.isFinite(item.pct) ||
              evalCheck === 0;
            const pctVal = isNoData
              ? 0
              : Math.max(0, Math.min(100, Number(item.pct)));
            const rating = getRatingLevel(isNoData ? null : pctVal, evalCheck);

            const nText = showItemCount
              ? item.facilitiesCount !== undefined
                ? `${item.facilitiesCount} ${
                    item.facilitiesCount === 1
                      ? 'establecimiento'
                      : 'establecimientos'
                  }`
                : item.evaluatedCount !== undefined
                  ? `${item.evaluatedCount} indicadores`
                  : null
              : null;

            return (
              <div
                key={item.label}
                className="grid grid-cols-1 sm:grid-cols-[170px_1fr_92px] items-center gap-2 sm:gap-3"
              >
                <div className="min-w-0 flex items-baseline justify-between sm:block">
                  <span className="text-xs font-semibold text-[var(--text)] truncate block">
                    {item.label}
                  </span>
                  {nText && (
                    <span className="text-[11px] font-normal text-[var(--text-subtle)] tabular-nums">
                      {nText}
                    </span>
                  )}
                </div>

                {isNoData ? (
                  <div
                    aria-label={`${item.label}: Sin dato`}
                    className="h-5 w-full rounded border border-[var(--rating-nodata-border)] striped-nodata"
                  />
                ) : (
                  <div
                    role="img"
                    aria-label={`${item.label}: ${Math.round(pctVal)}%, ${rating.label}`}
                    className="relative h-5 w-full rounded overflow-hidden flex"
                  >
                    {/* Bandas de referencia 0–55–75–100 */}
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

                    {/* Líneas punteadas de umbral 55% y 75% */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute top-0 bottom-0 border-l border-dashed border-[var(--border)]"
                      style={{ left: '55%' }}
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute top-0 bottom-0 border-l border-dashed border-[var(--text-subtle)]"
                      style={{ left: '75%' }}
                    />

                    {/* Barra horizontal */}
                    <div
                      aria-hidden="true"
                      className="absolute top-1/2 -translate-y-1/2 left-0 h-[7px] rounded-r-full"
                      style={{
                        width: `${pctVal}%`,
                        backgroundColor: rating.color,
                      }}
                    />

                    {/* Marcador circular perfecto (sin deformación en óvalo) */}
                    <span
                      aria-hidden="true"
                      className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-3 w-3 rounded-full border-[1.5px] border-[var(--surface)]"
                      style={{
                        left: `${Math.max(2, Math.min(98, pctVal))}%`,
                        backgroundColor: rating.color,
                      }}
                    />
                  </div>
                )}

                <div className="flex items-center justify-end gap-1.5 tabular-nums">
                  <span
                    className="inline-flex items-center"
                    style={{ color: rating.textColor }}
                  >
                    <RatingSymbol level={rating.key} size={12} />
                  </span>
                  <span
                    className={`text-xs font-semibold ${
                      isNoData
                        ? 'text-[var(--text-subtle)]'
                        : 'text-[var(--text)]'
                    }`}
                  >
                    {isNoData
                      ? 'Sin dato'
                      : formatPercent(pctVal, { decimals: 0, evaluatedCount: evalCheck })}
                  </span>
                </div>
              </div>
            );
          })}

          {/* Escala inferior 0 / 55 / 75 / 100 */}
          <div className="hidden sm:grid grid-cols-[170px_1fr_92px] gap-3 pt-1">
            <span />
            <div className="relative h-4 text-[10px] text-[var(--text-subtle)] tabular-nums">
              <span className="absolute left-0">0%</span>
              <span className="absolute left-[55%] -translate-x-1/2">55%</span>
              <span className="absolute left-[75%] -translate-x-1/2 font-semibold text-[var(--text-muted)]">
                75% meta
              </span>
              <span className="absolute right-0">100%</span>
            </div>
            <span />
          </div>
        </div>
      )}

      <ViewAsTable
        caption={tableCaption}
        columns={['Dominio WASH FIT', 'Cumplimiento', 'Nivel', 'Cobertura (n)']}
        rows={tableRows}
      />
    </section>
  );
}
