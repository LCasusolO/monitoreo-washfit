'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { Calendar, ChevronDown, List } from 'lucide-react';
import { ActionStatusBadge, EmptyState, ProgressBar } from '@/components/ui/Badges';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { GanttChart } from '@/components/actions/GanttChart';
import { ACTION_TOKENS, formatCurrency, formatDate } from '@/components/ui/formatters';
import type { FacilityDetail, ImprovementAction } from '@/lib/types';

type ActionsView = 'lista' | 'gantt';

export interface FacilityActionsTabProps {
  facility: FacilityDetail;
}

export function FacilityActionsTab({ facility }: FacilityActionsTabProps) {
  const [view, setView] = useState<ActionsView>('lista');
  const [selected, setSelected] = useState<ImprovementAction | null>(null);
  const actions = facility.actions || [];

  const groups = useMemo(() => {
    const delayed: ImprovementAction[] = [];
    const inProgress: ImprovementAction[] = [];
    const notStarted: ImprovementAction[] = [];
    const completed: ImprovementAction[] = [];
    for (const a of actions) {
      if (a.status === 'Completado') completed.push(a);
      else if (a.status === 'Retrasado' || a.isOverdue) delayed.push(a);
      else if (a.status === 'En curso') inProgress.push(a);
      else notStarted.push(a);
    }
    return { delayed, inProgress, notStarted, completed };
  }, [actions]);

  const counts = useMemo(() => ({
    total: actions.length,
    completed: actions.filter((a) => a.status === 'Completado').length,
    inProgress: actions.filter((a) => a.status === 'En curso').length,
    delayed: actions.filter((a) => a.status === 'Retrasado').length,
    notStarted: actions.filter((a) => a.status === 'No iniciado').length,
  }), [actions]);

  if (actions.length === 0) {
    return (
      <EmptyState
        title="Sin acciones en el Plan de mejora"
        description="No se registraron acciones de mejora en el reporte WASH FIT de este establecimiento."
      />
    );
  }

  const segments = [
    { key: 'Completado' as const, count: counts.completed, barClass: 'bg-[var(--rating-good)]', token: ACTION_TOKENS.Completado },
    { key: 'En curso' as const, count: counts.inProgress, barClass: 'bg-[var(--brand-accent)]', token: ACTION_TOKENS['En curso'] },
    { key: 'Retrasado' as const, count: counts.delayed, barClass: 'bg-[var(--rating-low)]', token: ACTION_TOKENS.Retrasado },
    { key: 'No iniciado' as const, count: counts.notStarted, barClass: 'bg-[var(--rating-nodata)]', token: ACTION_TOKENS['No iniciado'] },
  ];

  const renderActionRow = (act: ImprovementAction) => {
    const isDelayed = act.status === 'Retrasado' || (Boolean(act.isOverdue) && act.status !== 'Completado');
    return (
      <div
        key={act.id}
        className={`p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 ${isDelayed ? 'bg-[var(--rating-low-bg)]/35' : ''}`}
      >
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <ActionStatusBadge status={act.status} isOverdue={act.isOverdue} />
            <span className="text-[11px] font-semibold tracking-wide text-[var(--brand)] uppercase">{act.domain}</span>
          </div>
          <p className="text-sm font-semibold text-[var(--text)] leading-snug">
            {act.action || act.problem || 'Acción sin descripción'}
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--text-muted)] tabular-nums">
            <span>Responsable: {act.responsibles || 'Sin asignar'}</span>
            <span>Plazo: {formatDate(act.startDate)} → {formatDate(act.endDate)}</span>
            <span>
              Presupuesto: {act.costNumeric > 0 ? formatCurrency(act.costNumeric, { compact: true }) : act.cost || 'Sin dato'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3 md:w-52 shrink-0">
          <div className="flex-1"><ProgressBar value={act.progressPct} showLabel /></div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      <section aria-labelledby="actions-summary-heading" className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 id="actions-summary-heading" className="text-base font-semibold text-[var(--text)]">
              Plan de mejora del establecimiento ({counts.total} acciones)
            </h3>
            <p className="text-xs font-normal text-[var(--text-muted)]">
              Estado de implementación de las acciones del plan de mejora
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/planes-mejora" className="text-xs font-semibold text-[var(--brand)] hover:text-[var(--brand-hover)]">
              Ver seguimiento consolidado →
            </Link>
            <SegmentedControl<ActionsView>
              ariaLabel="Vista del plan de mejora"
              size="sm"
              value={view}
              onChange={setView}
              options={[
                { value: 'lista', label: 'Lista', icon: <List className="h-3.5 w-3.5" /> },
                { value: 'gantt', label: 'Gantt', icon: <Calendar className="h-3.5 w-3.5" /> },
              ]}
            />
          </div>
        </div>

        <div className="space-y-2">
          <div
            role="img"
            aria-label={`Distribución: ${counts.completed} completadas, ${counts.inProgress} en curso, ${counts.delayed} retrasadas, ${counts.notStarted} no iniciadas`}
            className="flex h-3 w-full overflow-hidden rounded-full bg-[var(--bg)] border border-[var(--border)]"
          >
            {segments.map((seg) =>
              seg.count > 0 ? (
                <div
                  key={seg.key}
                  style={{ width: `${(seg.count / counts.total) * 100}%` }}
                  className={`${seg.barClass} h-full transition-all duration-150`}
                  title={`${seg.token.label}: ${seg.count}`}
                />
              ) : null
            )}
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs tabular-nums">
            {segments.map((seg) => (
              <span key={seg.key} className="inline-flex items-center gap-1.5 text-[var(--text-muted)]">
                <span aria-hidden="true" className="font-semibold" style={{ color: seg.token.textColor }}>
                  {seg.token.symbol}
                </span>
                <span>{seg.token.label}:</span>
                <span className="font-semibold text-[var(--text)]">{seg.count}</span>
              </span>
            ))}
          </div>
        </div>
      </section>

      {view === 'gantt' ? (
        <div><GanttChart actions={actions} onSelectAction={setSelected} />{selected && <section aria-live="polite" className="bg-white p-4 mt-3">{renderActionRow(selected)}</section>}</div>
      ) : (
        <div className="space-y-4">
          {[
            { key: 'delayed', title: 'Atrasadas', items: groups.delayed, badgeClass: 'bg-[var(--rating-low-bg)] text-[var(--rating-low-text)] border-[var(--rating-low-border)]' },
            { key: 'inProgress', title: 'En curso', items: groups.inProgress, badgeClass: 'bg-[var(--brand-soft)] text-[var(--brand)] border-[var(--brand-border)]' },
            { key: 'notStarted', title: 'Por iniciar', items: groups.notStarted, badgeClass: 'bg-[var(--rating-nodata-bg)] text-[var(--rating-nodata-text)] border-[var(--rating-nodata-border)]' },
          ].map((group) =>
            group.items.length > 0 ? (
              <details key={group.key} className="group border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-2 bg-[var(--bg)] px-5 py-3 text-sm font-semibold text-[var(--text)] hover:bg-[var(--bg)]/80 select-none">
                  <span className="inline-flex items-center gap-2">
                    <ChevronDown className="h-4 w-4 text-[var(--text-subtle)] transition-transform duration-150 -rotate-90 group-open:rotate-0" aria-hidden="true" />
                    <span>{group.title} ({group.items.length})</span>
                  </span>
                  <span className={`border px-2.5 py-0.5 text-xs font-semibold tabular-nums ${group.badgeClass}`}>
                    {group.items.length}
                  </span>
                </summary>
                <div className="divide-y divide-[var(--border)] border-t border-[var(--border)]">{group.items.map(renderActionRow)}</div>
              </details>
            ) : null
          )}

          {groups.completed.length > 0 && (
            <details className="group rounded-xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2 bg-[var(--bg)] px-5 py-3 text-sm font-semibold text-[var(--text)] hover:bg-[var(--bg)]/80">
                <span className="inline-flex items-center gap-2">
                  <ChevronDown className="h-4 w-4 text-[var(--text-subtle)] transition-transform duration-150 -rotate-90 group-open:rotate-0" aria-hidden="true" />
                  <span>Completadas ({groups.completed.length})</span>
                </span>
                <span className="rounded-full border border-[var(--rating-good-border)] bg-[var(--rating-good-bg)] px-2.5 py-0.5 text-xs font-semibold text-[var(--rating-good-text)] tabular-nums">
                  ✓ {groups.completed.length}
                </span>
              </summary>
              <div className="divide-y divide-[var(--border)] border-t border-[var(--border)]">
                {groups.completed.map(renderActionRow)}
              </div>
            </details>
          )}
        </div>
      )}
    </div>
  );
}

