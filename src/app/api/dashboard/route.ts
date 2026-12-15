import { NextRequest, NextResponse } from 'next/server';
import { getDashboardData } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const country = searchParams.get('country') || undefined;
    const facilityType = searchParams.get('facilityType') || undefined;
    const rating = searchParams.get('rating') || undefined;

    const data = getDashboardData({ country, facilityType, rating });
    return NextResponse.json(data);
  } catch (error) {
    console.error('[GET /api/dashboard] Error:', error);
    return NextResponse.json(
      { error: 'Error al cargar los datos del dashboard consolidado.' },
      { status: 500 }
    );
  }
}
