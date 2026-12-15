import { NextRequest, NextResponse } from 'next/server';
import { getFacilityById } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const facility = getFacilityById(decodeURIComponent(id));
    if (!facility) {
      return NextResponse.json(
        { error: 'Establecimiento no encontrado.' },
        { status: 404 }
      );
    }
    return NextResponse.json(facility);
  } catch (error) {
    console.error('[GET /api/facilities/[id]] Error:', error);
    return NextResponse.json(
      { error: 'Error al obtener el detalle del establecimiento.' },
      { status: 500 }
    );
  }
}
