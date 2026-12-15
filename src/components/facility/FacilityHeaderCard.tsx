'use client';

import React from 'react';
import { Building2, Calendar, ExternalLink, MapPin } from 'lucide-react';
import { LevelStepper } from '@/components/viz/LevelStepper';
import { MiniFacilityMap } from '@/components/map/MiniFacilityMap';
import {
  formatCoords,
  formatDate,
  formatPercent,
  getRatingLevel,
} from '@/components/ui/formatters';
import { RatingSymbol } from '@/components/ui/RatingSymbol';
import type { FacilityInsightsResult, InsightChip } from '@/lib/insights';
import type { FacilityDetail } from '@/lib/types';

function getChipToneClass(tone: InsightChip['tone']): string {
  switch (tone) {
    case 'good':
      return 'bg-[var(--rating-good-bg)] text-[var(--rating-good-text)] border-[var(--rating-good-border)]';
    case 'mid':
      return 'bg-[var(--rating-mid-bg)] text-[var(--rating-mid-text)] border-[var(--rating-mid-border)]';
    case 'low':
      return 'bg-[var(--rating-low-bg)] text-[var(--rating-low-text)] border-[var(--rating-low-border)]';
    case 'info':
      return 'bg-[var(--brand-soft)] text-[var(--brand)] border-[var(--brand-border)]';
    default:
      return 'bg-[var(--rating-nodata-bg)] text-[var(--rating-nodata-text)] border-[var(--rating-nodata-border)]';
  }
}

export interface FacilityHeaderCardProps {
  facility: FacilityDetail;
  insights: FacilityInsightsResult;
}

export function FacilityHeaderCard({
  facility,
  insights,
}: FacilityHeaderCardProps) {
  const evaluated = Number(facility.evaluatedIndicators) || 0;
  const ratingMeta = getRatingLevel(facility.globalCompliancePct, evaluated);
  const completedActions = facility.actions.filter(
    (a) => a.status === 'Completado'
  ).length;
  const delayedActions = facility.actions.filter(
    (a) => a.status === 'Retrasado' || (a.isOverdue && a.status !== 'Completado')
  ).length;
  const highRisks = facility.risks.filter((r) => r.riskScore >= 10).length;
  const hasGps =
    typeof facility.latitude === 'number' &&
    typeof facility.longitude === 'number';

  return (
    <section
      aria-label="Resumen del establecimiento"
      className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 print-break-inside-avoid"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Columna izquierda: metadatos, 3 métricas, escalera y chips */}
        <div className="lg:col-span-8 flex flex-col justify-between space-y-5 min-w-0">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <Building2 className="h-3.5 w-3.5 text-[var(--text-subtle)]" aria-hidden="true" />
                {facility.facilityType || 'Establecimiento de salud'}
              </span>
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <Calendar className="h-3.5 w-3.5 text-[var(--text-subtle)]" aria-hidden="true" />
                Evaluación: {formatDate(facility.evaluationDate)}
              </span>
              {hasGps && (
                <span className="inline-flex items-center gap-1.5 font-mono text-[var(--brand)] tabular-nums">
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  {formatCoords(facility.latitude, facility.longitude)}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3.5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[11px] font-semibold tracking-wide text-[var(--text-subtle)] uppercase">
                    Cumplimiento global
                  </span>
                  <span className="text-[11px] font-normal text-[var(--text-muted)] tabular-nums">
                    Meta: 75 %
                  </span>
                </div>
                <div className="mt-1 flex items-baseline gap-2">
                  <span
                    className={`text-3xl font-semibold tracking-tight tabular-nums ${
                      evaluated === 0
                        ? 'text-[var(--text-subtle)] text-2xl'
                        : 'text-[var(--text)]'
                    }`}
                  >
                    {formatPercent(facility.globalCompliancePct, {
                      decimals: 0,
                      evaluatedCount: evaluated,
                    })}
                  </span>
                  <span
                    className="inline-flex items-center"
                    style={{ color: ratingMeta.textColor }}
                  >
                    <RatingSymbol level={ratingMeta.key} size={14} />
                  </span>
                </div>
                <p className="mt-1 text-xs font-normal text-[var(--text-muted)] tabular-nums">
                  {evaluated} de {facility.totalIndicators} indicadores evaluados (
                  {formatPercent(facility.coveragePct, {
                    decimals: 0,
                    evaluatedCount: facility.totalIndicators > 0 ? evaluated : 0,
                  })}
                  )
                </p>
              </div>

              <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3.5 flex flex-col justify-between">
                <p className="text-[11px] font-semibold tracking-wide text-[var(--text-subtle)] uppercase">
                  Plan de mejora
                </p>
                <div className="mt-1">
                  <p className="text-lg font-semibold text-[var(--text)] tabular-nums">
                    {completedActions}/{facility.actions.length} completadas
                  </p>
                  {delayedActions > 0 && (
                    <p className="mt-0.5 text-xs font-semibold text-[var(--rating-low-text)] tabular-nums">
                      ▲ {delayedActions} atrasadas
                    </p>
                  )}
                </div>
              </div>

              <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3.5 flex flex-col justify-between">
                <p className="text-[11px] font-semibold tracking-wide text-[var(--text-subtle)] uppercase">
                  Riesgos altos
                </p>
                <div className="mt-1">
                  <p className="text-lg font-semibold text-[var(--text)] tabular-nums">
                    {highRisks}
                  </p>
                  <p className="mt-0.5 text-xs font-normal text-[var(--text-muted)] tabular-nums">
                    Puntuación ≥10 pts
                  </p>
                </div>
              </div>
            </div>

            <LevelStepper
              currentPct={evaluated > 0 ? facility.globalCompliancePct : null}
              evaluatedCount={evaluated}
              indicatorsNeededText={
                insights.indicatorsNeeded.targetLabel
                  ? insights.indicatorsNeeded.summaryText
                  : undefined
              }
            />
          </div>

          {insights.whatChangedChips.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[var(--border)]">
              <span className="text-[11px] font-semibold tracking-wide text-[var(--text-subtle)] uppercase">
                Qué cambió
              </span>
              {insights.whatChangedChips.map((chip) => (
                <span
                  key={chip.id}
                  className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-normal ${getChipToneClass(
                    chip.tone
                  )}`}
                >
                  {chip.label}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Columna derecha: Minimapa siempre visible */}
        <div className="lg:col-span-4 flex flex-col rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--text)]">
              <MapPin className="h-3.5 w-3.5 text-[var(--brand)] shrink-0" aria-hidden="true" />
              <span>Ubicación</span>
            </span>
            {hasGps && typeof facility.latitude === 'number' && typeof facility.longitude === 'number' && (
              <a
                href={`https://www.openstreetmap.org/?mlat=${facility.latitude}&mlon=${facility.longitude}#map=15/${facility.latitude}/${facility.longitude}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-[var(--brand)] hover:text-[var(--brand-hover)]"
              >
                <span>Mapa externo</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            )}
          </div>

          {hasGps && typeof facility.latitude === 'number' && typeof facility.longitude === 'number' ? (
            <div className="flex-1 min-h-[210px] flex flex-col">
              <MiniFacilityMap
                latitude={facility.latitude}
                longitude={facility.longitude}
                name={facility.name}
                heightClass="flex-1 min-h-[210px]"
              />
            </div>
          ) : (
            <div className="flex-1 min-h-[210px] flex items-center justify-center rounded-lg border border-[var(--rating-nodata-border)] bg-[var(--rating-nodata-bg)] p-4 text-center text-xs text-[var(--rating-nodata-text)]">
              Sin coordenadas registradas para este establecimiento.
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
