'use client';

import React from 'react';
import { WASHFIT_DOMAINS, type DomainScore } from '../../lib/types';
import {
  formatPercent,
  getRatingLevel,
  getShortDomainName,
} from '../ui/formatters';
import { RatingSymbol } from '../ui/RatingSymbol';

export interface HeatStripProps {
  domains: DomainScore[];
  compact?: boolean;
  className?: string;
}

export function HeatStrip({
  domains,
  compact = false,
  className = '',
}: HeatStripProps) {
  const byName = new Map(
    (domains || []).map((d) => [d.domain.trim().toLowerCase(), d])
  );

  return (
    <div
      className={`inline-flex items-center gap-1 ${className}`}
      role="list"
      aria-label="Cumplimiento en los 7 dominios WASH FIT"
    >
      {WASHFIT_DOMAINS.map((domainName) => {
        const found = byName.get(domainName.toLowerCase());
        const evaluated = found ? found.evaluatedIndicators : 0;
        const pct = found && evaluated > 0 ? found.compliancePct : null;
        const rating = getRatingLevel(pct, evaluated);
        const shortName = getShortDomainName(domainName);
        const pctText = formatPercent(pct, { decimals: 0, evaluatedCount: evaluated });
        const label = `${shortName}: ${pctText} (${rating.symbol} ${rating.label})`;

        return (
          <span
            key={domainName}
            role="listitem"
            title={label}
            aria-label={label}
            className={`inline-flex items-center justify-center rounded border tabular-nums ${
              compact ? 'h-5 w-5 text-[10px]' : 'h-6 min-w-[28px] px-1 text-[11px]'
            } ${
              rating.key === 'sin_dato'
                ? 'striped-nodata border-[var(--rating-nodata-border)] text-[var(--rating-nodata-text)]'
                : 'font-semibold'
            }`}
            style={
              rating.key === 'sin_dato'
                ? undefined
                : {
                    backgroundColor: rating.bgColor,
                    borderColor: rating.borderColor,
                    color: rating.textColor,
                  }
            }
          >
            {compact ? (
              <RatingSymbol level={rating.key} size={13} />
            ) : pct === null ? (
              '–'
            ) : (
              `${Math.round(pct)}`
            )}
          </span>
        );
      })}
    </div>
  );
}
