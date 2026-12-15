import { NextRequest, NextResponse } from 'next/server';
import { listActions } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const country = searchParams.get('country') || undefined;
    const facilityId = searchParams.get('facilityId') || undefined;
    const domain = searchParams.get('domain') || undefined;
    const status = searchParams.get('status') || undefined;
    const search = searchParams.get('search') || undefined;

    const data = listActions({ country, facilityId, domain, status, search });
    return NextResponse.json(data);
  } catch (error) {
    console.error('[GET /api/actions] Error:', error);
    return NextResponse.json(
      { error: 'Error al listar las acciones del plan de mejora.' },
      { status: 500 }
    );
  }
}

export async function POST() {
  return NextResponse.json(
    {
      error:
        'Los planes de mejora aprobados son de solo lectura. No se permite crear nuevas acciones manualmente; únicamente se registra el seguimiento de implementación.',
    },
    { status: 403 }
  );
}
