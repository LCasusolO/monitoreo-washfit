import {
  formatDate,
  formatPercent,
  getRatingLevel,
} from '../components/ui/formatters';
import type {
  ActivityLogEntry,
  ComplianceSnapshot,
  DashboardKPIs,
  DomainAverage,
  FacilityDetail,
  FacilitySummary,
  IndicatorResult,
  MonitoringAlert,
  MonitoringMapPoint,
} from './types';

export interface InsightChip {
  id: string;
  label: string;
  tone: 'good' | 'mid' | 'low' | 'info' | 'neutral';
  href?: string;
}

export interface RegionalInsightsResult {
  headline: string;
  contextLine: string;
  keyMessages: string[];
  weakestDomain: { domain: string; avgCompliancePct: number } | null;
  topPriorityFacilities: Array<{
    id: string;
    name: string;
    country: string;
    reason: string;
    score: number;
  }>;
  whatChangedChips: InsightChip[];
}

export interface FacilityInsightsResult {
  headline: string;
  contextLine: string;
  indicatorsNeeded: {
    currentPct: number | null;
    targetPct: 55 | 75 | null;
    targetLabel: string | null;
    pointsNeeded: number;
    minIndicatorsToFlip: number;
    summaryText: string;
  };
  topGaps: Array<{
    domain: string;
    indicator: string;
    findings: string;
    result: IndicatorResult;
  }>;
  whatChangedChips: InsightChip[];
}

export function whatChanged(params: {
  complianceHistory?: ComplianceSnapshot[];
  recentActivity?: ActivityLogEntry[];
  delayedActionsCount?: number;
}): InsightChip[] {
  const chips: InsightChip[] = [];
  const history = params.complianceHistory || [];

  if (history.length >= 2) {
    const first = history[0];
    const latest = history[history.length - 1];
    const delta = Math.round(latest.globalCompliancePct - first.globalCompliancePct);
    const sign = delta > 0 ? '+' : '';
    chips.push({
      id: 'history-delta',
      label: `Evolución: ${sign}${delta} pts desde línea base`,
      tone: delta > 0 ? 'good' : delta < 0 ? 'low' : 'neutral',
    });
  }

  if (typeof params.delayedActionsCount === 'number' && params.delayedActionsCount > 0) {
    chips.push({
      id: 'delayed-actions',
      label: `${params.delayedActionsCount} ${
        params.delayedActionsCount === 1 ? 'acción atrasada' : 'acciones atrasadas'
      }`,
      tone: 'low',
    });
  }

  const activity = params.recentActivity || [];
  if (activity.length > 0) {
    const monitoringCount = activity.filter(
      (a) => a.eventType === 'monitoring_recorded'
    ).length;
    const reevalCount = activity.filter(
      (a) => a.eventType === 'indicator_reevaluated'
    ).length;
    const actionUpdateCount = activity.filter(
      (a) => a.eventType === 'action_updated'
    ).length;

    if (monitoringCount > 0) {
      chips.push({
        id: 'recent-monitoring',
        label: `${monitoringCount} ${
          monitoringCount === 1 ? 'ronda de revisión reciente' : 'rondas de revisión recientes'
        }`,
        tone: 'info',
      });
    }
    if (reevalCount > 0) {
      chips.push({
        id: 'recent-reeval',
        label: `${reevalCount} ${
          reevalCount === 1 ? 'indicador reevaluado' : 'indicadores reevaluados'
        }`,
        tone: 'good',
      });
    }
    if (actionUpdateCount > 0 && chips.length < 4) {
      chips.push({
        id: 'recent-actions',
        label: `${actionUpdateCount} ${
          actionUpdateCount === 1 ? 'avance en plan' : 'avances en planes'
        }`,
        tone: 'info',
      });
    }
  }

  if (chips.length === 0) {
    chips.push({
      id: 'baseline-active',
      label: 'Línea base consolidada',
      tone: 'neutral',
    });
  }

  return chips.slice(0, 4);
}

