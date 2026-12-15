'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ArrowUpDown,
  Building2,
  Calendar,
  LayoutGrid,
  MapPin,
  Table as TableIcon,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { FilterBar } from '@/components/ui/FilterBar';
import type { FilterChipItem } from '@/components/ui/FilterChips';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { EmptyState, RatingBadge } from '@/components/ui/Badges';
import { SkeletonCard, SkeletonTable } from '@/components/ui/Skeleton';
import { BulletGraph } from '@/components/viz/BulletGraph';
import { HeatStrip } from '@/components/viz/HeatStrip';
import {
  formatDate,
  formatPercent,
  getRatingLevel,
  type RatingKey,
} from '@/components/ui/formatters';
import { useGlobalFilters } from '@/lib/filters';
import type { FacilitySummary } from '@/lib/types';

type DirectoryView = 'table' | 'cards';
type SortKey = 'name' | 'rating' | 'compliance' | 'delayed' | 'date';
type SortDir = 'asc' | 'desc';

const RATING_FILTER_OPTIONS: Array<{ value: RatingKey; label: string }> = [
  { value: 'avanzada', label: '● Mejora Avanzada (≥75 %)' },
  { value: 'proceso', label: '◐ En Proceso de Mejora (55–74 %)' },
  { value: 'prioritaria', label: '○ Requiere Mejoras Prioritarias (<55 %)' },
  { value: 'sin_dato', label: '– Sin dato' },
];

const RATING_RANK: Record<RatingKey, number> = {
  prioritaria: 1,
  proceso: 2,
  avanzada: 3,
  sin_dato: 0,
};

const TEXT_COLLATOR = new Intl.Collator('es', {
  numeric: true,
  sensitivity: 'base',
});

function parseDateValue(dateStr: string | null | undefined): number {
  if (!dateStr) return 0;
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr.trim());
  if (iso) {
    return new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3])).getTime();
  }
  const ts = Date.parse(dateStr);
  return Number.isFinite(ts) ? ts : 0;
}

