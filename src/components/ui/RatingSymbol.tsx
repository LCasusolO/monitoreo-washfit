'use client';

import React from 'react';
import type { RatingKey } from './formatters';

export interface RatingSymbolProps {
  level: RatingKey;
  /** Tamaño en píxeles (por defecto 12px para badges/tablas, 14px para heat strips). */
  size?: number;
  className?: string;
}

/**
 * Símbolo geométrico uniforme para los niveles de valoración WASH FIT:
 * - avanzada (≥75 %): círculo totalmente lleno
 * - proceso (55–74 %): círculo a medio llenado (izquierda llena, derecha vacía)
 * - prioritaria (<55 %): círculo sin llenar
 * - sin_dato: guion horizontal
 *
 * Usa SVG con el mismo radio y grosor de trazo para que las 3 etapas tengan
 * exactamente el mismo tamaño en cualquier sistema operativo o fuente.
 */
export function RatingSymbol({
  level,
  size = 12,
  className = '',
}: RatingSymbolProps) {
  if (level === 'sin_dato') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 16 16"
        fill="none"
        aria-hidden="true"
        className={`inline-block shrink-0 align-middle ${className}`}
      >
        <line
          x1="3"
          y1="8"
          x2="13"
          y2="8"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className={`inline-block shrink-0 align-middle ${className}`}
    >
      {level === 'avanzada' && (
        <circle
          cx="8"
          cy="8"
          r="5.75"
          fill="currentColor"
          stroke="currentColor"
          strokeWidth="1.5"
        />
      )}
      {level === 'proceso' && (
        <>
          <path d="M8 2.25 A5.75 5.75 0 0 0 8 13.75 Z" fill="currentColor" />
          <circle
            cx="8"
            cy="8"
            r="5.75"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          />
        </>
      )}
      {level === 'prioritaria' && (
        <circle
          cx="8"
          cy="8"
          r="5.75"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        />
      )}
    </svg>
  );
}
