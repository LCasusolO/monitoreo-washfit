'use client';

import React from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  ResponsiveContainer,
} from 'recharts';
import { Calendar, Plus } from 'lucide-react';
import {
  BRAND_TOKENS,
  RATING_TOKENS,
  formatDate,
  formatPercent,
} from '@/components/ui/formatters';
import { BulletGraph } from '@/components/viz/BulletGraph';
import { ViewAsTable } from '@/components/viz/ViewAsTable';
import type { ComplianceSnapshot } from '@/lib/types';

interface ChartDatum {
  label: string;
  date: string;
  source: string;
  globalCompliancePct: number;
  coveragePct: number;
}

function makeEndDotRenderer(
  seriesLabel: string,
  color: string,
  totalLength: number,
  dyOffset: number
) {
  return function EndLabeledDot(props: {
    cx?: number;
    cy?: number;
    index?: number;
    value?: number;
  }): React.ReactElement<SVGElement> {
    const { cx, cy, index, value } = props;
    if (typeof cx !== 'number' || typeof cy !== 'number') {
      return <g key={`empty-${index ?? 0}`} />;
    }
    const isLast = index === totalLength - 1;
    const rounded = typeof value === 'number' ? Math.round(value) : null;

    return (
      <g key={`dot-${index ?? 0}`}>
        <circle
          cx={cx}
          cy={cy}
          r={isLast ? 4.5 : 3}
          fill={color}
          stroke={BRAND_TOKENS.surface}
          strokeWidth={1.5}
        />
        {isLast && rounded !== null && (
          <text
            x={cx + 8}
            y={cy + dyOffset}
            fill={color}
            fontSize={11}
            fontWeight={600}
            dominantBaseline="middle"
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {`${seriesLabel} ${rounded}%`}
          </text>
        )}
      </g>
    );
  };
}

export function ComplianceEvolutionChart({
  history,
  height = 220,
  tableDecimals = 0,
  onRegisterRound,
}: {
  history: ComplianceSnapshot[];
  height?: number;
  tableDecimals?: 0 | 1;
  onRegisterRound?: () => void;
}) {
  if (!history || history.length === 0) {
    return (
      <div
        className="flex items-center justify-center rounded-xl border border-dashed border-[var(--border)] bg-[var(--bg)] text-xs text-[var(--text-subtle)] px-4 text-center"
        style={{ height }}
      >
        Sin historial de cumplimiento registrado para este establecimiento.
      </div>
    );
  }

  // Baseline view when only 1 snapshot exists
  if (history.length === 1) {
    const base = history[0];
    return (
      <div className="rounded-lg bg-[var(--bg)] p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface)] border border-[var(--brand-border)] px-2.5 py-0.5 text-xs font-semibold text-[var(--brand)]">
            Evaluación línea base (1 corte)
          </span>
          {base.date && (
            <span className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)] tabular-nums">
              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
              {formatDate(base.date)}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="rounded-lg bg-[var(--surface)] p-3.5">
            <BulletGraph
              label="Cumplimiento global"
              value={base.globalCompliancePct}
              target={75}
              subtitle="Meta WASH FIT: 75 %"
            />
          </div>

          <div className="rounded-lg bg-[var(--surface)] p-3.5">
            <BulletGraph
              label="Cobertura evaluada"
              value={base.coveragePct}
              target={100}
              subtitle="Indicadores con resultado registrado"
            />
          </div>
        </div>

        <div className="pt-3 border-t border-[var(--border)]">
          <p className="text-xs text-[var(--text-muted)]">
            La tendencia en el tiempo se mostrará cuando existan dos o más evaluaciones registradas.
          </p>
        </div>
      </div>
    );
  }

  const chartData: ChartDatum[] = history.map((h, idx) => ({
    date: h.date || '',
    source: h.source || 'Seguimiento',
    label: h.date ? formatDate(h.date) : `Corte ${idx + 1}`,
    globalCompliancePct: Number((h.globalCompliancePct ?? 0).toFixed(1)),
    coveragePct: Number((h.coveragePct ?? 0).toFixed(1)),
  }));

  const last = chartData[chartData.length - 1];
  const closeEndValues =
    Math.abs(last.globalCompliancePct - last.coveragePct) < 8;

  const complianceDot = makeEndDotRenderer(
    'Cumplimiento',
    BRAND_TOKENS.brand,
    chartData.length,
    closeEndValues && last.globalCompliancePct < last.coveragePct ? 6 : 0
  );
  const coverageDot = makeEndDotRenderer(
    'Cobertura',
    RATING_TOKENS.avanzada.color,
    chartData.length,
    closeEndValues && last.coveragePct <= last.globalCompliancePct ? 8 : -6
  );

  return (
    <div>
      <div style={{ width: '100%', height }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={chartData}
            margin={{ top: 14, right: 122, left: 0, bottom: 6 }}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              vertical={false}
              stroke={BRAND_TOKENS.border}
            />
            <XAxis
              dataKey="label"
              tick={{ fill: BRAND_TOKENS.textMuted, fontSize: 11 }}
              axisLine={{ stroke: BRAND_TOKENS.dataContext }}
              tickLine={false}
            />
            <YAxis
              domain={[0, 100]}
              tick={{ fill: BRAND_TOKENS.textSubtle, fontSize: 11 }}
              tickFormatter={(v) => `${v}%`}
              axisLine={false}
              tickLine={false}
              width={40}
            />
            <ReferenceLine
              y={75}
              stroke={RATING_TOKENS.avanzada.color}
              strokeDasharray="4 4"
              strokeOpacity={0.5}
              label={{
                value: 'Meta 75%',
                position: 'insideTopLeft',
                fill: RATING_TOKENS.avanzada.textColor,
                fontSize: 10,
              }}
            />
            <Tooltip
              formatter={(value: unknown, name: unknown) => [
                formatPercent(Number(value ?? 0), { decimals: 1 }),
                name === 'globalCompliancePct'
                  ? 'Cumplimiento global'
                  : 'Cobertura evaluada',
              ]}
              contentStyle={{
                backgroundColor: BRAND_TOKENS.surface,
                borderColor: BRAND_TOKENS.border,
                borderRadius: '8px',
                fontSize: '12px',
                color: BRAND_TOKENS.text,
              }}
            />
            <Line
              type="monotone"
              dataKey="globalCompliancePct"
              stroke={BRAND_TOKENS.brand}
              strokeWidth={2.5}
              dot={complianceDot}
              activeDot={{ r: 5, fill: BRAND_TOKENS.brand }}
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey="coveragePct"
              stroke={RATING_TOKENS.avanzada.color}
              strokeWidth={2}
              strokeDasharray="4 4"
              dot={coverageDot}
              activeDot={{ r: 4, fill: RATING_TOKENS.avanzada.color }}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <ViewAsTable
        caption="Historial de cumplimiento y cobertura"
        columns={['Corte / Fecha', 'Cumplimiento global', 'Cobertura evaluada', 'Origen']}
        rows={chartData.map((row) => [
          row.label,
          formatPercent(row.globalCompliancePct, { decimals: tableDecimals }),
          formatPercent(row.coveragePct, { decimals: tableDecimals }),
          row.source,
        ])}
      />
    </div>
  );
}
