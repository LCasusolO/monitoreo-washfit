import { NextRequest, NextResponse } from 'next/server';
import { listActions, listFacilities, listMonitoring } from '@/lib/db';
import {
  buildCsvBuffer,
  buildXlsxBuffer,
  ExportFormat,
  ExportType,
} from '@/lib/export-utils';
import { WASHFIT_DOMAINS } from '@/lib/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const type = (searchParams.get('type') || 'facilities').toLowerCase() as ExportType;
    const format = (searchParams.get('format') || 'xlsx').toLowerCase() as ExportFormat;
    const country = searchParams.get('country') || undefined;

    if (!['facilities', 'actions', 'monitoring'].includes(type)) {
      return NextResponse.json(
        { error: 'Parámetro type inválido. Use facilities, actions o monitoring.' },
        { status: 400 }
      );
    }
    if (!['csv', 'xlsx'].includes(format)) {
      return NextResponse.json(
        { error: 'Parámetro format inválido. Use csv o xlsx.' },
        { status: 400 }
      );
    }

    let rows: Array<Record<string, unknown>> = [];
    let sheetName = 'Datos';
    let filenamePrefix = 'washfit';

    if (type === 'facilities') {
      const facilities = listFacilities({ country });
      sheetName = 'Establecimientos';
      filenamePrefix = 'washfit_establecimientos';
      rows = facilities.map((f) => {
        const domainCols: Record<string, string | number> = {};
        for (const d of WASHFIT_DOMAINS) {
          const found = f.domains.find((x) => x.domain.toLowerCase() === d.toLowerCase());
          domainCols[`${d} (%)`] =
            found && found.evaluatedIndicators > 0 ? found.compliancePct : 'Sin dato';
        }
        return {
          ID: f.id,
          País: f.country,
          'Código País': f.countryCode,
          Región: f.region,
          Establecimiento: f.name,
          Tipo: f.facilityType,
          'Fecha Evaluación': f.evaluationDate,
          'Cobertura (%)': f.totalIndicators > 0 ? f.coveragePct : 'Sin dato',
          'Indicadores Evaluados': f.evaluatedIndicators,
          'Total Indicadores': f.totalIndicators,
          'Cumplimiento Global (%)':
            f.evaluatedIndicators > 0 ? f.globalCompliancePct : 'Sin dato',
          Valoración: f.rating,
          ...domainCols,
          'Total Acciones': f.actionsCount,
          'Acciones Completadas': f.completedActionsCount,
          'Acciones Retrasadas': f.delayedActionsCount,
          'Riesgos Altos (>=12)': f.highRisksCount,
          'Rondas Monitoreo': f.monitoringCount,
        };
      });
    } else if (type === 'actions') {
      const { actions } = listActions({ country });
      sheetName = 'Planes de Mejora';
      filenamePrefix = 'washfit_planes_mejora';
      rows = actions.map((a) => ({
        ID: a.id,
        País: a.country || '',
        Establecimiento: a.facilityName || '',
        Dominio: a.domain,
        Indicador: a.indicator,
        Problema: a.problem,
        Acción: a.action,
        Recursos: a.resources,
        Responsables: a.responsibles,
        'Fecha Inicio': a.startDate,
        'Fecha Fin': a.endDate,
        'Costo (USD)': a.costNumeric,
        Estado: a.status,
        'Avance (%)': a.progressPct,
        'Alerta Retraso': a.isOverdue ? 'Sí' : 'No',
      }));
    } else {
      const { records } = listMonitoring({ country });
      sheetName = 'Monitoreo y Revisión';
      filenamePrefix = 'washfit_monitoreo';
      rows = records.map((m) => ({
        ID: m.id,
        País: m.country || '',
        Establecimiento: m.facilityName || '',
        Dominio: m.domain,
        Indicador: m.indicator,
        'Acción en Seguimiento': m.actionInFollowUp,
        'Cambio Observado': m.change,
        'Medidas Correctivas': m.correctiveMeasures,
        'Próxima Revisión': m.nextReviewDate,
        Comentarios: m.comments,
        'Fecha Registro': m.recordedAt,
        'Cumplimiento Actualizado (%)': m.updatedCompliancePct ?? '',
      }));
    }

    const stamp = new Date().toISOString().slice(0, 10);
    if (format === 'csv') {
      const buf = buildCsvBuffer(rows);
      return new NextResponse(new Uint8Array(buf), {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="${filenamePrefix}_${stamp}.csv"`,
        },
      });
    }

    const buf = buildXlsxBuffer(rows, sheetName);
    return new NextResponse(new Uint8Array(buf), {
      status: 200,
      headers: {
        'Content-Type':
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${filenamePrefix}_${stamp}.xlsx"`,
      },
    });
  } catch (error) {
    console.error('[GET /api/export] Error:', error);
    return NextResponse.json(
      { error: 'Error al generar el archivo de exportación.' },
      { status: 500 }
    );
  }
}
