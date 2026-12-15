import { NextRequest, NextResponse } from 'next/server';
import { createMonitoringRecord, listMonitoring } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const facilityId = searchParams.get('facilityId') || undefined;
    const country = searchParams.get('country') || undefined;
    const domain = searchParams.get('domain') || undefined;

    const data = listMonitoring({ facilityId, country, domain });
    return NextResponse.json(data);
  } catch (error) {
    console.error('[GET /api/monitoring] Error:', error);
    return NextResponse.json(
      { error: 'Error al obtener los registros de monitoreo y revisión.' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const facilityId = String(body.facilityId || '').trim();
    const domain = String(body.domain || '').trim();
    const actionInFollowUp = String(body.actionInFollowUp || '').trim();

    if (!facilityId || !domain || !actionInFollowUp) {
      return NextResponse.json(
        { error: 'Los campos facilityId, domain y actionInFollowUp son obligatorios.' },
        { status: 400 }
      );
    }

    const updatedCompliancePct =
      body.updatedCompliancePct !== undefined &&
      body.updatedCompliancePct !== null &&
      body.updatedCompliancePct !== ''
        ? Number(body.updatedCompliancePct)
        : null;

    if (
      updatedCompliancePct !== null &&
      (Number.isNaN(updatedCompliancePct) || updatedCompliancePct < 0 || updatedCompliancePct > 100)
    ) {
      return NextResponse.json(
        { error: 'updatedCompliancePct debe estar entre 0 y 100.' },
        { status: 400 }
      );
    }

    const record = createMonitoringRecord({
      facilityId,
      domain,
      indicator: typeof body.indicator === 'string' ? body.indicator : '',
      actionInFollowUp,
      change: typeof body.change === 'string' ? body.change : '',
      correctiveMeasures: typeof body.correctiveMeasures === 'string' ? body.correctiveMeasures : '',
      nextReviewDate: typeof body.nextReviewDate === 'string' ? body.nextReviewDate : '',
      comments: typeof body.comments === 'string' ? body.comments : '',
      recordedAt: typeof body.recordedAt === 'string' ? body.recordedAt : undefined,
      updatedCompliancePct,
    });

    return NextResponse.json({ record }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Error al registrar la ronda de monitoreo.';
    console.error('[POST /api/monitoring] Error:', error);
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
