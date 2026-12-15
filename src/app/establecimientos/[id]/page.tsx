'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Activity, ArrowLeft, CheckSquare, ClipboardList, ShieldAlert, Users } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { EmptyState } from '@/components/ui/Badges';
import { SkeletonCard, SkeletonKpiStrip } from '@/components/ui/Skeleton';
import { FacilityHeaderCard } from '@/components/facility/FacilityHeaderCard';
import { FacilitySummaryTab } from '@/components/facility/FacilitySummaryTab';
import { FacilityIndicatorsTab } from '@/components/facility/FacilityIndicatorsTab';
import { FacilityRisksTab } from '@/components/facility/FacilityRisksTab';
import { FacilityActionsTab } from '@/components/facility/FacilityActionsTab';
import { FacilityMonitoringTab } from '@/components/facility/FacilityMonitoringTab';
import { buildFacilityInsights } from '@/lib/insights';
import type { FacilityDetail } from '@/lib/types';

type TabKey = 'resumen' | 'indicadores' | 'riesgos' | 'acciones' | 'seguimiento';

export default function FacilityDetailPage() {
  const params = useParams();
  const id = typeof params?.id === 'string' ? decodeURIComponent(params.id) : '';

  const [facility, setFacility] = useState<FacilityDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabKey>('resumen');

  const tabRefs = useRef<Record<TabKey, HTMLButtonElement | null>>({
    resumen: null,
    indicadores: null,
    riesgos: null,
    acciones: null,
    seguimiento: null,
  });

  const fetchFacility = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/facilities/${encodeURIComponent(id)}`, { cache: 'no-store' });
      if (!res.ok) throw new Error('No se encontró la ficha del establecimiento.');
      const json = await res.json();
      setFacility(json.facility || json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar la ficha.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchFacility();
  }, [fetchFacility]);

  const insights = useMemo(() => (facility ? buildFacilityInsights(facility) : null), [facility]);

  const tabs: Array<{ key: TabKey; label: string; step: string; count?: number; icon: React.ReactNode }> = [
    { key: 'resumen', label: 'Resumen', step: 'Paso 1', icon: <Users className="h-4 w-4" aria-hidden="true" /> },
    { key: 'indicadores', label: 'Indicadores', step: 'Paso 2', count: facility?.indicators.length, icon: <ClipboardList className="h-4 w-4" aria-hidden="true" /> },
    { key: 'riesgos', label: 'Riesgos', step: 'Paso 3', count: facility?.risks.length, icon: <ShieldAlert className="h-4 w-4" aria-hidden="true" /> },
    { key: 'acciones', label: 'Plan de mejora', step: 'Paso 4', count: facility?.actions.length, icon: <CheckSquare className="h-4 w-4" aria-hidden="true" /> },
    { key: 'seguimiento', label: 'Seguimiento', step: '', count: facility?.monitoring.length, icon: <Activity className="h-4 w-4" aria-hidden="true" /> },
  ];

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % tabs.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + tabs.length) % tabs.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = tabs.length - 1;
    if (nextIdx !== null) {
      e.preventDefault();
      const target = tabs[nextIdx].key;
      setActiveTab(target);
      tabRefs.current[target]?.focus();
    }
  };

  return (
    <AppShell
      title={facility ? facility.name : 'Ficha de establecimiento'}
      subtitle={
        facility
          ? `${facility.country}${facility.region ? ` · ${facility.region}` : ''}`
          : 'Cargando evaluación WASH FIT...'
      }
      actions={
        <Link
          href="/establecimientos"
          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-muted)] hover:border-[var(--brand-accent)] hover:text-[var(--brand)] transition-colors duration-150"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Directorio</span>
        </Link>
      }
    >
      {loading ? (
        <div className="space-y-4">
          <SkeletonCard />
          <SkeletonKpiStrip count={4} />
          <SkeletonCard />
        </div>
      ) : error || !facility || !insights ? (
        <EmptyState
          title="Establecimiento no encontrado"
          description={error || 'Verifique el identificador del establecimiento.'}
          action={
            <Link
              href="/establecimientos"
              className="rounded-lg bg-[var(--brand)] px-4 py-2 text-sm font-semibold text-[var(--surface)] hover:bg-[var(--brand-hover)]"
            >
              Volver al directorio
            </Link>
          }
        />
      ) : (
        <div className="space-y-6">
          <FacilityHeaderCard facility={facility} insights={insights} />

          <div
            role="tablist"
            aria-label="Pasos de evaluación WASH FIT"
            className="no-print flex items-stretch gap-1 overflow-x-auto border-b border-[var(--border)]"
          >
            {tabs.map((tab, idx) => {
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  ref={(el) => { tabRefs.current[tab.key] = el; }}
                  id={`tab-${tab.key}`}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  tabIndex={isActive ? 0 : -1}
                  onClick={() => setActiveTab(tab.key)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  className={`relative flex-none inline-flex items-center gap-2 whitespace-nowrap border-b-2 px-3.5 py-2.5 text-left transition-colors duration-150 ${
                    isActive
                      ? 'border-[var(--brand)] bg-[var(--surface)] text-[var(--brand)]'
                      : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface)]/60'
                  }`}
                >
                  {tab.icon}
                  <span className="flex flex-col leading-tight">
                    <span className={`text-xs sm:text-sm ${isActive ? 'font-semibold' : 'font-normal'}`}>
                      {tab.label}
                    </span>
                    <span className="text-[11px] font-normal text-[var(--text-subtle)]">{tab.step}</span>
                  </span>
                  {typeof tab.count === 'number' && (
                    <span
                      className={`ml-1 rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                        isActive ? 'bg-[var(--brand-soft)] text-[var(--brand)]' : 'bg-[var(--bg)] text-[var(--text-subtle)]'
                      }`}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div role="tabpanel" aria-labelledby={`tab-${activeTab}`} tabIndex={0}>
            {activeTab === 'resumen' && (
              <FacilitySummaryTab facility={facility} insights={insights} onGoToIndicators={() => setActiveTab('indicadores')} />
            )}
            {activeTab === 'indicadores' && (
              <FacilityIndicatorsTab facility={facility} />
            )}
            {activeTab === 'riesgos' && <FacilityRisksTab facility={facility} />}
            {activeTab === 'acciones' && <FacilityActionsTab facility={facility} />}
            {activeTab === 'seguimiento' && (
              <FacilityMonitoringTab facility={facility} />
            )}
          </div>
        </div>
      )}
    </AppShell>
  );
}
