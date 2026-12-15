'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpDown,
  ChevronDown,
  Grid3X3,
  List as ListIcon,
  Map as MapIcon,
  Maximize2,
  RotateCcw,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { FilterBar } from '@/components/ui/FilterBar';
import type { FilterChipItem } from '@/components/ui/FilterChips';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { EmptyState } from '@/components/ui/EmptyState';
import {
  MonitoringStatusBadge,
  ProgressBar,
  RatingBadge,
} from '@/components/ui/Badges';
import {
  SkeletonCard,
  SkeletonKpiStrip,
  SkeletonMap,
} from '@/components/ui/Skeleton';
import {
  formatPercent,
  getMonitoringStatusMeta,
  getRatingLevel,
} from '@/components/ui/formatters';
import { InsightHeader } from '@/components/viz/InsightHeader';
import { KpiStat } from '@/components/viz/KpiStat';
import { RatingSymbol } from '@/components/ui/RatingSymbol';
import { HeatMatrix } from '@/components/viz/HeatMatrix';
import { HeatStrip } from '@/components/viz/HeatStrip';
import { WashfitMap, type MapLayerMode } from '@/components/map/WashfitMap';
import { FacilityOperationalDrawer } from '@/components/monitoring/FacilityOperationalDrawer';
import { ActivityFeed } from '@/components/monitoring/ActivityFeed';
import {
  PriorityActionList,
  type PriorityActionItem,
} from '@/components/dashboard/PriorityActionList';
import { RegionalAnalysisSection } from '@/components/dashboard/RegionalAnalysisSection';
import { useGlobalFilters, validateVista } from '@/lib/filters';
import { buildInsights } from '@/lib/insights';
import {
  WASHFIT_DOMAINS,
  type DashboardKPIs,
  type DashboardResponse,
  type DomainAverage,
  type FacilitySummary,
  type MonitoringCenterResponse,
  type MonitoringMapPoint,
} from '@/lib/types';

type VistaMode = 'mapa' | 'matriz' | 'lista';
type SortField = 'name' | 'status' | 'compliance' | 'delayed';

const LAYER_OPTIONS: Array<{ key: MapLayerMode; label: string }> = [
  { key: 'status', label: 'Estado' },
  { key: 'compliance', label: 'Cumplimiento' },
  { key: 'delays', label: 'Atrasos' },
  { key: 'risks', label: 'Riesgos altos' },
];

const STATUS_PRIORITY: Record<string, number> = {
  critico: 0,
  alerta: 1,
  en_seguimiento: 2,
  al_dia: 3,
};

function computeFilteredDomainAverages(
  facilities: FacilitySummary[]
): DomainAverage[] {
  return WASHFIT_DOMAINS.map((domainName) => {
    let facilitiesEvaluated = 0;
    let pctSum = 0;
    let totalIndicators = 0;
    let evaluatedIndicators = 0;

    for (const f of facilities) {
      const dom = (f.domains || []).find(
        (d) => d.domain.trim().toLowerCase() === domainName.toLowerCase()
      );
      if (dom) {
        totalIndicators += Number(dom.totalIndicators) || 0;
        evaluatedIndicators += Number(dom.evaluatedIndicators) || 0;
        if (dom.evaluatedIndicators > 0) {
          facilitiesEvaluated += 1;
          pctSum += Number(dom.compliancePct) || 0;
        }
      }
    }

    return {
      domain: domainName,
      avgCompliancePct:
        facilitiesEvaluated > 0
          ? Math.round((pctSum / facilitiesEvaluated) * 10) / 10
          : 0,
      facilitiesEvaluated,
      totalIndicators,
      evaluatedIndicators,
    };
  });
}

