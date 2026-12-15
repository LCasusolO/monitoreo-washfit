'use client';

import React, { useMemo, useState } from 'react';
import { EmptyState, RiskScoreBadge } from '@/components/ui/Badges';
import {
  matchRiskToBucket,
  RiskMatrix,
  type RiskBucketCell,
} from '@/components/viz/RiskMatrix';
import type { FacilityDetail } from '@/lib/types';

export interface FacilityRisksTabProps {
  facility: FacilityDetail;
}

export function FacilityRisksTab({ facility }: FacilityRisksTabProps) {
  const [selectedCell, setSelectedCell] = useState<RiskBucketCell | null>(null);

  const sortedRisks = useMemo(
    () =>
      (facility.risks || [])
        .slice()
        .sort((a, b) => (b.riskScore ?? 0) - (a.riskScore ?? 0)),
    [facility.risks]
  );

  const filteredRisks = useMemo(() => {
    if (!selectedCell) return sortedRisks;
    return sortedRisks.filter(
      (r) =>
        matchRiskToBucket(r.severity, {
          min: selectedCell.minSev,
          max: selectedCell.maxSev,
        }) &&
        matchRiskToBucket(r.probability, {
          min: selectedCell.minProb,
          max: selectedCell.maxProb,
        })
    );
  }, [sortedRisks, selectedCell]);

  if (sortedRisks.length === 0) {
    return (
      <EmptyState
        title="Sin riesgos evaluados en el Paso 3"
        description="Este establecimiento no registra evaluaciones de riesgo en el reporte WASH FIT."
      />
    );
  }

  return (
    <div className="space-y-5">
      <RiskMatrix
        risks={sortedRisks}
        selectedCell={selectedCell}
        onSelectCell={setSelectedCell}
      />

      <section
        aria-labelledby="risks-table-heading"
        className="rounded-xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] px-5 py-4">
          <div>
            <h3
              id="risks-table-heading"
              className="text-base font-semibold text-[var(--text)]"
            >
              Detalle de riesgos identificados
            </h3>
            <p className="text-xs font-normal text-[var(--text-muted)] tabular-nums">
              {selectedCell
                ? `Mostrando ${filteredRisks.length} riesgos en Severidad ${selectedCell.sevLabel} × Probabilidad ${selectedCell.probLabel}`
                : `Mostrando ${filteredRisks.length} de ${sortedRisks.length} riesgos ordenados por criticidad`}
            </p>
          </div>
          {selectedCell && (
            <button
              type="button"
              onClick={() => setSelectedCell(null)}
              className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-xs font-semibold text-[var(--brand)] hover:border-[var(--brand-accent)]"
            >
              Limpiar filtro de celda
            </button>
          )}
        </div>

        {filteredRisks.length === 0 ? (
          <div className="p-8 text-center text-xs font-normal text-[var(--text-muted)]">
            No hay riesgos registrados dentro de la celda seleccionada.
          </div>
        ) : (
          <div
            tabIndex={0}
            role="region"
            aria-labelledby="risks-table-caption"
            className="overflow-x-auto"
          >
            <table className="w-full min-w-[720px] text-left border-collapse">
              <caption id="risks-table-caption" className="visually-hidden">
                Riesgos identificados en el establecimiento ordenados por puntuación
              </caption>
              <thead>
                <tr className="border-b border-[var(--border)] bg-[var(--bg)] text-[11px] font-semibold tracking-wide text-[var(--text-subtle)] uppercase">
                  <th scope="col" className="py-3 pl-5 pr-3 w-40">
                    Nivel de riesgo
                  </th>
                  <th scope="col" className="py-3 px-3 w-40">
                    Dominio
                  </th>
                  <th scope="col" className="py-3 px-3">
                    Problema identificado
                  </th>
                  <th scope="col" className="py-3 px-3">
                    Riesgos asociados
                  </th>
                  <th scope="col" className="py-3 pl-3 pr-5 text-center w-28">
                    Sev. / Prob.
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)] text-sm">
                {filteredRisks.map((risk, idx) => (
                  <tr
                    key={risk.id || idx}
                    className="hover:bg-[var(--bg)]/60 transition-colors duration-150"
                  >
                    <td className="py-3 pl-5 pr-3 align-top">
                      <RiskScoreBadge score={risk.riskScore} />
                    </td>
                    <td className="py-3 px-3 text-xs font-semibold text-[var(--brand)] align-top">
                      {risk.domain}
                    </td>
                    <td className="py-3 px-3 align-top">
                      <p className="font-semibold text-[var(--text)] leading-snug">
                        {risk.problem || risk.indicator}
                      </p>
                      {risk.indicator && risk.problem && (
                        <p className="text-xs font-normal text-[var(--text-muted)] mt-0.5">
                          {risk.indicator}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-3 text-xs font-normal text-[var(--text-muted)] align-top leading-relaxed">
                      {risk.associatedRisks || '—'}
                    </td>
                    <td className="py-3 pl-3 pr-5 text-center text-xs font-semibold text-[var(--text)] tabular-nums align-top whitespace-nowrap">
                      {risk.severity} / {risk.probability}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
