import { NextRequest, NextResponse } from 'next/server';
import { reevaluateIndicator } from '@/lib/db';
import { IndicatorResult } from '@/lib/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = (await request.json()) as Record<string, unknown>;
    const indicatorId = String(body.indicatorId || '').trim();
    const result = String(body.result || '').trim() as IndicatorResult;

    if (!indicatorId || !result) {
      return NextResponse.json(
        { error: 'Los campos indicatorId y result son obligatorios.' },
        { status: 400 }
      );
    }

    const updated = reevaluateIndicator(decodeURIComponent(id), {
      indicatorId,
      result,
      findings: typeof body.findings === 'string' ? body.findings : undefined,
      actor: typeof body.actor === 'string' ? body.actor : undefined,
    });

    if (!updated) {
      return NextResponse.json(
        { error: 'Establecimiento o indicador no encontrado.' },
        { status: 404 }
      );
    }

    return NextResponse.json(updated);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Error al re-evaluar el indicador.';
    console.error('[PATCH /api/facilities/[id]/indicators] Error:', error);
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
