'use client';

import React, { useState, useEffect, useId, useRef } from 'react';
import { X, Save, AlertCircle } from 'lucide-react';
import { WASHFIT_DOMAINS, type MonitoringRecord } from '@/lib/types';

export interface FacilityOption {
  id: string;
  name: string;
  country?: string;
}

export function NewMonitoringModal({
  open,
  facilities,
  defaultFacilityId,
  onClose,
  onCreated,
}: {
  open: boolean;
  facilities: FacilityOption[];
  defaultFacilityId?: string;
  onClose: () => void;
  onCreated: (record: MonitoringRecord) => void;
}) {
  const [facilityId, setFacilityId] = useState(defaultFacilityId || '');
  const [domain, setDomain] = useState<string>(WASHFIT_DOMAINS[0]);
  const [indicator, setIndicator] = useState('');
  const [actionInFollowUp, setActionInFollowUp] = useState('');
  const [change, setChange] = useState('');
  const [correctiveMeasures, setCorrectiveMeasures] = useState('');
  const [nextReviewDate, setNextReviewDate] = useState('');
  const [updatedCompliancePct, setUpdatedCompliancePct] = useState('');
  const [comments, setComments] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const titleId = useId();
  const facilitySelectId = useId();
  const domainSelectId = useId();
  const indicatorId = useId();
  const actionFollowId = useId();
  const changeId = useId();
  const correctiveId = useId();
  const nextReviewId = useId();
  const complianceId = useId();
  const commentsId = useId();

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const firstInputRef = useRef<HTMLSelectElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (open) {
      setFacilityId(defaultFacilityId || facilities[0]?.id || '');
      setDomain(WASHFIT_DOMAINS[0]);
      setIndicator('');
      setActionInFollowUp('');
      setChange('');
      setCorrectiveMeasures('');
      const nextMonth = new Date();
      nextMonth.setMonth(nextMonth.getMonth() + 1);
      setNextReviewDate(nextMonth.toISOString().slice(0, 10));
      setUpdatedCompliancePct('');
      setComments('');
      setError(null);
    }
  }, [open, defaultFacilityId, facilities]);

  useEffect(() => {
    if (!open) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;

    const focusTimer = window.setTimeout(() => {
      if (defaultFacilityId) {
        const firstFocusable = dialogRef.current?.querySelector<HTMLElement>(
          'select:not([disabled]), input:not([disabled]), textarea:not([disabled])'
        );
        firstFocusable?.focus();
      } else {
        firstInputRef.current?.focus();
      }
    }, 10);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), select:not([disabled]), input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', handleKeyDown);
      previousFocusRef.current?.focus?.();
    };
  }, [open, defaultFacilityId, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!facilityId) {
      setError('Selecciona un establecimiento.');
      return;
    }
    if (!actionInFollowUp.trim()) {
      setError('Describe la acción en seguimiento.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const payload: Record<string, unknown> = {
        facilityId,
        domain,
        indicator: indicator.trim(),
        actionInFollowUp: actionInFollowUp.trim(),
        change: change.trim(),
        correctiveMeasures: correctiveMeasures.trim(),
        nextReviewDate,
        comments: comments.trim(),
      };
      if (updatedCompliancePct !== '') {
        const num = Number(updatedCompliancePct);
        if (Number.isFinite(num)) {
          payload.updatedCompliancePct = Math.max(0, Math.min(100, num));
        }
      }

      const res = await fetch('/api/monitoring', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'No se pudo registrar la ronda de monitoreo.');
      }
      const data = await res.json();
      const created: MonitoringRecord = data.record || data;
      onCreated(created);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al registrar revisión.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--text)]/40 backdrop-blur-xs p-4"
      role="presentation"
    >
      <div
        className="fixed inset-0"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative z-10 w-full max-w-2xl rounded-xl bg-[var(--surface)] shadow-xl border border-[var(--border)] max-h-[90vh] flex flex-col"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--border)] px-6 py-4 bg-[var(--bg)] rounded-t-xl">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--brand-accent)]">
              Paso 5 · Monitoreo y Revisión WASH FIT
            </p>
            <h2
              id={titleId}
              className="mt-0.5 text-lg font-semibold text-[var(--text)]"
            >
              Registrar nueva ronda de seguimiento
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-[var(--text-subtle)] hover:bg-[var(--surface)] hover:text-[var(--text)] transition-colors duration-150 min-h-[36px] min-w-[36px] inline-flex items-center justify-center"
            aria-label="Cerrar ventana de registro"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="overflow-y-auto px-6 py-5 space-y-4">
          {error && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-lg border border-[var(--rating-low-border)] bg-[var(--rating-low-bg)] px-3.5 py-2.5 text-xs text-[var(--rating-low-text)]"
            >
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor={facilitySelectId}
                className="block text-xs font-semibold text-[var(--text-muted)] mb-1.5"
              >
                Establecimiento de salud *
              </label>
              <select
                ref={firstInputRef}
                id={facilitySelectId}
                value={facilityId}
                onChange={(e) => setFacilityId(e.target.value)}
                disabled={Boolean(defaultFacilityId)}
                required
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)] disabled:bg-[var(--bg)] focus:border-[var(--brand-accent)] focus:outline-none min-h-[40px]"
              >
                {facilities.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name} {f.country ? `(${f.country})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor={domainSelectId}
                className="block text-xs font-semibold text-[var(--text-muted)] mb-1.5"
              >
                Dominio WASH FIT *
              </label>
              <select
                id={domainSelectId}
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
                required
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)] focus:border-[var(--brand-accent)] focus:outline-none min-h-[40px]"
              >
                {WASHFIT_DOMAINS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor={indicatorId}
                className="block text-xs font-semibold text-[var(--text-muted)] mb-1.5"
              >
                Indicador o área verificada
              </label>
              <input
                id={indicatorId}
                type="text"
                value={indicator}
                onChange={(e) => setIndicator(e.target.value)}
                placeholder="Ej. Almacenamiento seguro de agua (48h)"
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:border-[var(--brand-accent)] focus:outline-none min-h-[40px]"
              />
            </div>

            <div>
              <label
                htmlFor={actionFollowId}
                className="block text-xs font-semibold text-[var(--text-muted)] mb-1.5"
              >
                Acción en seguimiento *
              </label>
              <input
                id={actionFollowId}
                type="text"
                required
                value={actionInFollowUp}
                onChange={(e) => setActionInFollowUp(e.target.value)}
                placeholder="Ej. Instalación de tanque de reserva y clorador"
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:border-[var(--brand-accent)] focus:outline-none min-h-[40px]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor={changeId}
              className="block text-xs font-semibold text-[var(--text-muted)] mb-1.5"
            >
              Cambio o avance observado
            </label>
            <textarea
              id={changeId}
              rows={2}
              value={change}
              onChange={(e) => setChange(e.target.value)}
              placeholder="Describa los resultados verificados en terreno durante esta ronda..."
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:border-[var(--brand-accent)] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor={correctiveId}
              className="block text-xs font-semibold text-[var(--text-muted)] mb-1.5"
            >
              Medidas correctivas y próximos pasos
            </label>
            <textarea
              id={correctiveId}
              rows={2}
              value={correctiveMeasures}
              onChange={(e) => setCorrectiveMeasures(e.target.value)}
              placeholder="Ajustes operativos, gestión de insumos o escalamiento..."
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:border-[var(--brand-accent)] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor={nextReviewId}
                className="block text-xs font-semibold text-[var(--text-muted)] mb-1.5"
              >
                Fecha de próxima revisión
              </label>
              <input
                id={nextReviewId}
                type="date"
                value={nextReviewDate}
                onChange={(e) => setNextReviewDate(e.target.value)}
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)] tabular-nums focus:border-[var(--brand-accent)] focus:outline-none min-h-[40px]"
              />
            </div>

            <div>
              <label
                htmlFor={complianceId}
                className="block text-xs font-semibold text-[var(--text-muted)] mb-1.5"
              >
                Cumplimiento global actualizado (%, opcional)
              </label>
              <input
                id={complianceId}
                type="number"
                min={0}
                max={100}
                step="0.1"
                value={updatedCompliancePct}
                onChange={(e) => setUpdatedCompliancePct(e.target.value)}
                placeholder="Dejar vacío para mantener el actual"
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)] tabular-nums placeholder:text-[var(--text-subtle)] focus:border-[var(--brand-accent)] focus:outline-none min-h-[40px]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor={commentsId}
              className="block text-xs font-semibold text-[var(--text-muted)] mb-1.5"
            >
              Comentarios y observaciones adicionales
            </label>
            <textarea
              id={commentsId}
              rows={2}
              value={comments}
              onChange={(e) => setComments(e.target.value)}
              placeholder="Equipo participante, evidencias fotográficas o actas..."
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:border-[var(--brand-accent)] focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-[var(--border)]">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-normal text-[var(--text-muted)] hover:bg-[var(--bg)] transition-colors duration-150 min-h-[40px]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-[var(--brand)] px-4 py-2 text-sm font-semibold text-[var(--surface)] hover:bg-[var(--brand-hover)] disabled:opacity-60 transition-colors duration-150 min-h-[40px]"
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              <span>{saving ? 'Guardando...' : 'Registrar revisión'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