function computeFilteredKpis(
  facilities: FacilitySummary[],
  baseKpis: DashboardKPIs
): DashboardKPIs {
  const totalFacilities = facilities.length;
  if (totalFacilities === 0) {
    return {
      ...baseKpis,
      totalFacilities: 0,
      avgGlobalCompliancePct: 0,
      avgCoveragePct: 0,
      totalActions: 0,
      completedActions: 0,
      completedActionsPct: 0,
      delayedActions: 0,
      criticalGapsCount: 0,
      monitoringRecordsCount: 0,
    };
  }

  const evaluated = facilities.filter((f) => f.evaluatedIndicators > 0);
  const avgGlobalCompliancePct =
    evaluated.length > 0
      ? Math.round(
          (evaluated.reduce((s, f) => s + f.globalCompliancePct, 0) /
            evaluated.length) *
            10
        ) / 10
      : 0;
  const avgCoveragePct =
    Math.round(
      (facilities.reduce((s, f) => s + f.coveragePct, 0) / totalFacilities) * 10
    ) / 10;

  const totalActions = facilities.reduce((s, f) => s + f.actionsCount, 0);
  const completedActions = facilities.reduce(
    (s, f) => s + f.completedActionsCount,
    0
  );
  const delayedActions = facilities.reduce(
    (s, f) => s + f.delayedActionsCount,
    0
  );
  const completedActionsPct =
    totalActions > 0
      ? Math.round((completedActions / totalActions) * 1000) / 10
      : 0;
  const criticalGapsCount = facilities.reduce(
    (s, f) => s + f.highRisksCount,
    0
  );
  const monitoringRecordsCount = facilities.reduce(
    (s, f) => s + f.monitoringCount,
    0
  );

  return {
    ...baseKpis,
    totalFacilities,
    avgGlobalCompliancePct,
    avgCoveragePct,
    totalActions,
    completedActions,
    completedActionsPct,
    delayedActions,
    criticalGapsCount,
    monitoringRecordsCount,
  };
}

