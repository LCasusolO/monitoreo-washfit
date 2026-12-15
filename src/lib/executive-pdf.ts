import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  ACTION_TOKENS,
  BRAND_TOKENS,
  MONITORING_TOKENS,
  RATING_TOKENS,
  formatCurrency,
  formatDate,
  formatPercent,
  getActionStatusMeta,
  getRatingLevel,
  getRiskLevelMeta,
  getShortDomainName,
  hexToRgb,
  type RatingKey,
} from '../components/ui/formatters';
import { getDashboardData, listActions } from './db';
import { buildRegionalInsights } from './insights';
import { WASHFIT_DOMAINS, type ActionStatus, type FacilitySummary } from './types';

type Rgb = [number, number, number];

const C_BRAND: Rgb = hexToRgb(BRAND_TOKENS.brand);
const C_BRAND_ACCENT: Rgb = hexToRgb(BRAND_TOKENS.brandAccent);
const C_BRAND_SOFT: Rgb = hexToRgb(BRAND_TOKENS.brandSoft);
const C_ORANGE: Rgb = hexToRgb(BRAND_TOKENS.orange);
const C_TEXT: Rgb = hexToRgb(BRAND_TOKENS.text);
const C_TEXT_MUTED: Rgb = hexToRgb(BRAND_TOKENS.textMuted);
const C_TEXT_SUBTLE: Rgb = hexToRgb(BRAND_TOKENS.textSubtle);
const C_BORDER: Rgb = hexToRgb(BRAND_TOKENS.border);
const C_SURFACE: Rgb = hexToRgb(BRAND_TOKENS.surface);
const C_BG: Rgb = hexToRgb(BRAND_TOKENS.bg);
const C_DATA_CONTEXT: Rgb = hexToRgb(BRAND_TOKENS.dataContext);

