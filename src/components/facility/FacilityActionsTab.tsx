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

export function FacilityActionsTab({ facility }: FacilityActionsTabProps) {
  const [view, setView] = useState<ActionsView>('lista');
  const [selected, setSelected] = useState<ImprovementAction | null>(null);
  const actions = facility.actions || [];

  const groups = useMemo(() => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const in30Days = new Date(today);
    in30Days.setDate(in30Days.getDate() + 30);

    const delayed: ImprovementAction[] = [];
    const inProgressDue30: ImprovementAction[] = [];
    const inProgressOnTime: ImprovementAction[] = [];
    const notStarted: ImprovementAction[] = [];
    const completed: ImprovementAction[] = [];

    for (const a of actions) {
      if (a.status === 'Completado') {
        completed.push(a);
      } else if (a.status === 'Retrasado' || a.isOverdue) {
        delayed.push(a);
      } else if (a.status === 'En curso') {
        const end = parseIsoDay(a.endDate);
        if (end !== null && end.getTime() >= today.getTime() && end.getTime() <= in30Days.getTime()) {
          inProgressDue30.push(a);
        } else {
          inProgressOnTime.push(a);
        }
      } else {
        notStarted.push(a);
      }
    }
    return { delayed, inProgressDue30, inProgressOnTime, notStarted, completed };
  }, [actions]);

  const counts = useMemo(
    () => ({
      total: actions.length,
      completed: groups.completed.length,
      inProgressOnTime: groups.inProgressOnTime.length,
      inProgressDue30: groups.inProgressDue30.length,
      delayed: groups.delayed.length,
      notStarted: groups.notStarted.length,
    }),
    [actions.length, groups]
  );

  if (actions.length === 0) {
    return (
      <EmptyState
        title="Sin acciones en el Plan de mejora"
        description="No se registraron acciones de mejora en el reporte WASH FIT de este establecimiento."
      />
    );
  }

  // Orden de prioridad operativa: Atrasadas → En curso (vence en 30 días) → En curso a tiempo → No iniciado → Completadas
  const segments = [
    {
      key: 'Atrasadas',
      label: 'Atrasadas',
      symbol: ACTION_TOKENS.Retrasado.symbol,
      textColor: ACTION_TOKENS.Retrasado.textColor,
      count: counts.delayed,
      barClass: 'bg-[var(--rating-low)]',
    },
    {
      key: 'En curso (vence en 30 días)',
      label: 'En curso (vence en 30 días)',
      symbol: '!',
      textColor: 'var(--rating-mid-text)',
      count: counts.inProgressDue30,
      barClass: 'bg-[var(--rating-mid)]',
    },
    {
      key: 'En curso a tiempo',
      label: 'En curso a tiempo',
      symbol: ACTION_TOKENS['En curso'].symbol,
      textColor: ACTION_TOKENS['En curso'].textColor,
      count: counts.inProgressOnTime,
      barClass: 'bg-[var(--brand-accent)]',
    },
    {
      key: 'No iniciado',
      label: 'No iniciado',
      symbol: ACTION_TOKENS['No iniciado'].symbol,
      textColor: ACTION_TOKENS['No iniciado'].textColor,
      count: counts.notStarted,
      barClass: 'bg-[var(--rating-nodata)]',
    },
    {
      key: 'Completadas',
      label: 'Completadas',
      symbol: ACTION_TOKENS.Completado.symbol,
      textColor: ACTION_TOKENS.Completado.textColor,
      count: counts.completed,
      barClass: 'bg-[var(--rating-good)]',
    },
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
            aria-label={`Distribución por prioridad: ${counts.delayed} atrasadas, ${counts.inProgressDue30} en curso vencen en 30 días, ${counts.inProgressOnTime} en curso a tiempo, ${counts.notStarted} no iniciadas, ${counts.completed} completadas`}
            className="flex h-3 w-full overflow-hidden rounded-full bg-[var(--bg)] border border-[var(--border)]"
          >
            {segments.map((seg) =>
              seg.count > 0 ? (
                <div
                  key={seg.key}
                  style={{ width: `${(seg.count / counts.total) * 100}%` }}
                  className={`${seg.barClass} h-full transition-all duration-150`}
                  title={`${seg.label}: ${seg.count}`}
                />
              ) : null
            )}
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs tabular-nums">
            {segments.map((seg) => (
              <span key={seg.key} className="inline-flex items-center gap-1.5 text-[var(--text-muted)]">
                <span aria-hidden="true" className="font-semibold" style={{ color: seg.textColor }}>
                  {seg.symbol}
                </span>
                <span>{seg.label}:</span>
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
            { key: 'inProgressDue30', title: 'En curso (vence en 30 días)', items: groups.inProgressDue30, badgeClass: 'bg-[var(--rating-mid-bg)] text-[var(--rating-mid-text)] border-[var(--rating-mid-border)]' },
            { key: 'inProgressOnTime', title: 'En curso a tiempo', items: groups.inProgressOnTime, badgeClass: 'bg-[var(--brand-soft)] text-[var(--brand)] border-[var(--brand-border)]' },
            { key: 'notStarted', title: 'No iniciado', items: groups.notStarted, badgeClass: 'bg-[var(--rating-nodata-bg)] text-[var(--rating-nodata-text)] border-[var(--rating-nodata-border)]' },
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

