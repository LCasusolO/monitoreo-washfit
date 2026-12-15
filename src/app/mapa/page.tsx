'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  ExternalLink,
  Layers,
  MapPin,
  RotateCcw,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { FilterBar } from '@/components/ui/FilterBar';
import type { FilterChipItem } from '@/components/ui/FilterChips';
import {
  EmptyState,
  MonitoringStatusBadge,
  ProgressBar,
  RatingBadge,
} from '@/components/ui/Badges';
import { SkeletonCard, SkeletonMap } from '@/components/ui/Skeleton';
import {
  formatCoords,
  formatDate,
  formatPercent,
  getMonitoringStatusMeta,
} from '@/components/ui/formatters';
import { WashfitMap, type MapLayerMode } from '@/components/map/WashfitMap';
import { useGlobalFilters } from '@/lib/filters';
import type { MonitoringCenterResponse, MonitoringMapPoint } from '@/lib/types';

const LAYER_OPTIONS: Array<{ key: MapLayerMode; label: string }> = [
  { key: 'status', label: 'Estado' },
  { key: 'compliance', label: 'Cumplimiento' },
  { key: 'delays', label: 'Atrasos' },
  { key: 'risks', label: 'Riesgos altos' },
];

function MapaGeoespacialContent() {
  const { pais, estado, q, facility, setFilter, clearFilters } =
    useGlobalFilters();

  const [data, setData] = useState<MonitoringCenterResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [layer, setLayer] = useState<MapLayerMode>('status');

  const fetchMapData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/monitoring-center', { cache: 'no-store' });
      if (!res.ok) {
        throw new Error('Error al cargar los datos geoespaciales.');
      }
      const json: MonitoringCenterResponse = await res.json();
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error de conexión.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMapData();
  }, [fetchMapData]);

  const allPoints = useMemo(() => data?.points ?? [], [data]);

  const filteredPoints = useMemo(() => {
    const query = q.trim().toLowerCase();
    return allPoints.filter((p) => {
      if (pais && p.country !== pais && p.countryCode !== pais) return false;
      if (estado && p.monitoringStatus !== estado) return false;
      if (query) {
        const hay =
          `${p.name} ${p.country} ${p.region} ${p.facilityType}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }, [allPoints, pais, estado, q]);

  const selectedPoint: MonitoringMapPoint | null = useMemo(() => {
    if (filteredPoints.length === 0) return null;
    if (facility) {
      const match = filteredPoints.find((p) => p.id === facility);
      if (match) return match;
    }
    return filteredPoints[0];
  }, [filteredPoints, facility]);

  const hasFilters = Boolean(pais || estado || q.trim());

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
      (data?.filterOptions.countries ?? []).map((c) => ({
        label: c.country,
        value: c.country,
      })),
    [data]
  );

  const toolbar = data ? (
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
      onClearAll={() => clearFilters(['facility'])}
      secondarySlot={
        <div>
          <label htmlFor="mapa-filter-status" className="visually-hidden">
            Filtrar mapa por estado operativo
          </label>
          <select
            id="mapa-filter-status"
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

  const selectedEvaluatedHint =
    selectedPoint?.rating === 'Sin dato' ? 0 : undefined;

  return (
    <AppShell
      title="Mapa Geoespacial WASH FIT"
      subtitle="Distribución espacial de los establecimientos de salud monitoreados en las Américas"
      toolbar={toolbar}
      actions={
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-semibold text-[var(--brand)] hover:border-[var(--brand-accent)] hover:bg-[var(--brand-soft)] transition-colors duration-150"
        >
          <span>Volver a Monitoreo Regional</span>
        </Link>
      }
    >
      {loading && !data ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-8">
            <SkeletonMap />
          </div>
          <div className="xl:col-span-4">
            <SkeletonCard />
          </div>
        </div>
      ) : error ? (
        <EmptyState
          title="Error al cargar el mapa"
          description={error}
          action={
            <button
              type="button"
              onClick={fetchMapData}
              className="rounded-lg bg-[var(--brand)] px-4 py-2 text-sm font-semibold text-[var(--surface)] hover:bg-[var(--brand-hover)]"
            >
              Reintentar
            </button>
          }
        />
      ) : data ? (
        <div className="space-y-4">
          {/* Controles de capa y zoom rápido por país */}
          <section
            aria-label="Capas y zoom rápido"
            className="no-print rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-subtle)] mr-1">
                  Zoom rápido:
                </span>
                <button
                  type="button"
                  onClick={() => setFilter('pais', null)}
                  aria-pressed={!pais}
                  className={`rounded-full px-2.5 py-1 text-xs font-semibold border transition-colors duration-150 ${
                    !pais
                      ? 'bg-[var(--brand)] text-[var(--surface)] border-[var(--brand)]'
                      : 'bg-[var(--surface)] text-[var(--text-muted)] border-[var(--border)] hover:bg-[var(--bg)]'
                  }`}
                >
                  Región ({data.kpis.gpsMappedCount})
                </button>
                {data.filterOptions.countries.map((c) => (
                  <button
                    key={c.country}
                    type="button"
                    aria-pressed={pais === c.country}
                    onClick={() => setFilter('pais', c.country)}
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold border transition-colors duration-150 ${
                      pais === c.country
                        ? 'bg-[var(--brand)] text-[var(--surface)] border-[var(--brand)]'
                        : 'bg-[var(--surface)] text-[var(--text-muted)] border-[var(--border)] hover:bg-[var(--bg)]'
                    }`}
                  >
                    {c.country}
                  </button>
                ))}
              </div>

              <div
                role="group"
                aria-label="Selector de capa temática"
                className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] p-0.5"
              >
                <Layers
                  className="h-3.5 w-3.5 text-[var(--text-subtle)] mx-1.5 hidden sm:block"
                  aria-hidden="true"
                />
                {LAYER_OPTIONS.map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    aria-pressed={layer === opt.key}
                    onClick={() => setLayer(opt.key)}
                    className={`rounded-md px-2.5 py-1 text-xs transition-colors duration-150 ${
                      layer === opt.key
                        ? 'bg-[var(--surface)] text-[var(--brand)] font-semibold border border-[var(--border)]'
                        : 'text-[var(--text-muted)] hover:text-[var(--text)] font-normal border border-transparent'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {filteredPoints.length === 0 ? (
            <EmptyState
              title="Sin establecimientos en la selección actual"
              description="Ajusta los filtros de país, estado o búsqueda para visualizar establecimientos en el mapa."
              action={
                hasFilters ? (
                  <button
                    type="button"
                    onClick={() => clearFilters([])}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand)] px-4 py-2 text-xs font-semibold text-[var(--surface)] hover:bg-[var(--brand-hover)]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    Limpiar filtros
                  </button>
                ) : undefined
              }
            />
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
              {/* Lienzo de mapa ampliado */}
              <div className="xl:col-span-8">
                <WashfitMap
                  points={filteredPoints}
                  layer={layer}
                  selectedId={selectedPoint?.id}
                  focusCountry={pais || 'ALL'}
                  heightClass="h-[520px] lg:h-[660px]"
                  onSelectPoint={(pt) => setFilter('facility', pt.id)}
                />
              </div>

              {/* Inspector derecho + lista seleccionable */}
              <div className="xl:col-span-4 space-y-4">
                {selectedPoint ? (
                  <section
                    aria-label="Inspector del establecimiento seleccionado"
                    className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <MonitoringStatusBadge
                        status={selectedPoint.monitoringStatus}
                      />
                      <RatingBadge
                        rating={selectedPoint.rating}
                        pct={selectedPoint.globalCompliancePct}
                        evaluatedCount={selectedEvaluatedHint}
                        compact
                      />
                    </div>

                    <div>
                      <h2 className="text-base font-semibold text-[var(--text)] leading-snug">
                        {selectedPoint.name}
                      </h2>
                      <p className="text-xs font-normal text-[var(--text-muted)] mt-0.5">
                        {selectedPoint.country}
                        {selectedPoint.region ? ` · ${selectedPoint.region}` : ''}
                      </p>
                    </div>

                    {/* Coordenadas GPS */}
                    <div className="rounded-lg border border-[var(--brand-border)] bg-[var(--brand-soft)] p-3 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-[var(--brand)] tabular-nums">
                          <MapPin
                            className="h-3.5 w-3.5 text-[var(--brand-accent)] shrink-0"
                            aria-hidden="true"
                          />
                          {formatCoords(
                            selectedPoint.latitude,
                            selectedPoint.longitude
                          )}
                        </span>
                        {typeof selectedPoint.latitude === 'number' &&
                          typeof selectedPoint.longitude === 'number' && (
                            <a
                              href={`https://www.google.com/maps?q=${selectedPoint.latitude},${selectedPoint.longitude}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 font-semibold text-[var(--brand)] hover:underline"
                            >
                              Abrir en mapa externo
                              <ExternalLink className="h-3 w-3" aria-hidden="true" />
                            </a>
                          )}
                      </div>
                    </div>

                    {/* Métricas operativas */}
                    <div className="space-y-3">
                      <div>
                        <div className="flex items-center justify-between text-xs mb-1.5">
                          <span className="text-[var(--text-muted)] font-normal">
                            Cumplimiento global
                          </span>
                          <span className="font-semibold text-[var(--text)] tabular-nums">
                            {formatPercent(selectedPoint.globalCompliancePct, {
                              decimals: 0,
                              evaluatedCount: selectedEvaluatedHint,
                            })}
                          </span>
                        </div>
                        <ProgressBar
                          value={selectedPoint.globalCompliancePct}
                          evaluatedCount={selectedEvaluatedHint}
                          heightClass="h-2"
                        />
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-center">
                        <div className="rounded-lg bg-[var(--bg)] border border-[var(--border)] p-2.5">
                          <p className="text-[11px] uppercase tracking-wide font-semibold text-[var(--text-subtle)]">
                            Acciones
                          </p>
                          <p className="mt-0.5 text-sm font-semibold text-[var(--text)] tabular-nums">
                            {selectedPoint.completedActions}/{selectedPoint.totalActions}
                          </p>
                        </div>
                        <div className="rounded-lg bg-[var(--rating-low-bg)] border border-[var(--rating-low-border)] p-2.5">
                          <p className="text-[11px] uppercase tracking-wide font-semibold text-[var(--rating-low-text)]">
                            Atrasadas
                          </p>
                          <p className="mt-0.5 text-sm font-semibold text-[var(--rating-low-text)] tabular-nums">
                            {selectedPoint.delayedActions}
                          </p>
                        </div>
                        <div className="rounded-lg bg-[var(--rating-mid-bg)] border border-[var(--rating-mid-border)] p-2.5">
                          <p className="text-[11px] uppercase tracking-wide font-semibold text-[var(--rating-mid-text)]">
                            Riesgos
                          </p>
                          <p className="mt-0.5 text-sm font-semibold text-[var(--rating-mid-text)] tabular-nums">
                            {selectedPoint.criticalRisksCount}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)] pt-1">
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Calendar
                            className="h-3.5 w-3.5 text-[var(--brand-accent)]"
                            aria-hidden="true"
                          />
                          Próxima revisión:{' '}
                          <span className="font-semibold text-[var(--text)]">
                            {formatDate(selectedPoint.nextReviewDate)}
                          </span>
                        </span>
                        {selectedPoint.maxDaysOverdue > 0 && (
                          <span className="inline-flex items-center gap-1 text-[var(--rating-low-text)] font-semibold tabular-nums">
                            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                            +{selectedPoint.maxDaysOverdue} días
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Acciones */}
                    <div className="flex pt-3 border-t border-[var(--border)]">
                      <Link
                        href={`/establecimientos/${encodeURIComponent(
                          selectedPoint.id
                        )}`}
                        className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[var(--brand)] px-3 py-2 text-xs font-semibold text-[var(--surface)] hover:bg-[var(--brand-hover)] transition-colors duration-150"
                      >
                        Abrir ficha
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </section>
                ) : (
                  <EmptyState
                    title="Selecciona un establecimiento"
                    description="Haz clic en un marcador del mapa para inspeccionar su estado operativo."
                  />
                )}

                {/* Lista compacta seleccionable */}
                <section
                  aria-label="Establecimientos visibles en el mapa"
                  className="rounded-xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden"
                >
                  <div className="border-b border-[var(--border)] px-4 py-2.5 bg-[var(--bg)] flex items-center justify-between">
                    <span className="text-xs font-semibold text-[var(--text)] tabular-nums">
                      Establecimientos en mapa ({filteredPoints.length})
                    </span>
                  </div>
                  <ul className="max-h-[260px] overflow-y-auto divide-y divide-[var(--border)]">
                    {filteredPoints.map((pt) => {
                      const isSel = pt.id === selectedPoint?.id;
                      const evalHint = pt.rating === 'Sin dato' ? 0 : undefined;
                      return (
                        <li key={pt.id}>
                          <button
                            type="button"
                            onClick={() => setFilter('facility', pt.id)}
                            className={`w-full text-left px-4 py-2.5 transition-colors duration-150 flex items-center justify-between gap-2 ${
                              isSel
                                ? 'bg-[var(--brand-soft)] border-l-2 border-l-[var(--brand)]'
                                : 'hover:bg-[var(--bg)]/60'
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-[var(--text)] truncate">
                                {pt.name}
                              </p>
                              <p className="text-[11px] text-[var(--text-subtle)] truncate tabular-nums">
                                {pt.country} ·{' '}
                                {formatPercent(pt.globalCompliancePct, {
                                  decimals: 0,
                                  evaluatedCount: evalHint,
                                })}
                              </p>
                            </div>
                            <MonitoringStatusBadge status={pt.monitoringStatus} />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              </div>
            </div>
          )}
        </div>
      ) : null}

    </AppShell>
  );
}

export default function MapaGeoespacialPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <SkeletonMap />
        </div>
      }
    >
      <MapaGeoespacialContent />
    </Suspense>
  );
}
