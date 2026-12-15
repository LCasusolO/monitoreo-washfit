'use client';

import dynamic from 'next/dynamic';
import { SkeletonMap } from '@/components/ui/Skeleton';
import type { WashfitMapCanvasProps, MapLayerMode } from './WashfitMapCanvas';

export type { MapLayerMode, WashfitMapCanvasProps };

export const WashfitMap = dynamic<WashfitMapCanvasProps>(
  () => import('./WashfitMapCanvas'),
  {
    ssr: false,
    loading: () => <SkeletonMap />,
  }
);
