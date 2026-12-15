'use client';

import React, { useEffect, useState, useCallback, useMemo, useId, Suspense } from 'react';
import Link from 'next/link';
import {
  ChevronDown,
  Table as TableIcon,
  GanttChart as GanttIcon,
  ListChecks,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { ActionStatusBadge, EmptyState, ProgressBar } from '@/components/ui/Badges';
import { FilterBar } from '@/components/ui/FilterBar';
import type { FilterChipItem } from '@/components/ui/FilterChips';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { SkeletonCard, SkeletonKpiStrip, SkeletonTable } from '@/components/ui/Skeleton';
import { KpiStat } from '@/components/viz/KpiStat';
import {
  ACTION_TOKENS,
  formatDate,
  formatCurrency,
  formatPercent,
  getShortDomainName,
} from '@/components/ui/formatters';
import { GanttChart } from '@/components/actions/GanttChart';
import { useGlobalFilters, validateVista } from '@/lib/filters';
import {
  WASHFIT_DOMAINS,
  type ActionStatus,
  type ActionsListResponse,
  type ImprovementAction,
} from '@/lib/types';

const STATUS_OPTIONS: ActionStatus[] = [
  'Retrasado',
  'En curso',
  'No iniciado',
  'Completado',
];

type PlanesVista = 'agrupada' | 'gantt' | 'tabla';

function parseIsoDay(dateStr: string | undefined | null): Date | null {
  if (!dateStr) return null;
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr.trim());
  if (iso) {
    const d = new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(dateStr);
  return Number.isNaN(d.getTime()) ? null : new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function ActionGroupRow({ act }: { act: ImprovementAction }) {
  const isAlert = act.status === 'Retrasado' || Boolean(act.isOverdue);

  return (
    <div className="px-4 sm:px-5 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-[var(--bg)]/60 transition-colors duration-150">
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <ActionStatusBadge status={act.status} isOverdue={act.isOverdue} />
          <span className="inline-flex items-center rounded-md border border-[var(--brand-border)] bg-[var(--brand-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--brand)]">
            {getShortDomainName(act.domain)}
          </span>
          {act.facilityId ? (
            <Link
              href={`/establecimientos/${encodeURIComponent(act.facilityId)}`}
              className="text-xs font-semibold text-[var(--brand)] hover:underline truncate"
            >
              {act.facilityName}
            </Link>
          ) : (
            <span className="text-xs font-semibold text-[var(--text)]">
              {act.facilityName}
            </span>
          )}
          {act.country && (
            <span className="text-xs text-[var(--text-subtle)]">· {act.country}</span>
          )}
        </div>

        <p className="text-sm font-semibold text-[var(--text)] leading-snug">
          {act.action || act.problem}
        </p>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--text-muted)]">
          <span>
            Responsable: <strong className="font-semibold text-[var(--text)]">{act.responsibles || 'Sin asignar'}</strong>
          </span>
          <span className={`tabular-nums ${isAlert ? 'font-semibold text-[var(--rating-low-text)]' : ''}`}>
            Plazo: {formatDate(act.startDate)} → {formatDate(act.endDate)}
          </span>
          <span className="tabular-nums">
            Presupuesto: {act.costNumeric > 0 ? formatCurrency(act.costNumeric) : act.cost || 'Sin dato'}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-3 w-full lg:w-52 shrink-0">
        <div className="flex-1">
          <ProgressBar value={act.progressPct} showLabel />
        </div>
      </div>
    </div>
  );
}

