'use client';

import React, { useMemo } from 'react';
import { LadderBar, type LadderBarItem } from '@/components/viz/LadderBar';
import {
  DotPlotByGroup,
  type DotPlotGroup,
} from '@/components/viz/DotPlotByGroup';
import { formatPercent } from '@/components/ui/formatters';
import type { DomainAverage, FacilitySummary } from '@/lib/types';

export interface RegionalAnalysisSectionProps {
  domainAverages: DomainAverage[];
  facilities: FacilitySummary[];
  weakestDomain?: { domain: string; avgCompliancePct: number } | null;
  className?: string;
}

function computeAverage(values: number[]): number | null {
  if (values.length === 0) return null;
  const sum = values.reduce((acc, v) => acc + v, 0);
  return sum / values.length;
}

export function RegionalAnalysisSection({
  domainAverages,
  facilities,
  weakestDomain,
  className = '',
}: RegionalAnalysisSectionProps) {
  const ladderItems: LadderBarItem[] = useMemo(
    () =>
      domainAverages.map((d) => ({
        label: d.domain,
        pct: d.facilitiesEvaluated > 0 ? d.avgCompliancePct : null,
        evaluatedCount: d.evaluatedIndicators,
        totalCount: d.totalIndicators,
        facilitiesCount: d.facilitiesEvaluated,
      })),
    [domainAverages]
  );

  const countryGroups: DotPlotGroup[] = useMemo(() => {
    const grouped = new Map<
      string,
      { group: string; code?: string; values: number[] }
    >();

    for (const f of facilities) {
      const existing = grouped.get(f.country) || {
        group: f.country,
        code: f.countryCode || undefined,
        values: [],
      };
      if (f.evaluatedIndicators > 0 && Number.isFinite(f.globalCompliancePct)) {
        existing.values.push(f.globalCompliancePct);
      }
      grouped.set(f.country, existing);
    }

    return Array.from(grouped.values()).map((entry) => {
      const avg = computeAverage(entry.values);
      return {
        group: entry.group,
        code: entry.code,
        values: entry.values,
        average: avg,
        median: avg,
        n: entry.values.length,
      };
    });
  }, [facilities]);

  const ladderTitle = weakestDomain
    ? `${weakestDomain.domain} concentra la mayor brecha regional (${formatPercent(
        weakestDomain.avgCompliancePct,
        { decimals: 0, evaluatedCount: 1 }
      )})`
    : 'Escalera de cumplimiento por los 7 dominios WASH FIT';

  const ladderSubtitle = `${facilities.length} ${
    facilities.length === 1 ? 'establecimiento' : 'establecimientos'
  } · Umbrales 55 % y 75 %`;

  const countriesWithData = countryGroups.filter(
    (g) => (g.average ?? g.median) !== null
  );
  const highestCountry =
    countriesWithData.length > 0
      ? countriesWithData.reduce((best, cur) =>
          ((cur.average ?? cur.median) ?? -1) >
          ((best.average ?? best.median) ?? -1)
            ? cur
            : best
        )
      : null;

  const dotTitle = highestCountry
    ? `Distribución por país: ${highestCountry.group} lidera con promedio de ${formatPercent(
        highestCountry.average ?? highestCountry.median,
        { decimals: 0, evaluatedCount: highestCountry.n }
      )}`
    : 'Distribución de cumplimiento por país';

  const dotSubtitle = `${countryGroups.length} ${
    countryGroups.length === 1 ? 'país' : 'países'
  } · Umbrales 55 % y 75 %`;

  return (
    <section
      aria-label="Análisis regional"
      className={`space-y-4 ${className}`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold text-[var(--text)]">
          Análisis regional por dominio y país
        </h2>
        <p className="text-xs font-normal text-[var(--text-subtle)]">
          Comparación sobre escala común 0–100 %
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
        <LadderBar
          items={ladderItems}
          title={ladderTitle}
          subtitle={ladderSubtitle}
          showItemCount={false}
          tableCaption="Cumplimiento promedio por dominio WASH FIT"
        />
        <DotPlotByGroup
          groups={countryGroups}
          target={75}
          title={dotTitle}
          subtitle={dotSubtitle}
        />
      </div>
    </section>
  );
}
