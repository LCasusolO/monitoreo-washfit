'use client';

import React from 'react';
import {
  formatPercent,
  getActionStatusMeta,
  getAlertSeverityMeta,
  getComplianceColor,
  getIndicatorResultMeta,
  getMonitoringStatusMeta,
  getRatingMetaFromText,
  getRiskLevelMeta,
} from './formatters';
import { SkeletonCard, SkeletonKpiStrip } from './Skeleton';
import { RatingSymbol } from './RatingSymbol';
import type { RatingKey } from './formatters';
import type {
  ActionStatus,
  AlertSeverity,
  IndicatorResult,
  MonitoringStatus,
} from '@/lib/types';

export { EmptyState } from './EmptyState';

export function MonitoringStatusBadge({
  status,
}: {
  status?: MonitoringStatus | string;
}) {
  const meta = getMonitoringStatusMeta(status);
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-normal whitespace-nowrap ${meta.badgeClass}`}
    >
      <span aria-hidden="true" className="font-semibold leading-none">
        {meta.symbol}
      </span>
      <span className="font-semibold">{meta.label}</span>
    </span>
  );
}

export function AlertSeverityBadge({
  severity,
}: {
  severity: AlertSeverity | string;
}) {
  const meta = getAlertSeverityMeta(severity);
  return (
    <span
      className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-semibold tracking-wide whitespace-nowrap ${meta.badgeClass}`}
    >
      <span aria-hidden="true">{meta.symbol}</span>
      <span>{meta.label}</span>
    </span>
  );
}

export function ActionStatusBadge({
  status,
  isOverdue,
}: {
  status: ActionStatus | string;
  isOverdue?: boolean;
}) {
  const meta = getActionStatusMeta(status);
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <span
        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-semibold ${meta.badgeClass}`}
      >
        <span aria-hidden="true" className="leading-none">
          {meta.symbol}
        </span>
        <span>{meta.label}</span>
      </span>
      {isOverdue && status !== 'Completado' && status !== 'Retrasado' && (
        <span className="text-[11px] font-semibold text-[var(--rating-low-text)]">
          (Atrasada)
        </span>
      )}
    </span>
  );
}

export function IndicatorResultBadge({
  result,
}: {
  result: IndicatorResult | string;
}) {
  const meta = getIndicatorResultMeta(result);
  const symbolLevel: RatingKey =
    meta.symbol === '●'
      ? 'avanzada'
      : meta.symbol === '◐'
        ? 'proceso'
        : meta.symbol === '○'
          ? 'prioritaria'
          : 'sin_dato';
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${meta.badgeClass}`}
    >
      <RatingSymbol level={symbolLevel} size={11} />
      <span>{meta.label}</span>
    </span>
  );
}

export function RatingBadge({
  rating,
  pct,
  evaluatedCount,
  compact = false,
}: {
  rating?: string | null;
  pct?: number | null;
  evaluatedCount?: number | null;
  compact?: boolean;
}) {
  const meta = getRatingMetaFromText(rating, pct, evaluatedCount);
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${meta.badgeClass}`}
    >
      <RatingSymbol level={meta.key} size={11} />
      <span>{compact ? meta.shortLabel : meta.label}</span>
    </span>
  );
}

export function RiskScoreBadge({ score }: { score: number }) {
  const meta = getRiskLevelMeta(score);
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${meta.badgeClass}`}
    >
      <span aria-hidden="true" className="leading-none">
        {meta.symbol}
      </span>
      <span className="tabular-nums">{score} pts</span>
      <span className="font-normal">· {meta.label}</span>
    </span>
  );
}

export function ProgressBar({
  value,
  evaluatedCount,
  color,
  heightClass = 'h-1.5',
  showLabel = false,
}: {
  value: number | null | undefined;
  evaluatedCount?: number | null;
  color?: string;
  heightClass?: string;
  showLabel?: boolean;
}) {
  const isNoData =
    value === null ||
    value === undefined ||
    !Number.isFinite(value) ||
    evaluatedCount === 0;

  if (isNoData) {
    return (
      <div className="flex items-center gap-2.5 w-full">
        <div
          aria-label="Sin dato"
          className={`w-full overflow-hidden rounded-full border border-[var(--rating-nodata-border)] striped-nodata ${heightClass}`}
        />
        {showLabel && (
          <span className="text-xs font-normal text-[var(--text-subtle)] whitespace-nowrap text-right min-w-[44px]">
            Sin dato
          </span>
        )}
      </div>
    );
  }

  const clamped = Math.max(0, Math.min(100, Number(value)));
  const fillColor = color || getComplianceColor(clamped, evaluatedCount);
  return (
    <div className="flex items-center gap-2.5 w-full">
      <div
        className={`w-full overflow-hidden rounded-full bg-[var(--data-context)]/60 ${heightClass}`}
      >
        <div
          className="h-full rounded-full transition-all duration-150"
          style={{ width: `${clamped}%`, backgroundColor: fillColor }}
        />
      </div>
      {showLabel && (
        <span className="text-xs font-semibold text-[var(--text)] tabular-nums w-10 text-right">
          {formatPercent(clamped, { decimals: 0, evaluatedCount })}
        </span>
      )}
    </div>
  );
}

export function KpiCard({
  title,
  value,
  subtitle,
  alert = false,
}: {
  title: string;
  value: string | number;
  subtitle?: string;
  icon?: React.ReactNode;
  accentColor?: string;
  alert?: boolean;
}) {
  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 print-break-inside-avoid">
      <p className="text-sm font-normal text-[var(--text-muted)]">{title}</p>
      <p
        className={`mt-2 text-3xl font-semibold tracking-tight tabular-nums ${
          alert ? 'text-[var(--rating-low-text)]' : 'text-[var(--text)]'
        }`}
      >
        {value}
      </p>
      {subtitle && (
        <p className="mt-1.5 text-xs font-normal text-[var(--text-subtle)] leading-snug">
          {subtitle}
        </p>
      )}
    </div>
  );
}

export function LoadingPanel({
  message = 'Cargando datos WASH FIT...',
}: {
  message?: string;
}) {
  return (
    <div className="space-y-4" aria-label={message}>
      <SkeletonKpiStrip count={4} />
      <SkeletonCard />
    </div>
  );
}
