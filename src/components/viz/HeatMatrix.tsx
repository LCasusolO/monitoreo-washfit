'use client';

import React from 'react';
import { WASHFIT_DOMAINS, type DomainScore } from '../../lib/types';
import {
  formatPercent,
  getRatingLevel,
  getShortDomainName,
} from '../ui/formatters';
import { RatingSymbol } from '../ui/RatingSymbol';
import { ViewAsTable } from './ViewAsTable';

export interface HeatMatrixRow {
  id: string;
  label: string;
  sublabel?: string;
  globalPct: number | null;
  evaluatedIndicators?: number;
  domains: DomainScore[];
}

export interface HeatMatrixProps {
  rows: HeatMatrixRow[];
  onSelectRow?: (id: string) => void;
  maxRows?: number;
  embedded?: boolean;
  className?: string;
}

export function HeatMatrix({
  rows,
  onSelectRow,
  maxRows,
  embedded = false,
  className = '',
}: HeatMatrixProps) {
  const visibleRows = typeof maxRows === 'number' ? rows.slice(0, maxRows) : rows;

  const tableColumns = [
    'Establecimiento',
    'Global',
    ...WASHFIT_DOMAINS.map((d) => getShortDomainName(d)),
  ];

  const tableRows = visibleRows.map((row) => {
    const byName = new Map(
      (row.domains || []).map((d) => [d.domain.trim().toLowerCase(), d])
    );
    return [
      row.sublabel ? `${row.label} (${row.sublabel})` : row.label,
      formatPercent(row.globalPct, {
        decimals: 0,
        evaluatedCount: row.evaluatedIndicators,
      }),
      ...WASHFIT_DOMAINS.map((dom) => {
        const d = byName.get(dom.toLowerCase());
        return formatPercent(d?.compliancePct ?? null, {
          decimals: 0,
          evaluatedCount: d?.evaluatedIndicators ?? 0,
        });
      }),
    ];
  });

  return (
    <div className={`space-y-3 ${className}`}>
      <div
        tabIndex={0}
        role="region"
        aria-label="Matriz de cumplimiento por establecimiento y dominio WASH FIT"
        className={
          embedded
            ? 'overflow-x-auto bg-[var(--surface)]'
            : 'overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--surface)]'
        }
      >
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="border-b border-[var(--border)] bg-[var(--bg)]">
              <th
                scope="col"
                className="sticky left-0 z-10 bg-[var(--bg)] px-3 py-2.5 text-left font-semibold text-[var(--text-muted)] min-w-[180px]"
              >
                Establecimiento
              </th>
              <th
                scope="col"
                className="px-2.5 py-2.5 text-center font-semibold text-[var(--text-muted)] whitespace-nowrap"
              >
                Global
              </th>
              {WASHFIT_DOMAINS.map((dom) => (
                <th
                  key={dom}
                  scope="col"
                  className="px-2 py-2.5 text-center font-semibold text-[var(--text-muted)] whitespace-nowrap"
                >
                  {getShortDomainName(dom)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {visibleRows.length === 0 ? (
              <tr>
                <td
                  colSpan={WASHFIT_DOMAINS.length + 2}
                  className="px-4 py-8 text-center text-sm text-[var(--text-subtle)]"
                >
                  Sin establecimientos en la selección actual.
                </td>
              </tr>
            ) : (
              visibleRows.map((row) => {
                const byName = new Map(
                  (row.domains || []).map((d) => [d.domain.trim().toLowerCase(), d])
                );
                const globalMeta = getRatingLevel(
                  row.globalPct,
                  row.evaluatedIndicators
                );

                return (
                  <tr key={row.id} className="hover:bg-[var(--bg)]/50">
                    <th
                      scope="row"
                      className="sticky left-0 z-10 bg-[var(--surface)] px-3 py-2 text-left font-normal border-r border-[var(--border)]"
                    >
                      {onSelectRow ? (
                        <button
                          type="button"
                          onClick={() => onSelectRow(row.id)}
                          className="text-left group w-full"
                        >
                          <span className="font-semibold text-[var(--brand)] group-hover:underline block truncate max-w-[220px]">
                            {row.label}
                          </span>
                          {row.sublabel && (
                            <span className="text-[11px] text-[var(--text-subtle)] block truncate max-w-[220px]">
                              {row.sublabel}
                            </span>
                          )}
                        </button>
                      ) : (
                        <div>
                          <span className="font-semibold text-[var(--text)] block truncate max-w-[220px]">
                            {row.label}
                          </span>
                          {row.sublabel && (
                            <span className="text-[11px] text-[var(--text-subtle)] block truncate max-w-[220px]">
                              {row.sublabel}
                            </span>
                          )}
                        </div>
                      )}
                    </th>

                    <td className="px-2 py-2 text-center tabular-nums">
                      <span
                        className={`inline-flex items-center justify-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-semibold border ${globalMeta.badgeClass}`}
                      >
                        <RatingSymbol level={globalMeta.key} size={11} />
                        <span>
                          {formatPercent(row.globalPct, {
                            decimals: 0,
                            evaluatedCount: row.evaluatedIndicators,
                          })}
                        </span>
                      </span>
                    </td>

                    {WASHFIT_DOMAINS.map((dom) => {
                      const d = byName.get(dom.toLowerCase());
                      const evalCount = d ? d.evaluatedIndicators : 0;
                      const pct = d && evalCount > 0 ? d.compliancePct : null;
                      const cellMeta = getRatingLevel(pct, evalCount);
                      const isNoData = cellMeta.key === 'sin_dato';

                      return (
                        <td key={dom} className="px-1.5 py-1.5 text-center tabular-nums">
                          <span
                            title={`${dom}: ${
                              isNoData
                                ? 'Sin dato'
                                : formatPercent(pct, {
                                    decimals: 0,
                                    evaluatedCount: evalCount,
                                  })
                            } (${cellMeta.label})`}
                            className={`inline-flex items-center justify-center w-full min-w-[44px] rounded px-1.5 py-1 text-[11px] font-semibold border ${
                              isNoData
                                ? 'striped-nodata border-[var(--rating-nodata-border)] text-[var(--rating-nodata-text)]'
                                : ''
                            }`}
                            style={
                              isNoData
                                ? undefined
                                : {
                                    backgroundColor: cellMeta.bgColor,
                                    borderColor: cellMeta.borderColor,
                                    color: cellMeta.textColor,
                                  }
                            }
                          >
                            {isNoData ? '–' : `${Math.round(pct as number)}%`}
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <ViewAsTable
        caption="Valores numéricos de la matriz de calor por establecimiento y dominio"
        columns={tableColumns}
        rows={tableRows}
      />
    </div>
  );
}