function FacilitiesDirectoryContent() {
  const {
    pais,
    tipo,
    valoracion,
    q,
    vista,
    validateVista,
    setFilter,
    clearFilters,
  } = useGlobalFilters();

  const viewMode = validateVista<DirectoryView>(
    vista,
    ['table', 'cards'],
    'table'
  );

  const [facilities, setFacilities] = useState<FacilitySummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sortKey, setSortKey] = useState<SortKey>('name');
  const [sortDir, setSortDir] = useState<SortDir>('asc');
  const [sortStatusText, setSortStatusText] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch('/api/facilities', { cache: 'no-store' });
        if (!res.ok) {
          throw new Error('No se pudo cargar el directorio de establecimientos.');
        }
        const json = await res.json();
        const list: FacilitySummary[] = Array.isArray(json)
          ? json
          : Array.isArray(json.facilities)
            ? json.facilities
            : [];
        if (active) setFacilities(list);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Error de conexión.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const countries = useMemo(
    () =>
      Array.from(
        new Set(facilities.map((f) => f.country).filter(Boolean))
      ).sort((a, b) => TEXT_COLLATOR.compare(a, b)),
    [facilities]
  );

  const facilityTypes = useMemo(
    () =>
      Array.from(
        new Set(facilities.map((f) => f.facilityType).filter(Boolean))
      ).sort((a, b) => TEXT_COLLATOR.compare(a, b)),
    [facilities]
  );

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return facilities.filter((f) => {
      if (pais && f.country !== pais) return false;
      if (tipo && f.facilityType !== tipo) return false;
      if (valoracion) {
        const meta = getRatingLevel(f.globalCompliancePct, f.evaluatedIndicators);
        if (meta.key !== valoracion && f.rating !== valoracion) return false;
      }
      if (query) {
        const hay =
          `${f.name} ${f.country} ${f.region} ${f.facilityType}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }, [facilities, pais, tipo, valoracion, q]);

  const sortedFacilities = useMemo(() => {
    const factor = sortDir === 'asc' ? 1 : -1;
    return filtered.slice().sort((a, b) => {
      if (sortKey === 'name') {
        return factor * TEXT_COLLATOR.compare(a.name, b.name);
      }
      if (sortKey === 'rating') {
        const rA =
          RATING_RANK[
            getRatingLevel(a.globalCompliancePct, a.evaluatedIndicators).key
          ];
        const rB =
          RATING_RANK[
            getRatingLevel(b.globalCompliancePct, b.evaluatedIndicators).key
          ];
        if (rA !== rB) return factor * (rA - rB);
        return factor * (a.globalCompliancePct - b.globalCompliancePct);
      }
      if (sortKey === 'compliance') {
        const vA = a.evaluatedIndicators > 0 ? a.globalCompliancePct : -1;
        const vB = b.evaluatedIndicators > 0 ? b.globalCompliancePct : -1;
        return factor * (vA - vB);
      }
      if (sortKey === 'delayed') {
        if (a.delayedActionsCount !== b.delayedActionsCount) {
          return factor * (a.delayedActionsCount - b.delayedActionsCount);
        }
        return factor * (a.actionsCount - b.actionsCount);
      }
      return (
        factor *
        (parseDateValue(a.evaluationDate) - parseDateValue(b.evaluationDate))
      );
    });
  }, [filtered, sortKey, sortDir]);

  const handleSort = (key: SortKey, label: string) => {
    const nextDir: SortDir =
      sortKey === key ? (sortDir === 'asc' ? 'desc' : 'asc') : 'asc';
    setSortKey(key);
    setSortDir(nextDir);
    setSortStatusText(
      `Ordenado por ${label}, ${
        nextDir === 'asc' ? 'ascendente' : 'descendente'
      }, ${sortedFacilities.length} establecimientos`
    );
  };

  const chips = useMemo<FilterChipItem[]>(() => {
    const list: FilterChipItem[] = [];
    if (pais) {
      list.push({
        key: 'pais',
        label: 'País',
        valueLabel: pais,
        onRemove: () => setFilter('pais', null),
      });
    }
    if (tipo) {
      list.push({
        key: 'tipo',
        label: 'Tipo',
        valueLabel: tipo,
        onRemove: () => setFilter('tipo', null),
      });
    }
    if (valoracion) {
      const opt = RATING_FILTER_OPTIONS.find((o) => o.value === valoracion);
      list.push({
        key: 'valoracion',
        label: 'Valoración',
        valueLabel: opt ? opt.label : valoracion,
        onRemove: () => setFilter('valoracion', null),
      });
    }
    if (q.trim()) {
      list.push({
        key: 'q',
        label: 'Búsqueda',
        valueLabel: q.trim(),
        onRemove: () => setFilter('q', null),
      });
    }
    return list;
  }, [pais, tipo, valoracion, q, setFilter]);

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) {
      return (
        <ArrowUpDown
          className="h-3.5 w-3.5 text-[var(--text-subtle)] shrink-0"
          aria-hidden="true"
        />
      );
    }
    return sortDir === 'asc' ? (
      <ArrowUp
        className="h-3.5 w-3.5 text-[var(--brand)] shrink-0"
        aria-hidden="true"
      />
    ) : (
      <ArrowDown
        className="h-3.5 w-3.5 text-[var(--brand)] shrink-0"
        aria-hidden="true"
      />
    );
  };

  const toolbar = (
    <FilterBar
      search={q}
      onSearchChange={(val) => setFilter('q', val)}
      searchPlaceholder="Buscar establecimiento, país o región..."
      country={pais}
      onCountryChange={(val) => setFilter('pais', val)}
      countries={countries}
      shownCount={sortedFacilities.length}
      totalCount={facilities.length}
      countUnit="establecimientos"
      chips={chips}
      onClearAll={() => clearFilters(['vista'])}
      secondarySlot={
        <>
          <div className="w-full sm:w-auto min-w-0">
            <label htmlFor="filter-tipo" className="visually-hidden">
              Filtrar por tipo de establecimiento
            </label>
            <select
              id="filter-tipo"
              value={tipo}
              onChange={(e) => setFilter('tipo', e.target.value)}
              className="w-full sm:w-auto max-w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-sm text-[var(--text)] focus:border-[var(--brand-accent)] focus:outline-none min-h-[36px]"
            >
              <option value="">Todos los tipos</option>
              {facilityTypes.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div className="w-full sm:w-auto min-w-0">
            <label htmlFor="filter-valoracion" className="visually-hidden">
              Filtrar por valoración
            </label>
            <select
              id="filter-valoracion"
              value={valoracion}
              onChange={(e) => setFilter('valoracion', e.target.value)}
              className="w-full sm:w-auto max-w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-sm text-[var(--text)] focus:border-[var(--brand-accent)] focus:outline-none min-h-[36px]"
            >
              <option value="">Todas las valoraciones</option>
              {RATING_FILTER_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <SegmentedControl<DirectoryView>
            ariaLabel="Cambiar vista del directorio"
            size="sm"
            value={viewMode}
            onChange={(next) => setFilter('vista', next)}
            options={[
              {
                value: 'table',
                label: 'Tabla',
                icon: <TableIcon className="h-3.5 w-3.5" />,
              },
              {
                value: 'cards',
                label: 'Tarjetas',
                icon: <LayoutGrid className="h-3.5 w-3.5" />,
              },
            ]}
          />
        </>
      }
    />
  );

  return (
    <AppShell
      title="Establecimientos"
      subtitle="Comparación operativa por nivel WASH FIT, cumplimiento global y brechas en los 7 dominios"
      toolbar={toolbar}
    >
      <p role="status" className="visually-hidden">
        {sortStatusText}
      </p>

      {loading ? (
        viewMode === 'table' ? (
          <SkeletonTable rows={8} cols={6} />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {Array.from({ length: 6 }).map((_, idx) => (
              <SkeletonCard key={idx} />
            ))}
          </div>
        )
      ) : error ? (
        <EmptyState
          title="Error al cargar establecimientos"
          description={error}
          action={
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-lg bg-[var(--brand)] px-4 py-2 text-sm font-semibold text-[var(--surface)] hover:bg-[var(--brand-hover)] transition-colors duration-150"
            >
              Reintentar
            </button>
          }
        />
      ) : sortedFacilities.length === 0 ? (
        <EmptyState
          title="No se encontraron establecimientos"
          description="Ajuste los criterios de búsqueda o limpie los filtros para ver todo el directorio."
          action={
            chips.length > 0 ? (
              <button
                type="button"
                onClick={() => clearFilters(['vista'])}
                className="rounded-lg bg-[var(--brand)] px-4 py-2 text-sm font-semibold text-[var(--surface)] hover:bg-[var(--brand-hover)] transition-colors duration-150"
              >
                Limpiar filtros
              </button>
            ) : (
              <Link
                href="/importar"
                className="rounded-lg bg-[var(--brand)] px-4 py-2 text-sm font-semibold text-[var(--surface)] hover:bg-[var(--brand-hover)] transition-colors duration-150"
              >
                Importar reporte PDF
              </Link>
            )
          }
        />
      ) : viewMode === 'table' ? (
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="facilities-table-caption"
          className="rounded-xl border border-[var(--border)] bg-[var(--surface)] overflow-x-auto"
        >
          <table className="w-full min-w-[860px] text-left border-collapse">
            <caption
              id="facilities-table-caption"
              className="visually-hidden"
            >
              Directorio compacto de establecimientos WASH FIT ordenable por columna
            </caption>
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--bg)] text-xs font-semibold text-[var(--text-muted)]">
                <th
                  scope="col"
                  aria-sort={
                    sortKey === 'name'
                      ? sortDir === 'asc'
                        ? 'ascending'
                        : 'descending'
                      : undefined
                  }
                  className="py-3 pl-5 pr-3 text-left"
                >
                  <button
                    type="button"
                    aria-description="Ordenable"
                    onClick={() => handleSort('name', 'Establecimiento')}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap hover:text-[var(--text)]"
                  >
                    <span>Establecimiento</span>
                    {renderSortIcon('name')}
                  </button>
                </th>
                <th
                  scope="col"
                  aria-sort={
                    sortKey === 'rating'
                      ? sortDir === 'asc'
                        ? 'ascending'
                        : 'descending'
                      : undefined
                  }
                  className="py-3 px-3 text-center w-36"
                >
                  <button
                    type="button"
                    aria-description="Ordenable"
                    onClick={() => handleSort('rating', 'Valoración')}
                    className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap hover:text-[var(--text)]"
                  >
                    <span>Valoración</span>
                    {renderSortIcon('rating')}
                  </button>
                </th>
                <th
                  scope="col"
                  aria-sort={
                    sortKey === 'compliance'
                      ? sortDir === 'asc'
                        ? 'ascending'
                        : 'descending'
                      : undefined
                  }
                  className="py-3 px-4 text-center min-w-[240px] w-[240px]"
                >
                  <button
                    type="button"
                    aria-description="Ordenable"
                    onClick={() => handleSort('compliance', 'Cumplimiento')}
                    className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap hover:text-[var(--text)]"
                  >
                    <span>Cumplimiento</span>
                    {renderSortIcon('compliance')}
                  </button>
                </th>
                <th scope="col" className="py-3 px-4 text-center whitespace-nowrap">
                  7 dominios
                </th>
                <th
                  scope="col"
                  aria-sort={
                    sortKey === 'delayed'
                      ? sortDir === 'asc'
                        ? 'ascending'
                        : 'descending'
                      : undefined
                  }
                  className="py-3 px-3 text-center w-36"
                >
                  <button
                    type="button"
                    aria-description="Ordenable"
                    onClick={() => handleSort('delayed', 'Acciones')}
                    className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap hover:text-[var(--text)]"
                  >
                    <span>Acciones</span>
                    {renderSortIcon('delayed')}
                  </button>
                </th>
                <th
                  scope="col"
                  aria-sort={
                    sortKey === 'date'
                      ? sortDir === 'asc'
                        ? 'ascending'
                        : 'descending'
                      : undefined
                  }
                  className="py-3 pl-3 pr-5 text-center w-36"
                >
                  <button
                    type="button"
                    aria-description="Ordenable"
                    onClick={() => handleSort('date', 'Última revisión')}
                    className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap hover:text-[var(--text)]"
                  >
                    <span>Última revisión</span>
                    {renderSortIcon('date')}
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)] text-sm">
              {sortedFacilities.map((f) => (
                <tr
                  key={f.id}
                  className="hover:bg-[var(--brand-soft)]/40 transition-colors duration-150"
                >
                  <td className="py-3 pl-5 pr-3 align-middle">
                    <Link
                      href={`/establecimientos/${encodeURIComponent(f.id)}`}
                      className="font-semibold text-[var(--brand)] hover:text-[var(--brand-hover)] hover:underline block"
                    >
                      {f.name}
                    </Link>
                    <p className="text-xs font-normal text-[var(--text-muted)] mt-0.5">
                      {f.country}
                      {f.region ? ` · ${f.region}` : ''}
                      {f.facilityType ? ` · ${f.facilityType}` : ''}
                    </p>
                  </td>

                  <td className="py-3 px-3 align-middle text-center">
                    <RatingBadge
                      rating={f.rating}
                      pct={f.globalCompliancePct}
                      evaluatedCount={f.evaluatedIndicators}
                      compact
                    />
                  </td>

                  <td className="py-3 px-4 align-middle min-w-[240px] max-w-[240px]">
                    <BulletGraph
                      label={`${f.evaluatedIndicators}/${f.totalIndicators} ${f.totalIndicators === 1 ? 'indicador' : 'indicadores'}`}
                      value={
                        f.evaluatedIndicators > 0
                          ? f.globalCompliancePct
                          : null
                      }
                      evaluatedCount={f.evaluatedIndicators}
                      target={75}
                    />
                  </td>

                  <td className="py-3 px-4 align-middle text-center">
                    <div className="inline-flex justify-center">
                      <HeatStrip domains={f.domains} compact />
                    </div>
                  </td>

                  <td className="py-3 px-3 align-middle text-center tabular-nums text-xs">
                    {f.delayedActionsCount > 0 ? (
                      <span className="inline-flex items-center justify-center gap-1 font-semibold text-[var(--rating-low-text)] whitespace-nowrap">
                        <span aria-hidden="true">▲</span>
                        <span>
                          {f.delayedActionsCount} atras. / {f.actionsCount}
                        </span>
                      </span>
                    ) : (
                      <span className="font-normal text-[var(--text-muted)] whitespace-nowrap">
                        {f.completedActionsCount}/{f.actionsCount} compl.
                      </span>
                    )}
                  </td>

                  <td className="py-3 pl-3 pr-5 align-middle text-center text-xs tabular-nums">
                    <span className="text-[var(--text-muted)] block whitespace-nowrap">
                      {formatDate(f.evaluationDate)}
                    </span>
                    <Link
                      href={`/establecimientos/${encodeURIComponent(f.id)}`}
                      className="mt-0.5 inline-flex items-center gap-1 font-semibold text-[var(--brand)] hover:text-[var(--brand-hover)]"
                    >
                      <span>Abrir ficha</span>
                      <ArrowRight className="h-3 w-3" aria-hidden="true" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {sortedFacilities.map((f) => (
            <Link
              key={f.id}
              href={`/establecimientos/${encodeURIComponent(f.id)}`}
              className="group flex flex-col min-w-0 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 hover:border-[var(--brand-accent)] transition-colors duration-150"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0 flex-1 text-xs font-semibold text-[var(--brand)]">
                  <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    {f.country}
                    {f.region ? ` · ${f.region}` : ''}
                  </span>
                </div>
                <RatingBadge
                  rating={f.rating}
                  pct={f.globalCompliancePct}
                  evaluatedCount={f.evaluatedIndicators}
                  compact
                />
              </div>

              <h2 className="mt-2.5 text-base font-semibold text-[var(--text)] group-hover:text-[var(--brand)] transition-colors duration-150 line-clamp-2">
                {f.name}
              </h2>

              <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-[var(--text-muted)]">
                <span className="inline-flex items-center gap-1">
                  <Building2
                    className="h-3.5 w-3.5 text-[var(--text-subtle)]"
                    aria-hidden="true"
                  />
                  {f.facilityType || 'Establecimiento de salud'}
                </span>
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Calendar
                    className="h-3.5 w-3.5 text-[var(--text-subtle)]"
                    aria-hidden="true"
                  />
                  {formatDate(f.evaluationDate)}
                </span>
              </div>

              <div className="mt-4 space-y-3 rounded-lg bg-[var(--bg)] p-3">
                <BulletGraph
                  label="Cumplimiento global"
                  subtitle={`Cobertura: ${formatPercent(f.coveragePct, {
                    decimals: 0,
                    evaluatedCount: f.evaluatedIndicators,
                  })} (${f.evaluatedIndicators}/${f.totalIndicators})`}
                  value={
                    f.evaluatedIndicators > 0 ? f.globalCompliancePct : null
                  }
                  evaluatedCount={f.evaluatedIndicators}
                  target={75}
                />
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-[var(--border)]">
                  <span className="text-[11px] font-normal text-[var(--text-subtle)]">
                    7 dominios
                  </span>
                  <HeatStrip domains={f.domains} compact />
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-[var(--border)] flex items-center justify-between text-xs tabular-nums">
                <div className="flex items-center gap-3">
                  <span className="text-[var(--text-muted)]">
                    <span className="font-semibold text-[var(--text)]">
                      {f.completedActionsCount}/{f.actionsCount}
                    </span>{' '}
                    acciones
                  </span>
                  {f.delayedActionsCount > 0 && (
                    <span className="font-semibold text-[var(--rating-low-text)]">
                      ▲ {f.delayedActionsCount} atras.
                    </span>
                  )}
                </div>
                <span className="inline-flex items-center gap-1 font-semibold text-[var(--brand)]">
                  Ver ficha
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </AppShell>
  );
}

export default function FacilitiesDirectoryPage() {
  return (
    <Suspense
      fallback={
        <AppShell
          title="Establecimientos"
          subtitle="Comparación operativa por nivel WASH FIT, cumplimiento global y brechas en los 7 dominios"
        >
          <SkeletonTable rows={8} cols={6} />
        </AppShell>
      }
    >
      <FacilitiesDirectoryContent />
    </Suspense>
  );
}
