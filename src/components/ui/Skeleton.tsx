'use client';

import React from 'react';

export function Skeleton({ className = '' }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-lg bg-[var(--border)]/70 ${className}`}
    />
  );
}

export function SkeletonText({
  lines = 3,
  className = '',
}: {
  lines?: number;
  className?: string;
}) {
  return (
    <div className={`space-y-2.5 ${className}`} aria-hidden="true">
      {Array.from({ length: lines }).map((_, idx) => (
        <Skeleton
          key={idx}
          className={`h-3.5 ${
            idx === lines - 1 ? 'w-3/5' : idx === 0 ? 'w-4/5' : 'w-full'
          }`}
        />
      ))}
    </div>
  );
}

export function SkeletonCard({ className = '' }: { className?: string }) {
  return (
    <div
      role="status"
      aria-label="Cargando contenido"
      className={`rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4 ${className}`}
    >
      <div className="space-y-2">
        <Skeleton className="h-4 w-2/5" />
        <Skeleton className="h-3 w-3/5" />
      </div>
      <SkeletonText lines={3} />
    </div>
  );
}

export function SkeletonKpiStrip({
  count = 4,
  className = '',
}: {
  count?: number;
  className?: string;
}) {
  return (
    <div
      role="status"
      aria-label="Cargando indicadores clave"
      className={`grid grid-cols-2 lg:grid-cols-4 gap-4 ${className}`}
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3"
        >
          <Skeleton className="h-3.5 w-2/3" />
          <Skeleton className="h-8 w-1/2" />
          <Skeleton className="h-3 w-4/5" />
        </div>
      ))}
    </div>
  );
}

export function SkeletonTable({
  rows = 6,
  cols = 5,
  className = '',
}: {
  rows?: number;
  cols?: number;
  className?: string;
}) {
  return (
    <div
      role="status"
      aria-label="Cargando tabla"
      className={`rounded-xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden ${className}`}
    >
      <div className="border-b border-[var(--border)] bg-[var(--bg)] px-4 py-3 flex gap-4">
        {Array.from({ length: cols }).map((_, idx) => (
          <Skeleton key={idx} className="h-3.5 flex-1" />
        ))}
      </div>
      <div className="divide-y divide-[var(--border)]">
        {Array.from({ length: rows }).map((_, rIdx) => (
          <div key={rIdx} className="px-4 py-3.5 flex gap-4 items-center">
            {Array.from({ length: cols }).map((__, cIdx) => (
              <Skeleton
                key={cIdx}
                className={`h-3.5 flex-1 ${cIdx === 0 ? 'max-w-[220px]' : ''}`}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function SkeletonMap({ className = '' }: { className?: string }) {
  return (
    <div
      role="status"
      aria-label="Cargando mapa"
      className={`rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4 ${className}`}
    >
      <div className="flex items-center justify-between">
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-4 w-24" />
      </div>
      <Skeleton className="h-[340px] w-full rounded-lg" />
    </div>
  );
}
