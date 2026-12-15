'use client';

import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { BRAND_TOKENS } from '@/components/ui/formatters';

export interface MiniFacilityMapCanvasProps {
  latitude: number;
  longitude: number;
  name: string;
  color?: string;
  heightClass?: string;
}

export default function MiniFacilityMapCanvas({
  latitude,
  longitude,
  name,
  color = BRAND_TOKENS.brand,
  heightClass = 'h-48',
}: MiniFacilityMapCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [latitude, longitude],
      zoom: 13,
      zoomControl: true,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);

    L.circleMarker([latitude, longitude], {
      radius: 14,
      color,
      weight: 1.5,
      fillColor: color,
      fillOpacity: 0.2,
      interactive: false,
    }).addTo(map);

    L.circleMarker([latitude, longitude], {
      radius: 8,
      color: BRAND_TOKENS.surface,
      weight: 2.5,
      fillColor: color,
      fillOpacity: 0.95,
    })
      .bindTooltip(name, { direction: 'top', offset: [0, -8] })
      .addTo(map);

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [latitude, longitude, name, color]);

  return (
    <div
      className={`w-full overflow-hidden rounded-lg border border-[var(--border)] ${heightClass}`}
    >
      <div ref={containerRef} className="washfit-neutral-tiles h-full w-full z-0" />
    </div>
  );
}
