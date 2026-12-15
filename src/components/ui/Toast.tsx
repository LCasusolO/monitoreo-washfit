'use client';

import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

export interface ToastProps {
  open: boolean;
  message: string;
  tone?: 'good' | 'low' | 'info';
  durationMs?: number;
  onClose: () => void;
  className?: string;
}

export function Toast({
  open,
  message,
  tone = 'info',
  durationMs = 4500,
  onClose,
  className = '',
}: ToastProps) {
  const pausedRef = useRef(false);

  useEffect(() => {
    if (!open || !durationMs) return;
    const timer = window.setInterval(() => {
      if (!pausedRef.current) {
        onClose();
      }
    }, durationMs);
    return () => window.clearInterval(timer);
  }, [open, durationMs, onClose]);

  if (!open) return null;

  const toneStyle =
    tone === 'good'
      ? 'border-[var(--rating-good-border)] bg-[var(--rating-good-bg)] text-[var(--rating-good-text)]'
      : tone === 'low'
        ? 'border-[var(--rating-low-border)] bg-[var(--rating-low-bg)] text-[var(--rating-low-text)]'
        : 'border-[var(--brand-border)] bg-[var(--brand-soft)] text-[var(--brand)]';

  const symbol = tone === 'good' ? '✓' : tone === 'low' ? '▲' : '◷';

  return (
    <div
      role="region"
      aria-label="Notificaciones"
      className="fixed bottom-4 right-4 z-50 max-w-sm w-[calc(100%-2rem)] sm:w-auto pointer-events-none"
    >
      <div
        role={tone === 'low' ? 'alert' : 'status'}
        aria-live={tone === 'low' ? 'assertive' : 'polite'}
        onMouseEnter={() => {
          pausedRef.current = true;
        }}
        onMouseLeave={() => {
          pausedRef.current = false;
        }}
        onFocusCapture={() => {
          pausedRef.current = true;
        }}
        onBlurCapture={() => {
          pausedRef.current = false;
        }}
        className={`pointer-events-auto flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm shadow-sm transition-opacity duration-150 ${toneStyle} ${className}`}
      >
        <span aria-hidden="true" className="font-semibold leading-5 shrink-0">
          {symbol}
        </span>
        <p className="flex-1 font-normal leading-5">{message}</p>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar notificación"
          className="ml-1 rounded-md p-1 opacity-80 hover:opacity-100 min-h-[24px] min-w-[24px] inline-flex items-center justify-center"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
