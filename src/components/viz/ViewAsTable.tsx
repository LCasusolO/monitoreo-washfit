'use client';

import React, { useId, useState } from 'react';
import { Table as TableIcon, ChevronUp } from 'lucide-react';

export interface ViewAsTableProps {
  caption: string;
  columns: string[];
  rows: Array<Array<string | number>>;
  defaultOpen?: boolean;
  className?: string;
}

export function ViewAsTable({
  caption,
  columns,
  rows,
  defaultOpen = false,
  className = '',
}: ViewAsTableProps) {
  const [open, setOpen] = useState(defaultOpen);
  const tableRegionId = useId();
  const captionId = useId();

  return (
    <div className={`mt-3 ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={tableRegionId}
        className="no-print inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--brand)] hover:text-[var(--brand-hover)] transition-colors duration-150 py-1"
      >
        {open ? (
          <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
        ) : (
          <TableIcon className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        <span>{open ? 'Ocultar tabla de datos' : 'Ver como tabla'}</span>
      </button>

      {open && (
        <div
          id={tableRegionId}
          tabIndex={0}
          role="region"
          aria-labelledby={captionId}
          className="mt-2 overflow-x-auto rounded-lg border border-[var(--border)] bg-[var(--surface)]"
        >
          <table className="w-full text-left text-xs border-collapse">
            <caption
              id={captionId}
              className="px-3 py-2 text-left text-[11px] font-semibold tracking-wide text-[var(--text-subtle)] border-b border-[var(--border)] bg-[var(--bg)]"
            >
              {caption}
            </caption>
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--bg)]">
                {columns.map((col, idx) => (
                  <th
                    key={idx}
                    scope="col"
                    className="px-3 py-2 font-semibold text-[var(--text-muted)] whitespace-nowrap"
                  >
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={Math.max(1, columns.length)}
                    className="px-3 py-4 text-center text-[var(--text-subtle)]"
                  >
                    Sin datos disponibles
                  </td>
                </tr>
              ) : (
                rows.map((row, rIdx) => (
                  <tr key={rIdx} className="hover:bg-[var(--bg)]/60">
                    {row.map((cell, cIdx) => (
                      <td
                        key={cIdx}
                        className={`px-3 py-2 text-[var(--text)] tabular-nums ${
                          cIdx === 0 ? 'font-semibold' : 'font-normal'
                        }`}
                      >
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
