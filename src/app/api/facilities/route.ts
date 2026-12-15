import { NextRequest, NextResponse } from 'next/server';
import { listFacilities } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const country = searchParams.get('country') || undefined;
    const facilityType = searchParams.get('facilityType') || undefined;
    const rating = searchParams.get('rating') || undefined;
    const search = searchParams.get('search') || undefined;

    const facilities = listFacilities({ country, facilityType, rating, search });
    return NextResponse.json({
      facilities,
      total: facilities.length,
    });
  } catch (error) {
    console.error('[GET /api/facilities] Error:', error);
    return NextResponse.json(
      { error: 'Error al obtener la lista de establecimientos.' },
      { status: 500 }
    );
  }
}
