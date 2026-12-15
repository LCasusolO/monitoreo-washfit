'use client';

import React from 'react';
import { getRatingLevel } from '../ui/formatters';
import { RatingSymbol } from '../ui/RatingSymbol';

export interface LevelStepperProps {
  currentPct: number | null;
  evaluatedCount?: number;
  indicatorsNeededText?: string;
  className?: string;
}

const STEPS = [
  {
    key: 'prioritaria' as const,
    symbol: '○',
    label: 'Requiere Mejoras Prioritarias',
    range: '< 55 %',
  },
  {
    key: 'proceso' as const,
    symbol: '◐',
    label: 'En Proceso de Mejora',
    range: '55–74 %',
  },
  {
    key: 'avanzada' as const,
    symbol: '●',
    label: 'Mejora Avanzada',
    range: '≥ 75 %',
  },
];

export function LevelStepper({
  currentPct,
  evaluatedCount,
  indicatorsNeededText,
  className = '',
}: LevelStepperProps) {
  const current = getRatingLevel(currentPct, evaluatedCount);
  const isNoData = current.key === 'sin_dato';

  return (
    <div className={`space-y-2.5 ${className}`}>
      {isNoData && (
        <p className="inline-flex items-center gap-1.5 rounded-md border border-[var(--rating-nodata-border)] bg-[var(--rating-nodata-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--rating-nodata-text)]">
          <span aria-hidden="true">–</span>
          <span>Sin datos evaluados</span>
        </p>
      )}

      <ol
        aria-label="Escalones de valoración WASH FIT"
        className="grid grid-cols-1 sm:grid-cols-3 gap-2"
      >
        {STEPS.map((step, idx) => {
          const isCurrent = !isNoData && current.key === step.key;
          const activeClasses =
            step.key === 'avanzada'
              ? 'border-[var(--rating-good)] bg-[var(--rating-good-bg)] text-[var(--rating-good-text)] ring-2 ring-[var(--rating-good)]/25'
              : step.key === 'proceso'
                ? 'border-[var(--rating-mid)] bg-[var(--rating-mid-bg)] text-[var(--rating-mid-text)] ring-2 ring-[var(--rating-mid)]/25'
                : 'border-[var(--rating-low)] bg-[var(--rating-low-bg)] text-[var(--rating-low-text)] ring-2 ring-[var(--rating-low)]/25';

          return (
            <li
              key={step.key}
              aria-current={isCurrent ? 'step' : undefined}
              className={`rounded-lg border px-3 py-2.5 transition-colors duration-150 ${
                isCurrent
                  ? activeClasses
                  : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-subtle)]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold tracking-wide tabular-nums">
                  Nivel {idx + 1} · {step.range}
                </span>
                {isCurrent && (
                  <span className="rounded-full bg-[var(--surface)] px-2 py-0.5 text-[10px] font-semibold border border-current">
                    Estás aquí
                  </span>
                )}
              </div>
              <p
                className={`mt-1 flex items-center gap-1.5 text-xs ${
                  isCurrent ? 'font-semibold' : 'font-normal'
                }`}
              >
                <RatingSymbol level={step.key} size={12} />
                <span>{step.label}</span>
              </p>
            </li>
          );
        })}
      </ol>

      {indicatorsNeededText && (
        <p className="text-xs font-normal text-[var(--text-muted)]">
          {indicatorsNeededText}
        </p>
      )}
    </div>
  );
}
