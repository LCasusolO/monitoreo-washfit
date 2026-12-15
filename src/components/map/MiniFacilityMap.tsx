'use client';

import dynamic from 'next/dynamic';
import { Skeleton } from '@/components/ui/Skeleton';
import type { MiniFacilityMapCanvasProps } from './MiniFacilityMapCanvas';

export const MiniFacilityMap = dynamic<MiniFacilityMapCanvasProps>(
  () => import('./MiniFacilityMapCanvas'),
  {
    ssr: false,
    loading: () => (
      <div
        role="status"
        aria-label="Cargando mapa GPS"
        className="w-full space-y-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2"
      >
        <Skeleton className="h-44 w-full rounded-md" />
      </div>
    ),
  }
);
