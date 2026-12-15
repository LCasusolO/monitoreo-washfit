import { NextRequest, NextResponse } from 'next/server';
import { listActivityLog } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const facilityId = searchParams.get('facilityId') || undefined;
    const eventType = searchParams.get('eventType') || undefined;
    const limitParam = searchParams.get('limit');
    const limit = limitParam ? Number(limitParam) : 50;

    const data = listActivityLog({ facilityId, eventType, limit });
    return NextResponse.json(data);
  } catch (error) {
    console.error('[GET /api/activity] Error:', error);
    return NextResponse.json(
      { error: 'Error al consultar la bitácora de actividad.' },
      { status: 500 }
    );
  }
}
