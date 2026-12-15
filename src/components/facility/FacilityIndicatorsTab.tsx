'use client';

import React, { useMemo, useState } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import { EmptyState, IndicatorResultBadge } from '@/components/ui/Badges';
import type { FacilityDetail, IndicatorEvaluation, IndicatorResult } from '@/lib/types';

const RESULT_ORDER: Record<IndicatorResult, number> = { 'No cumple': 0, Parcial: 1, Cumple: 2, 'No aplica': 3 };

export interface FacilityIndicatorsTabProps {
  facility: FacilityDetail;
}

export function FacilityIndicatorsTab({ facility }: FacilityIndicatorsTabProps) {
  const [search, setSearch] = useState('');
  const [domainFilter, setDomainFilter] = useState('');
  const [showCumple, setShowCumple] = useState<Record<string, boolean>>({});
  const [showNa, setShowNa] = useState<Record<string, boolean>>({});

  const domains = useMemo(
    () => Array.from(new Set(facility.indicators.map((i) => i.domain).filter(Boolean))),
    [facility.indicators]
  );

  const groupedByDomain = useMemo(() => {
    const q = search.trim().toLowerCase();
    const map = new Map<string, IndicatorEvaluation[]>();
    for (const ind of facility.indicators) {
      if (domainFilter && ind.domain !== domainFilter) continue;
      if (q && !`${ind.domain} ${ind.indicator} ${ind.findings}`.toLowerCase().includes(q)) continue;
      const list = map.get(ind.domain) || [];
      list.push(ind);
      map.set(ind.domain, list);
    }
    return Array.from(map.entries()).map(([domain, items]) => {
      const sorted = items.slice().sort((a, b) => (RESULT_ORDER[a.result] ?? 9) - (RESULT_ORDER[b.result] ?? 9));
      return {
        domain,
        all: sorted,
        gaps: sorted.filter((i) => i.result === 'No cumple' || i.result === 'Parcial'),
        cumple: sorted.filter((i) => i.result === 'Cumple'),
        noAplica: sorted.filter((i) => i.result === 'No aplica'),
      };
    });
  }, [facility.indicators, domainFilter, search]);

  if (facility.indicators.length === 0) {
    return (
      <EmptyState
        title="Sin indicadores detallados registrados"
        description="Este establecimiento no contiene la tabla individual de indicadores."
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-subtle)]" aria-hidden="true" />
          <label htmlFor="ind-search" className="visually-hidden">Buscar indicador o hallazgo</label>
          <input
            id="ind-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar indicador o hallazgo..."
            className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] pl-9 pr-3 py-1.5 text-sm text-[var(--text)] focus:border-[var(--brand-accent)] focus:outline-none min-h-[36px]"
          />
        </div>
        <div>
          <label htmlFor="ind-domain" className="visually-hidden">Filtrar por dominio</label>
          <select
            id="ind-domain"
            value={domainFilter}
            onChange={(e) => setDomainFilter(e.target.value)}
            className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-sm text-[var(--text)] focus:border-[var(--brand-accent)] focus:outline-none min-h-[36px]"
          >
            <option value="">Todos los dominios ({domains.length})</option>
            {domains.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
        </div>
      </div>

      {groupedByDomain.length === 0 ? (
        <EmptyState
          title="Sin indicadores para el filtro aplicado"
          description="Pruebe limpiar la búsqueda o cambiar el dominio seleccionado."
          action={
            <button
              type="button"
              onClick={() => { setSearch(''); setDomainFilter(''); }}
              className="rounded-lg bg-[var(--brand)] px-4 py-2 text-sm font-semibold text-[var(--surface)] hover:bg-[var(--brand-hover)]"
            >
              Mostrar todos
            </button>
          }
        />
      ) : (
        <div className="space-y-3">
          {groupedByDomain.map(({ domain, all, gaps, cumple, noAplica }) => {
            const isSearching = Boolean(search.trim());
            const includeCumple = isSearching || Boolean(showCumple[domain]);
            const includeNa = isSearching || Boolean(showNa[domain]);
            const visible = all.filter((i) => {
              if (i.result === 'No cumple' || i.result === 'Parcial') return true;
              return i.result === 'Cumple' ? includeCumple : includeNa;
            });

            return (
              <details key={domain} open className="group rounded-xl border border-[var(--border)] bg-[var(--surface)]">
                <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 px-5 py-3.5 hover:bg-[var(--bg)]/60 rounded-xl">
                  <span className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--text)]">
                    <ChevronDown className="h-4 w-4 text-[var(--text-subtle)] transition-transform duration-150 -rotate-90 group-open:rotate-0" aria-hidden="true" />
                    <span>{domain}</span>
                  </span>
                  <span className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
                    <span className="rounded-md border border-[var(--rating-low-border)] bg-[var(--rating-low-bg)] px-2 py-0.5 font-semibold text-[var(--rating-low-text)]">
                      {gaps.length} brechas
                    </span>
                    <span className="text-[var(--text-muted)]">{cumple.length} cumplen · {all.length} total</span>
                  </span>
                </summary>

                <div className="border-t border-[var(--border)] divide-y divide-[var(--border)]">
                  {visible.length === 0 ? (
                    <p className="px-5 py-4 text-xs font-normal text-[var(--text-muted)]">
                      Todos los indicadores evaluados en este dominio cumplen actualmente.
                    </p>
                  ) : (
                    visible.map((ind, idx) => (
                      <div key={ind.id || `${domain}-${idx}`} className="px-5 py-3.5 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <IndicatorResultBadge result={ind.result} />
                          <p className="text-sm font-semibold text-[var(--text)] leading-snug">{ind.indicator}</p>
                        </div>
                        <p className="text-xs font-normal text-[var(--text-muted)] leading-relaxed">
                          {ind.findings || 'Sin hallazgos registrados.'}
                        </p>
                      </div>
                    ))
                  )}

                  {!isSearching && (cumple.length > 0 || noAplica.length > 0) && (
                    <div className="flex flex-wrap items-center gap-4 bg-[var(--bg)] px-5 py-2.5 text-xs">
                      {cumple.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setShowCumple((prev) => ({ ...prev, [domain]: !prev[domain] }))}
                          className="font-semibold text-[var(--brand)] hover:text-[var(--brand-hover)]"
                        >
                          {includeCumple ? `Ocultar los que cumplen (${cumple.length})` : `Mostrar los que cumplen (${cumple.length})`}
                        </button>
                      )}
                      {noAplica.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setShowNa((prev) => ({ ...prev, [domain]: !prev[domain] }))}
                          className="font-normal text-[var(--text-muted)] hover:text-[var(--text)]"
                        >
                          {includeNa ? `Ocultar No aplica (${noAplica.length})` : `No aplica (${noAplica.length})`}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </details>
            );
          })}
        </div>
      )}
    </div>
  );
}
