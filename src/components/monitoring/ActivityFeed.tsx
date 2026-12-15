'use client';

import React from 'react';
import Link from 'next/link';
import {
  Activity,
  CheckSquare,
  FileUp,
  ClipboardCheck,
  Database,
  Clock,
} from 'lucide-react';
import { formatRelativeDateTime } from '@/components/ui/formatters';
import type { ActivityEventType, ActivityLogEntry } from '@/lib/types';

export interface ActivityFeedProps {
  entries?: ActivityLogEntry[];
  events?: ActivityLogEntry[];
  title?: string;
  subtitle?: string;
  maxItems?: number;
  compact?: boolean;
  embedded?: boolean;
  emptyText?: string;
  className?: string;
}

function getEventIcon(type: ActivityEventType) {
  switch (type) {
    case 'monitoring_recorded':
      return (
        <Activity
          className="h-3.5 w-3.5 text-[var(--brand-accent)]"
          aria-hidden="true"
        />
      );
    case 'indicator_reevaluated':
      return (
        <ClipboardCheck
          className="h-3.5 w-3.5 text-[var(--brand)]"
          aria-hidden="true"
        />
      );
    case 'facility_imported':
      return (
        <FileUp
          className="h-3.5 w-3.5 text-[var(--rating-good-text)]"
          aria-hidden="true"
        />
      );
    case 'system_seeded':
      return (
        <Database
          className="h-3.5 w-3.5 text-[var(--text-subtle)]"
          aria-hidden="true"
        />
      );
    default:
      return (
        <CheckSquare
          className="h-3.5 w-3.5 text-[var(--rating-mid-text)]"
          aria-hidden="true"
        />
      );
  }
}

export function ActivityFeed({
  entries,
  events,
  title = 'Bitácora de actividad y trazabilidad',
  subtitle = 'Registro histórico de eventos y verificaciones',
  maxItems = 10,
  compact = false,
  embedded = false,
  emptyText = 'Aún no se registran eventos de actividad operativa.',
  className = '',
}: ActivityFeedProps) {
  const allItems = entries ?? events ?? [];
  const list = allItems.slice(0, maxItems);

  return (
    <section
      aria-label={title}
      className={`${
        embedded
          ? 'overflow-hidden'
          : 'rounded-xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden'
      } ${className}`}
    >
      <div
        className={`flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--bg)] ${
          compact ? 'px-4 py-3' : 'px-5 py-3.5'
        }`}
      >
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-[var(--text)] flex items-center gap-2">
            <Clock
              className="h-4 w-4 text-[var(--brand)] shrink-0"
              aria-hidden="true"
            />
            <span>{title}</span>
          </h3>
          {subtitle && !compact && (
            <p className="mt-0.5 text-xs font-normal text-[var(--text-muted)]">
              {subtitle}
            </p>
          )}
        </div>
        <span className="rounded-full bg-[var(--surface)] border border-[var(--border)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-muted)] tabular-nums">
          {allItems.length} {allItems.length === 1 ? 'evento' : 'eventos'}
        </span>
      </div>

      {list.length === 0 ? (
        <div className="p-6 text-center text-xs font-normal text-[var(--text-subtle)]">
          {emptyText}
        </div>
      ) : (
        <ul className="divide-y divide-[var(--border)]">
          {list.map((ev) => (
            <li
              key={ev.id}
              className={`flex items-start gap-3 hover:bg-[var(--bg)]/60 transition-colors duration-150 ${
                compact ? 'px-4 py-2.5' : 'px-5 py-3'
              }`}
            >
              <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--bg)]">
                {getEventIcon(ev.eventType)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[var(--text)]">
                    {ev.title}
                  </p>
                  <span className="text-[11px] font-normal text-[var(--text-subtle)] whitespace-nowrap tabular-nums">
                    {formatRelativeDateTime(ev.createdAt)}
                  </span>
                </div>
                {ev.detail && (
                  <p className="mt-0.5 text-xs font-normal text-[var(--text-muted)] line-clamp-2">
                    {ev.detail}
                  </p>
                )}
                <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-subtle)]">
                  {ev.facilityId ? (
                    <Link
                      href={`/establecimientos/${encodeURIComponent(ev.facilityId)}`}
                      className="font-semibold text-[var(--brand)] hover:underline"
                    >
                      {ev.facilityName}
                    </Link>
                  ) : (
                    <span>{ev.facilityName}</span>
                  )}
                  {ev.actor && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{ev.actor}</span>
                    </>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
