'use client';

import React, { useEffect, useState, useCallback, useMemo, useId, Suspense } from 'react';
import Link from 'next/link';
import {
  Activity,
  Calendar,
  Building2,
  ChevronDown,
  Clock,
  CheckCircle2,
  MessageSquare,
  TrendingUp,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { EmptyState } from '@/components/ui/Badges';
import { FilterBar } from '@/components/ui/FilterBar';
import type { FilterChipItem } from '@/components/ui/FilterChips';
import { SkeletonCard, SkeletonKpiStrip } from '@/components/ui/Skeleton';
import { KpiStat } from '@/components/viz/KpiStat';
import {
  MONITORING_TOKENS,
  formatDate,
  getShortDomainName,
} from '@/components/ui/formatters';
import { ActivityFeed } from '@/components/monitoring/ActivityFeed';
import { ComplianceEvolutionChart } from '@/components/charts/ComplianceEvolutionChart';
import { useGlobalFilters } from '@/lib/filters';
import {
  WASHFIT_DOMAINS,
  type ActivityLogEntry,
  type ComplianceSnapshot,
  type MonitoringListResponse,
  type MonitoringRecord,
} from '@/lib/types';

function parseReviewDate(str: string | undefined | null): Date | null {
  if (!str) return null;
  const trimmed = str.trim();
  if (!trimmed) return null;

  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  if (iso) {
    const d = new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
    return Number.isNaN(d.getTime()) ? null : d;
  }

  const dmy = /^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/.exec(trimmed);
  if (dmy) {
    const year = dmy[3].length === 2 ? Number(`20${dmy[3]}`) : Number(dmy[3]);
    const d = new Date(year, Number(dmy[2]) - 1, Number(dmy[1]));
    return Number.isNaN(d.getTime()) ? null : d;
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
}

function MonitoreoContent() {
  const { facility, dominio, q, setFilter, clearFilters } = useGlobalFilters();

  const [data, setData] = useState<MonitoringListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showAllOverdue, setShowAllOverdue] = useState(false);
  const [showAllUpcoming, setShowAllUpcoming] = useState(false);
  const [monthFilter, setMonthFilter] = useState('');

  const [activityEvents, setActivityEvents] = useState<ActivityLogEntry[]>([]);
  const [evolutionFacilityId, setEvolutionFacilityId] = useState('');
  const [evolutionHistory, setEvolutionHistory] = useState<ComplianceSnapshot[]>([]);

  const facilityFilterId = useId();
  const domainFilterId = useId();
  const timelineDomainFilterId = useId();
  const timelineMonthFilterId = useId();
  const evolutionSelectId = useId();

  const fetchMonitoring = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (facility) params.set('facilityId', facility);
      const url = `/api/monitoring${params.toString() ? `?${params.toString()}` : ''}`;
      const [res, actRes] = await Promise.all([
        fetch(url, { cache: 'no-store' }),
        fetch(
          `/api/activity${facility ? `?facilityId=${encodeURIComponent(facility)}` : ''}`,
          { cache: 'no-store' }
        ),
      ]);
      if (!res.ok) throw new Error('No se pudieron cargar las rondas de monitoreo.');
      const json: MonitoringListResponse = await res.json();
      setData(json);
      setEvolutionFacilityId((prev) => facility || prev || json.facilities[0]?.id || '');

      if (actRes.ok) {
        const actJson = await actRes.json();
        setActivityEvents(Array.isArray(actJson.events) ? actJson.events : []);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error de conexión.');
    } finally {
      setLoading(false);
    }
  }, [facility]);

  useEffect(() => {
    fetchMonitoring();
  }, [fetchMonitoring]);

  useEffect(() => {
    if (!evolutionFacilityId) return;
    let active = true;
    fetch(`/api/facilities/${encodeURIComponent(evolutionFacilityId)}`, {
      cache: 'no-store',
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!active || !json) return;
        const detail = json.facility || json;
        setEvolutionHistory(
          Array.isArray(detail.complianceHistory) ? detail.complianceHistory : []
        );
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [evolutionFacilityId]);

  const filteredRecords = useMemo(() => {
    if (!data) return [];
    const needle = q.trim().toLowerCase();
    return data.records.filter((r) => {
      if (dominio && r.domain !== dominio) return false;
      if (needle) {
        const haystack = [
          r.facilityName,
          r.country,
          r.domain,
          r.indicator,
          r.actionInFollowUp,
          r.change,
          r.correctiveMeasures,
          r.comments,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(needle)) return false;
      }
      return true;
    });
  }, [data, dominio, q]);

  const { overdueReviews, next30Reviews } = useMemo(() => {
    if (!data) return { overdueReviews: [], next30Reviews: [] };

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const in30Days = new Date(today);
    in30Days.setDate(in30Days.getDate() + 30);

    const seen = new Set<string>();
    const combined: MonitoringRecord[] = [];
    for (const r of [...filteredRecords, ...(data.upcomingReviews || [])]) {
      if (seen.has(r.id)) continue;
      if (dominio && r.domain !== dominio) continue;
      if (facility && r.facilityId !== facility) continue;
      seen.add(r.id);
      combined.push(r);
    }

    const overdue: Array<MonitoringRecord & { _reviewDate: Date; daysOverdue: number }> = [];
    const upcoming30: Array<MonitoringRecord & { _reviewDate: Date; daysLeft: number }> = [];

    for (const r of combined) {
      const revDate = parseReviewDate(r.nextReviewDate);
      if (!revDate) continue;
      const diffDays = Math.round((revDate.getTime() - today.getTime()) / 86_400_000);
      if (diffDays < 0) {
        overdue.push({ ...r, _reviewDate: revDate, daysOverdue: Math.abs(diffDays) });
      } else if (revDate.getTime() <= in30Days.getTime()) {
        upcoming30.push({ ...r, _reviewDate: revDate, daysLeft: diffDays });
      }
    }

    overdue.sort((a, b) => b._reviewDate.getTime() - a._reviewDate.getTime());
    upcoming30.sort((a, b) => a._reviewDate.getTime() - b._reviewDate.getTime());

    return { overdueReviews: overdue, next30Reviews: upcoming30 };
  }, [data, filteredRecords, dominio, facility]);

  const availableMonths = useMemo(() => {
    const monthNames = [
      'Enero',
      'Febrero',
      'Marzo',
      'Abril',
      'Mayo',
      'Junio',
      'Julio',
      'Agosto',
      'Septiembre',
      'Octubre',
      'Noviembre',
      'Diciembre',
    ];
    const map = new Map<string, string>();
    for (const r of data?.records ?? []) {
      const d = parseReviewDate(r.recordedAt) || parseReviewDate(r.nextReviewDate);
      if (!d) continue;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (!map.has(key)) {
        map.set(key, `${monthNames[d.getMonth()]} ${d.getFullYear()}`);
      }
    }
    return Array.from(map.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([value, label]) => ({ value, label }));
  }, [data]);

  const timelineRecords = useMemo(() => {
    if (!monthFilter) return filteredRecords;
    return filteredRecords.filter((r) => {
      const d = parseReviewDate(r.recordedAt) || parseReviewDate(r.nextReviewDate);
      if (!d) return false;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      return key === monthFilter;
    });
  }, [filteredRecords, monthFilter]);

  const timelineByFacility = useMemo(() => {
    const map = new Map<
      string,
      {
        facilityId: string;
        facilityName: string;
        country: string;
        latestRecordedAt: string | null;
        records: MonitoringRecord[];
      }
    >();

    for (const rec of timelineRecords) {
      const key = rec.facilityId || rec.facilityName || 'sin-establecimiento';
      const existing = map.get(key);
      if (existing) {
        existing.records.push(rec);
        if (rec.recordedAt && (!existing.latestRecordedAt || rec.recordedAt > existing.latestRecordedAt)) {
          existing.latestRecordedAt = rec.recordedAt;
        }
      } else {
        map.set(key, {
          facilityId: rec.facilityId || '',
          facilityName: rec.facilityName || 'Establecimiento',
          country: rec.country || '',
          latestRecordedAt: rec.recordedAt || null,
          records: [rec],
        });
      }
    }

    return Array.from(map.values()).sort((a, b) =>
      a.facilityName.localeCompare(b.facilityName, 'es')
    );
  }, [timelineRecords]);

  const facilityLabel = useMemo(() => {
    if (!facility || !data) return facility;
    return data.facilities.find((f) => f.id === facility)?.name || facility;
  }, [facility, data]);

  const chips: FilterChipItem[] = useMemo(() => {
    const list: FilterChipItem[] = [];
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
    if (q.trim()) {
      list.push({
        key: 'q',
        label: 'Búsqueda',
        valueLabel: q.trim(),
        onRemove: () => setFilter('q', ''),
      });
    }
    return list;
  }, [facility, facilityLabel, dominio, q, setFilter]);

  const toolbar = (
    <FilterBar
      search={q}
      onSearchChange={(val) => setFilter('q', val)}
      searchPlaceholder="Buscar por acción, cambio o establecimiento..."
      shownCount={filteredRecords.length}
      totalCount={data?.records.length}
      countUnit="rondas"
      chips={chips}
      onClearAll={() => clearFilters([])}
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
              className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-sm text-[var(--text)] focus:border-[var(--brand-accent)] focus:outline-none max-w-[240px] min-h-[36px]"
            >
              <option value="">Todos los establecimientos</option>
              {data?.facilities.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} ({f.country})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor={domainFilterId} className="visually-hidden">
              Filtrar por dominio
            </label>
            <select
              id={domainFilterId}
              value={dominio}
              onChange={(e) => setFilter('dominio', e.target.value)}
              className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-sm text-[var(--text)] focus:border-[var(--brand-accent)] focus:outline-none min-h-[36px]"
            >
              <option value="">Todos los dominios</option>
              {WASHFIT_DOMAINS.map((d) => (
                <option key={d} value={d}>
                  {d}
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
      title="Rondas de Revisión"
      subtitle="Monitoreo de revisiones vencidas, próximos vencimientos, evolución longitudinal e historial de campo"
      toolbar={toolbar}
    >
      {loading && !data ? (
        <div className="space-y-5">
          <SkeletonKpiStrip count={4} />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <SkeletonCard />
            <SkeletonCard />
          </div>
          <SkeletonCard />
        </div>
      ) : error ? (
        <EmptyState title="Error al cargar monitoreo" description={error} />
      ) : data ? (
        <div className="space-y-6">
          {/* Top 4 KPIs */}
          <section aria-label="Resumen de seguimiento" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiStat
              label="Rondas registradas"
              value={filteredRecords.length}
              comparison="Historial de verificaciones registradas"
            />
            <KpiStat
              label="Revisiones vencidas"
              value={overdueReviews.length}
              statusTone={overdueReviews.length > 0 ? 'prioritaria' : 'avanzada'}
              comparison="Fecha de próxima revisión anterior a hoy"
            />
            <KpiStat
              label="Próximos 30 días"
              value={next30Reviews.length}
              statusTone={next30Reviews.length > 0 ? 'proceso' : 'avanzada'}
              comparison="Revisiones programadas en ventana de 30 días"
            />
            <KpiStat
              label="Establecimientos activos"
              value={data.facilities.length}
              comparison="Red regional con seguimiento"
            />
          </section>

          {/* Top Actionable Short Lists: Vencidas (n) & Próximos 30 días (n) */}
          <section
            aria-label="Revisiones prioritarias por fecha"
            className="grid grid-cols-1 lg:grid-cols-2 gap-5"
          >
            {/* Vencidas (n) */}
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden flex flex-col">
              <div className="border-b border-[var(--rating-low-border)] bg-[var(--rating-low-bg)] px-5 py-3.5 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-[var(--rating-low-text)] flex items-center gap-2">
                    <span aria-hidden="true">{MONITORING_TOKENS.critico.symbol}</span>
                    <span>
                      Vencidas{' '}
                      <span className="tabular-nums">({overdueReviews.length})</span>
                    </span>
                  </h2>
                  <p className="text-xs text-[var(--rating-low-text)]/85 mt-0.5">
                    Revisiones cuya fecha programada ya pasó
                  </p>
                </div>
                {overdueReviews.length > 5 && (
                  <button
                    type="button"
                    onClick={() => setShowAllOverdue((v) => !v)}
                    className="text-xs font-semibold text-[var(--rating-low-text)] hover:underline shrink-0"
                  >
                    {showAllOverdue ? 'Ver menos' : 'Ver todas'}
                  </button>
                )}
              </div>

              {overdueReviews.length === 0 ? (
                <div className="p-6 text-center text-xs text-[var(--text-muted)]">
                  Sin revisiones vencidas en el filtro actual.
                </div>
              ) : (
                <ul className="divide-y divide-[var(--border)]">
                  {(showAllOverdue
                    ? overdueReviews.slice(0, 20)
                    : overdueReviews.slice(0, 5)
                  ).map((rev) => (
                    <li
                      key={rev.id}
                      className="px-5 py-3 flex items-start justify-between gap-3 hover:bg-[var(--bg)]/60 transition-colors duration-150"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          {rev.facilityId ? (
                            <Link
                              href={`/establecimientos/${encodeURIComponent(rev.facilityId)}`}
                              className="text-xs font-semibold text-[var(--brand)] hover:underline truncate"
                            >
                              {rev.facilityName || 'Establecimiento'}
                            </Link>
                          ) : (
                            <span className="text-xs font-semibold text-[var(--text)]">
                              {rev.facilityName || 'Establecimiento'}
                            </span>
                          )}
                          <span className="inline-flex items-center rounded border border-[var(--brand-border)] bg-[var(--brand-soft)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--brand)]">
                            {getShortDomainName(rev.domain)}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[var(--text-muted)] line-clamp-1">
                          {rev.actionInFollowUp || rev.indicator || 'Revisión programada'}
                        </p>
                        <p className="mt-1 text-[11px] font-semibold text-[var(--rating-low-text)] tabular-nums">
                          Venció el {formatDate(rev.nextReviewDate)} (hace {rev.daysOverdue} días)
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Próximos 30 días (n) */}
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden flex flex-col">
              <div className="border-b border-[var(--rating-mid-border)] bg-[var(--rating-mid-bg)] px-5 py-3.5 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-[var(--rating-mid-text)] flex items-center gap-2">
                    <Clock className="h-4 w-4" aria-hidden="true" />
                    <span>
                      Próximos 30 días{' '}
                      <span className="tabular-nums">({next30Reviews.length})</span>
                    </span>
                  </h2>
                  <p className="text-xs text-[var(--rating-mid-text)]/85 mt-0.5">
                    Rondas programadas dentro de los próximos 30 días
                  </p>
                </div>
                {next30Reviews.length > 5 && (
                  <button
                    type="button"
                    onClick={() => setShowAllUpcoming((v) => !v)}
                    className="text-xs font-semibold text-[var(--rating-mid-text)] hover:underline shrink-0"
                  >
                    {showAllUpcoming ? 'Ver menos' : 'Ver todas'}
                  </button>
                )}
              </div>

              {next30Reviews.length === 0 ? (
                <div className="p-6 text-center text-xs text-[var(--text-muted)]">
                  No hay revisiones programadas para los próximos 30 días.
                </div>
              ) : (
                <ul className="divide-y divide-[var(--border)]">
                  {(showAllUpcoming
                    ? next30Reviews.slice(0, 20)
                    : next30Reviews.slice(0, 5)
                  ).map((rev) => (
                    <li
                      key={rev.id}
                      className="px-5 py-3 flex items-start justify-between gap-3 hover:bg-[var(--bg)]/60 transition-colors duration-150"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          {rev.facilityId ? (
                            <Link
                              href={`/establecimientos/${encodeURIComponent(rev.facilityId)}`}
                              className="text-xs font-semibold text-[var(--brand)] hover:underline truncate"
                            >
                              {rev.facilityName || 'Establecimiento'}
                            </Link>
                          ) : (
                            <span className="text-xs font-semibold text-[var(--text)]">
                              {rev.facilityName || 'Establecimiento'}
                            </span>
                          )}
                          <span className="inline-flex items-center rounded border border-[var(--brand-border)] bg-[var(--brand-soft)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--brand)]">
                            {getShortDomainName(rev.domain)}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[var(--text-muted)] line-clamp-1">
                          {rev.actionInFollowUp || rev.indicator || 'Revisión general'}
                        </p>
                        <p className="mt-1 text-[11px] font-semibold text-[var(--rating-mid-text)] tabular-nums">
                          Programada: {formatDate(rev.nextReviewDate)}{' '}
                          {rev.daysLeft === 0 ? '(hoy)' : `(en ${rev.daysLeft} días)`}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          {/* Longitudinal Evolution Chart — visible únicamente con más de 12 evaluaciones */}
          {evolutionHistory.length > 12 && (
            <section
              aria-label="Evolución longitudinal de cumplimiento"
              className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div>
                  <h2 className="text-sm sm:text-base font-semibold text-[var(--text)] flex items-center gap-2">
                    <TrendingUp className="h-4 w-4 text-[var(--brand)]" aria-hidden="true" />
                    <span>Evolución longitudinal del cumplimiento y cobertura</span>
                  </h2>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">
                    Seguimiento histórico por establecimiento con meta regional de 75 %
                  </p>
                </div>
                <div>
                  <label htmlFor={evolutionSelectId} className="visually-hidden">
                    Seleccionar establecimiento para evolución
                  </label>
                  <select
                    id={evolutionSelectId}
                    value={evolutionFacilityId}
                    onChange={(e) => setEvolutionFacilityId(e.target.value)}
                    className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs sm:text-sm text-[var(--text)] max-w-[280px] focus:border-[var(--brand-accent)] focus:outline-none min-h-[36px]"
                  >
                    {data.facilities.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name} ({f.country})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <ComplianceEvolutionChart
                history={evolutionHistory}
                height={230}
              />
            </section>
          )}

          {/* Vertical Timeline of Monitoring Rounds grouped by establishment (collapsible) */}
          <section aria-label="Historial de rondas de monitoreo" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border border-[var(--border)] bg-[var(--surface)] px-5 py-3.5">
              <div>
                <h2 className="text-base font-semibold text-[var(--text)]">
                  Línea de tiempo de rondas registradas por establecimiento
                </h2>
                <p className="text-xs text-[var(--text-muted)] tabular-nums">
                  {timelineRecords.length}{' '}
                  {timelineRecords.length === 1 ? 'registro' : 'registros'} en{' '}
                  {timelineByFacility.length}{' '}
                  {timelineByFacility.length === 1 ? 'establecimiento' : 'establecimientos'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div>
                  <label htmlFor={timelineDomainFilterId} className="visually-hidden">
                    Filtrar rondas por dominio
                  </label>
                  <select
                    id={timelineDomainFilterId}
                    value={dominio}
                    onChange={(e) => setFilter('dominio', e.target.value)}
                    className="border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs sm:text-sm text-[var(--text)] focus:border-[var(--brand-accent)] focus:outline-none min-h-[36px]"
                  >
                    <option value="">Todos los dominios</option>
                    {WASHFIT_DOMAINS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor={timelineMonthFilterId} className="visually-hidden">
                    Filtrar rondas por mes
                  </label>
                  <select
                    id={timelineMonthFilterId}
                    value={monthFilter}
                    onChange={(e) => setMonthFilter(e.target.value)}
                    className="border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs sm:text-sm text-[var(--text)] focus:border-[var(--brand-accent)] focus:outline-none min-h-[36px]"
                  >
                    <option value="">Todos los meses</option>
                    {availableMonths.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {timelineByFacility.length === 0 ? (
              <EmptyState
                title="No hay rondas de monitoreo registradas"
                description="No se encontraron rondas registradas para los filtros seleccionados."
              />
            ) : (
              <div className="space-y-2.5">
                {timelineByFacility.map((group) => (
                  <details
                    key={group.facilityId || group.facilityName}
                    className="group border border-[var(--border)] bg-[var(--surface)] overflow-hidden"
                  >
                    <summary className="flex flex-wrap cursor-pointer list-none items-center justify-between gap-2 bg-[var(--bg)] px-5 py-3.5 text-sm font-semibold text-[var(--text)] hover:bg-[var(--brand-soft)]/50 transition-colors select-none">
                      <span className="inline-flex items-center gap-2.5 min-w-0">
                        <ChevronDown
                          className="h-4 w-4 shrink-0 text-[var(--brand)] transition-transform duration-150 -rotate-90 group-open:rotate-0"
                          aria-hidden="true"
                        />
                        <Building2 className="h-4 w-4 shrink-0 text-[var(--brand)]" aria-hidden="true" />
                        <span className="truncate">{group.facilityName}</span>
                        {group.country && (
                          <span className="text-xs font-normal text-[var(--text-subtle)] shrink-0">
                            · {group.country}
                          </span>
                        )}
                      </span>

                      <span className="inline-flex items-center gap-3 text-xs tabular-nums shrink-0">
                        {group.latestRecordedAt && (
                          <span className="font-normal text-[var(--text-muted)] hidden sm:inline">
                            Último registro: {formatDate(group.latestRecordedAt)}
                          </span>
                        )}
                        <span className="border border-[var(--brand-border)] bg-[var(--brand-soft)] px-2.5 py-0.5 font-semibold text-[var(--brand)]">
                          {group.records.length}{' '}
                          {group.records.length === 1 ? 'ronda' : 'rondas'}
                        </span>
                      </span>
                    </summary>

                    <div className="border-t border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 space-y-4">
                      {group.facilityId && (
                        <div className="flex justify-end">
                          <Link
                            href={`/establecimientos/${encodeURIComponent(group.facilityId)}`}
                            className="text-xs font-semibold text-[var(--brand)] hover:underline"
                          >
                            Ver ficha del establecimiento →
                          </Link>
                        </div>
                      )}

                      <div className="relative space-y-3.5 before:absolute before:left-5 before:top-4 before:bottom-4 before:w-0.5 before:bg-[var(--border)]">
                        {group.records.map((rec) => (
                          <article key={rec.id} className="relative pl-12">
                            <div
                              aria-hidden="true"
                              className="absolute left-3 top-5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-[var(--brand)] bg-[var(--surface)]"
                            >
                              <span className="h-2 w-2 rounded-full bg-[var(--brand-accent)]" />
                            </div>

                            <div className="border border-[var(--border)] bg-[var(--surface)] p-4">
                              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border)]">
                                <span className="border border-[var(--brand-border)] bg-[var(--brand-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--brand)]">
                                  {rec.domain}
                                </span>

                                <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-muted)] tabular-nums">
                                  <span>Registrado: {formatDate(rec.recordedAt)}</span>
                                  <span className="inline-flex items-center gap-1 border border-[var(--border)] bg-[var(--bg)] px-2.5 py-0.5 text-xs font-semibold text-[var(--text)]">
                                    <Calendar className="h-3 w-3 text-[var(--brand)]" aria-hidden="true" />
                                    <span>
                                      Próx. revisión:{' '}
                                      {rec.nextReviewDate ? formatDate(rec.nextReviewDate) : 'Sin fecha'}
                                    </span>
                                  </span>
                                </div>
                              </div>

                              <div className="mt-3.5 grid grid-cols-1 md:grid-cols-3 gap-3">
                                <div className="border border-[var(--border)] bg-[var(--bg)] p-3">
                                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-subtle)]">
                                    Acción en seguimiento
                                  </p>
                                  <p className="mt-1 text-xs font-semibold text-[var(--text)] leading-relaxed">
                                    {rec.actionInFollowUp || rec.indicator || 'Sin registro'}
                                  </p>
                                </div>

                                <div className="border border-[var(--border)] bg-[var(--bg)] p-3">
                                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-subtle)] flex items-center gap-1">
                                    <CheckCircle2 className="h-3.5 w-3.5 text-[var(--brand)]" aria-hidden="true" />
                                    <span>Cambio observado</span>
                                  </p>
                                  <p className="mt-1 text-xs font-normal text-[var(--text)] leading-relaxed">
                                    {rec.change || 'Sin cambio documentado'}
                                  </p>
                                </div>

                                <div className="border border-[var(--border)] bg-[var(--bg)] p-3">
                                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-subtle)] flex items-center gap-1">
                                    <Activity className="h-3.5 w-3.5 text-[var(--brand)]" aria-hidden="true" />
                                    <span>Medidas correctivas</span>
                                  </p>
                                  <p className="mt-1 text-xs font-normal text-[var(--text)] leading-relaxed">
                                    {rec.correctiveMeasures || 'Sin medidas adicionales'}
                                  </p>
                                </div>
                              </div>

                              {rec.comments && (
                                <div className="mt-3 flex items-start gap-2 border border-[var(--border)] bg-[var(--bg)]/60 px-3 py-2 text-xs text-[var(--text-muted)]">
                                  <MessageSquare className="h-3.5 w-3.5 text-[var(--text-subtle)] shrink-0 mt-0.5" aria-hidden="true" />
                                  <span>{rec.comments}</span>
                                </div>
                              )}
                            </div>
                          </article>
                        ))}
                      </div>
                    </div>
                  </details>
                ))}
              </div>
            )}
          </section>

          {/* Activity Traceability Log */}
          <ActivityFeed
            events={activityEvents}
            title="Bitácora de trazabilidad del sistema"
            subtitle="Eventos registrados en la plataforma"
            maxItems={12}
          />
        </div>
      ) : null}
    </AppShell>
  );
}

export default function MonitoreoPage() {
  return (
    <Suspense
      fallback={
        <AppShell
          title="Rondas de Revisión"
          subtitle="Monitoreo de revisiones vencidas, próximos vencimientos y evolución longitudinal"
        >
          <div className="space-y-4">
            <SkeletonKpiStrip count={4} />
            <SkeletonCard />
          </div>
        </AppShell>
      }
    >
      <MonitoreoContent />
    </Suspense>
  );
}
