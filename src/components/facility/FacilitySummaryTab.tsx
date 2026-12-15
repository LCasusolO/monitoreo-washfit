'use client';

import React, { useMemo } from 'react';
import { ChevronDown, Mail, Users } from 'lucide-react';
import { IndicatorResultBadge } from '@/components/ui/Badges';
import { BulletGraph } from '@/components/viz/BulletGraph';
import { Dumbbell } from '@/components/viz/Dumbbell';
import { ViewAsTable } from '@/components/viz/ViewAsTable';
import { formatDate, formatPercent } from '@/components/ui/formatters';
import type { FacilityInsightsResult } from '@/lib/insights';
import { WASHFIT_DOMAINS, type DomainScore, type FacilityDetail } from '@/lib/types';

export interface FacilitySummaryTabProps {
  facility: FacilityDetail;
  insights: FacilityInsightsResult;
  onGoToIndicators?: () => void;
}

export function FacilitySummaryTab({ facility, insights, onGoToIndicators }: FacilitySummaryTabProps) {
  const sortedDomains = useMemo<DomainScore[]>(() => {
    const byName = new Map((facility.domains || []).map((d) => [d.domain.trim().toLowerCase(), d]));
    const list: DomainScore[] = WASHFIT_DOMAINS.map(
      (name) =>
        byName.get(name.toLowerCase()) || {
          domain: name,
          totalIndicators: 0,
          evaluatedIndicators: 0,
          pointsAchieved: 0,
          compliancePct: 0,
        }
    );
    return list.sort((a, b) => {
      const aEval = a.evaluatedIndicators > 0;
      const bEval = b.evaluatedIndicators > 0;
      if (aEval !== bEval) return aEval ? -1 : 1;
      return a.compliancePct - b.compliancePct;
    });
  }, [facility.domains]);

  const topThreeGaps = insights.topGaps.slice(0, 3);
  const history = facility.complianceHistory || [];
  const hasHistoryEvolution = history.length > 1;
  const firstSnap = history[0];
  const lastSnap = history[history.length - 1];

  const domainTableRows = sortedDomains.map((d) => [
    d.domain,
    `${d.evaluatedIndicators}/${d.totalIndicators}`,
    d.evaluatedIndicators > 0
      ? formatPercent(d.compliancePct, { decimals: 0, evaluatedCount: d.evaluatedIndicators })
      : 'Sin dato',
  ]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section
          aria-labelledby="summary-domains-heading"
          className="lg:col-span-7 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4 print-break-inside-avoid"
        >
          <div>
            <h3 id="summary-domains-heading" className="text-base font-semibold text-[var(--text)]">
              Desempeño por dominio WASH FIT (de menor a mayor)
            </h3>
            <p className="text-xs font-normal text-[var(--text-muted)]">
              Línea vertical en 75 % (meta de Mejora Avanzada) · Ordenado para priorizar brechas
            </p>
          </div>

          <div className="space-y-3.5">
            {sortedDomains.map((d) => (
              <BulletGraph
                key={d.domain}
                label={d.domain}
                subtitle={`${d.evaluatedIndicators} de ${d.totalIndicators} indicadores evaluados`}
                value={d.evaluatedIndicators > 0 ? d.compliancePct : null}
                evaluatedCount={d.evaluatedIndicators}
                target={75}
              />
            ))}
          </div>

          <ViewAsTable
            caption="Cumplimiento por dominio WASH FIT (ordenado de menor a mayor)"
            columns={['Dominio', 'Evaluados', 'Cumplimiento']}
            rows={domainTableRows}
          />
        </section>

        <div className="lg:col-span-5 space-y-6">
          <section
            aria-labelledby="summary-gaps-heading"
            className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3 print-break-inside-avoid"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 id="summary-gaps-heading" className="text-base font-semibold text-[var(--text)]">
                Principales 3 brechas detectadas
              </h3>
              {onGoToIndicators && (
                <button
                  type="button"
                  onClick={onGoToIndicators}
                  className="text-xs font-semibold text-[var(--brand)] hover:text-[var(--brand-hover)]"
                >
                  Ir a Indicadores →
                </button>
              )}
            </div>

            {topThreeGaps.length === 0 ? (
              <p className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3.5 text-xs font-normal text-[var(--text-muted)]">
                {facility.evaluatedIndicators === 0
                  ? 'Sin indicadores evaluados en detalle para listar brechas.'
                  : 'No se registran indicadores en estado "No cumple" o "Parcial".'}
              </p>
            ) : (
              <ul className="space-y-2.5">
                {topThreeGaps.map((gap, idx) => (
                  <li key={`${gap.domain}-${idx}`} className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold tracking-wide text-[var(--brand)] uppercase">
                        {gap.domain}
                      </span>
                      <IndicatorResultBadge result={gap.result} />
                    </div>
                    <p className="text-xs font-semibold text-[var(--text)] leading-snug">{gap.indicator}</p>
                    {gap.findings && (
                      <p className="text-xs font-normal text-[var(--text-muted)] line-clamp-2">{gap.findings}</p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section
            aria-labelledby="summary-evolution-heading"
            className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3 print-break-inside-avoid"
          >
            <h3 id="summary-evolution-heading" className="text-base font-semibold text-[var(--text)]">
              Evolución respecto a la línea base
            </h3>

            {hasHistoryEvolution ? (
              <Dumbbell
                baselineLabel={`Línea base (${formatDate(firstSnap.date)})`}
                currentLabel={`Actual (${formatDate(lastSnap.date)})`}
                target={75}
                items={[
                  { label: 'Cumplimiento global', baseline: firstSnap.globalCompliancePct, current: lastSnap.globalCompliancePct },
                  { label: 'Cobertura evaluada', baseline: firstSnap.coveragePct, current: lastSnap.coveragePct },
                ]}
              />
            ) : (
              <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3.5 space-y-1.5">
                <p className="text-xs font-semibold text-[var(--text)]">
                  Línea base inicial ({formatDate(firstSnap?.date || facility.evaluationDate)})
                </p>
                <p className="text-xs font-normal text-[var(--text-muted)] tabular-nums">
                  Cumplimiento:{' '}
                  <span className="font-semibold text-[var(--text)]">
                    {formatPercent(facility.globalCompliancePct, { decimals: 0, evaluatedCount: facility.evaluatedIndicators })}
                  </span>{' '}
                  · Cobertura:{' '}
                  <span className="font-semibold text-[var(--text)]">
                    {formatPercent(facility.coveragePct, {
                      decimals: 0,
                      evaluatedCount: facility.totalIndicators > 0 ? facility.evaluatedIndicators : 0,
                    })}
                  </span>
                </p>
                <p className="text-xs font-normal text-[var(--text-subtle)]">
                  La comparación línea base → actual aparecerá cuando existan dos o más evaluaciones registradas.
                </p>
              </div>
            )}
          </section>
        </div>
      </div>

      <details open className="group rounded-xl border border-[var(--border)] bg-[var(--surface)]">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-sm font-semibold text-[var(--text)] hover:bg-[var(--bg)]/60 rounded-xl">
          <span className="inline-flex items-center gap-2">
            <Users className="h-4 w-4 text-[var(--brand)] shrink-0" aria-hidden="true" />
            <span>Equipo WASH FIT ({facility.team.length})</span>
          </span>
          <ChevronDown className="h-4 w-4 text-[var(--text-subtle)] transition-transform duration-150 group-open:rotate-180" aria-hidden="true" />
        </summary>
        <div className="border-t border-[var(--border)] p-5">
          {facility.team.length === 0 ? (
            <p className="text-xs font-normal text-[var(--text-muted)]">
              No se registraron integrantes del comité WASH FIT en el reporte.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {facility.team.map((member, idx) => (
                <div key={`${member.name}-${idx}`} className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3">
                  <p className="text-sm font-semibold text-[var(--text)]">{member.name}</p>
                  {member.role && <p className="text-xs font-normal text-[var(--brand)] mt-0.5">{member.role}</p>}
                  {member.responsibility && <p className="text-xs font-normal text-[var(--text-muted)] mt-1">{member.responsibility}</p>}
                  {member.email && (
                    <p className="mt-1 inline-flex items-center gap-1 text-xs text-[var(--text-subtle)]">
                      <Mail className="h-3 w-3" aria-hidden="true" />
                      <span>{member.email}</span>
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </details>
    </div>
  );
}
