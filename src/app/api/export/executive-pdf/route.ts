import { NextRequest, NextResponse } from 'next/server';
import { generateExecutivePdfBuffer } from '@/lib/executive-pdf';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const country = searchParams.get('country') || undefined;

    const pdfBuffer = generateExecutivePdfBuffer({ country });
    const suffix = country && country !== 'ALL' ? `-${country.replace(/[^a-zA-Z0-9_-]/g, '')}` : '';
    const filename = `OPS-WASH-FIT-Reporte-Ejecutivo${suffix}.pdf`;

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.error('[GET /api/export/executive-pdf] Error:', error);
    return NextResponse.json(
      { error: 'Error al generar el Reporte Ejecutivo en PDF.' },
      { status: 500 }
    );
  }
}
