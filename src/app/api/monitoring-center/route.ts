import { NextRequest, NextResponse } from 'next/server';
import { getMonitoringCenterData } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const country = searchParams.get('country') || undefined;
    const monitoringStatus = searchParams.get('monitoringStatus') || undefined;
    const search = searchParams.get('search') || undefined;

    const data = getMonitoringCenterData({ country, monitoringStatus, search });
    return NextResponse.json(data);
  } catch (error) {
    console.error('[GET /api/monitoring-center] Error:', error);
    return NextResponse.json(
      { error: 'Error al cargar el Centro de Monitoreo Geoespacial.' },
      { status: 500 }
    );
  }
}
