'use client';

import React from 'react';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { MonitoringStatusBadge } from '@/components/ui/Badges';
import { formatPercent } from '@/components/ui/formatters';
import type { MonitoringStatus } from '@/lib/types';

export interface PriorityActionItem {
  id: string;
  name: string;
  country: string;
  region?: string;
  reason: string;
  score: number;
  monitoringStatus?: MonitoringStatus;
  globalCompliancePct?: number | null;
  evaluatedIndicators?: number;
}

export interface PriorityActionListProps {
  items: PriorityActionItem[];
  selectedId?: string | null;
  onInspect: (facilityId: string) => void;
  maxItems?: number;
  className?: string;
}

export function PriorityActionList({
  items,
  selectedId,
  onInspect,
  maxItems = 5,
  className = '',
}: PriorityActionListProps) {
  const visible = items.slice(0, Math.min(5, Math.max(1, maxItems)));

  return (
    <section
      aria-label="Dónde actuar primero"
      className={`rounded-xl border border-[var(--border)] bg-[var(--surface)] flex flex-col overflow-hidden ${className}`}
    >
      <div className="border-b border-[var(--border)] px-5 py-4 bg-[var(--bg)]/60">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-[var(--text)]">
            Dónde actuar primero
          </h2>
          <span className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-muted)] tabular-nums">
            Top {visible.length}
          </span>
        </div>
        <p className="mt-0.5 text-xs font-normal text-[var(--text-muted)]">
          Prioridad por estado operativo, acciones atrasadas y cumplimiento
        </p>
      </div>

      {visible.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 px-5 text-center">
          <CheckCircle2
            className="h-6 w-6 text-[var(--rating-good)] mb-2"
            aria-hidden="true"
          />
          <p className="text-sm font-semibold text-[var(--text)]">
            Sin prioridades pendientes en la selección
          </p>
          <p className="mt-1 text-xs font-normal text-[var(--text-subtle)]">
            Ajusta los filtros activos para revisar otros establecimientos.
          </p>
        </div>
      ) : (
        <ol className="divide-y divide-[var(--border)]">
          {visible.map((item, idx) => {
            const isSelected = item.id === selectedId;
            return (
              <li
                key={item.id}
                className={`px-4 py-3.5 transition-colors duration-150 ${
                  isSelected
                    ? 'bg-[var(--brand-soft)]/70 border-l-2 border-l-[var(--brand)]'
                    : 'hover:bg-[var(--bg)]/60'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-semibold text-[var(--text-subtle)] tabular-nums">
                        #{idx + 1}
                      </span>
                      {item.monitoringStatus && (
                        <MonitoringStatusBadge status={item.monitoringStatus} />
                      )}
                      {typeof item.globalCompliancePct === 'number' && (
                        <span className="text-[11px] font-semibold text-[var(--text-muted)] tabular-nums">
                          {formatPercent(item.globalCompliancePct, {
                            decimals: 0,
                            evaluatedCount: item.evaluatedIndicators,
                          })}
                        </span>
                      )}
                    </div>

                    <p
                      className="text-sm font-semibold text-[var(--text)] truncate"
                      title={item.name}
                    >
                      {item.name}
                    </p>
                    <p className="text-xs font-normal text-[var(--text-muted)] truncate">
                      {item.country}
                      {item.region ? ` · ${item.region}` : ''}
                    </p>
                    <p className="text-xs font-normal text-[var(--text-subtle)]">
                      {item.reason}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onInspect(item.id)}
                    aria-label={`Revisar ${item.name}`}
                    className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-semibold text-[var(--brand)] hover:border-[var(--brand-accent)] hover:bg-[var(--brand-soft)] transition-colors duration-150"
                  >
                    <span>Revisar</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
