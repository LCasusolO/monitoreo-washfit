'use client';

import React, { useMemo } from 'react';
import { Calendar, ChevronDown } from 'lucide-react';
import { EmptyState } from '@/components/ui/Badges';
import { ActivityFeed } from '@/components/monitoring/ActivityFeed';
import { formatDate, formatPercent } from '@/components/ui/formatters';
import type { FacilityDetail, MonitoringRecord } from '@/lib/types';

export interface FacilityMonitoringTabProps {
  facility: FacilityDetail;
}

function parseIsoTime(dateStr: string | null | undefined): number | null {
  if (!dateStr) return null;
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr.trim());
  if (iso) {
    return new Date(
      Number(iso[1]),
      Number(iso[2]) - 1,
      Number(iso[3])
    ).getTime();
  }
  const ts = Date.parse(dateStr);
  return Number.isFinite(ts) ? ts : null;
}

export function FacilityMonitoringTab({
  facility,
}: FacilityMonitoringTabProps) {
  const rounds = useMemo(
    () =>
      (facility.monitoring || []).slice().sort((a, b) => {
        const ta = parseIsoTime(a.recordedAt) ?? 0;
        const tb = parseIsoTime(b.recordedAt) ?? 0;
        return tb - ta;
      }),
    [facility.monitoring]
  );

  const nextMilestone = useMemo<{
    record: MonitoringRecord;
    overdue: boolean;
  } | null>(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayTs = today.getTime();

    const withReview = rounds
      .map((r) => ({ record: r, ts: parseIsoTime(r.nextReviewDate) }))
      .filter((x): x is { record: MonitoringRecord; ts: number } => x.ts !== null);

    if (withReview.length === 0) return null;

    const upcoming = withReview
      .filter((x) => x.ts >= todayTs)
      .sort((a, b) => a.ts - b.ts);
    if (upcoming.length > 0) {
      return { record: upcoming[0].record, overdue: false };
    }

    const latestPast = withReview.sort((a, b) => b.ts - a.ts)[0];
    return { record: latestPast.record, overdue: true };
  }, [rounds]);

  return (
    <div className="space-y-6">
      <section
        aria-labelledby="monitoring-header-heading"
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5"
      >
        <div>
          <h3
            id="monitoring-header-heading"
            className="text-base font-semibold text-[var(--text)]"
          >
            Rondas de revisión
          </h3>
          <p className="text-xs font-normal text-[var(--text-muted)]">
            Historial cronológico de verificaciones en terreno, medidas correctivas y próximos hitos
          </p>
        </div>
      </section>

      {/* Próximo hito destacado */}
      {nextMilestone && (
        <section
          aria-label="Próximo hito de revisión"
          className={`rounded-xl border p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 ${
            nextMilestone.overdue
              ? 'border-[var(--rating-low-border)] bg-[var(--rating-low-bg)]'
              : 'border-[var(--brand-border)] bg-[var(--brand-soft)]'
          }`}
        >
          <div className="space-y-1">
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                nextMilestone.overdue
                  ? 'text-[var(--rating-low-text)]'
                  : 'text-[var(--brand)]'
              }`}
            >
              <span aria-hidden="true">
                {nextMilestone.overdue ? '▲' : '◷'}
              </span>
              <span>
                {nextMilestone.overdue
                  ? 'Revisión programada vencida'
                  : 'Próxima revisión programada'}
              </span>
            </span>
            <p className="text-sm font-semibold text-[var(--text)]">
              {nextMilestone.record.actionInFollowUp ||
                nextMilestone.record.indicator ||
                nextMilestone.record.domain}
            </p>
            <p className="text-xs font-normal text-[var(--text-muted)]">
              Dominio: {nextMilestone.record.domain}
            </p>
          </div>

          <div className="inline-flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-sm font-semibold text-[var(--text)] tabular-nums">
            <Calendar
              className="h-4 w-4 text-[var(--brand)]"
              aria-hidden="true"
            />
            <span>{formatDate(nextMilestone.record.nextReviewDate)}</span>
          </div>
        </section>
      )}

      {/* Línea de tiempo vertical de rondas */}
      {rounds.length === 0 ? (
        <EmptyState
          title="Sin rondas de monitoreo registradas"
          description="Este establecimiento aún no registra rondas de revisión."
        />
      ) : (
        <ol
          aria-label="Línea de tiempo de rondas de revisión"
          className="relative space-y-4 pl-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-px before:bg-[var(--border)]"
        >
          {rounds.map((rec) => (
            <li
              key={rec.id}
              className="relative rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5"
            >
              <span
                aria-hidden="true"
                className="absolute -left-[19px] top-6 h-2.5 w-2.5 rounded-full border-2 border-[var(--surface)] bg-[var(--brand)] ring-2 ring-[var(--brand-border)]"
              />

              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border)]">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md border border-[var(--brand-border)] bg-[var(--brand-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--brand)]">
                    {rec.domain}
                  </span>
                  <span className="text-xs font-normal text-[var(--text-muted)] tabular-nums">
                    Registrado: {formatDate(rec.recordedAt)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 tabular-nums">
                  {typeof rec.updatedCompliancePct === 'number' && (
                    <span className="rounded-md border border-[var(--rating-good-border)] bg-[var(--rating-good-bg)] px-2.5 py-0.5 text-xs font-semibold text-[var(--rating-good-text)]">
                      Cumplimiento:{' '}
                      {formatPercent(rec.updatedCompliancePct, { decimals: 0 })}
                    </span>
                  )}
                  {rec.nextReviewDate && (
                    <span className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-0.5 text-xs font-normal text-[var(--text-muted)]">
                      <Calendar className="h-3 w-3" aria-hidden="true" />
                      Próxima: {formatDate(rec.nextReviewDate)}
                    </span>
                  )}
                </div>
              </div>

              <div className="mt-3 grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                <div>
                  <p className="text-[11px] font-semibold tracking-wide text-[var(--text-subtle)] uppercase">
                    Acción en seguimiento
                  </p>
                  <p className="mt-1 text-xs font-semibold text-[var(--text)]">
                    {rec.actionInFollowUp || rec.indicator || '—'}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold tracking-wide text-[var(--text-subtle)] uppercase">
                    Cambio observado
                  </p>
                  <p className="mt-1 text-xs font-normal text-[var(--text-muted)]">
                    {rec.change || '—'}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold tracking-wide text-[var(--text-subtle)] uppercase">
                    Medidas correctivas
                  </p>
                  <p className="mt-1 text-xs font-normal text-[var(--text-muted)]">
                    {rec.correctiveMeasures || '—'}
                  </p>
                </div>
              </div>

              {rec.comments && (
                <p className="mt-3 rounded-lg bg-[var(--bg)] px-3 py-2 text-xs font-normal text-[var(--text-muted)]">
                  <span className="font-semibold text-[var(--text)]">
                    Comentarios:
                  </span>{' '}
                  {rec.comments}
                </p>
              )}
            </li>
          ))}
        </ol>
      )}

      {/* Bitácora secundaria de actividad */}
      <details className="group rounded-xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-5 py-3.5 text-sm font-semibold text-[var(--text)] hover:bg-[var(--bg)]/60">
          <span className="inline-flex items-center gap-2">
            <ChevronDown
              className="h-4 w-4 text-[var(--text-subtle)] transition-transform duration-150 -rotate-90 group-open:rotate-0"
              aria-hidden="true"
            />
            <span>
              Bitácora auditable de actividad ({(facility.activityLog || []).length})
            </span>
          </span>
          <span className="text-xs font-normal text-[var(--text-subtle)]">
            Registro histórico de cambios
          </span>
        </summary>
        <div className="border-t border-[var(--border)]">
          <ActivityFeed
            events={facility.activityLog || []}
            title={`Actividad reciente · ${facility.name}`}
            subtitle="Registro histórico de actividad del establecimiento"
            maxItems={25}
            embedded
          />
        </div>
      </details>
    </div>
  );
}
