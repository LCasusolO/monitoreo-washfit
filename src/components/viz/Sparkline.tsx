'use client';

import React from 'react';

export interface SparklineProps {
  values: number[];
  width?: number;
  height?: number;
  color?: string;
  ariaLabel: string;
  className?: string;
}

export function Sparkline({
  values,
  width = 112,
  height = 28,
  color,
  ariaLabel,
  className = '',
}: SparklineProps) {
  const valid = values.filter((v) => Number.isFinite(v));

  if (valid.length === 0) {
    return (
      <span
        aria-label={`${ariaLabel}: Sin dato`}
        className={`inline-block text-xs text-[var(--text-subtle)] ${className}`}
      >
        Sin dato
      </span>
    );
  }

  const strokeColor = color || 'var(--brand-accent)';
  const padX = 4;
  const padY = 4;
  const innerW = Math.max(1, width - padX * 2);
  const innerH = Math.max(1, height - padY * 2);

  const minVal = Math.min(0, ...valid);
  const maxVal = Math.max(100, ...valid);
  const span = maxVal - minVal || 1;

  const coords = valid.map((val, idx) => {
    const x =
      valid.length === 1
        ? padX + innerW / 2
        : padX + (idx / (valid.length - 1)) * innerW;
    const y = padY + innerH - ((val - minVal) / span) * innerH;
    return { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 };
  });

  const pointsAttr = coords.map((c) => `${c.x},${c.y}`).join(' ');
  const last = coords[coords.length - 1];

  return (
    <svg
      role="img"
      aria-label={ariaLabel}
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className={`overflow-visible shrink-0 ${className}`}
    >
      <title>{ariaLabel}</title>
      {coords.length > 1 && (
        <polyline
          fill="none"
          stroke={strokeColor}
          strokeWidth={1.75}
          strokeLinecap="round"
          strokeLinejoin="round"
          points={pointsAttr}
        />
      )}
      <circle cx={last.x} cy={last.y} r={2.8} fill={strokeColor} />
    </svg>
  );
}
