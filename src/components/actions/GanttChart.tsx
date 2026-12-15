'use client';

import React, { useMemo, useState } from 'react';
import { Calendar } from 'lucide-react';
import {
  ACTION_TOKENS,
  formatDate,
  getActionStatusMeta,
} from '@/components/ui/formatters';
import { EmptyState } from '@/components/ui/EmptyState';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import type { ImprovementAction } from '@/lib/types';

function parseDateSafe(str: string | undefined | null): Date | null {
  if (!str) return null;
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(str.trim());
  if (iso) {
    const d = new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const parsed = new Date(str);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

const MONTH_LABELS = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
];

export function GanttChart({
  actions,
  onSelectAction,
}: {
  actions: ImprovementAction[];
  onSelectAction?: (action: ImprovementAction) => void;
}) {
  const [scale, setScale] = useState<'month' | 'quarter'>('month');

  const { minDate, maxDate, columns, todayPct, datedActions, undatedCount } =
    useMemo(() => {
      const now = new Date();
      const valid: Array<{ action: ImprovementAction; start: Date; end: Date }> =
        [];
      let undated = 0;

      for (const a of actions) {
        let s = parseDateSafe(a.startDate);
        let e = parseDateSafe(a.endDate);
        if (!s && e) {
          s = new Date(e.getFullYear(), e.getMonth() - 1, e.getDate());
        } else if (s && !e) {
          e = new Date(s.getFullYear(), s.getMonth() + 2, s.getDate());
        }
        if (!s || !e) {
          undated += 1;
          continue;
        }
        if (e < s) {
          const tmp = s;
          s = e;
          e = tmp;
        }
        valid.push({ action: a, start: s, end: e });
      }

      const minTs = valid.length
        ? Math.min(...valid.map((v) => v.start.getTime()))
        : now.getTime();
      const maxTs = valid.length
        ? Math.max(...valid.map((v) => v.end.getTime()))
        : now.getTime();

      const minD = new Date(minTs);
      const startBound = new Date(minD.getFullYear(), minD.getMonth(), 1);
      const maxD = new Date(maxTs);
      const endBound = new Date(maxD.getFullYear(), maxD.getMonth() + 1, 0);

      const diffMonths =
        (endBound.getFullYear() - startBound.getFullYear()) * 12 +
        (endBound.getMonth() - startBound.getMonth()) +
        1;
      if (diffMonths < 4) {
        endBound.setMonth(endBound.getMonth() + (4 - diffMonths));
      }

      const cols: Array<{ label: string; start: Date; end: Date }> = [];
      if (scale === 'month') {
        const cur = new Date(
          startBound.getFullYear(),
          startBound.getMonth(),
          1
        );
        while (cur <= endBound && cols.length < 36) {
          const next = new Date(cur.getFullYear(), cur.getMonth() + 1, 0);
          cols.push({
            label: `${MONTH_LABELS[cur.getMonth()]} ${String(
              cur.getFullYear()
            ).slice(2)}`,
            start: new Date(cur),
            end: next,
          });
          cur.setMonth(cur.getMonth() + 1);
        }
      } else {
        const startQ = Math.floor(startBound.getMonth() / 3) * 3;
        const cur = new Date(startBound.getFullYear(), startQ, 1);
        while (cur <= endBound && cols.length < 16) {
          const qNum = Math.floor(cur.getMonth() / 3) + 1;
          const next = new Date(cur.getFullYear(), cur.getMonth() + 3, 0);
          cols.push({
            label: `T${qNum} ${cur.getFullYear()}`,
            start: new Date(cur),
            end: next,
          });
          cur.setMonth(cur.getMonth() + 3);
        }
      }

      const finalStart = cols[0]?.start || startBound;
      const finalEnd = cols[cols.length - 1]?.end || endBound;
      const totalSpan = Math.max(1, finalEnd.getTime() - finalStart.getTime());
      const tPct = ((now.getTime() - finalStart.getTime()) / totalSpan) * 100;

      return {
        minDate: finalStart,
        maxDate: finalEnd,
        columns: cols,
        todayPct: tPct >= 0 && tPct <= 100 ? tPct : null,
        datedActions: valid,
        undatedCount: undated,
      };
    }, [actions, scale]);

  const totalSpan = Math.max(1, maxDate.getTime() - minDate.getTime());

  if (datedActions.length === 0) {
    return (
      <EmptyState
        icon={<Calendar className="h-5 w-5" />}
        title="Sin fechas programadas para mostrar el cronograma"
        description="Las acciones seleccionadas no tienen fechas de inicio o fin definidas."
      />
    );
  }

  const legendItems = [
    ACTION_TOKENS.Completado,
    ACTION_TOKENS['En curso'],
    ACTION_TOKENS.Retrasado,
    ACTION_TOKENS['No iniciado'],
  ];

  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
      {/* Gantt Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] px-5 py-3.5 bg-[var(--bg)]">
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <span className="font-semibold text-[var(--text)] tabular-nums">
            Cronograma de ejecución ({datedActions.length} acciones)
          </span>
          <div className="flex flex-wrap items-center gap-3 text-[var(--text-muted)]">
            {legendItems.map((item) => (
              <span
                key={item.label}
                className="inline-flex items-center gap-1"
              >
                <span
                  aria-hidden="true"
                  className="font-semibold"
                  style={{ color: item.textColor }}
                >
                  {item.symbol}
                </span>
                <span>{item.label}</span>
              </span>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {undatedCount > 0 && (
            <span className="text-[11px] text-[var(--text-subtle)] tabular-nums">
              ({undatedCount} sin fechas)
            </span>
          )}
          <SegmentedControl
            size="sm"
            ariaLabel="Escala del cronograma"
            value={scale}
            onChange={setScale}
            options={[
              { value: 'month', label: 'Mensual' },
              { value: 'quarter', label: 'Trimestral' },
            ]}
          />
        </div>
      </div>

      {/* Scrollable Timeline */}
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Cronograma Gantt de acciones">
        <div className="min-w-[880px]">
          {/* Timeline Header Row */}
          <div className="grid grid-cols-12 border-b border-[var(--border)] bg-[var(--bg)] text-[11px] font-semibold uppercase tracking-wide text-[var(--text-subtle)]">
            <div className="col-span-4 px-4 py-2.5 border-r border-[var(--border)]">
              Acción y establecimiento
            </div>
            <div className="col-span-8 relative flex">
              {columns.map((col, idx) => (
                <div
                  key={idx}
                  className="flex-1 border-r border-[var(--border)]/70 px-1 py-2.5 text-center truncate tabular-nums"
                >
                  {col.label}
                </div>
              ))}
            </div>
          </div>

          {/* Action Rows */}
          <div className="divide-y divide-[var(--border)]">
            {datedActions.map(({ action, start, end }) => {
              const leftPct = Math.max(
                0,
                Math.min(
                  100,
                  ((start.getTime() - minDate.getTime()) / totalSpan) * 100
                )
              );
              const rightPct = Math.max(
                leftPct + 2,
                Math.min(
                  100,
                  ((end.getTime() - minDate.getTime()) / totalSpan) * 100
                )
              );
              const widthPct = Math.max(2.5, rightPct - leftPct);
              const meta = getActionStatusMeta(action.status);
              const isAlert =
                action.status === 'Retrasado' || Boolean(action.isOverdue);

              return (
                <div
                  key={action.id}
                  onClick={onSelectAction ? () => onSelectAction(action) : undefined}
                  className={`w-full text-left grid grid-cols-12 items-center transition-colors duration-150 ${
                    onSelectAction ? 'cursor-pointer' : ''
                  } ${
                    isAlert
                      ? 'bg-[var(--rating-low-bg)]/45 hover:bg-[var(--rating-low-bg)]/80'
                      : 'hover:bg-[var(--brand-soft)]/50'
                  }`}
                >
                  {/* Left Label */}
                  <div className="col-span-4 px-4 py-2.5 border-r border-[var(--border)] min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        aria-hidden="true"
                        className="text-xs font-semibold shrink-0"
                        style={{ color: meta.textColor }}
                      >
                        {meta.symbol}
                      </span>
                      <p
                        className="text-xs font-semibold text-[var(--text)] truncate"
                        title={action.action || action.problem}
                      >
                        {action.action || action.problem}
                      </p>
                    </div>
                    <p className="text-[11px] font-normal text-[var(--text-subtle)] truncate mt-0.5">
                      {action.facilityName || 'Establecimiento'} ·{' '}
                      <span className="text-[var(--brand)]">{action.domain}</span>
                    </p>
                  </div>

                  {/* Timeline Track */}
                  <div className="col-span-8 relative h-12 flex items-center">
                    <div className="absolute inset-0 flex pointer-events-none">
                      {columns.map((_, idx) => (
                        <div
                          key={idx}
                          className="flex-1 border-r border-[var(--border)]/50 h-full"
                        />
                      ))}
                    </div>

                    {todayPct !== null && (
                      <div
                        className="absolute top-0 bottom-0 w-0.5 bg-[var(--brand-orange)] z-10 pointer-events-none"
                        style={{ left: `${todayPct}%` }}
                        title="Hoy"
                      />
                    )}

                    <div
                      className="relative h-6 rounded-md overflow-hidden z-20 flex items-center px-2"
                      style={{
                        left: `${leftPct}%`,
                        width: `${widthPct}%`,
                        backgroundColor: meta.bgColor,
                        border: `1.5px solid ${meta.color}`,
                      }}
                      title={`${action.action || action.problem} (${formatDate(
                        action.startDate
                      )} → ${formatDate(action.endDate)}) · ${
                        meta.label
                      } (${Math.round(action.progressPct)}%)`}
                    >
                      <div
                        className="absolute inset-y-0 left-0 opacity-30"
                        style={{
                          width: `${Math.max(
                            0,
                            Math.min(100, action.progressPct)
                          )}%`,
                          backgroundColor: meta.color,
                        }}
                      />
                      <span
                        className="relative z-10 text-[11px] font-semibold tabular-nums truncate"
                        style={{ color: meta.textColor }}
                      >
                        {Math.round(action.progressPct)}%
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
