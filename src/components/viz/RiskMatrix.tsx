'use client';

import React, { useMemo } from 'react';
import type { RiskAssessment } from '../../lib/types';
import { getRiskLevelMeta } from '../ui/formatters';

export interface RiskBucketCell {
  sevLabel: string;
  probLabel: string;
  minSev: number;
  maxSev: number; // Infinity para '9+'
  minProb: number;
  maxProb: number; // Infinity para '9+'
}

export interface RiskMatrixProps {
  risks: RiskAssessment[];
  selectedCell?: RiskBucketCell | null;
  onSelectCell?: (cell: RiskBucketCell | null) => void;
  className?: string;
}

export const RISK_AXIS_BUCKETS: Array<{
  label: string;
  min: number;
  max: number;
  rep: number;
}> = [
  { label: '0–2', min: 0, max: 2, rep: 1 },
  { label: '3–4', min: 3, max: 4, rep: 3.5 },
  { label: '5–6', min: 5, max: 6, rep: 5.5 },
  { label: '7–8', min: 7, max: 8, rep: 7.5 },
  { label: '9+', min: 9, max: Infinity, rep: 10 },
];

export function matchRiskToBucket(
  value: number,
  bucket: { min: number; max: number }
): boolean {
  const safeVal = Number.isFinite(value) ? Math.max(0, value) : 0;
  return safeVal >= bucket.min && safeVal <= bucket.max;
}

export function RiskMatrix({
  risks,
  selectedCell,
  onSelectCell,
  className = '',
}: RiskMatrixProps) {
  // Severidad de mayor (9+) arriba a menor (0-2) abajo
  const sevBucketsDesc = useMemo(() => RISK_AXIS_BUCKETS.slice().reverse(), []);

  const counts = useMemo(() => {
    const matrix = new Map<string, number>();
    for (const r of risks || []) {
      const sev = Number.isFinite(r.severity) ? Math.max(0, r.severity) : 0;
      const prob = Number.isFinite(r.probability) ? Math.max(0, r.probability) : 0;
      const sBucket =
        RISK_AXIS_BUCKETS.find((b) => sev >= b.min && sev <= b.max) ||
        RISK_AXIS_BUCKETS[RISK_AXIS_BUCKETS.length - 1];
      const pBucket =
        RISK_AXIS_BUCKETS.find((b) => prob >= b.min && prob <= b.max) ||
        RISK_AXIS_BUCKETS[RISK_AXIS_BUCKETS.length - 1];
      const key = `${sBucket.label}|${pBucket.label}`;
      matrix.set(key, (matrix.get(key) || 0) + 1);
    }
    return matrix;
  }, [risks]);

  return (
    <div
      className={`rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 print-break-inside-avoid ${className}`}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm sm:text-base font-semibold text-[var(--text)]">
            Matriz de riesgos (Severidad × Probabilidad)
          </h3>
          <p className="text-xs font-normal text-[var(--text-muted)]">
            Total evaluado: <span className="font-semibold tabular-nums">{risks.length}</span> riesgos · Haga clic en una celda para filtrar
          </p>
        </div>
        {selectedCell && onSelectCell && (
          <button
            type="button"
            onClick={() => onSelectCell(null)}
            className="text-xs font-semibold text-[var(--brand)] hover:text-[var(--brand-hover)]"
          >
            Mostrar todos los riesgos
          </button>
        )}
      </div>

      <div className="overflow-x-auto">
        <div className="min-w-[320px]">
          <div className="grid grid-cols-[64px_1fr] gap-2 items-center">
            <div className="text-[11px] font-semibold text-[var(--text-subtle)] text-right pr-1">
              Severidad
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {RISK_AXIS_BUCKETS.map((p) => (
                <div
                  key={`hdr-${p.label}`}
                  className="text-center text-[11px] font-semibold text-[var(--text-subtle)] tabular-nums"
                >
                  {p.label}
                </div>
              ))}
            </div>
          </div>

          <div className="mt-1.5 space-y-1.5">
            {sevBucketsDesc.map((s) => (
              <div
                key={`row-${s.label}`}
                className="grid grid-cols-[64px_1fr] gap-2 items-center"
              >
                <div className="text-right pr-1 text-xs font-semibold text-[var(--text-muted)] tabular-nums">
                  {s.label}
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {RISK_AXIS_BUCKETS.map((p) => {
                    const key = `${s.label}|${p.label}`;
                    const count = counts.get(key) || 0;
                    const representativeScore = Math.round(s.rep + p.rep);
                    const meta = getRiskLevelMeta(representativeScore);
                    const isSelected =
                      selectedCell?.sevLabel === s.label &&
                      selectedCell?.probLabel === p.label;

                    const cellObj: RiskBucketCell = {
                      sevLabel: s.label,
                      probLabel: p.label,
                      minSev: s.min,
                      maxSev: s.max,
                      minProb: p.min,
                      maxProb: p.max,
                    };

                    return (
                      <button
                        key={key}
                        type="button"
                        aria-pressed={isSelected}
                        disabled={!onSelectCell}
                        onClick={() =>
                          onSelectCell?.(isSelected ? null : cellObj)
                        }
                        aria-label={`Severidad ${s.label}, Probabilidad ${p.label}, nivel ${meta.label}: ${count} riesgos`}
                        className={`h-11 rounded-lg border flex flex-col items-center justify-center transition-all duration-150 tabular-nums ${
                          isSelected
                            ? 'ring-2 ring-[var(--brand)] border-[var(--brand)]'
                            : 'hover:opacity-90'
                        } ${count === 0 ? 'opacity-55' : ''}`}
                        style={{
                          backgroundColor: meta.bgColor,
                          borderColor: meta.borderColor,
                          color: meta.textColor,
                        }}
                      >
                        <span className="text-sm font-semibold leading-none">
                          {count}
                        </span>
                        <span className="text-[10px] leading-none mt-0.5 opacity-80">
                          {meta.symbol}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-2 grid grid-cols-[64px_1fr] gap-2">
            <span />
            <p className="text-center text-[11px] font-semibold text-[var(--text-subtle)]">
              Probabilidad / Ocurrencia
            </p>
          </div>
        </div>
      </div>

      <div className="mt-3 pt-3 border-t border-[var(--border)] flex flex-wrap items-center gap-3 text-[11px] text-[var(--text-muted)]">
        {[
          { score: 2, label: 'Bajo (<5)' },
          { score: 7, label: 'Moderado (5–9)' },
          { score: 12, label: 'Alto (10–14)' },
          { score: 16, label: 'Crítico (≥15)' },
        ].map((item) => {
          const m = getRiskLevelMeta(item.score);
          return (
            <span key={item.label} className="inline-flex items-center gap-1">
              <span
                aria-hidden="true"
                className="inline-flex items-center justify-center h-4 w-4 rounded border text-[10px] font-semibold"
                style={{
                  backgroundColor: m.bgColor,
                  borderColor: m.borderColor,
                  color: m.textColor,
                }}
              >
                {m.symbol}
              </span>
              <span>{item.label}</span>
            </span>
          );
        })}
      </div>
    </div>
  );
}