function MonitoringHomeContent() {
  const { pais, facility, vista, estado, q, setFilter, clearFilters } =
    useGlobalFilters();

  const activeVista: VistaMode = validateVista(
    vista,
    ['mapa', 'matriz', 'lista'] as const,
    'mapa'
  );

  const [center, setCenter] = useState<MonitoringCenterResponse | null>(null);
  const [analytics, setAnalytics] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [mapLayer, setMapLayer] = useState<MapLayerMode>('status');
  const [sortField, setSortField] = useState<SortField>('status');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [centerRes, dashRes] = await Promise.all([
        fetch('/api/monitoring-center', { cache: 'no-store' }),
        fetch('/api/dashboard', { cache: 'no-store' }),
      ]);

      if (!centerRes.ok) {
        throw new Error('Error al cargar los datos de monitoreo regional.');
      }
      const centerJson: MonitoringCenterResponse = await centerRes.json();
      setCenter(centerJson);

      if (dashRes.ok) {
        const dashJson: DashboardResponse = await dashRes.json();
        setAnalytics(dashJson);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Error de conexión con el servidor.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const allPoints = useMemo(() => center?.points ?? [], [center]);

  const facilitySummaryMap = useMemo(() => {
    const map = new Map<string, FacilitySummary>();
    for (const f of analytics?.facilityRanking ?? []) {
      map.set(f.id, f);
    }
    return map;
  }, [analytics]);

  const filteredPoints = useMemo(() => {
    const query = q.trim().toLowerCase();
    return allPoints
      .filter((p) => {
        if (pais && p.country !== pais && p.countryCode !== pais) return false;
        if (estado && p.monitoringStatus !== estado) return false;
        if (query) {
          const hay =
            `${p.name} ${p.country} ${p.region} ${p.facilityType}`.toLowerCase();
          if (!hay.includes(query)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const pA = STATUS_PRIORITY[a.monitoringStatus] ?? 9;
        const pB = STATUS_PRIORITY[b.monitoringStatus] ?? 9;
        if (pA !== pB) return pA - pB;
        if (b.delayedActions !== a.delayedActions) {
          return b.delayedActions - a.delayedActions;
        }
        return a.globalCompliancePct - b.globalCompliancePct;
      });
  }, [allPoints, pais, estado, q]);

  const filteredPointMap = useMemo(
    () => new Map(filteredPoints.map((p) => [p.id, p])),
    [filteredPoints]
  );

  const filteredFacilities = useMemo(() => {
    const list = analytics?.facilityRanking ?? [];
    return list.filter((f) => filteredPointMap.has(f.id));
  }, [analytics, filteredPointMap]);

  const hasFilters = Boolean(pais || estado || q.trim());

  const effectiveKpis = useMemo(() => {
    const base: DashboardKPIs = analytics?.kpis ?? {
      totalFacilities: allPoints.length,
      avgGlobalCompliancePct: 0,
      avgCoveragePct: 0,
      totalActions: 0,
      completedActions: 0,
      completedActionsPct: 0,
      delayedActions: 0,
      criticalGapsCount: 0,
      totalBudget: 0,
      monitoringRecordsCount: 0,
    };
    if (!hasFilters && analytics) return analytics.kpis;
    return computeFilteredKpis(filteredFacilities, base);
  }, [analytics, allPoints.length, filteredFacilities, hasFilters]);

  const effectiveDomainAverages = useMemo(() => {
    if (!hasFilters && analytics) return analytics.domainAverages;
    return computeFilteredDomainAverages(filteredFacilities);
  }, [analytics, filteredFacilities, hasFilters]);

  const filteredAlerts = useMemo(
    () =>
      (center?.alerts ?? []).filter((a) => filteredPointMap.has(a.facilityId)),
    [center, filteredPointMap]
  );

  const insights = useMemo(
    () =>
      buildInsights({
        scope: 'regional',
        facilities: filteredFacilities,
        domainAverages: effectiveDomainAverages,
        kpis: effectiveKpis,
        points: filteredPoints,
        alerts: filteredAlerts,
        recentActivity: center?.recentActivity,
        countryFilter: pais || undefined,
      }),
    [
      filteredFacilities,
      effectiveDomainAverages,
      effectiveKpis,
      filteredPoints,
      filteredAlerts,
      center?.recentActivity,
      pais,
    ]
  );

  const priorityItems: PriorityActionItem[] = useMemo(
    () =>
      insights.topPriorityFacilities.map((item) => {
        const pt = filteredPointMap.get(item.id);
        const fac = facilitySummaryMap.get(item.id);
        return {
          ...item,
          region: pt?.region,
          monitoringStatus: pt?.monitoringStatus ?? fac?.monitoringStatus,
          globalCompliancePct:
            fac?.globalCompliancePct ?? pt?.globalCompliancePct ?? null,
          evaluatedIndicators:
            fac?.evaluatedIndicators ??
            (pt?.rating === 'Sin dato' ? 0 : undefined),
        };
      }),
    [insights.topPriorityFacilities, filteredPointMap, facilitySummaryMap]
  );

  const matrixRows = useMemo(
    () =>
      filteredPoints.map((pt) => {
        const fac = facilitySummaryMap.get(pt.id);
        const evaluatedIndicators =
          fac?.evaluatedIndicators ?? (pt.rating === 'Sin dato' ? 0 : undefined);
        return {
          id: pt.id,
          label: pt.name,
          sublabel: pt.region ? `${pt.country} · ${pt.region}` : pt.country,
          globalPct:
            evaluatedIndicators === 0
              ? null
              : (fac?.globalCompliancePct ?? pt.globalCompliancePct),
          evaluatedIndicators,
          domains: fac?.domains ?? [],
        };
      }),
    [filteredPoints, facilitySummaryMap]
  );

  const sortedListPoints = useMemo(() => {
    const dir = sortDir === 'asc' ? 1 : -1;
    return filteredPoints.slice().sort((a, b) => {
      if (sortField === 'name') {
        return dir * a.name.localeCompare(b.name, 'es');
      }
      if (sortField === 'compliance') {
        const aNo = a.rating === 'Sin dato' ? -1 : a.globalCompliancePct;
        const bNo = b.rating === 'Sin dato' ? -1 : b.globalCompliancePct;
        return dir * (aNo - bNo);
      }
      if (sortField === 'delayed') {
        return dir * (a.delayedActions - b.delayedActions);
      }
      const pA = STATUS_PRIORITY[a.monitoringStatus] ?? 9;
      const pB = STATUS_PRIORITY[b.monitoringStatus] ?? 9;
      if (pA !== pB) return dir * (pA - pB);
      return b.delayedActions - a.delayedActions;
    });
  }, [filteredPoints, sortField, sortDir]);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'compliance' || field === 'delayed' ? 'desc' : 'asc');
    }
  };

  const selectedPoint: MonitoringMapPoint | null = useMemo(() => {
    if (!facility) return null;
    return (
      filteredPoints.find((p) => p.id === facility) ||
      allPoints.find((p) => p.id === facility) ||
      null
    );
  }, [facility, filteredPoints, allPoints]);

  // Chips de filtros activos
  const filterChips: FilterChipItem[] = useMemo(() => {
    const items: FilterChipItem[] = [];
    if (pais) {
      items.push({
        key: 'pais',
        label: 'País',
        valueLabel: pais,
        onRemove: () => setFilter('pais', null),
      });
    }
    if (estado) {
      items.push({
        key: 'estado',
        label: 'Estado',
        valueLabel: getMonitoringStatusMeta(estado).label,
        onRemove: () => setFilter('estado', null),
      });
    }
    if (q.trim()) {
      items.push({
        key: 'q',
        label: 'Búsqueda',
        valueLabel: q.trim(),
        onRemove: () => setFilter('q', null),
      });
    }
    return items;
  }, [pais, estado, q, setFilter]);

  const countryOptions = useMemo(
    () =>
      (center?.filterOptions.countries ?? []).map((c) => ({
        label: c.country,
        value: c.country,
      })),
    [center]
  );

  // KPIs derivados de la selección actual
  const evaluatedFacilitiesCount = filteredFacilities.filter(
    (f) => f.evaluatedIndicators > 0
  ).length;
  const countriesInView = new Set(filteredPoints.map((p) => p.country)).size;
  const gpsMappedInView = filteredPoints.filter(
    (p) =>
      typeof p.latitude === 'number' &&
      typeof p.longitude === 'number' &&
      !Number.isNaN(p.latitude) &&
      !Number.isNaN(p.longitude)
  ).length;
  const gpsPct =
    filteredPoints.length > 0
      ? Math.round((gpsMappedInView / filteredPoints.length) * 100)
      : 0;
  const criticalCount = filteredPoints.filter(
    (p) => p.monitoringStatus === 'critico'
  ).length;
  const alertCount = filteredPoints.filter(
    (p) => p.monitoringStatus === 'alerta'
  ).length;
  const attentionCount = criticalCount + alertCount;
  const complianceRatingMeta = getRatingLevel(
    effectiveKpis.avgGlobalCompliancePct,
    evaluatedFacilitiesCount
  );

  // Distribución por nivel de valoración WASH FIT para KPI 1
  const ratingCounts = useMemo(() => {
    const counts = { avanzada: 0, proceso: 0, prioritaria: 0, sin_dato: 0 };
    for (const pt of filteredPoints) {
      const fac = facilitySummaryMap.get(pt.id);
      const evalCount =
        fac?.evaluatedIndicators ?? (pt.rating === 'Sin dato' ? 0 : undefined);
      const pct =
        evalCount === 0
          ? null
          : (fac?.globalCompliancePct ?? pt.globalCompliancePct);
      const key = getRatingLevel(pct, evalCount).key;
      counts[key] += 1;
    }
    return counts;
  }, [filteredPoints, facilitySummaryMap]);

  // Serie de tendencia para sparkline de KPI 2 (establecimientos evaluados ordenados cronológicamente; respaldo por dominios si <2)
  const complianceSparkline = useMemo(() => {
    const evaluatedChrono = filteredFacilities
      .filter(
        (f) =>
          f.evaluatedIndicators > 0 && Number.isFinite(f.globalCompliancePct)
      )
      .slice()
      .sort((a, b) => {
        const da = Date.parse(a.evaluationDate || '') || 0;
        const db = Date.parse(b.evaluationDate || '') || 0;
        if (da !== db) return da - db;
        return a.name.localeCompare(b.name, 'es');
      })
      .map((f) => f.globalCompliancePct);

    const domainSeries = effectiveDomainAverages
      .filter(
        (d) => d.facilitiesEvaluated > 0 && Number.isFinite(d.avgCompliancePct)
      )
      .map((d) => d.avgCompliancePct);

    const values =
      evaluatedChrono.length >= 2
        ? evaluatedChrono
        : domainSeries.length >= 2
          ? domainSeries
          : [];

    if (values.length < 2) return undefined;

    const color =
      complianceRatingMeta.key === 'avanzada'
        ? 'var(--rating-good)'
        : complianceRatingMeta.key === 'proceso'
          ? 'var(--rating-mid)'
          : 'var(--rating-low)';

    return {
      values,
      color,
      ariaLabel:
        evaluatedChrono.length >= 2
          ? `Serie de cumplimiento global en ${evaluatedChrono.length} establecimientos evaluados ordenados cronológicamente (meta 75 %)`
          : `Cumplimiento promedio en ${domainSeries.length} dominios evaluados (meta 75 %)`,
    };
  }, [
    filteredFacilities,
    effectiveDomainAverages,
    complianceRatingMeta.key,
  ]);

  const toolbar = center ? (
    <FilterBar
      search={q}
      onSearchChange={(v) => setFilter('q', v)}
      searchPlaceholder="Buscar establecimiento, región o país..."
      country={pais}
      onCountryChange={(v) => setFilter('pais', v)}
      countries={countryOptions}
      shownCount={filteredPoints.length}
      totalCount={allPoints.length}
      countUnit="establecimientos"
      chips={filterChips}
      onClearAll={() => clearFilters(['vista', 'facility'])}
      secondarySlot={
        <div>
          <label htmlFor="home-filter-status" className="visually-hidden">
            Filtrar por estado operativo
          </label>
          <select
            id="home-filter-status"
            value={estado}
            onChange={(e) => setFilter('estado', e.target.value)}
            className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-sm text-[var(--text)] focus:border-[var(--brand-accent)] focus:outline-none min-h-[36px]"
          >
            <option value="">Todos los estados</option>
            <option value="critico">▲ Crítico</option>
            <option value="alerta">! Alerta</option>
            <option value="en_seguimiento">◷ En seguimiento</option>
            <option value="al_dia">✓ Al día</option>
          </select>
        </div>
      }
    />
  ) : null;

  return (
    <AppShell
      title="Monitoreo Regional"
      subtitle="Seguimiento geoespacial y operativo WASH FIT en establecimientos de salud"
      toolbar={toolbar}
      actions={
        <Link
          href="/mapa"
          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-semibold text-[var(--brand)] hover:border-[var(--brand-accent)] hover:bg-[var(--brand-soft)] transition-colors duration-150"
        >
          <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Mapa ampliado</span>
        </Link>
      }
    >
      {loading && !center ? (
        <div className="space-y-6">
          <SkeletonCard />
          <SkeletonKpiStrip count={4} />
          <SkeletonMap />
        </div>
      ) : error ? (
        <EmptyState
          title="No se pudieron cargar los datos"
          description={error}
          action={
            <button
              type="button"
              onClick={fetchData}
              className="rounded-lg bg-[var(--brand)] px-4 py-2 text-sm font-semibold text-[var(--surface)] hover:bg-[var(--brand-hover)] transition-colors duration-150"
            >
              Reintentar
            </button>
          }
        />
      ) : center ? (
        <div className="space-y-6">
          {/* Bloque 1: Cabecera narrativa + Qué cambió */}
          <InsightHeader
            title={insights.headline}
            subtitle={insights.contextLine}
            chips={insights.whatChangedChips}
          />

          {/* Bloque 2: Franja de 4 KPIs con contexto */}
          <section
            aria-label="Indicadores clave regionales"
            className="grid grid-cols-2 lg:grid-cols-4 gap-4"
          >
            <KpiStat
              label="Establecimientos"
              value={filteredPoints.length}
              visualSlot={
                filteredPoints.length > 0 ? (
                  <div
                    role="img"
                    aria-label={`Distribución por valoración: ${ratingCounts.avanzada} en Mejora Avanzada, ${ratingCounts.proceso} en En Proceso de Mejora, ${ratingCounts.prioritaria} en Requiere Mejoras Prioritarias${
                      ratingCounts.sin_dato > 0
                        ? `, ${ratingCounts.sin_dato} sin dato`
                        : ''
                    }`}
                    className="flex h-2 w-full overflow-hidden rounded-full bg-[var(--bg)] gap-px"
                  >
                    {ratingCounts.avanzada > 0 && (
                      <span
                        title={`Mejora Avanzada (●): ${ratingCounts.avanzada}`}
                        style={{
                          width: `${
                            (ratingCounts.avanzada / filteredPoints.length) *
                            100
                          }%`,
                          backgroundColor: 'var(--rating-good)',
                        }}
                        className="h-full"
                      />
                    )}
                    {ratingCounts.proceso > 0 && (
                      <span
                        title={`En Proceso de Mejora (◐): ${ratingCounts.proceso}`}
                        style={{
                          width: `${
                            (ratingCounts.proceso / filteredPoints.length) * 100
                          }%`,
                          backgroundColor: 'var(--rating-mid)',
                        }}
                        className="h-full"
                      />
                    )}
                    {ratingCounts.prioritaria > 0 && (
                      <span
                        title={`Requiere Mejoras Prioritarias (○): ${ratingCounts.prioritaria}`}
                        style={{
                          width: `${
                            (ratingCounts.prioritaria / filteredPoints.length) *
                            100
                          }%`,
                          backgroundColor: 'var(--rating-low)',
                        }}
                        className="h-full"
                      />
                    )}
                    {ratingCounts.sin_dato > 0 && (
                      <span
                        title={`Sin dato (–): ${ratingCounts.sin_dato}`}
                        style={{
                          width: `${
                            (ratingCounts.sin_dato / filteredPoints.length) *
                            100
                          }%`,
                          backgroundColor: 'var(--rating-nodata)',
                        }}
                        className="h-full"
                      />
                    )}
                  </div>
                ) : undefined
              }
              comparison={
                filteredPoints.length > 0 ? (
                  <span className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-0.5 tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <span>{ratingCounts.avanzada}</span>
                      <span className="text-[var(--rating-good-text)] inline-flex items-center">
                        <RatingSymbol level="avanzada" size={11} />
                      </span>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <span>{ratingCounts.proceso}</span>
                      <span className="text-[var(--rating-mid-text)] inline-flex items-center">
                        <RatingSymbol level="proceso" size={11} />
                      </span>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <span>{ratingCounts.prioritaria}</span>
                      <span className="text-[var(--rating-low-text)] inline-flex items-center">
                        <RatingSymbol level="prioritaria" size={11} />
                      </span>
                    </span>
                    {ratingCounts.sin_dato > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1">
                          <span>{ratingCounts.sin_dato}</span>
                          <RatingSymbol level="sin_dato" size={11} />
                        </span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span>
                      {countriesInView}{' '}
                      {countriesInView === 1 ? 'país' : 'países'}
                    </span>
                  </span>
                ) : (
                  'Sin establecimientos en el filtro'
                )
              }
              href="/establecimientos"
            />

            <KpiStat
              label="Cumplimiento global"
              value={formatPercent(effectiveKpis.avgGlobalCompliancePct, {
                decimals: 0,
                evaluatedCount: evaluatedFacilitiesCount,
              })}
              statusTone={
                evaluatedFacilitiesCount > 0
                  ? complianceRatingMeta.key
                  : 'sin_dato'
              }
              sparkline={complianceSparkline}
              comparison={
                evaluatedFacilitiesCount > 0
                  ? `${complianceRatingMeta.label} · Meta ≥75 %`
                  : 'Sin dato evaluado en la selección'
              }
            />

            <KpiStat
              label="Requieren atención"
              value={attentionCount}
              statusTone={
                filteredPoints.length === 0
                  ? 'sin_dato'
                  : criticalCount > 0
                    ? 'prioritaria'
                    : alertCount > 0
                      ? 'proceso'
                      : 'avanzada'
              }
              comparison={`${criticalCount} críticos · ${alertCount} en alerta`}
              href="/monitoreo"
            />

            <KpiStat
              label="Avance de planes"
              value={
                effectiveKpis.totalActions > 0
                  ? formatPercent(effectiveKpis.completedActionsPct, {
                      decimals: 0,
                      evaluatedCount: effectiveKpis.totalActions,
                    })
                  : 'Sin dato'
              }
              comparison={`${effectiveKpis.completedActions} de ${effectiveKpis.totalActions} completadas · ${effectiveKpis.delayedActions} atrasadas`}
              href="/planes-mejora"
            />
          </section>

          {/* Bloque 3: 2 columnas principales (8 cols vista Mapa/Matriz/Lista + 4 cols Dónde actuar primero) */}
          <section
            aria-label="Panorama geoespacial y prioridades de intervención"
            className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch"
          >
            <div className="xl:col-span-8 flex flex-col rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <SegmentedControl<VistaMode>
                  ariaLabel="Cambiar vista de establecimientos"
                  value={activeVista}
                  onChange={(nextVista) => setFilter('vista', nextVista)}
                  options={[
                    {
                      value: 'mapa',
                      label: 'Mapa',
                      icon: <MapIcon className="h-3.5 w-3.5" />,
                    },
                    {
                      value: 'matriz',
                      label: 'Matriz',
                      icon: <Grid3X3 className="h-3.5 w-3.5" />,
                    },
                    {
                      value: 'lista',
                      label: 'Lista',
                      count: filteredPoints.length,
                      icon: <ListIcon className="h-3.5 w-3.5" />,
                    },
                  ]}
                />

                {activeVista === 'mapa' && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <div
                      role="group"
                      aria-label="Capa del mapa"
                      className="inline-flex flex-wrap items-center rounded-lg border border-[var(--border)] bg-[var(--bg)] p-0.5 gap-0.5"
                    >
                      {LAYER_OPTIONS.map((opt) => (
                        <button
                          key={opt.key}
                          type="button"
                          aria-pressed={mapLayer === opt.key}
                          onClick={() => setMapLayer(opt.key)}
                          className={`rounded-md px-2.5 py-1 text-xs transition-colors duration-150 ${
                            mapLayer === opt.key
                              ? 'bg-[var(--surface)] text-[var(--brand)] font-semibold border border-[var(--border)]'
                              : 'text-[var(--text-muted)] hover:text-[var(--text)] font-normal border border-transparent'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {filteredPoints.length === 0 ? (
                <EmptyState
                  title="Sin establecimientos en la selección actual"
                  description="Ningún establecimiento coincide con los filtros de país, estado o búsqueda aplicados."
                  action={
                    hasFilters ? (
                      <button
                        type="button"
                        onClick={() => clearFilters(['vista'])}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand)] px-4 py-2 text-xs font-semibold text-[var(--surface)] hover:bg-[var(--brand-hover)] transition-colors duration-150"
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        Limpiar filtros
                      </button>
                    ) : undefined
                  }
                />
              ) : activeVista === 'mapa' ? (
                <WashfitMap
                  points={filteredPoints}
                  layer={mapLayer}
                  selectedId={facility || null}
                  focusCountry={pais || 'ALL'}
                  heightClass="flex-1 min-h-[520px]"
                  onSelectPoint={(pt) => setFilter('facility', pt.id)}
                />
              ) : activeVista === 'matriz' ? (
                <HeatMatrix
                  rows={matrixRows}
                  onSelectRow={(id) => setFilter('facility', id)}
                  embedded
                />
              ) : (
                <div
                  tabIndex={0}
                  role="region"
                  aria-label="Lista compacta de establecimientos"
                  className="overflow-x-auto border-t border-[var(--border)]"
                >
                  <table className="w-full text-left text-xs border-collapse min-w-[660px]">
                    <caption className="visually-hidden">
                      Listado de establecimientos filtrados con cumplimiento y dominios WASH FIT
                    </caption>
                    <thead>
                      <tr className="border-b border-[var(--border)] bg-[var(--bg)]">
                        <th
                          scope="col"
                          aria-sort={
                            sortField === 'name'
                              ? sortDir === 'asc'
                                ? 'ascending'
                                : 'descending'
                              : undefined
                          }
                          className="text-left font-semibold text-[var(--text-muted)]"
                        >
                          <button
                            type="button"
                            onClick={() => toggleSort('name')}
                            aria-description="Ordenable"
                            className="w-full px-3 py-2.5 flex items-center gap-1 hover:text-[var(--text)]"
                          >
                            <span>Establecimiento</span>
                            <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                          </button>
                        </th>
                        <th
                          scope="col"
                          aria-sort={
                            sortField === 'status'
                              ? sortDir === 'asc'
                                ? 'ascending'
                                : 'descending'
                              : undefined
                          }
                          className="text-left font-semibold text-[var(--text-muted)]"
                        >
                          <button
                            type="button"
                            onClick={() => toggleSort('status')}
                            aria-description="Ordenable"
                            className="w-full px-3 py-2.5 flex items-center gap-1 hover:text-[var(--text)]"
                          >
                            <span>Estado</span>
                            <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                          </button>
                        </th>
                        <th
                          scope="col"
                          aria-sort={
                            sortField === 'compliance'
                              ? sortDir === 'asc'
                                ? 'ascending'
                                : 'descending'
                              : undefined
                          }
                          className="text-left font-semibold text-[var(--text-muted)]"
                        >
                          <button
                            type="button"
                            onClick={() => toggleSort('compliance')}
                            aria-description="Ordenable"
                            className="w-full px-3 py-2.5 flex items-center gap-1 hover:text-[var(--text)]"
                          >
                            <span>Cumplimiento</span>
                            <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                          </button>
                        </th>
                        <th
                          scope="col"
                          className="px-3 py-2.5 font-semibold text-[var(--text-muted)] whitespace-nowrap"
                        >
                          7 dominios
                        </th>
                        <th
                          scope="col"
                          aria-sort={
                            sortField === 'delayed'
                              ? sortDir === 'asc'
                                ? 'ascending'
                                : 'descending'
                              : undefined
                          }
                          className="text-right font-semibold text-[var(--text-muted)]"
                        >
                          <button
                            type="button"
                            onClick={() => toggleSort('delayed')}
                            aria-description="Ordenable"
                            className="w-full px-3 py-2.5 flex items-center justify-end gap-1 hover:text-[var(--text)]"
                          >
                            <span>Atrasadas</span>
                            <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                          </button>
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border)]">
                      {sortedListPoints.map((pt) => {
                        const fac = facilitySummaryMap.get(pt.id);
                        const evaluatedCount =
                          fac?.evaluatedIndicators ??
                          (pt.rating === 'Sin dato' ? 0 : undefined);
                        const isSelected = pt.id === facility;

                        return (
                          <tr
                            key={pt.id}
                            className={
                              isSelected
                                ? 'bg-[var(--brand-soft)]/70'
                                : 'hover:bg-[var(--bg)]/50'
                            }
                          >
                            <th
                              scope="row"
                              className="px-3 py-2.5 text-left font-normal"
                            >
                              <button
                                type="button"
                                onClick={() => setFilter('facility', pt.id)}
                                className="text-left group"
                              >
                                <span className="font-semibold text-[var(--brand)] group-hover:underline block max-w-[230px] truncate">
                                  {pt.name}
                                </span>
                                <span className="text-[11px] text-[var(--text-subtle)] block">
                                  {pt.country}
                                  {pt.region ? ` · ${pt.region}` : ''}
                                </span>
                              </button>
                            </th>
                            <td className="px-3 py-2.5">
                              <MonitoringStatusBadge status={pt.monitoringStatus} />
                            </td>
                            <td className="px-3 py-2.5 min-w-[160px]">
                              <div className="space-y-1">
                                <div className="flex items-center justify-between gap-2">
                                  <RatingBadge
                                    rating={pt.rating}
                                    pct={pt.globalCompliancePct}
                                    evaluatedCount={evaluatedCount}
                                    compact
                                  />
                                  <span className="font-semibold text-[var(--text)] tabular-nums">
                                    {formatPercent(pt.globalCompliancePct, {
                                      decimals: 0,
                                      evaluatedCount,
                                    })}
                                  </span>
                                </div>
                                <ProgressBar
                                  value={pt.globalCompliancePct}
                                  evaluatedCount={evaluatedCount}
                                  heightClass="h-1"
                                />
                              </div>
                            </td>
                            <td className="px-3 py-2.5">
                              <HeatStrip domains={fac?.domains ?? []} compact />
                            </td>
                            <td className="px-3 py-2.5 text-right tabular-nums">
                              <span
                                className={`font-semibold ${
                                  pt.delayedActions > 0
                                    ? 'text-[var(--rating-low-text)]'
                                    : 'text-[var(--text-muted)]'
                                }`}
                              >
                                {pt.delayedActions}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="xl:col-span-4 flex flex-col">
              <PriorityActionList
                items={priorityItems}
                selectedId={facility || null}
                onInspect={(id) => setFilter('facility', id)}
                maxItems={5}
                className="flex-1"
              />
            </div>
          </section>

          {/* Bloque 4: Análisis regional (Escalera JMP + Dot plot por país) */}
          <RegionalAnalysisSection
            domainAverages={effectiveDomainAverages}
            facilities={filteredFacilities}
            weakestDomain={insights.weakestDomain}
          />

          {/* Bloque 5: Actividad reciente desplegada */}
          <details open className="rounded-xl border border-[var(--border)] bg-[var(--surface)] group">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-3.5 text-sm font-semibold text-[var(--text)] hover:bg-[var(--bg)]/50 rounded-xl transition-colors duration-150">
              <span>
                Actividad reciente y trazabilidad operativa (últimos{' '}
                {Math.min(6, center.recentActivity.length)} eventos)
              </span>
              <ChevronDown
                className="h-4 w-4 text-[var(--text-muted)] transition-transform duration-150 group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>
            <div className="border-t border-[var(--border)]">
              <ActivityFeed
                entries={center.recentActivity}
                title="Movimientos recientes"
                maxItems={6}
                compact
                embedded
              />
            </div>
          </details>
        </div>
      ) : null}

      <FacilityOperationalDrawer
        point={selectedPoint}
        onClose={() => setFilter('facility', null)}
        onDataChanged={fetchData}
      />
    </AppShell>
  );
}

export default function MonitoringHomePage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
          <SkeletonKpiStrip count={4} />
          <SkeletonMap />
        </div>
      }
    >
      <MonitoringHomeContent />
    </Suspense>
  );
}