export function indicatorsToNextLevel(
  facility: Pick<
    FacilityDetail,
    'evaluatedIndicators' | 'globalCompliancePct' | 'indicators' | 'domains'
  >
): FacilityInsightsResult['indicatorsNeeded'] {
  const evaluated = Number(facility.evaluatedIndicators) || 0;
  if (evaluated <= 0) {
    return {
      currentPct: null,
      targetPct: null,
      targetLabel: null,
      pointsNeeded: 0,
      minIndicatorsToFlip: 0,
      summaryText: 'Sin indicadores evaluados',
    };
  }

  const currentPct = Number(facility.globalCompliancePct) || 0;
  let pointsAchieved = 0;

  if (facility.indicators && facility.indicators.length > 0) {
    for (const ind of facility.indicators) {
      if (ind.result === 'Cumple') pointsAchieved += 2;
      else if (ind.result === 'Parcial') pointsAchieved += 1;
    }
  } else if (facility.domains && facility.domains.length > 0) {
    pointsAchieved = facility.domains.reduce(
      (sum, d) => sum + (Number(d.pointsAchieved) || 0),
      0
    );
  }

  if (pointsAchieved === 0 && currentPct > 0) {
    pointsAchieved = Math.round((currentPct / 100) * (evaluated * 2));
  }

  if (currentPct >= 75) {
    return {
      currentPct,
      targetPct: null,
      targetLabel: null,
      pointsNeeded: 0,
      minIndicatorsToFlip: 0,
      summaryText: 'Nivel Mejora Avanzada alcanzado (≥75 %)',
    };
  }

  const targetPct: 55 | 75 = currentPct < 55 ? 55 : 75;
  const targetLabel =
    targetPct === 55 ? 'En Proceso de Mejora' : 'Mejora Avanzada';
  const maxPoints = evaluated * 2;
  const targetPoints = Math.ceil((targetPct / 100) * maxPoints);
  const pointsNeeded = Math.max(0, targetPoints - pointsAchieved);
  const minIndicatorsToFlip = Math.ceil(pointsNeeded / 2);

  const summaryText =
    minIndicatorsToFlip > 0
      ? `Faltan ${minIndicatorsToFlip} ${
          minIndicatorsToFlip === 1 ? 'indicador cumplido' : 'indicadores cumplidos'
        } para alcanzar ${targetLabel} (≥${targetPct} %)`
      : `Próximo a alcanzar ${targetLabel} (≥${targetPct} %)`;

  return {
    currentPct,
    targetPct,
    targetLabel,
    pointsNeeded,
    minIndicatorsToFlip,
    summaryText,
  };
}

