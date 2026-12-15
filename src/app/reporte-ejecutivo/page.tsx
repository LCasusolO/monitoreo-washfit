'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Download, Printer } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import {
  ActionStatusBadge,
  EmptyState,
  RatingBadge,
  RiskScoreBadge,
} from '@/components/ui/Badges';
import {
  SkeletonCard,
  SkeletonKpiStrip,
  SkeletonTable,
} from '@/components/ui/Skeleton';
import {
  formatCurrency,
  formatDate,
  formatPercent,
  getRatingLevel,
} from '@/components/ui/formatters';
import { DotPlotByGroup, type DotPlotGroup } from '@/components/viz/DotPlotByGroup';
import { HeatMatrix, type HeatMatrixRow } from '@/components/viz/HeatMatrix';
import { KpiStat } from '@/components/viz/KpiStat';
import { LadderBar, type LadderBarItem } from '@/components/viz/LadderBar';
import { buildRegionalInsights } from '@/lib/insights';
import type {
  ActionStatus,
  ActionsListResponse,
  DashboardResponse,
  FacilitySummary,
} from '@/lib/types';

function computeMedian(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = values.slice().sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

export default function ReporteEjecutivoPage() {
  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null);
  const [actionsSummary, setActionsSummary] =
    useState<ActionsListResponse['summary'] | null>(null);
  const [country, setCountry] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = country ? `?country=${encodeURIComponent(country)}` : '';
      const [dashRes, actRes] = await Promise.all([
        fetch(`/api/dashboard${qs}`, { cache: 'no-store' }),
        fetch(`/api/actions${qs}`, { cache: 'no-store' }),
      ]);
      if (!dashRes.ok) {
        throw new Error('No se pudo generar la vista del reporte ejecutivo.');
      }
      const dashJson: DashboardResponse = await dashRes.json();
      setDashboard(dashJson);

      if (actRes.ok) {
        const actJson: ActionsListResponse = await actRes.json();
        setActionsSummary(actJson.summary);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error de conexión.');
    } finally {
      setLoading(false);
    }
  }, [country]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const pdfHref = `/api/export/executive-pdf${
    country ? `?country=${encodeURIComponent(country)}` : ''
  }`;
  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const todayLabel = formatDate(todayIso);

  const derived = useMemo(() => {
    if (!dashboard) return null;
    const facilities = dashboard.facilityRanking;
    const evaluatedFacilities = facilities.filter((f) => f.evaluatedIndicators > 0);
    const evaluatedFacilitiesCount = evaluatedFacilities.length;
    const gpsCount = facilities.filter(
      (f) => typeof f.latitude === 'number' && typeof f.longitude === 'number'
    ).length;
    const attentionCount = facilities.filter(
      (f) => f.monitoringStatus === 'critico' || f.monitoringStatus === 'alerta'
    ).length;

    const insights = buildRegionalInsights({
      facilities,
      domainAverages: dashboard.domainAverages,
      kpis: dashboard.kpis,
      countryFilter: country || undefined,
    });

    const facilityById = new Map<string, FacilitySummary>(
      facilities.map((f) => [f.id, f])
    );

    const ladderItems: LadderBarItem[] = dashboard.domainAverages.map((d) => ({
      label: d.domain,
      pct: d.facilitiesEvaluated > 0 ? d.avgCompliancePct : null,
      facilitiesCount: d.facilitiesEvaluated,
      evaluatedCount: d.evaluatedIndicators,
      totalCount: d.totalIndicators,
    }));

    const heatRows: HeatMatrixRow[] = facilities.map((f) => ({
      id: f.id,
      label: f.name,
      sublabel: `${f.country} · ${f.facilityType}`,
      globalPct: f.evaluatedIndicators > 0 ? f.globalCompliancePct : null,
      evaluatedIndicators: f.evaluatedIndicators,
      domains: f.domains,
    }));

    const countryGroups: Array<{
      country: string;
      countryCode: string;
      facilitiesCount: number;
      evaluatedCount: number;
      median: number | null;
      avgCompliancePct: number;
      avgCoveragePct: number;
      completedActionsCount: number;
      actionsCount: number;
      delayedActionsCount: number;
      dotGroup: DotPlotGroup;
    }> = dashboard.countryComparison.map((c) => {
      const facs = facilities.filter((f) => f.country === c.country);
      const evalFacs = facs.filter((f) => f.evaluatedIndicators > 0);
      const values = evalFacs.map((f) => f.globalCompliancePct);
      const median = computeMedian(values);
      return {
        country: c.country,
        countryCode: c.countryCode,
        facilitiesCount: c.facilitiesCount,
        evaluatedCount: evalFacs.length,
        median,
        avgCompliancePct: c.avgCompliancePct,
        avgCoveragePct: c.avgCoveragePct,
        completedActionsCount: c.completedActionsCount,
        actionsCount: c.actionsCount,
        delayedActionsCount: c.delayedActionsCount,
        dotGroup: {
          group: c.country,
          code: c.countryCode,
          values,
          average: c.avgCompliancePct,
          median,
          n: evalFacs.length,
        },
      };
    });

    const globalRating = getRatingLevel(
      dashboard.kpis.avgGlobalCompliancePct,
      evaluatedFacilitiesCount
    );
    const actionsRating = getRatingLevel(
      dashboard.kpis.completedActionsPct,
      dashboard.kpis.totalActions
    );

    return {
      evaluatedFacilitiesCount,
      gpsCount,
      attentionCount,
      insights,
      facilityById,
      ladderItems,
      heatRows,
      countryGroups,
      globalRating,
      actionsRating,
    };
  }, [dashboard, country]);

  return (
    <AppShell
      title="Reporte Ejecutivo Regional"
      subtitle="Documento consolidado oficial OPS/OMS listo para descarga en PDF o impresión A4"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Alcance geográfico del reporte"
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-normal text-[var(--text)] focus:border-[var(--brand-accent)] focus:outline-none"
          >
            <option value="">Toda la Región</option>
            {dashboard?.filterOptions.countries.map((c) => (
              <option key={c.country} value={c.country}>
                {c.country}
              </option>
            ))}
          </select>
          <a
            href={pdfHref}
            download
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand)] px-3.5 py-2 text-xs font-semibold text-[var(--surface)] hover:bg-[var(--brand-hover)] transition-colors duration-150"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Descargar PDF</span>
          </a>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text)] hover:border-[var(--brand-accent)] hover:text-[var(--brand)] transition-colors duration-150"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Imprimir A4</span>
          </button>
        </div>
      }
    >
      {loading && !dashboard ? (
        <div className="space-y-6" aria-label="Preparando Reporte Ejecutivo WASH FIT">
          <SkeletonCard />
          <SkeletonKpiStrip count={4} />
          <SkeletonTable rows={6} cols={5} />
        </div>
      ) : error || !dashboard || !derived ? (
        <EmptyState
          title="No se pudo cargar el reporte"
          description={error || 'Intente recargar la vista o verificar la conexión.'}
          action={
            <button
              type="button"
              onClick={loadReport}
              className="rounded-lg bg-[var(--brand)] px-4 py-2 text-xs font-semibold text-[var(--surface)] hover:bg-[var(--brand-hover)] transition-colors duration-150"
            >
              Reintentar
            </button>
          }
        />
      ) : (
        <article className="mx-auto max-w-[1040px] rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-10 print:border-0 print:p-0 print:max-w-none space-y-8">
          {/* PÁGINA 1 NARRATIVA (con salto de página al imprimir) */}
          <div className="space-y-6 print:break-after-page">
            {/* Cabecera Institucional OPS/OMS */}
            <header className="border-b-2 border-[var(--brand)] pb-5">
              <div className="h-1.5 w-full rounded-full overflow-hidden flex mb-4" aria-hidden="true">
                <div className="flex-1 bg-[var(--brand)]" />
                <div className="w-24 bg-[var(--brand-orange)]" />
              </div>

              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[var(--brand)]">
                    <span
                      className="h-2 w-2 rounded-full bg-[var(--brand-orange)] shrink-0"
                      aria-hidden="true"
                    />
                    <span>Organización Panamericana de la Salud · OPS/OMS</span>
                  </div>
                  <h2 className="mt-2 text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text)] [text-wrap:balance]">
                    Reporte Ejecutivo Regional · Monitoreo WASH FIT
                  </h2>
                  <p className="mt-1 text-sm font-normal text-[var(--text-muted)]">
                    Agua, Saneamiento e Higiene en Establecimientos de Salud · Seguimiento de Implementación
                  </p>
                </div>

                <div className="text-left sm:text-right text-xs text-[var(--text-muted)] space-y-1 shrink-0">
                  <p>
                    <span className="text-[var(--text-subtle)]">Alcance:</span>{' '}
                    <span className="font-semibold text-[var(--text)]">
                      {country || 'Regional (Américas)'}
                    </span>
                  </p>
                  <p>
                    <span className="text-[var(--text-subtle)]">Fecha de emisión:</span>{' '}
                    <span className="font-semibold text-[var(--text)] tabular-nums">
                      {todayLabel}
                    </span>
                  </p>
                </div>
              </div>
            </header>

            {/* Titular Narrativo + 3-4 Mensajes Clave */}
            <section
              aria-label="Síntesis narrativa regional"
              className="rounded-r-lg border-l-4 border-l-[var(--brand-orange)] bg-[var(--brand-soft)] p-5 space-y-3 print-break-inside-avoid"
            >
              <div>
                <p className="text-[11px] font-semibold tracking-wide text-[var(--brand)] uppercase">
                  Síntesis ejecutiva
                </p>
                <h3 className="mt-1 text-base sm:text-lg font-semibold text-[var(--text)] leading-snug [text-wrap:balance]">
                  {derived.insights.headline}
                </h3>
                <p className="mt-1 text-xs font-normal text-[var(--text-muted)] tabular-nums">
                  {derived.insights.contextLine}
                </p>
              </div>
              <ul className="space-y-1.5 text-xs sm:text-sm font-normal text-[var(--text)] [text-wrap:pretty]">
                {derived.insights.keyMessages.slice(0, 4).map((msg, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span
                      className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[var(--brand)] shrink-0"
                      aria-hidden="true"
                    />
                    <span>{msg}</span>
                  </li>
                ))}
              </ul>
            </section>

            {/* 1. 4 KPIs Principales */}
            <section aria-label="Indicadores clave" className="print-break-inside-avoid">
              <h3 className="text-sm font-semibold text-[var(--brand)] mb-3">
                1. Indicadores Clave de Desempeño
              </h3>
              <div className="grid grid-cols-2 lg:grid-cols-4 print:grid-cols-4 gap-3 sm:gap-4">
                <KpiStat
                  label="Establecimientos monitoreados"
                  value={dashboard.kpis.totalFacilities}
                  comparison={`${dashboard.countryComparison.length} ${
                    dashboard.countryComparison.length === 1 ? 'país' : 'países'
                  } · GPS en ${derived.gpsCount}/${dashboard.kpis.totalFacilities}`}
                />
                <KpiStat
                  label="Cumplimiento global WASH FIT"
                  value={formatPercent(dashboard.kpis.avgGlobalCompliancePct, {
                    decimals: 1,
                    evaluatedCount: derived.evaluatedFacilitiesCount,
                  })}
                  statusTone={derived.globalRating.key}
                  comparison={`Cobertura prom.: ${formatPercent(
                    dashboard.kpis.avgCoveragePct,
                    { decimals: 1, evaluatedCount: dashboard.kpis.totalFacilities }
                  )} · Meta ≥75 %`}
                />
                <KpiStat
                  label="Requieren atención prioritaria"
                  value={derived.attentionCount}
                  statusTone={
                    derived.attentionCount > 0 ? 'prioritaria' : 'avanzada'
                  }
                  comparison={`${dashboard.kpis.delayedActions} acciones atrasadas · ${dashboard.kpis.criticalGapsCount} riesgos altos`}
                />
                <KpiStat
                  label="Avance de planes de mejora"
                  value={formatPercent(dashboard.kpis.completedActionsPct, {
                    decimals: 1,
                    evaluatedCount: dashboard.kpis.totalActions,
                  })}
                  statusTone={derived.actionsRating.key}
                  comparison={`${dashboard.kpis.completedActions}/${dashboard.kpis.totalActions} acciones · Presup. ${formatCurrency(
                    dashboard.kpis.totalBudget,
                    { compact: true }
                  )}`}
                />
              </div>
            </section>

            {/* 2. Escalera por los 7 Dominios WASH FIT */}
            <section aria-label="Escalera de cumplimiento por dominio">
              <h3 className="text-sm font-semibold text-[var(--brand)] mb-3">
                2. Escalera de Cumplimiento por los 7 Dominios WASH FIT
              </h3>
              <LadderBar
                items={derived.ladderItems}
                title="Desempeño promedio por dominio (ordenado de menor a mayor)"
                subtitle={`Umbrales WASH FIT: <55 % Prioritaria · 55–74 % En proceso · ≥75 % Avanzada · ${dashboard.kpis.totalFacilities} establecimientos`}
                tableCaption="Cumplimiento promedio por los 7 dominios WASH FIT"
                tableDecimals={1}
              />
            </section>

            {/* 3. Dónde actuar primero (Top 5) */}
            <section
              aria-label="Dónde actuar primero"
              className="border-t border-[var(--border)] pt-5 print-break-inside-avoid"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
                <h3 className="text-sm font-semibold text-[var(--brand)]">
                  3. Dónde Actuar Primero (Top 5 Prioridades)
                </h3>
                <span className="text-xs font-normal text-[var(--text-subtle)]">
                  Ordenados por estado de monitoreo, atrasos y brechas de cumplimiento
                </span>
              </div>

              {derived.insights.topPriorityFacilities.length === 0 ? (
                <p className="py-4 text-xs text-[var(--text-subtle)]">
                  Sin establecimientos prioritarios en la selección actual.
                </p>
              ) : (
                <ol className="divide-y divide-[var(--border)]">
                  {derived.insights.topPriorityFacilities
                    .slice(0, 5)
                    .map((item, idx) => {
                      const fac = derived.facilityById.get(item.id);
                      const pctText = fac
                        ? formatPercent(fac.globalCompliancePct, {
                            decimals: 1,
                            evaluatedCount: fac.evaluatedIndicators,
                          })
                        : 'Sin dato';
                      return (
                        <li
                          key={item.id}
                          className="py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm"
                        >
                          <div className="flex items-start gap-2.5 min-w-0 flex-1">
                            <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[var(--bg)] border border-[var(--border)] text-[11px] font-semibold text-[var(--text-muted)] tabular-nums shrink-0">
                              {idx + 1}
                            </span>
                            <div className="min-w-0">
                              <Link
                                href={`/establecimientos/${item.id}`}
                                className="font-semibold text-[var(--text)] hover:text-[var(--brand)] hover:underline print:no-underline"
                              >
                                {item.name}
                              </Link>
                              <p className="text-xs font-normal text-[var(--text-muted)]">
                                {item.country} · {item.reason}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-xs font-semibold text-[var(--text)] tabular-nums">
                              {pctText}
                            </span>
                            {fac && (
                              <RatingBadge
                                rating={fac.rating}
                                pct={fac.globalCompliancePct}
                                evaluatedCount={fac.evaluatedIndicators}
                                compact
                              />
                            )}
                          </div>
                        </li>
                      );
                    })}
                </ol>
              )}
            </section>
          </div>

          {/* PÁGINAS SIGUIENTES: Matriz, Comparativo por País, Planes, Anexo y Brechas */}
          <div className="space-y-8">
            {/* 4. Matriz de Calor Establecimientos × 7 Dominios */}
            <section aria-label="Matriz de calor por establecimiento y dominio">
              <div className="mb-3">
                <h3 className="text-sm font-semibold text-[var(--brand)]">
                  4. Matriz de Desempeño por Establecimiento y Dominio WASH FIT
                </h3>
                <p className="mt-0.5 text-xs font-normal text-[var(--text-muted)]">
                  Las celdas con patrón rayado corresponden a dominios sin indicadores evaluados (&ldquo;Sin dato&rdquo;).
                </p>
              </div>
              <HeatMatrix rows={derived.heatRows} embedded />
            </section>

            {/* 5. Comparativo por País con n */}
            <section aria-label="Comparativo por país" className="space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-[var(--brand)]">
                  5. Comparativo por País (Distribución y Tamaño Muestral n)
                </h3>
                <p className="mt-0.5 text-xs font-normal text-[var(--text-muted)]">
                  Cada punto representa un establecimiento evaluado; la línea vertical indica el promedio del país.
                </p>
              </div>

              <DotPlotByGroup
                groups={derived.countryGroups.map((g) => g.dotGroup)}
                title="Distribución de cumplimiento global por país"
                subtitle="Escala 0–100 % · Umbrales 55 % y 75 % (meta)"
                tableDecimals={1}
              />

              <div
                tabIndex={0}
                role="region"
                aria-label="Tabla resumen por país"
                className="overflow-x-auto print:overflow-visible border-y border-[var(--border)] bg-[var(--surface)]"
              >
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border)] bg-[var(--bg)] text-xs font-semibold text-[var(--text-muted)]">
                      <th scope="col" className="py-2.5 px-3">País</th>
                      <th scope="col" className="py-2.5 px-3 text-right">n</th>
                      <th scope="col" className="py-2.5 px-3 text-right">Mediana</th>
                      <th scope="col" className="py-2.5 px-3 text-right">Promedio</th>
                      <th scope="col" className="py-2.5 px-3">Valoración</th>
                      <th scope="col" className="py-2.5 px-3 text-right">Cobertura</th>
                      <th scope="col" className="py-2.5 px-3 text-right">Completadas</th>
                      <th scope="col" className="py-2.5 px-3 text-right">Atrasadas</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {derived.countryGroups.map((c) => (
                      <tr key={c.country} className="hover:bg-[var(--bg)]/50">
                        <td className="py-2.5 px-3 font-semibold text-[var(--text)]">
                          {c.country}{' '}
                          <span className="text-xs font-normal text-[var(--text-subtle)]">
                            ({c.countryCode})
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right text-xs text-[var(--text-muted)] tabular-nums">
                          {c.facilitiesCount}
                        </td>
                        <td className="py-2.5 px-3 text-right text-xs text-[var(--text)] tabular-nums">
                          {formatPercent(c.median, {
                            decimals: 1,
                            evaluatedCount: c.evaluatedCount,
                          })}
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold text-[var(--brand)] tabular-nums">
                          {formatPercent(
                            c.evaluatedCount > 0 ? c.avgCompliancePct : null,
                            { decimals: 1, evaluatedCount: c.evaluatedCount }
                          )}
                        </td>
                        <td className="py-2.5 px-3">
                          <RatingBadge
                            pct={c.evaluatedCount > 0 ? c.avgCompliancePct : null}
                            evaluatedCount={c.evaluatedCount}
                            compact
                          />
                        </td>
                        <td className="py-2.5 px-3 text-right text-xs text-[var(--text-muted)] tabular-nums">
                          {formatPercent(c.avgCoveragePct, {
                            decimals: 0,
                            evaluatedCount: c.facilitiesCount,
                          })}
                        </td>
                        <td className="py-2.5 px-3 text-right text-xs text-[var(--rating-good-text)] font-semibold tabular-nums">
                          {c.completedActionsCount}/{c.actionsCount}
                        </td>
                        <td className="py-2.5 px-3 text-right text-xs text-[var(--rating-low-text)] font-semibold tabular-nums">
                          {c.delayedActionsCount}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* 6. Estado de Implementación de Planes de Mejora */}
            {actionsSummary && (
              <section
                aria-label="Estado de planes de mejora"
                className="print-break-inside-avoid space-y-3"
              >
                <h3 className="text-sm font-semibold text-[var(--brand)]">
                  6. Estado de Implementación de Planes de Mejora
                </h3>

                {/* Barra apilada única */}
                <div className="space-y-3 border-t border-[var(--border)] pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                    <span>
                      Distribución sobre{' '}
                      <span className="font-semibold text-[var(--text)] tabular-nums">
                        {actionsSummary.total}
                      </span>{' '}
                      acciones registradas
                    </span>
                    <span className="tabular-nums">
                      Avance promedio:{' '}
                      <span className="font-semibold text-[var(--text)]">
                        {formatPercent(actionsSummary.avgProgressPct, {
                          decimals: 1,
                          evaluatedCount: actionsSummary.total,
                        })}
                      </span>
                    </span>
                  </div>

                  {actionsSummary.total > 0 ? (
                    <div
                      role="img"
                      aria-label={`Planes de mejora: ${actionsSummary.completed} completadas, ${actionsSummary.inProgress} en curso, ${actionsSummary.delayed} retrasadas, ${actionsSummary.notStarted} no iniciadas`}
                      className="h-4 w-full overflow-hidden rounded-full bg-[var(--rating-nodata-bg)] border border-[var(--border)] flex"
                    >
                      {[
                        {
                          count: actionsSummary.delayed,
                          cls: 'bg-[var(--rating-low)]',
                          label: 'Atrasadas',
                        },
                        {
                          count: actionsSummary.inProgress,
                          cls: 'bg-[var(--brand-accent)]',
                          label: 'En curso',
                        },
                        {
                          count: actionsSummary.notStarted,
                          cls: 'bg-[var(--rating-nodata)]',
                          label: 'No iniciado',
                        },
                        {
                          count: actionsSummary.completed,
                          cls: 'bg-[var(--rating-good)]',
                          label: 'Completadas',
                        },
                      ].map((seg) =>
                        seg.count > 0 ? (
                          <div
                            key={seg.label}
                            title={`${seg.label}: ${seg.count}`}
                            className={`h-full ${seg.cls}`}
                            style={{
                              width: `${(seg.count / actionsSummary.total) * 100}%`,
                            }}
                          />
                        ) : null
                      )}
                    </div>
                  ) : (
                    <div className="h-4 w-full rounded-full border border-[var(--rating-nodata-border)] striped-nodata" />
                  )}

                  <div className="overflow-x-auto print:overflow-visible border-y border-[var(--border)]">
                    <table className="w-full text-left border-collapse text-xs sm:text-sm">
                      <thead>
                        <tr className="border-b border-[var(--border)] bg-[var(--bg)] text-xs font-semibold text-[var(--text-muted)]">
                          <th scope="col" className="py-2 px-3">
                            Estado de implementación
                          </th>
                          <th scope="col" className="py-2 px-3 text-right">
                            Acciones
                          </th>
                          <th scope="col" className="py-2 px-3 text-right">
                            Participación
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border)]">
                        {(
                          [
                            {
                              status: 'Retrasado' as ActionStatus,
                              count: actionsSummary.delayed,
                            },
                            {
                              status: 'En curso' as ActionStatus,
                              count: actionsSummary.inProgress,
                            },
                            {
                              status: 'No iniciado' as ActionStatus,
                              count: actionsSummary.notStarted,
                            },
                            {
                              status: 'Completado' as ActionStatus,
                              count: actionsSummary.completed,
                            },
                          ] as const
                        ).map((row) => {
                          const share =
                            actionsSummary.total > 0
                              ? (row.count / actionsSummary.total) * 100
                              : null;
                          return (
                            <tr key={row.status}>
                              <td className="py-2 px-3">
                                <ActionStatusBadge status={row.status} />
                              </td>
                              <td className="py-2 px-3 text-right font-semibold text-[var(--text)] tabular-nums">
                                {row.count}
                              </td>
                              <td className="py-2 px-3 text-right text-xs text-[var(--text-muted)] tabular-nums">
                                {formatPercent(share, {
                                  decimals: 1,
                                  evaluatedCount: actionsSummary.total,
                                })}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </section>
            )}

            {/* 7. Directorio Completo de Establecimientos (Anexo) */}
            <section aria-label="Directorio completo de establecimientos">
              <h3 className="text-sm font-semibold text-[var(--brand)] mb-3">
                7. Anexo: Directorio Completo de Establecimientos ({dashboard.facilityRanking.length})
              </h3>
              <div
                tabIndex={0}
                role="region"
                aria-label="Directorio completo de establecimientos"
                className="overflow-x-auto print:overflow-visible border-y border-[var(--border)] bg-[var(--surface)]"
              >
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border)] bg-[var(--bg)] text-xs font-semibold text-[var(--text-muted)]">
                      <th scope="col" className="py-2.5 px-3 w-10">#</th>
                      <th scope="col" className="py-2.5 px-3">Establecimiento</th>
                      <th scope="col" className="py-2.5 px-3">País</th>
                      <th scope="col" className="py-2.5 px-3 text-right">Cumplimiento</th>
                      <th scope="col" className="py-2.5 px-3 text-right">Cobertura</th>
                      <th scope="col" className="py-2.5 px-3">Valoración</th>
                      <th scope="col" className="py-2.5 px-3 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {dashboard.facilityRanking.map((f, idx) => (
                      <tr key={f.id} className="hover:bg-[var(--bg)]/50">
                        <td className="py-2 px-3 text-xs text-[var(--text-subtle)] tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="py-2 px-3 font-semibold text-[var(--text)]">
                          <Link
                            href={`/establecimientos/${f.id}`}
                            className="hover:text-[var(--brand)] hover:underline print:no-underline"
                          >
                            {f.name}
                          </Link>
                        </td>
                        <td className="py-2 px-3 text-xs text-[var(--text-muted)]">
                          {f.country}
                        </td>
                        <td className="py-2 px-3 text-right font-semibold text-[var(--brand)] tabular-nums">
                          {formatPercent(f.globalCompliancePct, {
                            decimals: 1,
                            evaluatedCount: f.evaluatedIndicators,
                          })}
                        </td>
                        <td className="py-2 px-3 text-right text-xs text-[var(--text-muted)] tabular-nums">
                          {formatPercent(f.coveragePct, {
                            decimals: 0,
                            evaluatedCount: f.totalIndicators,
                          })}
                        </td>
                        <td className="py-2 px-3">
                          <RatingBadge
                            rating={f.rating}
                            pct={f.globalCompliancePct}
                            evaluatedCount={f.evaluatedIndicators}
                          />
                        </td>
                        <td className="py-2 px-3 text-right text-xs text-[var(--text-muted)] tabular-nums">
                          {f.completedActionsCount}/{f.actionsCount}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* 8. Principales Brechas Críticas (Top 15) */}
            <section aria-label="Principales brechas críticas">
              <h3 className="text-sm font-semibold text-[var(--brand)] mb-3">
                8. Principales Brechas Críticas (Top 15 Riesgos Altos)
              </h3>
              <div
                tabIndex={0}
                role="region"
                aria-label="Top 15 brechas críticas"
                className="overflow-x-auto print:overflow-visible border-y border-[var(--border)] bg-[var(--surface)]"
              >
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border)] bg-[var(--bg)] text-xs font-semibold text-[var(--text-muted)]">
                      <th scope="col" className="py-2.5 px-3">Riesgo</th>
                      <th scope="col" className="py-2.5 px-3">Establecimiento / País</th>
                      <th scope="col" className="py-2.5 px-3">Dominio</th>
                      <th scope="col" className="py-2.5 px-3">Problema identificado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {dashboard.criticalGaps.length === 0 ? (
                      <tr>
                        <td
                          colSpan={4}
                          className="py-6 px-3 text-center text-xs text-[var(--text-subtle)]"
                        >
                          Sin brechas críticas registradas en la selección actual.
                        </td>
                      </tr>
                    ) : (
                      dashboard.criticalGaps.slice(0, 15).map((gap, idx) => (
                        <tr key={`${gap.facilityId}-${idx}`} className="hover:bg-[var(--bg)]/50">
                          <td className="py-2 px-3 align-top">
                            <RiskScoreBadge score={gap.riskScore} />
                          </td>
                          <td className="py-2 px-3 text-xs align-top">
                            <Link
                              href={`/establecimientos/${gap.facilityId}`}
                              className="font-semibold text-[var(--text)] hover:text-[var(--brand)] hover:underline print:no-underline block"
                            >
                              {gap.facilityName}
                            </Link>
                            <span className="text-[var(--text-subtle)]">
                              {gap.country}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-xs text-[var(--brand)] font-semibold align-top">
                            {gap.domain}
                          </td>
                          <td className="py-2 px-3 text-xs text-[var(--text-muted)] align-top">
                            {gap.problem || gap.indicator}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          {/* Pie de documento */}
          <footer className="border-t border-[var(--border)] pt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-subtle)]">
            <span>
              Organización Panamericana de la Salud (OPS/OMS) · Plataforma WASH FIT
            </span>
            <span className="tabular-nums">Documento generado el {todayLabel}</span>
          </footer>
        </article>
      )}
    </AppShell>
  );
}
