'use client';

import React from 'react';
import { Inbox } from 'lucide-react';

export interface EmptyStateProps {
  title: string;
  description?: string;
  action?: React.ReactNode;
  icon?: React.ReactNode;
  className?: string;
}

export function EmptyState({
  title,
  description,
  action,
  icon,
  className = '',
}: EmptyStateProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] py-12 px-6 text-center ${className}`}
    >
      <div
        className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-[var(--rating-nodata-bg)] text-[var(--text-subtle)]"
        aria-hidden="true"
      >
        {icon || <Inbox className="h-5 w-5" />}
      </div>
      <p className="text-base font-semibold text-[var(--text)]">{title}</p>
      {description && (
        <p className="mt-1.5 max-w-md text-sm font-normal text-[var(--text-muted)]">
          {description}
        </p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