function sanitizePdfText(input: string | null | undefined): string {
  if (!input) return '';
  return String(input)
    .replace(/≥/g, '>= ')
    .replace(/≤/g, '<= ')
    .replace(/→/g, '->')
    .replace(/←/g, '<-')
    .replace(/…/g, '...')
    .replace(/–/g, '-')
    .replace(/—/g, '-')
    .replace(/[●◐○▲◷✓]/g, '')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function truncateText(input: string, maxLen: number): string {
  if (input.length <= maxLen) return input;
  return `${input.slice(0, Math.max(0, maxLen - 3)).trimEnd()}...`;
}

function getLastTableY(doc: jsPDF, fallback: number): number {
  const withTable = doc as jsPDF & { lastAutoTable?: { finalY?: number } };
  return withTable.lastAutoTable?.finalY ?? fallback;
}

function drawSectionHeading(doc: jsPDF, title: string, y: number): number {
  const pageHeight = doc.internal.pageSize.getHeight();
  let curY = y;
  if (curY > pageHeight - 34) {
    doc.addPage();
    curY = 20;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...C_BRAND);
  doc.text(sanitizePdfText(title), 14, curY);

  doc.setDrawColor(...C_BRAND_ACCENT);
  doc.setLineWidth(0.45);
  doc.line(14, curY + 2, 196, curY + 2);
  return curY + 6;
}

function drawRatingMarker(
  doc: jsPDF,
  key: RatingKey,
  cx: number,
  cy: number,
  r = 1.45
): void {
  const token = RATING_TOKENS[key];
  const colorRgb = hexToRgb(token.color);
  const bgRgb = hexToRgb(token.bgColor);

  if (key === 'avanzada') {
    doc.setFillColor(...colorRgb);
    doc.setDrawColor(...colorRgb);
    doc.setLineWidth(0.3);
    doc.circle(cx, cy, r, 'FD');
    return;
  }

  if (key === 'proceso') {
    doc.setFillColor(...bgRgb);
    doc.setDrawColor(...colorRgb);
    doc.setLineWidth(0.4);
    doc.circle(cx, cy, r, 'FD');

    // Left semicircle filled with triangle fan (compatible across all jsPDF versions)
    doc.setFillColor(...colorRgb);
    const steps = 8;
    for (let i = 0; i < steps; i += 1) {
      const a1 = Math.PI / 2 + (Math.PI * i) / steps;
      const a2 = Math.PI / 2 + (Math.PI * (i + 1)) / steps;
      doc.triangle(
        cx,
        cy,
        cx + r * Math.cos(a1),
        cy + r * Math.sin(a1),
        cx + r * Math.cos(a2),
        cy + r * Math.sin(a2),
        'F'
      );
    }
    doc.setDrawColor(...colorRgb);
    doc.setLineWidth(0.4);
    doc.circle(cx, cy, r, 'S');
    return;
  }

  if (key === 'prioritaria') {
    doc.setFillColor(...bgRgb);
    doc.setDrawColor(...colorRgb);
    doc.setLineWidth(0.45);
    doc.circle(cx, cy, r, 'FD');
    return;
  }

  // sin_dato: horizontal dash
  doc.setDrawColor(...colorRgb);
  doc.setLineWidth(0.55);
  doc.line(cx - r, cy, cx + r, cy);
}

function drawActionMarker(
  doc: jsPDF,
  status: ActionStatus | string,
  cx: number,
  cy: number,
  r = 1.45
): void {
  const meta = getActionStatusMeta(status);
  const colorRgb = hexToRgb(meta.color);
  const bgRgb = hexToRgb(meta.bgColor);

  if (status === 'Completado') {
    doc.setDrawColor(...colorRgb);
    doc.setLineWidth(0.55);
    doc.line(cx - r * 0.75, cy + r * 0.05, cx - r * 0.15, cy + r * 0.65);
    doc.line(cx - r * 0.15, cy + r * 0.65, cx + r * 0.8, cy - r * 0.6);
    return;
  }

  if (status === 'Retrasado') {
    doc.setFillColor(...colorRgb);
    doc.triangle(
      cx,
      cy - r * 0.95,
      cx - r * 0.9,
      cy + r * 0.75,
      cx + r * 0.9,
      cy + r * 0.75,
      'F'
    );
    return;
  }

  if (status === 'En curso') {
    doc.setFillColor(...bgRgb);
    doc.setDrawColor(...colorRgb);
    doc.setLineWidth(0.4);
    doc.circle(cx, cy, r, 'FD');
    doc.setFillColor(...colorRgb);
    const steps = 8;
    for (let i = 0; i < steps; i += 1) {
      const a1 = Math.PI / 2 + (Math.PI * i) / steps;
      const a2 = Math.PI / 2 + (Math.PI * (i + 1)) / steps;
      doc.triangle(
        cx,
        cy,
        cx + r * Math.cos(a1),
        cy + r * Math.sin(a1),
        cx + r * Math.cos(a2),
        cy + r * Math.sin(a2),
        'F'
      );
    }
    doc.circle(cx, cy, r, 'S');
    return;
  }

  // No iniciado
  doc.setFillColor(...bgRgb);
  doc.setDrawColor(...colorRgb);
  doc.setLineWidth(0.45);
  doc.circle(cx, cy, r, 'FD');
}

function drawRiskMarker(doc: jsPDF, score: number, cx: number, cy: number, r = 1.4): void {
  const meta = getRiskLevelMeta(score);
  const colorRgb = hexToRgb(meta.color);

  if (meta.key === 'critico') {
    doc.setFillColor(...colorRgb);
    doc.triangle(
      cx,
      cy - r * 0.95,
      cx - r * 0.9,
      cy + r * 0.75,
      cx + r * 0.9,
      cy + r * 0.75,
      'F'
    );
    return;
  }
  if (meta.key === 'alto') {
    doc.setDrawColor(...colorRgb);
    doc.setLineWidth(0.55);
    doc.line(cx, cy - r * 0.85, cx, cy + r * 0.2);
    doc.setFillColor(...colorRgb);
    doc.circle(cx, cy + r * 0.7, 0.35, 'F');
    return;
  }
  if (meta.key === 'moderado') {
    doc.setDrawColor(...colorRgb);
    doc.setLineWidth(0.4);
    doc.circle(cx, cy, r, 'S');
    doc.line(cx, cy, cx, cy - r * 0.6);
    doc.line(cx, cy, cx + r * 0.55, cy);
    return;
  }
  doc.setDrawColor(...colorRgb);
  doc.setLineWidth(0.5);
  doc.line(cx - r * 0.7, cy, cx - r * 0.1, cy + r * 0.6);
  doc.line(cx - r * 0.1, cy + r * 0.6, cx + r * 0.75, cy - r * 0.55);
}

function drawLadderCellBar(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  pct: number | null,
  hasData: boolean
): void {
  const barH = 3.6;
  const by = y + (h - barH) / 2;
  const padX = 2;
  const innerW = Math.max(10, w - padX * 2);
  const bx = x + padX;

  if (!hasData || pct === null || !Number.isFinite(pct)) {
    const noDataBg = hexToRgb(RATING_TOKENS.sin_dato.bgColor);
    const noDataBorder = hexToRgb(RATING_TOKENS.sin_dato.borderColor);
    doc.setFillColor(...noDataBg);
    doc.setDrawColor(...noDataBorder);
    doc.setLineWidth(0.25);
    doc.rect(bx, by, innerW, barH, 'FD');
    return;
  }

  const lowBg = hexToRgb(RATING_TOKENS.prioritaria.bgColor);
  const midBg = hexToRgb(RATING_TOKENS.proceso.bgColor);
  const goodBg = hexToRgb(RATING_TOKENS.avanzada.bgColor);

  doc.setFillColor(...lowBg);
  doc.rect(bx, by, innerW * 0.55, barH, 'F');
  doc.setFillColor(...midBg);
  doc.rect(bx + innerW * 0.55, by, innerW * 0.2, barH, 'F');
  doc.setFillColor(...goodBg);
  doc.rect(bx + innerW * 0.75, by, innerW * 0.25, barH, 'F');

  // Threshold ticks at 55% and 75%
  doc.setDrawColor(...C_DATA_CONTEXT);
  doc.setLineWidth(0.25);
  doc.line(bx + innerW * 0.55, by, bx + innerW * 0.55, by + barH);
  doc.setDrawColor(...C_TEXT_SUBTLE);
  doc.line(bx + innerW * 0.75, by, bx + innerW * 0.75, by + barH);

  const clamped = Math.max(0, Math.min(100, pct));
  const meta = getRatingLevel(clamped, 1);
  const fillColor = hexToRgb(meta.color);
  const fillW = Math.max(0.8, (clamped / 100) * innerW);

  doc.setFillColor(...fillColor);
  doc.rect(bx, by + 1.0, fillW, barH - 2.0, 'F');
  doc.setDrawColor(...C_SURFACE);
  doc.setLineWidth(0.3);
  doc.circle(bx + fillW, by + barH / 2, 1.25, 'FD');
}

function drawCountryDotPlotCell(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  values: number[],
  median: number | null
): void {
  const padX = 3;
  const plotX = x + padX;
  const plotW = Math.max(20, w - padX * 2);
  const midY = y + h / 2;

  if (values.length === 0 || median === null || !Number.isFinite(median)) {
    const noDataBg = hexToRgb(RATING_TOKENS.sin_dato.bgColor);
    const noDataBorder = hexToRgb(RATING_TOKENS.sin_dato.borderColor);
    const noDataText = hexToRgb(RATING_TOKENS.sin_dato.textColor);
    const barH = 3.4;
    const by = y + (h - barH) / 2;
    doc.setFillColor(...noDataBg);
    doc.setDrawColor(...noDataBorder);
    doc.setLineWidth(0.25);
    doc.rect(plotX, by, plotW, barH, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.2);
    doc.setTextColor(...noDataText);
    doc.text('Sin dato', plotX + plotW / 2, midY + 0.8, { align: 'center' });
    return;
  }

  // Horizontal baseline track
  doc.setDrawColor(...C_BORDER);
  doc.setLineWidth(0.3);
  doc.line(plotX, midY, plotX + plotW, midY);

  // Threshold vertical ticks at 55% and 75%
  const x55 = plotX + plotW * 0.55;
  const x75 = plotX + plotW * 0.75;
  doc.setDrawColor(...C_DATA_CONTEXT);
  doc.setLineWidth(0.35);
  doc.line(x55, y + 1.0, x55, y + h - 1.0);
  doc.setDrawColor(...C_TEXT_SUBTLE);
  doc.setLineWidth(0.4);
  doc.line(x75, y + 1.0, x75, y + h - 1.0);

  // Individual facility dots colored by getRatingLevel
  values.forEach((val, idx) => {
    if (!Number.isFinite(val)) return;
    const clamped = Math.max(0, Math.min(100, val));
    const dotX = plotX + (clamped / 100) * plotW;
    const offsetY = ((idx % 3) - 1) * 1.15;
    const meta = getRatingLevel(clamped, 1);
    doc.setFillColor(...hexToRgb(meta.color));
    doc.setDrawColor(...C_SURFACE);
    doc.setLineWidth(0.25);
    doc.circle(dotX, midY + offsetY, 1.2, 'FD');
  });

  // Bold vertical median marker
  const medClamped = Math.max(0, Math.min(100, median));
  const medX = plotX + (medClamped / 100) * plotW;
  doc.setDrawColor(...C_TEXT);
  doc.setLineWidth(0.85);
  doc.line(medX, y + 1.0, medX, y + h - 1.0);
}

function computeMedian(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = values.slice().sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

export function generateExecutivePdfBuffer(options?: { country?: string }): Buffer {
  const countryFilter =
    options?.country && options.country !== 'ALL' ? options.country : undefined;

  const dashboard = getDashboardData({ country: countryFilter });
  const actionsData = listActions({ country: countryFilter });

  const facilities = dashboard.facilityRanking;
  const evaluatedFacilities = facilities.filter((f) => f.evaluatedIndicators > 0);
  const evaluatedFacilitiesCount = evaluatedFacilities.length;
  const gpsCount = facilities.filter(
    (f) => typeof f.latitude === 'number' && typeof f.longitude === 'number'
  ).length;
  const attentionCount = facilities.filter(
    (f) => f.monitoringStatus === 'critico' || f.monitoringStatus === 'alerta'
  ).length;

  const insights = buildRegionalInsights({
    facilities,
    domainAverages: dashboard.domainAverages,
    kpis: dashboard.kpis,
    countryFilter,
  });

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const todayIso = new Date().toISOString().slice(0, 10);
  const issuedDateLabel = sanitizePdfText(formatDate(todayIso));

  // --- Institutional Header Banner (Page 1) ---
  doc.setFillColor(...C_BRAND);
  doc.rect(0, 0, pageWidth, 24, 'F');

  doc.setFillColor(...C_BRAND_ACCENT);
  doc.rect(0, 24, pageWidth - 36, 1.5, 'F');
  doc.setFillColor(...C_ORANGE);
  doc.rect(pageWidth - 36, 24, 36, 1.5, 'F');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...C_BRAND_SOFT);
  doc.text(
    sanitizePdfText('ORGANIZACIÓN PANAMERICANA DE LA SALUD · OPS/OMS'),
    14,
    8.2
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14.5);
  doc.setTextColor(...C_SURFACE);
  doc.text(
    sanitizePdfText('Reporte Ejecutivo Regional · Monitoreo WASH FIT'),
    14,
    15.2
  );

  const scopeLabel = countryFilter
    ? `Alcance: ${countryFilter}`
    : `Alcance: Regional (${dashboard.countryComparison.length} países)`;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...C_BORDER);
  doc.text(
    sanitizePdfText(`${scopeLabel}  |  Emitido: ${issuedDateLabel}`),
    14,
    20.8
  );

  // --- Narrative Executive Callout (Page 1) ---
  let y = 28.5;
  const headlineLines = (
    doc.splitTextToSize(sanitizePdfText(insights.headline), 174) as string[]
  ).slice(0, 2);
  const bulletLinesList = insights.keyMessages
    .slice(0, 4)
    .map((msg) =>
      (
        doc.splitTextToSize(
          `- ${truncateText(sanitizePdfText(msg), 210)}`,
          172
        ) as string[]
      ).slice(0, 2)
    );

  const totalBulletLines = bulletLinesList.reduce((s, arr) => s + arr.length, 0);
  const calloutH =
    4.8 + headlineLines.length * 4.1 + 3.8 + totalBulletLines * 3.4 + 2.2;

  doc.setFillColor(...C_BRAND_SOFT);
  doc.setDrawColor(...C_BORDER);
  doc.setLineWidth(0.3);
  doc.roundedRect(14, y, 182, calloutH, 1.5, 1.5, 'FD');

  doc.setFillColor(...C_ORANGE);
  doc.rect(14, y, 1.8, calloutH, 'F');

  let textY = y + 4.8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...C_TEXT);
  doc.text(headlineLines, 19, textY);
  textY += headlineLines.length * 4.1 + 0.4;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(...C_TEXT_MUTED);
  doc.text(sanitizePdfText(insights.contextLine), 19, textY);
  textY += 3.8;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.6);
  doc.setTextColor(...C_TEXT);
  for (const lines of bulletLinesList) {
    doc.text(lines, 19, textY);
    textY += lines.length * 3.4;
  }

  y += calloutH + 4.5;

  // --- 1. 4 KPIs Principales ---
  y = drawSectionHeading(doc, '1. Indicadores Clave de Desempeño', y);

  const kpis = dashboard.kpis;
  const globalRating = getRatingLevel(
    kpis.avgGlobalCompliancePct,
    evaluatedFacilitiesCount
  );
  const actionsRating = getRatingLevel(
    kpis.completedActionsPct,
    kpis.totalActions
  );
  const countriesCount = dashboard.countryComparison.length;

  const kpiCards: Array<{
    label: string;
    value: string;
    sub: string;
    markerRating?: RatingKey;
    markerAction?: ActionStatus;
    markerStatus?: 'critico' | 'al_dia';
    tagText?: string;
  }> = [
    {
      label: 'Establecimientos monitoreados',
      value: String(kpis.totalFacilities),
      sub: `${countriesCount} ${countriesCount === 1 ? 'país' : 'países'} · GPS en ${gpsCount}/${kpis.totalFacilities}`,
    },
    {
      label: 'Cumplimiento global WASH FIT',
      value: formatPercent(kpis.avgGlobalCompliancePct, {
        decimals: 1,
        evaluatedCount: evaluatedFacilitiesCount,
      }),
      sub: `Cobertura prom.: ${formatPercent(kpis.avgCoveragePct, {
        decimals: 1,
        evaluatedCount: kpis.totalFacilities,
      })} · Meta >= 75%`,
      markerRating: globalRating.key,
      tagText: globalRating.shortLabel,
    },
    {
      label: 'Establecimientos que requieren atención',
      value: String(attentionCount),
      sub: `${kpis.delayedActions} acciones atrasadas · ${kpis.criticalGapsCount} riesgos altos`,
      markerStatus: attentionCount > 0 ? 'critico' : 'al_dia',
      tagText: attentionCount > 0 ? 'Prioridad' : 'Al día',
    },
    {
      label: 'Avance de planes de mejora',
      value: formatPercent(kpis.completedActionsPct, {
        decimals: 1,
        evaluatedCount: kpis.totalActions,
      }),
      sub: `${kpis.completedActions}/${kpis.totalActions} acciones · Presup. ${formatCurrency(
        kpis.totalBudget,
        { compact: true }
      )}`,
      markerRating: actionsRating.key,
    },
  ];

  const cardW = 89;
  const cardH = 15.0;
  const gapX = 4;
  const gapY = 2.5;

  kpiCards.forEach((card, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = 14 + col * (cardW + gapX);
    const cy = y + row * (cardH + gapY);

    doc.setFillColor(...C_BG);
    doc.setDrawColor(...C_BORDER);
    doc.setLineWidth(0.3);
    doc.roundedRect(x, cy, cardW, cardH, 1.5, 1.5, 'FD');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.3);
    doc.setTextColor(...C_TEXT_MUTED);
    doc.text(sanitizePdfText(card.label), x + 3.2, cy + 4.4);

    let valueX = x + 3.2;
    if (card.markerRating) {
      drawRatingMarker(doc, card.markerRating, x + 5, cy + 8.9, 1.35);
      valueX = x + 8.2;
    } else if (card.markerStatus) {
      const mToken = MONITORING_TOKENS[card.markerStatus];
      const mColor = hexToRgb(mToken.color);
      if (card.markerStatus === 'critico') {
        doc.setFillColor(...mColor);
        doc.triangle(
          x + 5,
          cy + 7.5,
          x + 3.6,
          cy + 10.1,
          x + 6.4,
          cy + 10.1,
          'F'
        );
      } else {
        doc.setDrawColor(...mColor);
        doc.setLineWidth(0.5);
        doc.line(x + 3.8, cy + 8.9, x + 4.7, cy + 9.8);
        doc.line(x + 4.7, cy + 9.8, x + 6.4, cy + 7.8);
      }
      valueX = x + 8.2;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(...C_TEXT);
    doc.text(sanitizePdfText(card.value), valueX, cy + 10.0);

    if (card.tagText) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.8);
      doc.setTextColor(...C_TEXT_MUTED);
      doc.text(sanitizePdfText(card.tagText), x + cardW - 3.2, cy + 4.4, {
        align: 'right',
      });
    }

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    doc.setTextColor(...C_TEXT_SUBTLE);
    doc.text(sanitizePdfText(card.sub), x + 3.2, cy + 13.4);
  });

  y += 2 * (cardH + gapY) + 3.5;

  // --- 2. Escalera por los 7 Dominios WASH FIT (peor -> mejor) ---
  y = drawSectionHeading(
    doc,
    '2. Escalera de Cumplimiento por los 7 Dominios WASH FIT (Umbrales 75 / 55)',
    y
  );

  const sortedDomains = [...dashboard.domainAverages].sort((a, b) => {
    const aNoData = a.facilitiesEvaluated === 0;
    const bNoData = b.facilitiesEvaluated === 0;
    if (aNoData && !bNoData) return 1;
    if (!aNoData && bNoData) return -1;
    return a.avgCompliancePct - b.avgCompliancePct;
  });

  const domainRatings: RatingKey[] = sortedDomains.map((d) =>
    getRatingLevel(
      d.facilitiesEvaluated > 0 ? d.avgCompliancePct : null,
      d.facilitiesEvaluated
    ).key
  );

  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14, bottom: 18 },
    head: [
      ['Dominio WASH FIT', 'Nivel', 'Escalera 0-100%', 'Cumpl.', 'Estab. (n)'],
    ],
    body: sortedDomains.map((d) => {
      const hasData = d.facilitiesEvaluated > 0;
      const rating = getRatingLevel(
        hasData ? d.avgCompliancePct : null,
        d.facilitiesEvaluated
      );
      return [
        sanitizePdfText(d.domain),
        sanitizePdfText(rating.shortLabel),
        '',
        sanitizePdfText(
          formatPercent(hasData ? d.avgCompliancePct : null, {
            decimals: 1,
            evaluatedCount: d.facilitiesEvaluated,
          })
        ),
        hasData
          ? `${d.facilitiesEvaluated} (${d.evaluatedIndicators}/${d.totalIndicators})`
          : 'Sin dato',
      ];
    }),
    styles: {
      fontSize: 7.2,
      cellPadding: { top: 1.35, right: 2, bottom: 1.35, left: 2 },
      textColor: C_TEXT,
    },
    headStyles: {
      fillColor: C_BRAND,
      textColor: C_SURFACE,
      fontStyle: 'bold',
      fontSize: 7.2,
    },
    alternateRowStyles: { fillColor: C_BG },
    columnStyles: {
      0: { cellWidth: 50 },
      1: { cellWidth: 28, cellPadding: { top: 1.35, right: 2, bottom: 1.35, left: 6.5 } },
      2: { cellWidth: 54 },
      3: { cellWidth: 20, halign: 'right', fontStyle: 'bold' },
      4: { cellWidth: 30, halign: 'right' },
    },
    didDrawCell: (data) => {
      if (data.section !== 'body') return;
      const d = sortedDomains[data.row.index];
      if (!d) return;
      if (data.column.index === 1) {
        const key = domainRatings[data.row.index];
        drawRatingMarker(
          doc,
          key,
          data.cell.x + 3.4,
          data.cell.y + data.cell.height / 2,
          1.25
        );
      } else if (data.column.index === 2) {
        drawLadderCellBar(
          doc,
          data.cell.x,
          data.cell.y,
          data.cell.width,
          data.cell.height,
          d.facilitiesEvaluated > 0 ? d.avgCompliancePct : null,
          d.facilitiesEvaluated > 0
        );
      }
    },
  });

  y = getLastTableY(doc, y + 44) + 4.5;

  // --- 3. Dónde Actuar Primero (Top 5) ---
  y = drawSectionHeading(doc, '3. Dónde Actuar Primero (Top 5 Prioridades)', y);

  const facilityById = new Map<string, FacilitySummary>(
    facilities.map((f) => [f.id, f])
  );
  const top5 = insights.topPriorityFacilities.slice(0, 5);
  const top5Ratings: RatingKey[] = top5.map((item) => {
    const fac = facilityById.get(item.id);
    if (!fac) return 'sin_dato';
    return getRatingLevel(fac.globalCompliancePct, fac.evaluatedIndicators).key;
  });

  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14, bottom: 18 },
    head: [['Establecimiento', 'País', 'Cumpl.', 'Motivo de prioridad']],
    body:
      top5.length > 0
        ? top5.map((item) => {
            const fac = facilityById.get(item.id);
            const pctStr = fac
              ? formatPercent(fac.globalCompliancePct, {
                  decimals: 1,
                  evaluatedCount: fac.evaluatedIndicators,
                })
              : 'Sin dato';
            return [
              truncateText(sanitizePdfText(item.name), 52),
              truncateText(sanitizePdfText(item.country), 20),
              sanitizePdfText(pctStr),
              truncateText(sanitizePdfText(item.reason), 68),
            ];
          })
        : [['Sin establecimientos prioritarios en la selección actual', '-', '-', '-']],
    styles: {
      fontSize: 7.2,
      cellPadding: { top: 1.35, right: 2, bottom: 1.35, left: 2 },
      textColor: C_TEXT,
    },
    headStyles: {
      fillColor: C_BRAND,
      textColor: C_SURFACE,
      fontStyle: 'bold',
      fontSize: 7.2,
    },
    alternateRowStyles: { fillColor: C_BG },
    columnStyles: {
      0: { cellWidth: 62 },
      1: { cellWidth: 26 },
      2: {
        cellWidth: 24,
        halign: 'right',
        cellPadding: { top: 1.35, right: 2, bottom: 1.35, left: 6 },
        fontStyle: 'bold',
      },
      3: { cellWidth: 70 },
    },
    didDrawCell: (data) => {
      if (data.section === 'body' && data.column.index === 2 && top5.length > 0) {
        const key = top5Ratings[data.row.index] ?? 'sin_dato';
        drawRatingMarker(
          doc,
          key,
          data.cell.x + 3.2,
          data.cell.y + data.cell.height / 2,
          1.2
        );
      }
    },
  });

  // --- Página 2: Comparativo por País (Dot Plot + Tabla) y Matriz de Calor ---
  doc.addPage();
  y = 20;
  y = drawSectionHeading(doc, '4. Comparativo por País (con tamaño muestral n)', y);

  const countryRows = dashboard.countryComparison.map((c) => {
    const countryFacs = facilities.filter((f) => f.country === c.country);
    const evalFacs = countryFacs.filter((f) => f.evaluatedIndicators > 0);
    const values = evalFacs.map((f) => f.globalCompliancePct);
    const median = computeMedian(values);
    const rating = getRatingLevel(
      evalFacs.length > 0 ? c.avgCompliancePct : null,
      evalFacs.length
    );
    return {
      c,
      evalCount: evalFacs.length,
      values,
      median,
      ratingKey: rating.key,
      ratingLabel: rating.shortLabel,
    };
  });

  // Dot plot legend
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(...C_TEXT_MUTED);
  drawRatingMarker(doc, 'avanzada', 16, y + 1.5, 1.1);
  doc.text('Establecimiento individual (color por nivel 75/55)', 18.8, y + 2.3);
  doc.setDrawColor(...C_TEXT);
  doc.setLineWidth(0.8);
  doc.line(94, y + 0.3, 94, y + 2.7);
  doc.text('Mediana nacional', 96.5, y + 2.3);
  doc.text('Referencias: 55% y 75% (meta)', 134, y + 2.3);
  y += 5;

  const dotPlotRows = [...countryRows].sort((a, b) => {
    if (a.median === null && b.median === null) {
      return a.c.country.localeCompare(b.c.country, 'es');
    }
    if (a.median === null) return 1;
    if (b.median === null) return -1;
    return b.median - a.median;
  });

  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14, bottom: 18 },
    head: [['País', 'n', 'Distribución 0-100% (55% / 75% meta)', 'Mediana']],
    body:
      dotPlotRows.length > 0 && facilities.length > 0
        ? dotPlotRows.map((row) => [
            sanitizePdfText(`${row.c.country} (${row.c.countryCode})`),
            String(row.evalCount),
            '',
            sanitizePdfText(
              formatPercent(row.median, {
                decimals: 1,
                evaluatedCount: row.evalCount,
              })
            ),
          ])
        : [['Sin establecimientos en la selección actual', '0', '', 'Sin dato']],
    styles: {
      fontSize: 7.5,
      cellPadding: { top: 2.0, right: 2, bottom: 2.0, left: 2 },
      textColor: C_TEXT,
    },
    headStyles: {
      fillColor: C_BRAND,
      textColor: C_SURFACE,
      fontStyle: 'bold',
      fontSize: 7.4,
    },
    alternateRowStyles: { fillColor: C_BG },
    columnStyles: {
      0: { cellWidth: 44 },
      1: { cellWidth: 12, halign: 'right' },
      2: { cellWidth: 100 },
      3: { cellWidth: 26, halign: 'right', fontStyle: 'bold' },
    },
    didDrawCell: (data) => {
      if (data.section !== 'body' || data.column.index !== 2) return;
      if (dotPlotRows.length === 0 || facilities.length === 0) {
        drawCountryDotPlotCell(
          doc,
          data.cell.x,
          data.cell.y,
          data.cell.width,
          data.cell.height,
          [],
          null
        );
        return;
      }
      const row = dotPlotRows[data.row.index];
      if (!row) return;
      drawCountryDotPlotCell(
        doc,
        data.cell.x,
        data.cell.y,
        data.cell.width,
        data.cell.height,
        row.values,
        row.median
      );
    },
  });

  // Scale ticks 0% / 55% / 75% meta / 100% below Dot Plot
  y = getLastTableY(doc, y + 20) + 3.2;
  const plotLeft = 14 + 44 + 12 + 3;
  const plotWidth = 100 - 6;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(...C_TEXT_SUBTLE);
  doc.text('0%', plotLeft, y);
  doc.text('55%', plotLeft + plotWidth * 0.55, y, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...C_TEXT_MUTED);
  doc.text('75% meta', plotLeft + plotWidth * 0.75, y, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...C_TEXT_SUBTLE);
  doc.text('100%', plotLeft + plotWidth, y, { align: 'right' });
  y += 3.5;

  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14, bottom: 18 },
    head: [
      [
        'País',
        'n',
        'Mediana',
        'Promedio',
        'Nivel',
        'Cobertura',
        'Completadas',
        'Atrasadas',
      ],
    ],
    body:
      countryRows.length > 0 && facilities.length > 0
        ? countryRows.map((row) => [
            sanitizePdfText(`${row.c.country} (${row.c.countryCode})`),
            String(row.c.facilitiesCount),
            sanitizePdfText(
              formatPercent(row.median, {
                decimals: 1,
                evaluatedCount: row.evalCount,
              })
            ),
            sanitizePdfText(
              formatPercent(row.evalCount > 0 ? row.c.avgCompliancePct : null, {
                decimals: 1,
                evaluatedCount: row.evalCount,
              })
            ),
            sanitizePdfText(row.ratingLabel),
            sanitizePdfText(
              formatPercent(
                row.c.facilitiesCount > 0 ? row.c.avgCoveragePct : null,
                { decimals: 0, evaluatedCount: row.c.facilitiesCount }
              )
            ),
            `${row.c.completedActionsCount}/${row.c.actionsCount}`,
            String(row.c.delayedActionsCount),
          ])
        : [['Sin países con establecimientos en la selección', '0', 'Sin dato', 'Sin dato', 'Sin dato', 'Sin dato', '0/0', '0']],
    styles: { fontSize: 7.5, cellPadding: 2.0, textColor: C_TEXT },
    headStyles: {
      fillColor: C_BRAND,
      textColor: C_SURFACE,
      fontStyle: 'bold',
    },
    alternateRowStyles: { fillColor: C_BG },
    columnStyles: {
      0: { cellWidth: 42 },
      1: { cellWidth: 11, halign: 'right' },
      2: { cellWidth: 20, halign: 'right' },
      3: { cellWidth: 22, halign: 'right', fontStyle: 'bold' },
      4: {
        cellWidth: 28,
        cellPadding: { top: 2.0, right: 2, bottom: 2.0, left: 6.5 },
      },
      5: { cellWidth: 20, halign: 'right' },
      6: { cellWidth: 22, halign: 'right' },
      7: { cellWidth: 17, halign: 'right' },
    },
    didDrawCell: (data) => {
      if (
        data.section === 'body' &&
        data.column.index === 4 &&
        countryRows.length > 0 &&
        facilities.length > 0
      ) {
        const row = countryRows[data.row.index];
        if (row) {
          drawRatingMarker(
            doc,
            row.ratingKey,
            data.cell.x + 3.4,
            data.cell.y + data.cell.height / 2,
            1.25
          );
        }
      }
    },
  });

  y = getLastTableY(doc, y + 40) + 8;

  // --- 5. Matriz de Calor (Establecimientos x 7 Dominios) ---
  if (y > pageHeight - 52) {
    doc.addPage();
    y = 20;
  }
  y = drawSectionHeading(
    doc,
    '5. Matriz de Calor (Establecimientos x 7 Dominios WASH FIT)',
    y
  );

  // Compact AA-contrast swatch legend for heatmap
  const heatLegend: Array<{ key: RatingKey; text: string; x: number }> = [
    { key: 'avanzada', text: 'Avanzada >= 75%', x: 14 },
    { key: 'proceso', text: 'En proceso 55-74%', x: 52 },
    { key: 'prioritaria', text: 'Prioritaria < 55%', x: 96 },
    { key: 'sin_dato', text: 'Sin dato (no evaluado)', x: 138 },
  ];
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.8);
  for (const item of heatLegend) {
    const tok = RATING_TOKENS[item.key];
    doc.setFillColor(...hexToRgb(tok.bgColor));
    doc.setDrawColor(...hexToRgb(tok.borderColor));
    doc.setLineWidth(0.25);
    doc.rect(item.x, y - 0.3, 3.2, 2.6, 'FD');
    doc.setTextColor(...C_TEXT_MUTED);
    doc.text(item.text, item.x + 4.3, y + 1.8);
  }
  y += 4.5;

  const shortDomains = WASHFIT_DOMAINS.map((d) => sanitizePdfText(getShortDomainName(d)));

  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14, bottom: 18 },
    head: [['Establecimiento', 'Global', ...shortDomains]],
    body:
      facilities.length > 0
        ? facilities.map((f) => {
            const byName = new Map(
              (f.domains || []).map((d) => [d.domain.trim().toLowerCase(), d])
            );
            const globalCell =
              f.evaluatedIndicators > 0
                ? sanitizePdfText(
                    formatPercent(f.globalCompliancePct, {
                      decimals: 1,
                      evaluatedCount: f.evaluatedIndicators,
                    })
                  )
                : 'Sin dato';
            const domainCells = WASHFIT_DOMAINS.map((dom) => {
              const d = byName.get(dom.toLowerCase());
              const evalCount = d ? d.evaluatedIndicators : 0;
              const pct = d && evalCount > 0 ? d.compliancePct : null;
              return evalCount > 0 && pct !== null
                ? sanitizePdfText(
                    formatPercent(pct, {
                      decimals: 1,
                      evaluatedCount: evalCount,
                    })
                  )
                : 'Sin dato';
            });
            return [
              truncateText(
                sanitizePdfText(
                  f.countryCode ? `${f.name} (${f.countryCode})` : f.name
                ),
                38
              ),
              globalCell,
              ...domainCells,
            ];
          })
        : [
            [
              'Sin establecimientos en la selección actual',
              '-',
              '-',
              '-',
              '-',
              '-',
              '-',
              '-',
              '-',
            ],
          ],
    styles: {
      fontSize: 6.4,
      cellPadding: { top: 1.5, right: 0.9, bottom: 1.5, left: 0.9 },
      textColor: C_TEXT,
      lineColor: C_BORDER,
      lineWidth: 0.15,
      valign: 'middle',
    },
    headStyles: {
      fillColor: C_BRAND,
      textColor: C_SURFACE,
      fontStyle: 'bold',
      fontSize: 6.4,
      halign: 'center',
      valign: 'middle',
    },
    columnStyles: {
      0: { cellWidth: 47, halign: 'left' },
      1: { cellWidth: 16, halign: 'center' },
      2: { cellWidth: 17, halign: 'center' },
      3: { cellWidth: 17, halign: 'center' },
      4: { cellWidth: 17, halign: 'center' },
      5: { cellWidth: 17, halign: 'center' },
      6: { cellWidth: 17, halign: 'center' },
      7: { cellWidth: 17, halign: 'center' },
      8: { cellWidth: 17, halign: 'center' },
    },
    didParseCell: (data) => {
      if (data.section !== 'body' || facilities.length === 0) return;
      const fac = facilities[data.row.index];
      if (!fac) return;
      if (data.column.index === 0) {
        data.cell.styles.fillColor = data.row.index % 2 === 1 ? C_BG : C_SURFACE;
        data.cell.styles.textColor = C_TEXT;
        return;
      }

      let level;
      if (data.column.index === 1) {
        level = getRatingLevel(
          fac.evaluatedIndicators > 0 ? fac.globalCompliancePct : null,
          fac.evaluatedIndicators
        );
      } else {
        const dom = WASHFIT_DOMAINS[data.column.index - 2];
        const d = (fac.domains || []).find(
          (item) => item.domain.trim().toLowerCase() === dom.toLowerCase()
        );
        const evalCount = d ? d.evaluatedIndicators : 0;
        const pct = d && evalCount > 0 ? d.compliancePct : null;
        level = getRatingLevel(pct, evalCount);
      }

      const token = RATING_TOKENS[level.key];
      data.cell.styles.fillColor = hexToRgb(token.bgColor);
      data.cell.styles.textColor = hexToRgb(token.textColor);
      data.cell.styles.fontStyle = level.key === 'sin_dato' ? 'normal' : 'bold';
    },
  });

  y = getLastTableY(doc, y + 48) + 8;
  if (y > pageHeight - 58) {
    doc.addPage();
    y = 20;
  }

  // --- 6. Estado de Implementación de Planes de Mejora ---
  y = drawSectionHeading(
    doc,
    '6. Estado de Implementación de Planes de Mejora',
    y
  );

  const sum = actionsData.summary;
  const totalAct = sum.total;
  const pctStr = (n: number) =>
    totalAct > 0
      ? formatPercent((n / totalAct) * 100, {
          decimals: 1,
          evaluatedCount: totalAct,
        })
      : 'Sin dato';

  // Vector stacked bar
  const barX = 14;
  const barW = 182;
  const barH = 5.5;
  if (totalAct > 0) {
    const segments: Array<{ count: number; color: Rgb }> = [
      { count: sum.completed, color: hexToRgb(ACTION_TOKENS.Completado.color) },
      { count: sum.inProgress, color: hexToRgb(ACTION_TOKENS['En curso'].color) },
      { count: sum.delayed, color: hexToRgb(ACTION_TOKENS.Retrasado.color) },
      {
        count: sum.notStarted,
        color: hexToRgb(ACTION_TOKENS['No iniciado'].color),
      },
    ];
    let curX = barX;
    for (const seg of segments) {
      if (seg.count <= 0) continue;
      const segW = (seg.count / totalAct) * barW;
      doc.setFillColor(...seg.color);
      doc.rect(curX, y, segW, barH, 'F');
      curX += segW;
    }
    doc.setDrawColor(...C_BORDER);
    doc.setLineWidth(0.25);
    doc.rect(barX, y, barW, barH, 'S');
  } else {
    doc.setFillColor(...hexToRgb(RATING_TOKENS.sin_dato.bgColor));
    doc.setDrawColor(...C_BORDER);
    doc.rect(barX, y, barW, barH, 'FD');
  }

  y += barH + 3.5;

  const actionStatusRows: Array<{
    status: ActionStatus | 'Total';
    label: string;
    count: number;
    prop: string;
  }> = [
    {
      status: 'Completado',
      label: 'Completado',
      count: sum.completed,
      prop: pctStr(sum.completed),
    },
    {
      status: 'En curso',
      label: 'En curso',
      count: sum.inProgress,
      prop: pctStr(sum.inProgress),
    },
    {
      status: 'Retrasado',
      label: 'Con retraso (vencidas o retrasadas)',
      count: sum.delayed,
      prop: pctStr(sum.delayed),
    },
    {
      status: 'No iniciado',
      label: 'No iniciado',
      count: sum.notStarted,
      prop: pctStr(sum.notStarted),
    },
    {
      status: 'Total',
      label: 'Total acciones en seguimiento',
      count: sum.total,
      prop: totalAct > 0 ? '100.0%' : 'Sin dato',
    },
  ];

  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14, bottom: 18 },
    head: [['Estado de Implementación', 'Cantidad de Acciones', 'Proporción (%)']],
    body: actionStatusRows.map((r) => [
      sanitizePdfText(r.label),
      String(r.count),
      sanitizePdfText(r.prop),
    ]),
    styles: { fontSize: 8, cellPadding: 2.2, textColor: C_TEXT },
    headStyles: {
      fillColor: C_BRAND,
      textColor: C_SURFACE,
      fontStyle: 'bold',
    },
    alternateRowStyles: { fillColor: C_BG },
    columnStyles: {
      0: { cellPadding: { top: 2.2, right: 2.2, bottom: 2.2, left: 7.5 } },
      1: { halign: 'right', fontStyle: 'bold' },
      2: { halign: 'right' },
    },
    didDrawCell: (data) => {
      if (data.section === 'body' && data.column.index === 0) {
        const row = actionStatusRows[data.row.index];
        if (row && row.status !== 'Total') {
          drawActionMarker(
            doc,
            row.status,
            data.cell.x + 3.8,
            data.cell.y + data.cell.height / 2,
            1.35
          );
        }
      }
    },
  });

  // --- 7. Directorio de Establecimientos Evaluados (Anexo) ---
  doc.addPage();
  y = 20;
  y = drawSectionHeading(
    doc,
    `7. Directorio Completo de Establecimientos (${facilities.length})`,
    y
  );

  const facilityRatingKeys: RatingKey[] = facilities.map(
    (f) => getRatingLevel(f.globalCompliancePct, f.evaluatedIndicators).key
  );

  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14, bottom: 18 },
    head: [
      [
        '#',
        'País',
        'Establecimiento',
        'Cumplimiento',
        'Cobertura',
        'Valoración',
        'Acciones',
      ],
    ],
    body:
      facilities.length > 0
        ? facilities.map((f, idx) => {
            const ratingMeta = getRatingLevel(
              f.globalCompliancePct,
              f.evaluatedIndicators
            );
            return [
              String(idx + 1),
              sanitizePdfText(f.countryCode || f.country),
              sanitizePdfText(f.name),
              sanitizePdfText(
                formatPercent(f.globalCompliancePct, {
                  decimals: 1,
                  evaluatedCount: f.evaluatedIndicators,
                })
              ),
              sanitizePdfText(
                formatPercent(f.coveragePct, {
                  decimals: 0,
                  evaluatedCount: f.totalIndicators,
                })
              ),
              sanitizePdfText(ratingMeta.label),
              `${f.completedActionsCount}/${f.actionsCount}`,
            ];
          })
        : [['-', '-', 'Sin establecimientos en la selección actual', 'Sin dato', 'Sin dato', 'Sin dato', '0/0']],
    styles: {
      fontSize: 7.3,
      cellPadding: 1.9,
      textColor: C_TEXT,
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: C_BRAND,
      textColor: C_SURFACE,
      fontStyle: 'bold',
      fontSize: 7.4,
    },
    alternateRowStyles: { fillColor: C_BG },
    columnStyles: {
      0: { cellWidth: 8, halign: 'right' },
      1: { cellWidth: 13 },
      2: { cellWidth: 61 },
      3: { cellWidth: 21, halign: 'right', fontStyle: 'bold' },
      4: { cellWidth: 18, halign: 'right' },
      5: {
        cellWidth: 43,
        cellPadding: { top: 1.9, right: 2, bottom: 1.9, left: 6.5 },
      },
      6: { cellWidth: 18, halign: 'right' },
    },
    didDrawCell: (data) => {
      if (data.section === 'body' && data.column.index === 5 && facilities.length > 0) {
        const key = facilityRatingKeys[data.row.index] ?? 'sin_dato';
        drawRatingMarker(
          doc,
          key,
          data.cell.x + 3.4,
          data.cell.y + data.cell.height / 2,
          1.25
        );
      }
    },
  });

  // --- 8. Principales Brechas Críticas (Top 15) ---
  y = getLastTableY(doc, 200) + 9;
  if (y > pageHeight - 48) {
    doc.addPage();
    y = 20;
  }
  y = drawSectionHeading(
    doc,
    '8. Principales Brechas Críticas (Top 15 Riesgos Altos)',
    y
  );

  const gaps = dashboard.criticalGaps.slice(0, 15);
  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14, bottom: 18 },
    head: [
      ['País', 'Establecimiento', 'Dominio', 'Brecha / Problema Identificado', 'Riesgo'],
    ],
    body:
      gaps.length > 0
        ? gaps.map((g) => {
            const riskMeta = getRiskLevelMeta(g.riskScore);
            return [
              sanitizePdfText(g.countryCode || g.country),
              sanitizePdfText(g.facilityName),
              sanitizePdfText(g.domain),
              sanitizePdfText((g.problem || g.indicator || '').slice(0, 140)),
              sanitizePdfText(`${g.riskScore} pts (${riskMeta.label})`),
            ];
          })
        : [['-', 'Sin brechas críticas registradas', '-', '-', '-']],
    styles: {
      fontSize: 7.3,
      cellPadding: 2,
      textColor: C_TEXT,
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: C_BRAND,
      textColor: C_SURFACE,
      fontStyle: 'bold',
      fontSize: 7.4,
    },
    alternateRowStyles: { fillColor: C_BG },
    columnStyles: {
      0: { cellWidth: 13 },
      1: { cellWidth: 42 },
      2: { cellWidth: 27 },
      3: { cellWidth: 72 },
      4: {
        cellWidth: 28,
        halign: 'right',
        fontStyle: 'bold',
        cellPadding: { top: 2, right: 2, bottom: 2, left: 6 },
      },
    },
    didDrawCell: (data) => {
      if (data.section === 'body' && data.column.index === 4 && gaps.length > 0) {
        const gap = gaps[data.row.index];
        if (gap) {
          drawRiskMarker(
            doc,
            gap.riskScore,
            data.cell.x + 3.2,
            data.cell.y + data.cell.height / 2,
            1.2
          );
        }
      }
    },
  });

  // --- Institutional Footer on every page ---
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setDrawColor(...C_BORDER);
    doc.setLineWidth(0.3);
    doc.line(14, pageHeight - 13, pageWidth - 14, pageHeight - 13);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...C_TEXT_MUTED);
    doc.text(
      sanitizePdfText(
        'Organización Panamericana de la Salud (OPS/OMS) · Plataforma Regional de Monitoreo WASH FIT'
      ),
      14,
      pageHeight - 8.5
    );
    doc.text(`Página ${p} de ${totalPages}`, pageWidth - 14, pageHeight - 8.5, {
      align: 'right',
    });
  }

  const arrayBuffer = doc.output('arraybuffer');
  return Buffer.from(arrayBuffer);
}
