'use client';

import React, { useEffect, useState, useCallback, useRef, useId } from 'react';
import Link from 'next/link';
import {
  X,
  MapPin,
  ArrowRight,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Calendar,
} from 'lucide-react';
import {
  ActionStatusBadge,
  MonitoringStatusBadge,
  ProgressBar,
  RatingBadge,
} from '@/components/ui/Badges';
import { SkeletonCard, SkeletonText } from '@/components/ui/Skeleton';
import {
  formatCoords,
  formatDate,
  formatPercent,
} from '@/components/ui/formatters';
import type {
  FacilityDetail,
  MonitoringMapPoint,
} from '@/lib/types';

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  const selector = [
    'a[href]',
    'button:not([disabled])',
    'input:not([disabled])',
    'select:not([disabled])',
    'textarea:not([disabled])',
    '[tabindex]:not([tabindex="-1"])',
  ].join(', ');
  return Array.from(container.querySelectorAll<HTMLElement>(selector)).filter(
    (el) => el.offsetParent !== null || el === document.activeElement
  );
}

export function FacilityOperationalDrawer({
  point,
  onClose,
}: {
  point: MonitoringMapPoint | null;
  onClose: () => void;
  onDataChanged?: () => void;
}) {
  const [detail, setDetail] = useState<FacilityDetail | null>(null);
  const [loading, setLoading] = useState(false);

  const drawerRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef(false);
  const headingId = useId();

  const loadDetail = useCallback(async (facilityId: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/facilities/${encodeURIComponent(facilityId)}`, {
        cache: 'no-store',
      });
      if (res.ok) {
        const json = await res.json();
        setDetail(json.facility || json);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (point?.id) {
      loadDetail(point.id);
    } else {
      setDetail(null);
    }
  }, [point?.id, loadDetail]);

  // Guardar foco previo al abrir, mover foco al panel y restaurar al cerrar
  useEffect(() => {
    const isOpen = Boolean(point);
    if (isOpen && !wasOpenRef.current) {
      previousFocusRef.current = document.activeElement as HTMLElement | null;
      wasOpenRef.current = true;
      window.requestAnimationFrame(() => {
        closeButtonRef.current?.focus();
      });
    } else if (!isOpen && wasOpenRef.current) {
      wasOpenRef.current = false;
      const prev = previousFocusRef.current;
      previousFocusRef.current = null;
      if (prev && prev.isConnected && typeof prev.focus === 'function') {
        window.requestAnimationFrame(() => prev.focus());
      }
    }
  }, [point]);

  // Restaurar foco también si el componente se desmonta estando abierto
  useEffect(() => {
    return () => {
      if (wasOpenRef.current) {
        const prev = previousFocusRef.current;
        if (prev && prev.isConnected && typeof prev.focus === 'function') {
          prev.focus();
        }
      }
    };
  }, []);

  // Tecla Esc + trampa de foco Tab / Shift+Tab dentro del drawer
  useEffect(() => {
    if (!point) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }

      if (e.key === 'Tab' && drawerRef.current) {
        const focusables = getFocusableElements(drawerRef.current);
        if (focusables.length === 0) {
          e.preventDefault();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement as HTMLElement | null;

        if (!drawerRef.current.contains(active)) {
          e.preventDefault();
          first.focus();
          return;
        }

        if (e.shiftKey && active === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && active === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [point, onClose]);

  if (!point) return null;

  const evaluatedCount =
    detail !== null
      ? detail.evaluatedIndicators
      : point.rating === 'Sin dato'
        ? 0
        : undefined;
  const compliancePct = detail?.globalCompliancePct ?? point.globalCompliancePct;

  const priorityActions = detail
    ? [...detail.actions]
        .filter((a) => a.status !== 'Completado')
        .sort((a, b) => {
          const aScore =
            a.status === 'Retrasado' || a.isOverdue ? 0 : a.status === 'En curso' ? 1 : 2;
          const bScore =
            b.status === 'Retrasado' || b.isOverdue ? 0 : b.status === 'En curso' ? 1 : 2;
          return aScore - bScore;
        })
        .slice(0, 6)
    : [];

  return (
    <>
      <div className="no-print fixed inset-0 z-50 flex justify-end bg-[var(--text)]/40 backdrop-blur-xs">
        <div
          className="fixed inset-0"
          onClick={onClose}
          aria-hidden="true"
        />

        <div
          ref={drawerRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={headingId}
          tabIndex={-1}
          className="relative z-10 flex h-full w-full max-w-[460px] flex-col bg-[var(--surface)] border-l border-[var(--border)] shadow-xl overscroll-contain focus:outline-none"
        >
          {/* Cabecera del panel */}
          <div className="border-b border-[var(--border)] bg-[var(--bg)] px-5 py-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <MonitoringStatusBadge status={point.monitoringStatus} />
                  <RatingBadge
                    rating={detail?.rating ?? point.rating}
                    pct={compliancePct}
                    evaluatedCount={evaluatedCount}
                    compact
                  />
                </div>
                <h2
                  id={headingId}
                  className="mt-2 text-lg font-semibold text-[var(--text)] leading-snug"
                >
                  {point.name}
                </h2>
                <p className="mt-0.5 text-xs font-normal text-[var(--text-muted)]">
                  {point.country}
                  {point.region ? ` · ${point.region}` : ''} ·{' '}
                  {point.facilityType || 'Establecimiento de salud'}
                </p>
              </div>
              <button
                ref={closeButtonRef}
                type="button"
                onClick={onClose}
                className="rounded-lg p-2 text-[var(--text-muted)] hover:bg-[var(--border)]/60 hover:text-[var(--text)] transition-colors duration-150 min-h-[36px] min-w-[36px] inline-flex items-center justify-center"
                aria-label="Cerrar panel operativo"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {/* Franja GPS */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--brand-border)] bg-[var(--brand-soft)] px-3 py-2 text-xs">
              <div className="flex items-center gap-1.5 text-[var(--brand)] font-normal min-w-0">
                <MapPin className="h-3.5 w-3.5 text-[var(--brand-accent)] shrink-0" aria-hidden="true" />
                <span className="font-mono tabular-nums truncate">
                  {formatCoords(point.latitude, point.longitude)}
                </span>
              </div>
              {typeof point.latitude === 'number' && typeof point.longitude === 'number' && (
                <a
                  href={`https://www.google.com/maps?q=${point.latitude},${point.longitude}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[var(--brand)] hover:underline whitespace-nowrap"
                >
                  Abrir en mapa externo
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              )}
            </div>
          </div>

          {/* Cuerpo desplazable */}
          <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5 overscroll-contain">
            {/* Franja de 3 indicadores operativos */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="min-w-0 rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3">
                <p className="text-[11px] font-semibold tracking-wide text-[var(--text-subtle)] uppercase">
                  Cumplimiento
                </p>
                <p className="mt-1 text-lg font-semibold text-[var(--text)] tabular-nums">
                  {formatPercent(compliancePct, { decimals: 0, evaluatedCount })}
                </p>
                <div className="mt-1.5">
                  <ProgressBar
                    value={compliancePct}
                    evaluatedCount={evaluatedCount}
                    heightClass="h-1.5"
                  />
                </div>
              </div>

              <div className="min-w-0 rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3">
                <p className="text-[11px] font-semibold tracking-wide text-[var(--text-subtle)] uppercase">
                  Atrasadas
                </p>
                <p
                  className={`mt-1 text-lg font-semibold tabular-nums ${
                    point.delayedActions > 0
                      ? 'text-[var(--rating-low-text)]'
                      : 'text-[var(--text)]'
                  }`}
                >
                  {point.delayedActions}
                </p>
                <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                  de {point.totalActions} acciones
                </p>
              </div>

              <div className="min-w-0 rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3">
                <p className="text-[11px] font-semibold tracking-wide text-[var(--text-subtle)] uppercase">
                  Riesgos altos
                </p>
                <p
                  className={`mt-1 text-lg font-semibold tabular-nums ${
                    point.criticalRisksCount > 0
                      ? 'text-[var(--rating-mid-text)]'
                      : 'text-[var(--text)]'
                  }`}
                >
                  {point.criticalRisksCount}
                </p>
                <p className="text-[11px] text-[var(--text-muted)] truncate tabular-nums">
                  Rev.: {formatDate(point.nextReviewDate)}
                </p>
              </div>
            </div>

            {/* Botón de acción principal */}
            <div className="flex items-center">
              <Link
                href={`/establecimientos/${encodeURIComponent(point.id)}`}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[var(--brand)] px-3.5 py-2.5 text-xs font-semibold text-[var(--surface)] hover:bg-[var(--brand-hover)] transition-colors duration-150"
              >
                Abrir ficha completa
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            {/* Acciones prioritarias (solo lectura) */}
            <section aria-label="Acciones atrasadas o pendientes">
              <div className="flex items-center justify-between mb-2.5">
                <h3 className="text-sm font-semibold text-[var(--text)] flex items-center gap-1.5">
                  <AlertTriangle
                    className="h-4 w-4 text-[var(--rating-low)]"
                    aria-hidden="true"
                  />
                  <span>Acciones atrasadas o pendientes</span>
                </h3>
              </div>

              {loading && !detail ? (
                <div className="space-y-2.5" aria-label="Cargando acciones del establecimiento">
                  <SkeletonCard className="p-4" />
                  <SkeletonText lines={3} />
                </div>
              ) : priorityActions.length === 0 ? (
                <div className="rounded-lg border border-[var(--rating-good-border)] bg-[var(--rating-good-bg)] p-4 text-center">
                  <CheckCircle2
                    className="h-5 w-5 text-[var(--rating-good)] mx-auto mb-1"
                    aria-hidden="true"
                  />
                  <p className="text-xs font-semibold text-[var(--rating-good-text)]">
                    Sin acciones pendientes o atrasadas
                  </p>
                </div>
              ) : (
                <ul className="space-y-2.5">
                  {priorityActions.map((act) => {
                    const isAlert = act.status === 'Retrasado' || act.isOverdue;
                    return (
                      <li
                        key={act.id}
                        className={`rounded-lg border p-3 ${
                          isAlert
                            ? 'border-[var(--rating-low-border)] bg-[var(--rating-low-bg)]/50'
                            : 'border-[var(--border)] bg-[var(--surface)]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2.5">
                          <div className="min-w-0 flex-1">
                            <span className="text-[11px] font-semibold tracking-wide text-[var(--brand)]">
                              {act.domain}
                            </span>
                            <p className="text-xs font-semibold text-[var(--text)] mt-0.5 leading-snug">
                              {act.action || act.problem}
                            </p>
                            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-muted)] tabular-nums">
                              <span className="inline-flex items-center gap-1">
                                <Calendar className="h-3 w-3" aria-hidden="true" />
                                Plazo:{' '}
                                <span
                                  className={`font-semibold ${
                                    isAlert
                                      ? 'text-[var(--rating-low-text)]'
                                      : 'text-[var(--text)]'
                                  }`}
                                >
                                  {formatDate(act.endDate)}
                                </span>
                              </span>
                              <span>· Avance: {Math.round(act.progressPct)}%</span>
                            </div>
                          </div>

                          <div className="shrink-0">
                            <ActionStatusBadge status={act.status} isOverdue={act.isOverdue} />
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            {/* Últimas rondas de seguimiento */}
            {detail && detail.monitoring.length > 0 && (
              <section aria-label="Últimas rondas de seguimiento">
                <h3 className="text-sm font-semibold text-[var(--text)] mb-2">
                  Últimas rondas de seguimiento ({detail.monitoring.length})
                </h3>
                <ul className="space-y-2">
                  {detail.monitoring.slice(0, 3).map((m) => (
                    <li
                      key={m.id}
                      className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[var(--brand)]">
                          {m.domain}
                        </span>
                        <span className="text-[11px] text-[var(--text-subtle)] tabular-nums">
                          {formatDate(m.recordedAt)}
                        </span>
                      </div>
                      <p className="mt-1 font-normal text-[var(--text)] line-clamp-2">
                        {m.change || m.actionInFollowUp}
                      </p>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
