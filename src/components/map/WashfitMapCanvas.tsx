'use client';

import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import type { MonitoringMapPoint } from '@/lib/types';
import {
  BRAND_TOKENS,
  MONITORING_TOKENS,
  RATING_TOKENS,
  formatCoords,
  formatPercent,
  getMonitoringStatusMeta,
  getRatingLevel,
} from '@/components/ui/formatters';
import { RatingSymbol } from '@/components/ui/RatingSymbol';

export type MapLayerMode = 'status' | 'compliance' | 'delays' | 'risks';

export interface WashfitMapCanvasProps {
  points: MonitoringMapPoint[];
  layer: MapLayerMode;
  selectedId?: string | null;
  focusCountry?: string | null;
  heightClass?: string;
  onSelectPoint: (point: MonitoringMapPoint) => void;
}

interface MarkerVisual {
  symbol: string;
  color: string;
  textColor: string;
  bgColor: string;
  borderColor: string;
  label: string;
  isNoData?: boolean;
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function getEvaluatedHint(point: MonitoringMapPoint): number | undefined {
  return point.rating === 'Sin dato' ? 0 : undefined;
}

function getLayerMarkerVisual(
  point: MonitoringMapPoint,
  layer: MapLayerMode
): MarkerVisual {
  switch (layer) {
    case 'compliance': {
      const meta = getRatingLevel(point.globalCompliancePct, getEvaluatedHint(point));
      return {
        symbol: meta.symbol,
        color: meta.color,
        textColor: meta.textColor,
        bgColor: meta.bgColor,
        borderColor: meta.borderColor,
        label: meta.label,
        isNoData: meta.key === 'sin_dato',
      };
    }
    case 'delays': {
      if (point.delayedActions >= 5) {
        return {
          ...MONITORING_TOKENS.critico,
          label: '≥5 atrasadas',
        };
      }
      if (point.delayedActions >= 1) {
        return {
          ...MONITORING_TOKENS.alerta,
          label: '1–4 atrasadas',
        };
      }
      return {
        ...MONITORING_TOKENS.al_dia,
        label: 'Sin atrasos',
      };
    }
    case 'risks': {
      if (point.criticalRisksCount >= 10) {
        return {
          ...MONITORING_TOKENS.critico,
          label: '≥10 riesgos altos',
        };
      }
      if (point.criticalRisksCount >= 1) {
        return {
          ...MONITORING_TOKENS.alerta,
          label: '1–9 riesgos altos',
        };
      }
      return {
        ...MONITORING_TOKENS.al_dia,
        label: '0 riesgos altos',
      };
    }
    case 'status':
    default: {
      const meta = getMonitoringStatusMeta(point.monitoringStatus);
      return {
        symbol: meta.symbol,
        color: meta.color,
        textColor: meta.textColor,
        bgColor: meta.bgColor,
        borderColor: meta.borderColor,
        label: meta.label,
      };
    }
  }
}

function getMarkerSymbolForeground(fillColor: string): string {
  return fillColor === RATING_TOKENS.proceso.color ||
    fillColor === MONITORING_TOKENS.alerta.color
    ? BRAND_TOKENS.text
    : BRAND_TOKENS.surface;
}

function createSymbolDivIcon(
  visual: MarkerVisual,
  isSelected: boolean
): L.DivIcon {
  const fill = visual.isNoData ? visual.bgColor : visual.color;
  const fg = visual.isNoData
    ? visual.textColor
    : getMarkerSymbolForeground(fill);
  const borderStyle = visual.isNoData
    ? `2px dashed ${visual.color}`
    : `2px solid ${BRAND_TOKENS.surface}`;
  const ringShadow = isSelected
    ? `0 0 0 2px ${BRAND_TOKENS.surface}, 0 0 0 5px ${BRAND_TOKENS.brand}, 0 2px 6px rgba(15, 23, 42, 0.25)`
    : `0 1px 4px rgba(15, 23, 42, 0.25)`;

  const html = `
    <div style="width:28px;height:28px;display:flex;align-items:center;justify-content:center;">
      <span style="
        display:inline-flex;
        align-items:center;
        justify-content:center;
        width:24px;
        height:24px;
        border-radius:9999px;
        background:${fill};
        color:${fg};
        border:${borderStyle};
        box-shadow:${ringShadow};
        font-family:Inter,system-ui,sans-serif;
        font-size:12px;
        font-weight:600;
        line-height:1;
      ">${visual.symbol}</span>
    </div>
  `;

  return L.divIcon({
    className: 'washfit-div-marker',
    html,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

export default function WashfitMapCanvas({
  points,
  layer,
  selectedId,
  focusCountry,
  heightClass = 'h-[500px]',
  onSelectPoint,
}: WashfitMapCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const hasFittedRef = useRef<string>('');
  const prevSelectedIdRef = useRef<string | null | undefined>(undefined);

  // Inicializar mapa una sola vez con teselas OpenStreetMap estilizadas en neutro
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [12.5, -86.0],
      zoom: 4,
      minZoom: 2,
      maxZoom: 18,
      zoomControl: true,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
      keepBuffer: 4,
      updateWhenIdle: false,
      updateWhenZooming: false,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    markersLayerRef.current = group;

    // Recalcular dimensiones cuando el contenedor cambie de tamaño o termine de montar
    const ro = new ResizeObserver(() => {
      if (mapRef.current) {
        mapRef.current.invalidateSize({ animate: false });
      }
    });
    ro.observe(containerRef.current);

    const initTimer = window.setTimeout(() => {
      if (mapRef.current) {
        mapRef.current.invalidateSize({ animate: false });
      }
    }, 120);

    return () => {
      window.clearTimeout(initTimer);
      ro.disconnect();
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
      hasFittedRef.current = '';
      prevSelectedIdRef.current = undefined;
    };
  }, []);

  // Renderizar marcadores L.divIcon de tamaño fijo con símbolo dual
  useEffect(() => {
    const map = mapRef.current;
    const group = markersLayerRef.current;
    if (!map || !group) return;

    group.clearLayers();

    const validPoints = points.filter(
      (p) =>
        typeof p.latitude === 'number' &&
        typeof p.longitude === 'number' &&
        !Number.isNaN(p.latitude) &&
        !Number.isNaN(p.longitude)
    );

    validPoints.forEach((point) => {
      const lat = point.latitude as number;
      const lng = point.longitude as number;
      const isSelected = point.id === selectedId;
      const visual = getLayerMarkerVisual(point, layer);
      const statusMeta = getMonitoringStatusMeta(point.monitoringStatus);
      const evalHint = getEvaluatedHint(point);
      const complianceText = formatPercent(point.globalCompliancePct, {
        decimals: 1,
        evaluatedCount: evalHint,
      });

      const marker = L.marker([lat, lng], {
        icon: createSymbolDivIcon(visual, isSelected),
        zIndexOffset: isSelected ? 1000 : 0,
        title: `${point.name} (${visual.label})`,
      });

      const delayColor =
        point.delayedActions > 0
          ? MONITORING_TOKENS.critico.textColor
          : MONITORING_TOKENS.al_dia.textColor;

      const tooltipHtml = `
        <div style="min-width:210px;font-family:Inter,system-ui,sans-serif;color:${BRAND_TOKENS.text};">
          <div style="font-weight:600;color:${BRAND_TOKENS.brand};font-size:12px;margin-bottom:2px;">
            ${escapeHtml(point.name)}
          </div>
          <div style="font-size:11px;color:${BRAND_TOKENS.textMuted};margin-bottom:6px;">
            ${escapeHtml(point.country)}${point.region ? ` · ${escapeHtml(point.region)}` : ''}
          </div>
          <div style="display:flex;justify-content:space-between;gap:8px;font-size:11px;margin-bottom:2px;">
            <span style="color:${BRAND_TOKENS.textSubtle};">Estado:</span>
            <span style="font-weight:600;color:${statusMeta.textColor};">${statusMeta.symbol} ${escapeHtml(statusMeta.label)}</span>
          </div>
          <div style="display:flex;justify-content:space-between;gap:8px;font-size:11px;margin-bottom:2px;font-variant-numeric:tabular-nums;">
            <span style="color:${BRAND_TOKENS.textSubtle};">Cumplimiento:</span>
            <span style="font-weight:600;color:${BRAND_TOKENS.text};">${escapeHtml(complianceText)}</span>
          </div>
          <div style="display:flex;justify-content:space-between;gap:8px;font-size:11px;margin-bottom:2px;font-variant-numeric:tabular-nums;">
            <span style="color:${BRAND_TOKENS.textSubtle};">Acciones atrasadas:</span>
            <span style="font-weight:600;color:${delayColor};">${point.delayedActions}</span>
          </div>
          <div style="font-size:10px;color:${BRAND_TOKENS.textSubtle};margin-top:4px;border-top:1px solid ${BRAND_TOKENS.border};padding-top:3px;font-variant-numeric:tabular-nums;">
            GPS: ${escapeHtml(formatCoords(lat, lng))} · Clic para revisar
          </div>
        </div>
      `;

      marker.bindTooltip(tooltipHtml, {
        direction: 'top',
        offset: [0, -14],
        opacity: 0.98,
      });

      marker.on('click', () => {
        onSelectPoint(point);
      });

      marker.addTo(group);
    });

    // Ajustar encuadre de forma atómica cuando cambia el país o la lista filtrada
    const fitKey = `${focusCountry || 'ALL'}-${validPoints.length}-${validPoints
      .map((p) => p.id)
      .sort()
      .join(',')}`;
    let didFitThisRender = false;
    if (validPoints.length > 0 && hasFittedRef.current !== fitKey) {
      const targetPoints =
        focusCountry && focusCountry !== 'ALL'
          ? validPoints.filter(
              (p) => p.country === focusCountry || p.countryCode === focusCountry
            )
          : validPoints;

      const ptsToFit = targetPoints.length > 0 ? targetPoints : validPoints;
      map.stop();
      map.invalidateSize({ animate: false });
      if (ptsToFit.length === 1) {
        map.setView(
          [ptsToFit[0].latitude as number, ptsToFit[0].longitude as number],
          13,
          { animate: false }
        );
      } else {
        const bounds = L.latLngBounds(
          ptsToFit.map((p) => [p.latitude as number, p.longitude as number] as [number, number])
        );
        map.fitBounds(bounds, { padding: [52, 52], maxZoom: 13, animate: false });
      }
      hasFittedRef.current = fitKey;
      prevSelectedIdRef.current = selectedId;
      didFitThisRender = true;
    }

    // Solo centrar en un establecimiento individual si el usuario lo seleccionó
    // explícitamente (sin colisionar con el encuadre de país/filtro en el mismo render)
    if (!didFitThisRender && selectedId && selectedId !== prevSelectedIdRef.current) {
      const target = validPoints.find((p) => p.id === selectedId);
      if (target) {
        map.stop();
        map.invalidateSize({ animate: false });
        map.setView(
          [target.latitude as number, target.longitude as number],
          Math.max(map.getZoom(), 11),
          { animate: false }
        );
      }
      prevSelectedIdRef.current = selectedId;
    } else if (!selectedId) {
      prevSelectedIdRef.current = null;
    }
  }, [points, layer, selectedId, focusCountry, onSelectPoint]);

  return (
    <div
      className={`relative w-full overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--bg)] ${heightClass}`}
      aria-label="Mapa geoespacial de establecimientos WASH FIT"
    >
      <div ref={containerRef} className="washfit-neutral-tiles h-full w-full z-0" />

      {/* Leyenda compacta con símbolo dual + etiqueta */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-[400] rounded-lg border border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur-xs px-3 py-2 text-[11px] text-[var(--text)]">
        {layer === 'status' && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {(
              [
                MONITORING_TOKENS.critico,
                MONITORING_TOKENS.alerta,
                MONITORING_TOKENS.en_seguimiento,
                MONITORING_TOKENS.al_dia,
              ] as const
            ).map((item) => (
              <span
                key={item.label}
                className="inline-flex items-center gap-1.5 font-normal text-[var(--text)]"
              >
                <span
                  aria-hidden="true"
                  className="inline-flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-semibold"
                  style={{
                    backgroundColor: item.color,
                    color: getMarkerSymbolForeground(item.color),
                  }}
                >
                  {item.symbol}
                </span>
                <span>{item.label}</span>
              </span>
            ))}
          </div>
        )}

        {layer === 'compliance' && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="inline-flex items-center gap-1.5 text-[var(--text)]">
              <span
                aria-hidden="true"
                className="inline-flex h-4 w-4 items-center justify-center rounded-full"
                style={{
                  backgroundColor: RATING_TOKENS.avanzada.color,
                  color: BRAND_TOKENS.surface,
                }}
              >
                <RatingSymbol level="avanzada" size={10} />
              </span>
              <span>Avanzada (≥75 %)</span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-[var(--text)]">
              <span
                aria-hidden="true"
                className="inline-flex h-4 w-4 items-center justify-center rounded-full"
                style={{
                  backgroundColor: RATING_TOKENS.proceso.color,
                  color: BRAND_TOKENS.text,
                }}
              >
                <RatingSymbol level="proceso" size={10} />
              </span>
              <span>En proceso (55–74 %)</span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-[var(--text)]">
              <span
                aria-hidden="true"
                className="inline-flex h-4 w-4 items-center justify-center rounded-full"
                style={{
                  backgroundColor: RATING_TOKENS.prioritaria.color,
                  color: BRAND_TOKENS.surface,
                }}
              >
                <RatingSymbol level="prioritaria" size={10} />
              </span>
              <span>Prioritaria (&lt;55 %)</span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-[var(--text)]">
              <span
                aria-hidden="true"
                className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-dashed"
                style={{
                  backgroundColor: RATING_TOKENS.sin_dato.bgColor,
                  borderColor: RATING_TOKENS.sin_dato.color,
                  color: RATING_TOKENS.sin_dato.textColor,
                }}
              >
                <RatingSymbol level="sin_dato" size={10} />
              </span>
              <span>Sin dato</span>
            </span>
          </div>
        )}

        {layer === 'delays' && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="inline-flex items-center gap-1.5 text-[var(--text)]">
              <span
                aria-hidden="true"
                className="inline-flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-semibold"
                style={{
                  backgroundColor: MONITORING_TOKENS.critico.color,
                  color: BRAND_TOKENS.surface,
                }}
              >
                {MONITORING_TOKENS.critico.symbol}
              </span>
              <span>≥5 atrasadas</span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-[var(--text)]">
              <span
                aria-hidden="true"
                className="inline-flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-semibold"
                style={{
                  backgroundColor: MONITORING_TOKENS.alerta.color,
                  color: BRAND_TOKENS.text,
                }}
              >
                {MONITORING_TOKENS.alerta.symbol}
              </span>
              <span>1–4 atrasadas</span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-[var(--text)]">
              <span
                aria-hidden="true"
                className="inline-flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-semibold"
                style={{
                  backgroundColor: MONITORING_TOKENS.al_dia.color,
                  color: BRAND_TOKENS.surface,
                }}
              >
                {MONITORING_TOKENS.al_dia.symbol}
              </span>
              <span>Sin atrasos</span>
            </span>
          </div>
        )}

        {layer === 'risks' && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="inline-flex items-center gap-1.5 text-[var(--text)]">
              <span
                aria-hidden="true"
                className="inline-flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-semibold"
                style={{
                  backgroundColor: MONITORING_TOKENS.critico.color,
                  color: BRAND_TOKENS.surface,
                }}
              >
                {MONITORING_TOKENS.critico.symbol}
              </span>
              <span>≥10 riesgos altos</span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-[var(--text)]">
              <span
                aria-hidden="true"
                className="inline-flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-semibold"
                style={{
                  backgroundColor: MONITORING_TOKENS.alerta.color,
                  color: BRAND_TOKENS.text,
                }}
              >
                {MONITORING_TOKENS.alerta.symbol}
              </span>
              <span>1–9 riesgos altos</span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-[var(--text)]">
              <span
                aria-hidden="true"
                className="inline-flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-semibold"
                style={{
                  backgroundColor: MONITORING_TOKENS.al_dia.color,
                  color: BRAND_TOKENS.surface,
                }}
              >
                {MONITORING_TOKENS.al_dia.symbol}
              </span>
              <span>0 riesgos altos</span>
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
