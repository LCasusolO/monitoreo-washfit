'use client';

import React, { useState, useEffect, useId, useRef } from 'react';
import { X, Save, AlertCircle, Lock } from 'lucide-react';
import { formatCurrency, formatDate } from '@/components/ui/formatters';
import type { ActionStatus, ImprovementAction } from '@/lib/types';

const STATUS_OPTIONS: ActionStatus[] = [
  'No iniciado',
  'En curso',
  'Retrasado',
  'Completado',
];

export function ActionEditModal({
  action,
  onClose,
  onSaved,
}: {
  action: ImprovementAction | null;
  onClose: () => void;
  onSaved: (updated: ImprovementAction) => void;
}) {
  const [status, setStatus] = useState<ActionStatus>('No iniciado');
  const [progressPct, setProgressPct] = useState<number>(0);
  const [followUpNote, setFollowUpNote] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const titleId = useId();
  const statusId = useId();
  const progressRangeId = useId();
  const progressNumberId = useId();
  const noteId = useId();

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const statusSelectRef = useRef<HTMLSelectElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (action) {
      setStatus(action.status || 'No iniciado');
      setProgressPct(action.progressPct ?? 0);
      setFollowUpNote('');
      setError(null);
    }
  }, [action]);

  useEffect(() => {
    if (!action) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;

    const focusTimer = window.setTimeout(() => {
      statusSelectRef.current?.focus();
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
  }, [action, onClose]);

  if (!action) return null;

  const handleStatusChange = (newStatus: ActionStatus) => {
    setStatus(newStatus);
    if (newStatus === 'Completado' && progressPct < 100) {
      setProgressPct(100);
    } else if (newStatus === 'No iniciado' && progressPct > 0) {
      setProgressPct(0);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/actions/${encodeURIComponent(action.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status,
          progressPct: Math.max(0, Math.min(100, Number(progressPct) || 0)),
          followUpNote: followUpNote.trim() || undefined,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'No se pudo registrar el avance.');
      }
      const data = await res.json();
      const updated: ImprovementAction = data.action || {
        ...action,
        status,
        progressPct,
      };
      onSaved(updated);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al registrar seguimiento.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-end bg-[var(--text)]/35 backdrop-blur-xs"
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
        className="relative z-10 h-full w-full max-w-lg bg-[var(--surface)] shadow-xl border-l border-[var(--border)] flex flex-col"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] px-6 py-5">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--brand-accent)]">
              Seguimiento de implementación
            </p>
            <h2
              id={titleId}
              className="mt-1 text-lg font-semibold text-[var(--text)] truncate"
            >
              Registrar avance de la acción
            </h2>
            <p className="text-xs font-normal text-[var(--text-muted)] mt-0.5 truncate">
              {action.facilityName || 'Establecimiento'} · {action.domain}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-[var(--text-subtle)] hover:bg-[var(--bg)] hover:text-[var(--text)] transition-colors duration-150 min-h-[36px] min-w-[36px] inline-flex items-center justify-center"
            aria-label="Cerrar panel de seguimiento"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Read-only Baseline Plan Reference */}
          <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
              <span className="font-semibold text-[var(--text)]">Plan de mejora aprobado</span>
              <span className="inline-flex items-center gap-1 text-[11px] text-[var(--text-subtle)]">
                <Lock className="h-3 w-3" aria-hidden="true" />
                Línea base (solo lectura)
              </span>
            </div>

            <p className="text-sm font-normal text-[var(--text)] leading-relaxed">
              {action.action || action.problem || 'Sin descripción'}
            </p>

            {action.indicator && (
              <p className="text-xs text-[var(--text-muted)]">
                <span className="font-semibold text-[var(--text)]">Indicador:</span> {action.indicator}
              </p>
            )}

            <dl className="grid grid-cols-2 gap-3 pt-2 border-t border-[var(--border)] text-xs">
              <div>
                <dt className="text-[var(--text-subtle)]">Plazo programado</dt>
                <dd className="mt-0.5 font-semibold text-[var(--text)] tabular-nums">
                  {formatDate(action.startDate)} → {formatDate(action.endDate)}
                </dd>
              </div>
              <div>
                <dt className="text-[var(--text-subtle)]">Presupuesto estimado</dt>
                <dd className="mt-0.5 font-semibold text-[var(--text)] tabular-nums">
                  {action.costNumeric > 0
                    ? formatCurrency(action.costNumeric)
                    : action.cost || 'Sin dato'}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-[var(--text-subtle)]">Responsables</dt>
                <dd className="mt-0.5 font-semibold text-[var(--text)]">
                  {action.responsibles || 'No especificados'}
                </dd>
              </div>
              {action.resources && (
                <div className="col-span-2">
                  <dt className="text-[var(--text-subtle)]">Recursos previstos</dt>
                  <dd className="mt-0.5 text-[var(--text-muted)]">{action.resources}</dd>
                </div>
              )}
            </dl>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-lg border border-[var(--rating-low-border)] bg-[var(--rating-low-bg)] px-3.5 py-2.5 text-xs text-[var(--rating-low-text)]"
            >
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {/* Editable Implementation Follow-up Fields ONLY */}
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-[var(--text)]">
              Actualización de seguimiento
            </h3>

            <div>
              <label
                htmlFor={statusId}
                className="block text-xs font-semibold text-[var(--text-muted)] mb-1.5"
              >
                Estado de implementación
              </label>
              <select
                ref={statusSelectRef}
                id={statusId}
                value={status}
                onChange={(e) => handleStatusChange(e.target.value as ActionStatus)}
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)] focus:border-[var(--brand-accent)] focus:outline-none min-h-[40px]"
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor={progressRangeId}
                className="block text-xs font-semibold text-[var(--text-muted)] mb-1.5 tabular-nums"
              >
                Porcentaje de avance ({progressPct}%)
              </label>
              <div className="flex items-center gap-3">
                <input
                  id={progressRangeId}
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={progressPct}
                  onChange={(e) => setProgressPct(Number(e.target.value))}
                  className="flex-1 accent-[var(--brand)]"
                />
                <label htmlFor={progressNumberId} className="visually-hidden">
                  Porcentaje de avance numérico
                </label>
                <input
                  id={progressNumberId}
                  type="number"
                  min={0}
                  max={100}
                  value={progressPct}
                  onChange={(e) =>
                    setProgressPct(Math.max(0, Math.min(100, Number(e.target.value) || 0)))
                  }
                  className="w-16 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5 text-sm text-center text-[var(--text)] tabular-nums min-h-[38px]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor={noteId}
                className="block text-xs font-semibold text-[var(--text-muted)] mb-1.5"
              >
                Nota de seguimiento (opcional)
              </label>
              <textarea
                id={noteId}
                rows={3}
                value={followUpNote}
                onChange={(e) => setFollowUpNote(e.target.value)}
                placeholder="Registra evidencia de avance, dificultades operativas o fecha verificada..."
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:border-[var(--brand-accent)] focus:outline-none"
              />
            </div>
          </div>

          {/* Footer Buttons */}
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
              <span>{saving ? 'Guardando...' : 'Guardar seguimiento'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
