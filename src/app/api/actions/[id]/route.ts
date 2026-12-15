import { NextRequest, NextResponse } from 'next/server';
import { updateAction } from '@/lib/db';
import { ActionStatus } from '@/lib/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const IMMUTABLE_PLAN_FIELDS = [
  'action',
  'problem',
  'resources',
  'responsibles',
  'startDate',
  'endDate',
  'cost',
  'costNumeric',
  'domain',
  'indicator',
] as const;

const VALID_STATUSES: ActionStatus[] = [
  'No iniciado',
  'En curso',
  'Retrasado',
  'Completado',
];

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = (await request.json()) as Record<string, unknown>;

    const attemptedImmutable = IMMUTABLE_PLAN_FIELDS.filter(
      (field) => body[field] !== undefined
    );
    if (attemptedImmutable.length > 0) {
      return NextResponse.json(
        {
          error:
            'Los planes de mejora aprobados son de solo lectura. Solo se permite actualizar el estado (status), porcentaje de avance (progressPct) y nota de seguimiento (followUpNote).',
          rejectedFields: attemptedImmutable,
        },
        { status: 403 }
      );
    }

    const patch: Parameters<typeof updateAction>[1] = {};
    if (body.status !== undefined) {
      const nextStatus = String(body.status) as ActionStatus;
      if (!VALID_STATUSES.includes(nextStatus)) {
        return NextResponse.json(
          { error: `Estado inválido. Valores permitidos: ${VALID_STATUSES.join(', ')}.` },
          { status: 400 }
        );
      }
      patch.status = nextStatus;
    }

    if (body.progressPct !== undefined) {
      const pct = Number(body.progressPct);
      if (Number.isNaN(pct) || pct < 0 || pct > 100) {
        return NextResponse.json(
          { error: 'progressPct debe estar entre 0 y 100.' },
          { status: 400 }
        );
      }
      patch.progressPct = pct;
    }

    if (body.followUpNote !== undefined) {
      patch.followUpNote = String(body.followUpNote);
    }

    if (body.actor !== undefined) {
      patch.actor = String(body.actor);
    }

    if (
      patch.status === undefined &&
      patch.progressPct === undefined &&
      patch.followUpNote === undefined
    ) {
      return NextResponse.json(
        { error: 'Debe proporcionar status, progressPct o followUpNote.' },
        { status: 400 }
      );
    }

    const updated = updateAction(decodeURIComponent(id), patch);
    if (!updated) {
      return NextResponse.json({ error: 'Acción no encontrada.' }, { status: 404 });
    }

    return NextResponse.json({ action: updated });
  } catch (error) {
    console.error('[PATCH /api/actions/[id]] Error:', error);
    return NextResponse.json(
      { error: 'Error al registrar el seguimiento de la acción.' },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  return NextResponse.json(
    {
      error:
        'Los planes de mejora aprobados son de solo lectura y no pueden eliminarse. Solo se permite registrar seguimiento de implementación.',
    },
    { status: 403 }
  );
}