function PlanesMejoraContent() {
  const {
    pais,
    facility,
    vista,
    estadoAccion,
    dominio,
    q,
    setFilter,
    clearFilters,
  } = useGlobalFilters();

  const activeVista: PlanesVista = validateVista(
    vista,
    ['agrupada', 'gantt', 'tabla'],
    'agrupada'
  );

  const [data, setData] = useState<ActionsListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [visibleCount, setVisibleCount] = useState(60);

  const tableCaptionId = useId();
  const facilityFilterId = useId();
  const statusFilterId = useId();

  const fetchActions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (pais) params.set('country', pais);
      if (facility) params.set('facilityId', facility);
      if (dominio) params.set('domain', dominio);
      if (estadoAccion) params.set('status', estadoAccion);
      if (q.trim()) params.set('search', q.trim());

      const url = `/api/actions${params.toString() ? `?${params.toString()}` : ''}`;
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) throw new Error('Error al cargar las acciones de mejora.');
      const json: ActionsListResponse = await res.json();
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error de conexión.');
    } finally {
      setLoading(false);
    }
  }, [pais, facility, dominio, estadoAccion, q]);

  useEffect(() => {
    setVisibleCount(60);
    fetchActions();
  }, [fetchActions]);

  const facilityLabel = useMemo(() => {
    if (!facility || !data) return facility;
    return data.filterOptions.facilities.find((f) => f.id === facility)?.name || facility;
  }, [facility, data]);

  const chips: FilterChipItem[] = useMemo(() => {
    const list: FilterChipItem[] = [];
    if (pais) {
      list.push({
        key: 'pais',
        label: 'País',
        valueLabel: pais,
        onRemove: () => setFilter('pais', ''),
      });
    }
    if (facility) {
      list.push({
        key: 'facility',
        label: 'Establecimiento',
        valueLabel: facilityLabel,
        onRemove: () => setFilter('facility', ''),
      });
    }
    if (dominio) {
      list.push({
        key: 'dominio',
        label: 'Dominio',
        valueLabel: getShortDomainName(dominio),
        onRemove: () => setFilter('dominio', ''),
      });
    }
    if (estadoAccion) {
      list.push({
        key: 'estadoAccion',
        label: 'Estado',
        valueLabel: estadoAccion,
        onRemove: () => setFilter('estadoAccion', ''),
      });
    }
    if (q.trim()) {
      list.push({
        key: 'q',
        label: 'Búsqueda',
        valueLabel: q.trim(),
        onRemove: () => setFilter('q', ''),
      });
    }
    return list;
  }, [pais, facility, facilityLabel, dominio, estadoAccion, q, setFilter]);

  const groupedActions = useMemo(() => {
    const actions = data?.actions || [];
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const in30Days = new Date(today);
    in30Days.setDate(in30Days.getDate() + 30);

    const overdue: ImprovementAction[] = [];
    const inProgressDue30: ImprovementAction[] = [];
    const inProgressOnTime: ImprovementAction[] = [];
    const notStarted: ImprovementAction[] = [];
    const completed: ImprovementAction[] = [];

    for (const act of actions) {
      if (act.status === 'Completado') {
        completed.push(act);
        continue;
      }
      if (act.status === 'Retrasado' || act.isOverdue) {
        overdue.push(act);
        continue;
      }
      if (act.status === 'En curso') {
        const end = parseIsoDay(act.endDate);
        if (end !== null && end.getTime() >= today.getTime() && end.getTime() <= in30Days.getTime()) {
          inProgressDue30.push(act);
        } else {
          inProgressOnTime.push(act);
        }
        continue;
      }
      notStarted.push(act);
    }

    return { overdue, inProgressDue30, inProgressOnTime, notStarted, completed };
  }, [data]);

  const summary = data?.summary;
  const completedPct =
    summary && summary.total > 0 ? (summary.completed / summary.total) * 100 : null;
  const completedTone =
    completedPct === null
      ? 'sin_dato'
      : completedPct >= 75
        ? 'avanzada'
        : completedPct >= 55
          ? 'proceso'
          : 'prioritaria';

  const statusBreakdown = useMemo(() => {
    const total = data?.actions.length || 0;
    if (total === 0) return [];
    // Orden de prioridad operativa: Atrasadas → En curso (vence en 30 días) → En curso a tiempo → No iniciado → Completadas
    return [
      {
        key: 'Atrasadas',
        filterValue: 'Retrasado' as ActionStatus,
        label: 'Atrasadas',
        symbol: ACTION_TOKENS.Retrasado.symbol,
        color: ACTION_TOKENS.Retrasado.color,
        textColor: ACTION_TOKENS.Retrasado.textColor,
        count: groupedActions.overdue.length,
        pct: (groupedActions.overdue.length / total) * 100,
      },
      {
        key: 'En curso (vence en 30 días)',
        filterValue: 'En curso' as ActionStatus,
        label: 'En curso (vence en 30 días)',
        symbol: '!',
        color: 'var(--rating-mid)',
        textColor: 'var(--rating-mid-text)',
        count: groupedActions.inProgressDue30.length,
        pct: (groupedActions.inProgressDue30.length / total) * 100,
      },
      {
        key: 'En curso a tiempo',
        filterValue: 'En curso' as ActionStatus,
        label: 'En curso a tiempo',
        symbol: ACTION_TOKENS['En curso'].symbol,
        color: ACTION_TOKENS['En curso'].color,
        textColor: ACTION_TOKENS['En curso'].textColor,
        count: groupedActions.inProgressOnTime.length,
        pct: (groupedActions.inProgressOnTime.length / total) * 100,
      },
      {
        key: 'No iniciado',
        filterValue: 'No iniciado' as ActionStatus,
        label: 'No iniciado',
        symbol: ACTION_TOKENS['No iniciado'].symbol,
        color: ACTION_TOKENS['No iniciado'].color,
        textColor: ACTION_TOKENS['No iniciado'].textColor,
        count: groupedActions.notStarted.length,
        pct: (groupedActions.notStarted.length / total) * 100,
      },
      {
        key: 'Completadas',
        filterValue: 'Completado' as ActionStatus,
        label: 'Completadas',
        symbol: ACTION_TOKENS.Completado.symbol,
        color: ACTION_TOKENS.Completado.color,
        textColor: ACTION_TOKENS.Completado.textColor,
        count: groupedActions.completed.length,
        pct: (groupedActions.completed.length / total) * 100,
      },
    ];
  }, [data, groupedActions]);

  const filteredFacilityOptions = useMemo(() => {
    const all = data?.filterOptions.facilities || [];
    if (!pais) return all;
    return all.filter((f) => f.country === pais);
  }, [data, pais]);

  const handleCountryChange = useCallback(
    (nextCountry: string) => {
      if (!facility) {
        setFilter('pais', nextCountry);
        return;
      }
      if (!nextCountry) {
        setFilter('pais', '');
        return;
      }
      const match = (data?.filterOptions.facilities || []).find(
        (f) => f.id === facility
      );
      if (match && match.country !== nextCountry) {
        setFilter({ pais: nextCountry, facility: '' });
      } else {
        setFilter('pais', nextCountry);
      }
    },
    [data, facility, setFilter]
  );

  const toolbar = (
    <FilterBar
      search={q}
      onSearchChange={(val) => setFilter('q', val)}
      searchPlaceholder="Buscar acción, problema o responsable..."
      country={pais}
      onCountryChange={handleCountryChange}
      countries={data?.filterOptions.countries || []}
      shownCount={data?.actions.length}
      totalCount={data?.summary.total}
      countUnit="acciones"
      chips={chips}
      onClearAll={() => clearFilters(['vista'])}
      secondarySlot={
        <>
          <div>
            <label htmlFor={facilityFilterId} className="visually-hidden">
              Filtrar por establecimiento
            </label>
            <select
              id={facilityFilterId}
              value={facility}
              onChange={(e) => setFilter('facility', e.target.value)}
              className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-sm text-[var(--text)] focus:border-[var(--brand-accent)] focus:outline-none max-w-[220px] min-h-[36px]"
            >
              <option value="">
                {pais ? `Todos en ${pais}` : 'Todos los establecimientos'}
              </option>
              {filteredFacilityOptions.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor={statusFilterId} className="visually-hidden">
              Filtrar por estado de acción
            </label>
            <select
              id={statusFilterId}
              value={estadoAccion}
              onChange={(e) => setFilter('estadoAccion', e.target.value)}
              className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-sm text-[var(--text)] focus:border-[var(--brand-accent)] focus:outline-none min-h-[36px]"
            >
              <option value="">Todos los estados</option>
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
        </>
      }
    />
  );

  return (
    <AppShell
      title="Seguimiento de Planes de Mejora"
      subtitle="Monitoreo de estado, plazos y avance de los planes de mejora aprobados"
      toolbar={toolbar}
    >
      <div className="space-y-6">
        {/* 4 KPIs max */}
        {loading && !data ? (
          <SkeletonKpiStrip count={4} />
        ) : summary ? (
          <section aria-label="Indicadores de planes de mejora" className="space-y-3">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <KpiStat
                label="Planes completados"
                value={formatPercent(completedPct, {
                  decimals: 0,
                  evaluatedCount: summary.total,
                })}
                statusTone={completedTone}
                comparison={
                  summary.total > 0
                    ? `${summary.completed} de ${summary.total} acciones`
                    : 'Sin acciones registradas'
                }
              />

              <KpiStat
                label="Acciones atrasadas"
                value={summary.delayed}
                statusTone={summary.delayed > 0 ? 'prioritaria' : 'avanzada'}
                comparison={`${summary.overdueCount} fuera de plazo programado`}
              />

              <KpiStat
                label="Presupuesto estimado"
                value={
                  summary.totalBudget > 0
                    ? formatCurrency(summary.totalBudget, { compact: true })
                    : 'Sin dato'
                }
                comparison="Recursos previstos en línea base"
              />

              <KpiStat
                label="Avance promedio"
                value={formatPercent(summary.avgProgressPct, {
                  decimals: 0,
                  evaluatedCount: summary.total,
                })}
                comparison={`${summary.inProgress} en curso · ${summary.notStarted} no iniciadas`}
              />
            </div>

            {/* Single Stacked Status Bar */}
            {summary.total > 0 && (
              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-5 py-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[var(--text)]">
                    Distribución por estado de ejecución
                  </span>
                  <div className="flex flex-wrap items-center gap-3.5 text-[var(--text-muted)]">
                    {statusBreakdown.map((item) => (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() =>
                          setFilter(
                            'estadoAccion',
                            estadoAccion === item.filterValue ? '' : item.filterValue
                          )
                        }
                        className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 transition-colors duration-150 ${
                          estadoAccion === item.filterValue
                            ? 'bg-[var(--brand-soft)] text-[var(--brand)] font-semibold'
                            : 'hover:text-[var(--text)]'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className="font-semibold"
                          style={{ color: item.textColor }}
                        >
                          {item.symbol}
                        </span>
                        <span>{item.label}:</span>
                        <span className="font-semibold tabular-nums text-[var(--text)]">
                          {item.count}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div
                  role="img"
                  aria-label={`Distribución de ${summary.total} acciones por prioridad: ${groupedActions.overdue.length} atrasadas, ${groupedActions.inProgressDue30.length} en curso vencen en 30 días, ${groupedActions.inProgressOnTime.length} en curso a tiempo, ${groupedActions.notStarted.length} no iniciadas, ${groupedActions.completed.length} completadas`}
                  className="h-3 w-full rounded-full overflow-hidden flex bg-[var(--bg)] border border-[var(--border)]"
                >
                  {statusBreakdown.map((item) =>
                    item.pct > 0 ? (
                      <div
                        key={item.key}
                        style={{
                          width: `${item.pct}%`,
                          backgroundColor: item.color,
                        }}
                        title={`${item.label}: ${item.count} (${Math.round(item.pct)}%)`}
                      />
                    ) : null
                  )}
                </div>
              </div>
            )}
          </section>
        ) : null}

        {/* Domain Filter Chips + View SegmentedControl */}
        <section
          aria-label="Filtro por dominio y selector de vista"
          className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3"
        >
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrar por dominio WASH FIT">
            <button
              type="button"
              aria-pressed={!dominio}
              onClick={() => setFilter('dominio', '')}
              className={`rounded-full border px-3 py-1 text-xs transition-colors duration-150 ${
                !dominio
                  ? 'border-[var(--brand)] bg-[var(--brand)] text-[var(--surface)] font-semibold'
                  : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              Todos los dominios
            </button>
            {WASHFIT_DOMAINS.map((dom) => {
              const active = dominio === dom;
              return (
                <button
                  key={dom}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter('dominio', active ? '' : dom)}
                  className={`rounded-full border px-3 py-1 text-xs transition-colors duration-150 ${
                    active
                      ? 'border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand)] font-semibold'
                      : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:border-[var(--brand-accent)] hover:text-[var(--text)]'
                  }`}
                >
                  {getShortDomainName(dom)}
                </button>
              );
            })}
          </div>

          <SegmentedControl
            ariaLabel="Vista de planes de mejora"
            value={activeVista}
            onChange={(nextVista) => setFilter('vista', nextVista)}
            options={[
              {
                value: 'agrupada',
                label: 'Agrupada',
                icon: <ListChecks className="h-3.5 w-3.5" />,
              },
              {
                value: 'gantt',
                label: 'Gantt',
                icon: <GanttIcon className="h-3.5 w-3.5" />,
              },
              {
                value: 'tabla',
                label: 'Tabla',
                icon: <TableIcon className="h-3.5 w-3.5" />,
              },
            ]}
          />
        </section>

        {/* Main Content */}
        {loading && !data ? (
          <SkeletonTable rows={6} cols={5} />
        ) : error ? (
          <EmptyState title="Error al cargar acciones" description={error} />
        ) : !data || data.actions.length === 0 ? (
          <EmptyState
            title="No hay acciones que coincidan con los filtros"
            description="Prueba quitando algún filtro o seleccionando todos los dominios."
            action={
              chips.length > 0 ? (
                <button
                  type="button"
                  onClick={() => clearFilters(['vista'])}
                  className="rounded-lg bg-[var(--brand)] px-4 py-2 text-xs font-semibold text-[var(--surface)] hover:bg-[var(--brand-hover)] transition-colors duration-150"
                >
                  Limpiar filtros
                </button>
              ) : undefined
            }
          />
        ) : activeVista === 'gantt' ? (
          <div className="space-y-3">
            <GanttChart actions={data.actions.slice(0, visibleCount)} />
            {data.actions.length > visibleCount && (
              <div className="flex items-center justify-center gap-3 py-2">
                <span className="text-xs text-[var(--text-subtle)] tabular-nums">
                  Mostrando {visibleCount} de {data.actions.length} acciones
                </span>
                <button
                  type="button"
                  onClick={() => setVisibleCount((c) => c + 60)}
                  className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3.5 py-1.5 text-xs font-semibold text-[var(--brand)] hover:bg-[var(--brand-soft)]"
                >
                  Cargar 60 más
                </button>
                <button
                  type="button"
                  onClick={() => setVisibleCount(data.actions.length)}
                  className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text)]"
                >
                  Mostrar todas
                </button>
              </div>
            )}
          </div>
        ) : activeVista === 'tabla' ? (
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
            <div
              tabIndex={0}
              role="region"
              aria-labelledby={tableCaptionId}
              className="overflow-x-auto"
            >
              <table className="w-full text-left border-collapse">
                <caption
                  id={tableCaptionId}
                  className="px-5 py-2.5 text-left text-xs font-semibold text-[var(--text-muted)] bg-[var(--bg)] border-b border-[var(--border)] tabular-nums"
                >
                  Listado operativo de acciones de mejora ({Math.min(visibleCount, data.actions.length)} de {data.actions.length})
                </caption>
                <thead>
                  <tr className="border-b border-[var(--border)] bg-[var(--bg)] text-[11px] font-semibold uppercase tracking-wide text-[var(--text-subtle)]">
                    <th scope="col" className="py-3 pl-5 pr-3">Establecimiento / Dominio</th>
                    <th scope="col" className="py-3 px-3">Acción de mejora</th>
                    <th scope="col" className="py-3 px-3">Responsables</th>
                    <th scope="col" className="py-3 px-3">Plazo</th>
                    <th scope="col" className="py-3 px-3">Costo</th>
                    <th scope="col" className="py-3 px-3 w-40">Estado</th>
                    <th scope="col" className="py-3 pl-3 pr-5 w-40">Avance (%)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)] text-sm">
                  {data.actions.slice(0, visibleCount).map((act) => {
                    const isAlert = act.status === 'Retrasado' || Boolean(act.isOverdue);
                    return (
                      <tr
                        key={act.id}
                        className="transition-colors duration-150 hover:bg-[var(--bg)]/60"
                      >
                        <td className="py-3 pl-5 pr-3 align-top max-w-[210px]">
                          {act.facilityId ? (
                            <Link
                              href={`/establecimientos/${encodeURIComponent(act.facilityId)}`}
                              className="font-semibold text-[var(--brand)] hover:underline line-clamp-2 text-xs"
                            >
                              {act.facilityName}
                            </Link>
                          ) : (
                            <span className="font-semibold text-[var(--text)] text-xs">
                              {act.facilityName}
                            </span>
                          )}
                          <p className="text-[11px] text-[var(--text-subtle)] mt-0.5">{act.country}</p>
                          <span className="mt-1 inline-block rounded border border-[var(--brand-border)] bg-[var(--brand-soft)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--brand)]">
                            {getShortDomainName(act.domain)}
                          </span>
                        </td>

                        <td className="py-3 px-3 align-top max-w-sm">
                          <p className="font-semibold text-[var(--text)] text-xs sm:text-sm leading-snug">
                            {act.action || act.problem}
                          </p>
                          {act.indicator && (
                            <p className="text-[11px] text-[var(--text-subtle)] mt-0.5 line-clamp-1">
                              {act.indicator}
                            </p>
                          )}
                          {isAlert && (
                            <div className="mt-1.5">
                              <ActionStatusBadge status={act.status} isOverdue={act.isOverdue} />
                            </div>
                          )}
                        </td>

                        <td className="py-3 px-3 text-xs text-[var(--text-muted)] align-top max-w-[160px]">
                          {act.responsibles || 'Sin asignar'}
                        </td>

                        <td className="py-3 px-3 text-xs whitespace-nowrap align-top tabular-nums">
                          <div className="text-[var(--text-subtle)]">{formatDate(act.startDate)}</div>
                          <div
                            className={
                              isAlert
                                ? 'font-semibold text-[var(--rating-low-text)]'
                                : 'font-normal text-[var(--text)]'
                            }
                          >
                            → {formatDate(act.endDate)}
                          </div>
                        </td>

                        <td className="py-3 px-3 text-xs font-normal text-[var(--text)] whitespace-nowrap align-top tabular-nums">
                          {act.costNumeric > 0
                            ? formatCurrency(act.costNumeric)
                            : act.cost || 'Sin dato'}
                        </td>

                        <td className="py-3 px-3 align-top">
                          <ActionStatusBadge status={act.status} isOverdue={act.isOverdue} />
                        </td>

                        <td className="py-3 pl-3 pr-5 align-top">
                          <ProgressBar value={act.progressPct} showLabel />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {data.actions.length > visibleCount && (
              <div className="no-print flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] bg-[var(--bg)] px-5 py-3">
                <span className="text-xs text-[var(--text-muted)] tabular-nums">
                  Mostrando <strong className="font-semibold text-[var(--text)]">{visibleCount}</strong> de{' '}
                  <strong className="font-semibold text-[var(--text)]">{data.actions.length}</strong> acciones
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((c) => c + 60)}
                    className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3.5 py-1.5 text-xs font-semibold text-[var(--brand)] hover:bg-[var(--brand-soft)]"
                  >
                    Cargar 60 más
                  </button>
                  <button
                    type="button"
                    onClick={() => setVisibleCount(data.actions.length)}
                    className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text)]"
                  >
                    Mostrar todas
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          /* Default Grouped-by-Urgency View */
          <div className="space-y-5">
            {[
              {
                key: 'overdue',
                title: 'Atrasadas',
                subtitle: 'Acciones vencidas o marcadas con retraso que requieren atención inmediata',
                items: groupedActions.overdue,
                headerTone:
                  'border-[var(--rating-low-border)] bg-[var(--rating-low-bg)] text-[var(--rating-low-text)]',
                symbol: ACTION_TOKENS.Retrasado.symbol,
              },
              {
                key: 'inProgressDue30',
                title: 'En curso (vence en 30 días)',
                subtitle: 'Acciones en curso próximas a cumplir plazo programado',
                items: groupedActions.inProgressDue30,
                headerTone:
                  'border-[var(--rating-mid-border)] bg-[var(--rating-mid-bg)] text-[var(--rating-mid-text)]',
                symbol: '!',
              },
              {
                key: 'inProgressOnTime',
                title: 'En curso a tiempo',
                subtitle: 'Acciones activas dentro de su plazo previsto',
                items: groupedActions.inProgressOnTime,
                headerTone:
                  'border-[var(--brand-border)] bg-[var(--brand-soft)] text-[var(--brand)]',
                symbol: ACTION_TOKENS['En curso'].symbol,
              },
              {
                key: 'notStarted',
                title: 'No iniciado',
                subtitle: 'Acciones pendientes de inicio',
                items: groupedActions.notStarted,
                headerTone:
                  'border-[var(--border)] bg-[var(--bg)] text-[var(--text)]',
                symbol: ACTION_TOKENS['No iniciado'].symbol,
              },
            ].map((group) =>
              group.items.length > 0 ? (
                <details
                  key={group.key}
                  className="group border border-[var(--border)] bg-[var(--surface)] overflow-hidden"
                >
                  <summary
                    className={`cursor-pointer list-none px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 select-none ${group.headerTone}`}
                  >
                    <div className="flex items-center gap-2">
                      <ChevronDown
                        className="h-4 w-4 shrink-0 transition-transform duration-150 -rotate-90 group-open:rotate-0"
                        aria-hidden="true"
                      />
                      <span aria-hidden="true" className="font-semibold">
                        {group.symbol}
                      </span>
                      <span className="text-sm font-semibold">
                        {group.title}{' '}
                        <span className="tabular-nums">({group.items.length})</span>
                      </span>
                    </div>
                    <span className="text-xs opacity-90">{group.subtitle}</span>
                  </summary>

                  <div className="divide-y divide-[var(--border)] border-t border-[var(--border)]">
                    {group.items.slice(0, visibleCount).map((act) => (
                      <ActionGroupRow key={act.id} act={act} />
                    ))}
                  </div>

                  {group.items.length > visibleCount && (
                    <div className="border-t border-[var(--border)] bg-[var(--bg)] px-5 py-2.5 flex items-center justify-between text-xs">
                      <span className="text-[var(--text-subtle)] tabular-nums">
                        Mostrando {visibleCount} de {group.items.length} en este grupo
                      </span>
                      <button
                        type="button"
                        onClick={() => setVisibleCount((c) => c + 60)}
                        className="font-semibold text-[var(--brand)] hover:underline"
                      >
                        Mostrar más
                      </button>
                    </div>
                  )}
                </details>
              ) : null
            )}

            {/* Completed Actions Collapsed by Default */}
            {groupedActions.completed.length > 0 && (
              <details className="group border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
                <summary className="cursor-pointer list-none px-5 py-3.5 bg-[var(--rating-good-bg)]/60 text-sm font-semibold text-[var(--rating-good-text)] flex items-center justify-between gap-2 select-none">
                  <span className="inline-flex items-center gap-2">
                    <ChevronDown
                      className="h-4 w-4 shrink-0 transition-transform duration-150 -rotate-90 group-open:rotate-0"
                      aria-hidden="true"
                    />
                    <span aria-hidden="true">{ACTION_TOKENS.Completado.symbol}</span>
                    <span>
                      Completadas{' '}
                      <span className="tabular-nums">
                        ({groupedActions.completed.length})
                      </span>
                    </span>
                  </span>
                  <span className="text-xs font-normal text-[var(--text-muted)]">
                    Acciones finalizadas
                  </span>
                </summary>
                <div className="divide-y divide-[var(--border)] border-t border-[var(--border)]">
                  {groupedActions.completed.slice(0, visibleCount).map((act) => (
                    <ActionGroupRow key={act.id} act={act} />
                  ))}
                </div>
              </details>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}

export default function PlanesMejoraPage() {
  return (
    <Suspense
      fallback={
        <AppShell
          title="Seguimiento de Planes de Mejora"
          subtitle="Control de avance sobre los planes aprobados"
        >
          <div className="space-y-4">
            <SkeletonKpiStrip count={4} />
            <SkeletonCard />
            <SkeletonTable rows={6} cols={5} />
          </div>
        </AppShell>
      }
    >
      <PlanesMejoraContent />
    </Suspense>
  );
}
