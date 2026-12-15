'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import {
  FileUp,
  FileSpreadsheet,
  FileText,
  Printer,
  CheckCircle2,
  AlertCircle,
  UploadCloud,
  ArrowRight,
  Download,
  Building2,
  ClipboardList,
  Activity,
  MapPin,
  RotateCcw,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { RatingBadge } from '@/components/ui/Badges';
import { SkeletonCard, SkeletonKpiStrip } from '@/components/ui/Skeleton';
import { KpiStat } from '@/components/viz/KpiStat';
import { BulletGraph } from '@/components/viz/BulletGraph';
import { HeatStrip } from '@/components/viz/HeatStrip';
import {
  formatDate,
  formatPercent,
  formatCoords,
  getRatingLevel,
} from '@/components/ui/formatters';
import type { ImportResponse } from '@/lib/types';

type ImportStep = 1 | 2 | 3;

export default function ImportExportPage() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const stepHeadingRef = useRef<HTMLHeadingElement | null>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const [previewLoading, setPreviewLoading] = useState(false);
  const [commitLoading, setCommitLoading] = useState(false);
  const [previewData, setPreviewData] = useState<ImportResponse | null>(null);
  const [commitResult, setCommitResult] = useState<ImportResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const currentStep: ImportStep =
    commitResult?.success && commitResult.facility
      ? 3
      : previewData?.facility
        ? 2
        : 1;

  useEffect(() => {
    if (currentStep > 1) {
      stepHeadingRef.current?.focus();
    }
  }, [currentStep]);

  const resetImporter = () => {
    setSelectedFile(null);
    setPreviewData(null);
    setCommitResult(null);
    setError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const runPreview = async (file: File) => {
    setSelectedFile(file);
    setPreviewData(null);
    setCommitResult(null);
    setError(null);
    setPreviewLoading(true);

    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/import?mode=preview', {
        method: 'POST',
        body: formData,
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || json.message || 'No se pudo analizar el PDF.');
      }
      setPreviewData(json as ImportResponse);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al procesar el archivo PDF.');
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleCommit = async () => {
    if (!selectedFile) return;
    setCommitLoading(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      const res = await fetch('/api/import?mode=commit', {
        method: 'POST',
        body: formData,
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || json.message || 'No se pudo incorporar el reporte.');
      }
      setCommitResult(json as ImportResponse);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al confirmar la importación.');
    } finally {
      setCommitLoading(false);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      if (!file.name.toLowerCase().endsWith('.pdf')) {
        setError('Selecciona un archivo PDF generado por la herramienta WASH FIT.');
        return;
      }
      runPreview(file);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.name.toLowerCase().endsWith('.pdf')) {
        setError('Selecciona un archivo PDF generado por la herramienta WASH FIT.');
        return;
      }
      runPreview(file);
    }
  };

  const exportItems = [
    {
      title: 'Consolidado de establecimientos',
      desc: 'Cumplimiento global, cobertura, valoración y puntajes por los 7 dominios WASH FIT.',
      type: 'facilities',
      icon: <Building2 className="h-5 w-5 text-[var(--brand)]" aria-hidden="true" />,
    },
    {
      title: 'Planes de mejora (Paso 4)',
      desc: 'Listado completo de acciones, responsables, fechas, presupuesto, estado y % de avance.',
      type: 'actions',
      icon: <ClipboardList className="h-5 w-5 text-[var(--brand-accent)]" aria-hidden="true" />,
    },
    {
      title: 'Rondas de revisión',
      desc: 'Historial de seguimiento, cambios observados, medidas correctivas y próximas revisiones.',
      type: 'monitoring',
      icon: <Activity className="h-5 w-5 text-[var(--rating-good)]" aria-hidden="true" />,
    },
  ];

  const steps: Array<{ step: ImportStep; label: string }> = [
    { step: 1, label: 'Subir PDF' },
    { step: 2, label: 'Revisar datos' },
    { step: 3, label: 'Confirmar incorporación' },
  ];

  const previewFacility = previewData?.facility;
  const previewRating = previewFacility
    ? getRatingLevel(
        previewFacility.evaluatedIndicators === 0
          ? null
          : previewFacility.globalCompliancePct,
        previewFacility.evaluatedIndicators
      )
    : null;

  return (
    <AppShell
      title="Reportes e Importación"
      subtitle="Incorpora nuevos reportes PDF de WASH FIT en 3 pasos, exporta matrices en Excel/CSV o abre el Reporte Ejecutivo"
    >
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left: 3-Step PDF Importer */}
        <section
          aria-label="Asistente de importación PDF WASH FIT"
          className="xl:col-span-7 space-y-5"
        >
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[var(--text)] flex items-center gap-2">
                  <FileUp className="h-5 w-5 text-[var(--brand)]" aria-hidden="true" />
                  <span>Importar reporte PDF WASH FIT</span>
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Compatible con reportes generados desde{' '}
                  <span className="font-semibold text-[var(--text)]">wash-fit-full.vercel.app</span>
                </p>
              </div>
              {currentStep > 1 && (
                <button
                  type="button"
                  onClick={resetImporter}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--bg)] transition-colors duration-150"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reiniciar</span>
                </button>
              )}
            </div>

            {/* Visible 3-Step Progress Indicator */}
            <nav aria-label="Progreso de importación">
              <ol className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {steps.map((item) => {
                  const isDone = currentStep > item.step;
                  const isCurrent = currentStep === item.step;
                  return (
                    <li
                      key={item.step}
                      aria-current={isCurrent ? 'step' : undefined}
                      className={`flex items-center gap-2.5 rounded-lg border px-3 py-2.5 text-xs transition-colors duration-150 ${
                        isCurrent
                          ? 'border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand)] font-semibold'
                          : isDone
                            ? 'border-[var(--rating-good-border)] bg-[var(--rating-good-bg)] text-[var(--rating-good-text)] font-semibold'
                            : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-subtle)] font-normal'
                      }`}
                    >
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs tabular-nums ${
                          isCurrent
                            ? 'bg-[var(--brand)] text-[var(--surface)] font-semibold'
                            : isDone
                              ? 'bg-[var(--rating-good)] text-[var(--surface)] font-semibold'
                              : 'bg-[var(--surface)] border border-[var(--border)] text-[var(--text-subtle)]'
                        }`}
                      >
                        {isDone ? '✓' : item.step}
                      </span>
                      <span className="truncate">{item.label}</span>
                    </li>
                  );
                })}
              </ol>
            </nav>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-lg border border-[var(--rating-low-border)] bg-[var(--rating-low-bg)] p-4 text-xs text-[var(--rating-low-text)]"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            {/* Step 1: Upload PDF */}
            {currentStep === 1 && (
              <div className="space-y-4">
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDrop}
                  className={`rounded-xl border-2 border-dashed p-8 text-center transition-colors duration-150 ${
                    isDragging
                      ? 'border-[var(--brand)] bg-[var(--brand-soft)]'
                      : 'border-[var(--border)] bg-[var(--bg)] hover:border-[var(--brand-accent)]'
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    id="washfit-pdf-upload"
                    type="file"
                    accept="application/pdf,.pdf"
                    onChange={handleFileChange}
                    className="visually-hidden"
                  />
                  <UploadCloud
                    className="mx-auto h-10 w-10 text-[var(--brand)]"
                    aria-hidden="true"
                  />
                  <p className="mt-3 text-sm font-semibold text-[var(--text)]">
                    Arrastra y suelta un archivo PDF WASH FIT aquí
                  </p>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    Se validarán el establecimiento, los 7 dominios, riesgos y el plan de mejora antes de guardar.
                  </p>
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-2 rounded-lg bg-[var(--brand)] px-4 py-2 text-xs font-semibold text-[var(--surface)] hover:bg-[var(--brand-hover)] transition-colors duration-150 min-h-[38px]"
                    >
                      <FileUp className="h-4 w-4" aria-hidden="true" />
                      <span>Seleccionar archivo PDF</span>
                    </button>
                  </div>
                  {selectedFile && (
                    <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[var(--surface)] border border-[var(--border)] px-3 py-1 text-xs font-semibold text-[var(--brand)]">
                      <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{selectedFile.name}</span>
                    </p>
                  )}
                </div>

                {previewLoading && (
                  <div role="status" aria-live="polite" className="space-y-4">
                    <p className="text-xs font-semibold text-[var(--brand)]">
                      Analizando estructura del reporte PDF WASH FIT...
                    </p>
                    <SkeletonKpiStrip count={4} />
                    <SkeletonCard />
                  </div>
                )}
              </div>
            )}

            {/* Step 2: Review Extracted Data using Facility Components */}
            {currentStep === 2 && previewFacility && (
              <div className="space-y-5 border-t border-[var(--border)] pt-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--brand)]">
                      Paso 2 · Previsualización de datos detectados
                    </p>
                    <h3
                      ref={stepHeadingRef}
                      tabIndex={-1}
                      className="text-lg font-semibold text-[var(--text)] mt-0.5 focus:outline-none"
                    >
                      {previewFacility.name}
                    </h3>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5">
                      {previewFacility.country}
                      {previewFacility.region ? ` · ${previewFacility.region}` : ''} · Evaluación:{' '}
                      <span className="tabular-nums">
                        {formatDate(previewFacility.evaluationDate)}
                      </span>
                    </p>
                    <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-[var(--brand)]">
                      <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                      <span className="tabular-nums font-semibold">
                        {formatCoords(previewFacility.latitude, previewFacility.longitude)}
                      </span>
                    </p>
                  </div>

                  <RatingBadge
                    rating={previewFacility.rating}
                    pct={previewFacility.globalCompliancePct}
                    evaluatedCount={previewFacility.evaluatedIndicators}
                  />
                </div>

                {previewData?.alreadyExists && (
                  <div className="rounded-lg border border-[var(--rating-mid-border)] bg-[var(--rating-mid-bg)] px-3.5 py-2.5 text-xs text-[var(--rating-mid-text)]">
                    Este establecimiento ya existe en la plataforma. Al confirmar, se actualizará su información preservando el historial.
                  </div>
                )}

                {/* 4 KPIs */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <KpiStat
                    label="Cumplimiento"
                    value={formatPercent(previewFacility.globalCompliancePct, {
                      decimals: 0,
                      evaluatedCount: previewFacility.evaluatedIndicators,
                    })}
                    statusTone={previewRating?.key}
                    comparison={`Cobertura ${formatPercent(previewFacility.coveragePct, {
                      decimals: 0,
                      evaluatedCount: previewFacility.totalIndicators,
                    })}`}
                  />
                  <KpiStat
                    label="Indicadores"
                    value={previewFacility.evaluatedIndicators}
                    comparison={`de ${previewFacility.totalIndicators} indicadores`}
                  />
                  <KpiStat
                    label="Riesgos"
                    value={previewFacility.risks.length}
                    comparison="Evaluados en Paso 3"
                  />
                  <KpiStat
                    label="Acciones mejora"
                    value={previewFacility.actions.length}
                    comparison="Programadas en Paso 4"
                  />
                </div>

                {/* 7 Domains HeatStrip + BulletGraphs */}
                {previewFacility.domains.length > 0 && (
                  <div className="border-t border-[var(--border)] pt-4 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-[var(--text)]">
                        Desempeño por los 7 dominios WASH FIT
                      </p>
                      <HeatStrip domains={previewFacility.domains} />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[var(--border)]">
                      {[...previewFacility.domains]
                        .sort((a, b) => a.compliancePct - b.compliancePct)
                        .map((d) => (
                          <BulletGraph
                            key={d.domain}
                            label={d.domain}
                            value={d.compliancePct}
                            evaluatedCount={d.evaluatedIndicators}
                            target={75}
                            subtitle={`${d.evaluatedIndicators} de ${d.totalIndicators} indicadores evaluados`}
                          />
                        ))}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-[var(--border)]">
                  <button
                    type="button"
                    onClick={resetImporter}
                    className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--bg)] transition-colors duration-150 min-h-[38px]"
                  >
                    Cancelar y cambiar PDF
                  </button>
                  <button
                    type="button"
                    disabled={commitLoading}
                    onClick={handleCommit}
                    className="inline-flex items-center gap-2 rounded-lg bg-[var(--brand)] px-4 py-2 text-xs font-semibold text-[var(--surface)] hover:bg-[var(--brand-hover)] disabled:opacity-60 transition-colors duration-150 min-h-[38px]"
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {commitLoading
                        ? 'Incorporando...'
                        : 'Confirmar e incorporar a la plataforma'}
                    </span>
                  </button>
                </div>
              </div>
            )}

            {/* Step 3: Commit Confirmation */}
            {currentStep === 3 && commitResult?.facility && (
              <div className="border-t border-[var(--border)] pt-5">
                <div className="rounded-lg bg-[var(--rating-good-bg)] p-5">
                <div className="flex items-start gap-3">
                  <CheckCircle2
                    className="h-6 w-6 text-[var(--rating-good)] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div className="flex-1 space-y-3">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--rating-good-text)]">
                        Paso 3 · Incorporación completada
                      </p>
                      <h3
                        ref={stepHeadingRef}
                        tabIndex={-1}
                        className="mt-0.5 text-base font-semibold text-[var(--rating-good-text)] focus:outline-none"
                      >
                        Reporte incorporado exitosamente
                      </h3>
                      <p className="mt-1 text-xs text-[var(--rating-good-text)]/90">
                        {commitResult.message ||
                          `${commitResult.facility.name} fue integrado en la base regional WASH FIT.`}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <Link
                        href={`/establecimientos/${encodeURIComponent(
                          commitResult.facility.id
                        )}`}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--rating-good)] px-4 py-2 text-xs font-semibold text-[var(--surface)] hover:opacity-90 transition-opacity duration-150"
                      >
                        <span>Abrir ficha del establecimiento</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                      <Link
                        href="/"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--rating-good-border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-semibold text-[var(--rating-good-text)] hover:bg-[var(--bg)] transition-colors duration-150"
                      >
                        <span>Ver monitoreo regional</span>
                      </Link>
                      <button
                        type="button"
                        onClick={resetImporter}
                        className="text-xs font-semibold text-[var(--rating-good-text)] hover:underline ml-auto"
                      >
                        Importar otro reporte
                      </button>
                    </div>
                  </div>
                </div>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Right: Export Center & Executive PDF */}
        <section
          aria-label="Centro de exportación y reporte ejecutivo"
          className="xl:col-span-5 space-y-5"
        >
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6">
            <h2 className="text-base font-semibold text-[var(--text)] flex items-center gap-2">
              <FileSpreadsheet
                className="h-5 w-5 text-[var(--rating-good)]"
                aria-hidden="true"
              />
              <span>Centro de exportación (Excel / CSV)</span>
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5 mb-5">
              Descarga matrices consolidadas listas para análisis técnico, informes ministeriales y seguimiento OPS/OMS.
            </p>

            <div className="divide-y divide-[var(--border)] border-t border-[var(--border)]">
              {exportItems.map((item) => (
                <div
                  key={item.type}
                  className="py-4 first:pt-4 last:pb-0"
                >
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--bg)]">
                      {item.icon}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="text-sm font-semibold text-[var(--text)]">
                        {item.title}
                      </h3>
                      <p className="text-xs text-[var(--text-muted)] mt-0.5 leading-relaxed">
                        {item.desc}
                      </p>
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <a
                          href={`/api/export?type=${item.type}&format=xlsx`}
                          download
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand)] px-3 py-1.5 text-xs font-semibold text-[var(--surface)] hover:bg-[var(--brand-hover)] transition-colors duration-150"
                        >
                          <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Excel (.xlsx)</span>
                        </a>
                        <a
                          href={`/api/export?type=${item.type}&format=csv`}
                          download
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text)] hover:bg-[var(--bg)] transition-colors duration-150"
                        >
                          <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>CSV (.csv)</span>
                        </a>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Executive PDF Report Card */}
          <div className="rounded-xl border border-[var(--brand)] bg-[var(--brand)] p-6 text-[var(--surface)]">
            <h2 className="text-base font-semibold flex items-center gap-2">
              <Printer className="h-5 w-5 text-[var(--brand-soft)]" aria-hidden="true" />
              <span>Reporte ejecutivo en PDF</span>
            </h2>
            <p className="mt-1.5 text-xs text-[var(--brand-soft)] leading-relaxed">
              Genera un documento ejecutivo multipágina oficial OPS/OMS con resumen regional, 7 dominios, comparativo por país, estado de planes de mejora, directorio y brechas críticas.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              <a
                href="/api/export/executive-pdf"
                download
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--surface)] px-4 py-2 text-xs font-semibold text-[var(--brand)] hover:bg-[var(--brand-soft)] transition-colors duration-150"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Descargar PDF</span>
              </a>
              <Link
                href="/reporte-ejecutivo"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--surface)]/35 bg-[var(--surface)]/10 px-3.5 py-2 text-xs font-semibold text-[var(--surface)] hover:bg-[var(--surface)]/20 transition-colors duration-150"
              >
                <span>Ver reporte en pantalla</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