export function buildRegionalInsights(params: {
  facilities: FacilitySummary[];
  domainAverages: DomainAverage[];
  kpis: DashboardKPIs;
  points?: MonitoringMapPoint[];
  alerts?: MonitoringAlert[];
  recentActivity?: ActivityLogEntry[];
  countryFilter?: string;
}): RegionalInsightsResult {
  const {
    facilities,
    domainAverages,
    kpis,
    points,
    alerts,
    recentActivity,
    countryFilter,
  } = params;

  if (facilities.length === 0 || kpis.totalFacilities === 0) {
    return {
      headline: 'Sin establecimientos evaluados en el filtro actual',
      contextLine: '0 establecimientos en la selección actual',
      keyMessages: [
        'No se encontraron establecimientos que coincidan con los filtros activos.',
        'Ajuste los filtros de país o estado para visualizar el desempeño regional.',
      ],
      weakestDomain: null,
      topPriorityFacilities: [],
      whatChangedChips: [
        {
          id: 'empty-filter',
          label: 'Sin establecimientos en el filtro',
          tone: 'neutral',
        },
      ],
    };
  }

  const evaluatedDomains = domainAverages
    .filter((d) => d.facilitiesEvaluated > 0)
    .slice()
    .sort((a, b) => a.avgCompliancePct - b.avgCompliancePct);

  const weakestDomain =
    evaluatedDomains.length > 0
      ? {
          domain: evaluatedDomains[0].domain,
          avgCompliancePct: evaluatedDomains[0].avgCompliancePct,
        }
      : null;

  const evaluatedFacilities = facilities.filter((f) => f.evaluatedIndicators > 0);
  const evaluatedCount = evaluatedFacilities.length;
  const ratingMeta = getRatingLevel(kpis.avgGlobalCompliancePct, evaluatedCount);
  const countriesCount = new Set(facilities.map((f) => f.country)).size;

  const pctLabel = formatPercent(kpis.avgGlobalCompliancePct, {
    decimals: 0,
    evaluatedCount,
  });

  const scopePrefix =
    countryFilter && countryFilter !== 'ALL'
      ? `${countryFilter} alcanza ${pctLabel} de cumplimiento`
      : `Cumplimiento regional de ${pctLabel}`;

  const headline =
    evaluatedCount === 0
      ? 'Sin establecimientos con indicadores evaluados en la selección'
      : `${scopePrefix} (${ratingMeta.label})`;

  const contextLine = `${facilities.length} ${
    facilities.length === 1 ? 'establecimiento' : 'establecimientos'
  } · ${countriesCount} ${countriesCount === 1 ? 'país' : 'países'}`;

  const pointMap = new Map((points || []).map((p) => [p.id, p]));
  const alertCountMap = new Map<string, number>();
  for (const a of alerts || []) {
    alertCountMap.set(a.facilityId, (alertCountMap.get(a.facilityId) || 0) + 1);
  }

  const topPriorityFacilities = facilities
    .map((f) => {
      const pt = pointMap.get(f.id);
      const status = pt?.monitoringStatus || f.monitoringStatus || 'en_seguimiento';
      const statusBonus =
        status === 'critico' ? 100 : status === 'alerta' ? 50 : status === 'en_seguimiento' ? 10 : 0;
      const complianceGap =
        f.evaluatedIndicators > 0 ? Math.max(0, 100 - f.globalCompliancePct) : 0;
      const score =
        statusBonus +
        f.delayedActionsCount * 8 +
        f.highRisksCount * 3 +
        Math.round(complianceGap * 0.6) +
        (alertCountMap.get(f.id) || 0);

      const reasons: string[] = [];
      if (f.evaluatedIndicators > 0 && f.globalCompliancePct < 75) {
        reasons.push(
          `Cumplimiento ${formatPercent(f.globalCompliancePct, {
            evaluatedCount: f.evaluatedIndicators,
          })}`
        );
      }
      if (f.delayedActionsCount > 0) {
        reasons.push(
          `${f.delayedActionsCount} ${
            f.delayedActionsCount === 1 ? 'acción atrasada' : 'acciones atrasadas'
          }`
        );
      }
      if (f.highRisksCount > 0) {
        reasons.push(`${f.highRisksCount} riesgos altos`);
      }
      if (reasons.length === 0) {
        reasons.push(
          f.evaluatedIndicators > 0
            ? `Seguimiento continuo (${formatPercent(f.globalCompliancePct, {
                evaluatedCount: f.evaluatedIndicators,
              })})`
            : 'Sin indicadores evaluados'
        );
      }

      return {
        id: f.id,
        name: f.name,
        country: f.country,
        reason: reasons.slice(0, 2).join(' · '),
        score,
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  const keyMessages: string[] = [];
  if (evaluatedCount > 0) {
    const advancedCount = evaluatedFacilities.filter(
      (f) => getRatingLevel(f.globalCompliancePct, f.evaluatedIndicators).key === 'avanzada'
    ).length;
    const priorityCount = evaluatedFacilities.filter(
      (f) => getRatingLevel(f.globalCompliancePct, f.evaluatedIndicators).key === 'prioritaria'
    ).length;
    keyMessages.push(
      `El promedio regional alcanza ${formatPercent(kpis.avgGlobalCompliancePct, {
        decimals: 1,
        evaluatedCount,
      })} (${ratingMeta.label}), con ${advancedCount} de ${evaluatedCount} establecimientos en Mejora Avanzada y ${priorityCount} en prioridad inmediata.`
    );
  } else {
    keyMessages.push(
      'Cumplimiento global: Sin dato (ningún establecimiento cuenta con indicadores evaluados en la selección).'
    );
  }

  if (weakestDomain) {
    const strongestDomain = evaluatedDomains[evaluatedDomains.length - 1];
    keyMessages.push(
      `${weakestDomain.domain} registra el menor desempeño promedio (${formatPercent(
        weakestDomain.avgCompliancePct,
        { decimals: 1, evaluatedCount: 1 }
      )}), frente a ${strongestDomain.domain} (${formatPercent(
        strongestDomain.avgCompliancePct,
        { decimals: 1, evaluatedCount: 1 }
      )}).`
    );
  } else {
    keyMessages.push('Desempeño por dominio: Sin dato disponible para los criterios filtrados.');
  }

  if (kpis.totalActions > 0) {
    keyMessages.push(
      `Se registran ${kpis.completedActions} de ${kpis.totalActions} acciones completadas (${formatPercent(
        kpis.completedActionsPct,
        { decimals: 1, evaluatedCount: kpis.totalActions }
      )}) y ${kpis.delayedActions} acciones atrasadas que requieren seguimiento.`
    );
  } else {
    keyMessages.push('Planes de mejora: sin acciones registradas en la selección actual.');
  }

  if (topPriorityFacilities.length > 0) {
    const topNames = topPriorityFacilities
      .slice(0, 3)
      .map((f) => f.name)
      .join(', ');
    keyMessages.push(`Prioridad de intervención inmediata concentrada en: ${topNames}.`);
  }

  const attentionCount = facilities.filter(
    (f) => f.monitoringStatus === 'critico' || f.monitoringStatus === 'alerta'
  ).length;

  const whatChangedChips = whatChanged({
    recentActivity,
    delayedActionsCount: kpis.delayedActions,
  });

  if (attentionCount > 0 && whatChangedChips.length < 4) {
    whatChangedChips.unshift({
      id: 'attention-facilities',
      label: `${attentionCount} ${
        attentionCount === 1 ? 'establecimiento requiere atención' : 'establecimientos requieren atención'
      }`,
      tone: 'mid',
    });
  }

  return {
    headline,
    contextLine,
    keyMessages: keyMessages.slice(0, 4),
    weakestDomain,
    topPriorityFacilities,
    whatChangedChips: whatChangedChips.slice(0, 4),
  };
}

export function buildFacilityInsights(facility: FacilityDetail): FacilityInsightsResult {
  const indicatorsNeeded = indicatorsToNextLevel(facility);
  const evaluated = Number(facility.evaluatedIndicators) || 0;
  const level = getRatingLevel(facility.globalCompliancePct, evaluated);

  const headline =
    evaluated <= 0
      ? `${facility.name} aún no registra indicadores evaluados`
      : indicatorsNeeded.targetLabel
        ? `${facility.name} registra ${formatPercent(facility.globalCompliancePct, {
            evaluatedCount: evaluated,
          })} (${level.label}); ${indicatorsNeeded.summaryText.toLowerCase()}`
        : `${facility.name} alcanza ${formatPercent(facility.globalCompliancePct, {
            evaluatedCount: evaluated,
          })} y se mantiene en Mejora Avanzada`;

  const contextLine = `${facility.country}${
    facility.region ? ` · ${facility.region}` : ''
  } · ${facility.facilityType} · Evaluación: ${formatDate(
    facility.evaluationDate
  )} · ${evaluated} de ${facility.totalIndicators} indicadores evaluados`;

  const topGaps = (facility.indicators || [])
    .filter((i) => i.result === 'No cumple' || i.result === 'Parcial')
    .slice()
    .sort((a, b) => {
      const rank = (r: IndicatorResult) => (r === 'No cumple' ? 0 : 1);
      return rank(a.result) - rank(b.result);
    })
    .slice(0, 5)
    .map((i) => ({
      domain: i.domain,
      indicator: i.indicator,
      findings: i.findings,
      result: i.result,
    }));

  const delayedActionsCount = (facility.actions || []).filter(
    (a) => a.isOverdue || a.status === 'Retrasado'
  ).length;

  const whatChangedChips = whatChanged({
    complianceHistory: facility.complianceHistory,
    recentActivity: facility.activityLog,
    delayedActionsCount,
  });

  return {
    headline,
    contextLine,
    indicatorsNeeded,
    topGaps,
    whatChangedChips,
  };
}

export function buildInsights(
  params: { scope: 'regional' } & Parameters<typeof buildRegionalInsights>[0]
): RegionalInsightsResult;
export function buildInsights(
  params: { scope: 'facility'; facility: FacilityDetail }
): FacilityInsightsResult;
export function buildInsights(
  params:
    | ({ scope: 'regional' } & Parameters<typeof buildRegionalInsights>[0])
    | { scope: 'facility'; facility: FacilityDetail }
): RegionalInsightsResult | FacilityInsightsResult {
  if (params.scope === 'facility') {
    return buildFacilityInsights(params.facility);
  }
  const { scope: _scope, ...regionalParams } = params;
  void _scope;
  return buildRegionalInsights(regionalParams);
}
