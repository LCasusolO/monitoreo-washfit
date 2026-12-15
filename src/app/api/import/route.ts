import { NextRequest, NextResponse } from 'next/server';
import { facilityExists, getDb, upsertFacility } from '@/lib/db';
import { parseWashfitPdfBuffer } from '@/lib/pdf-parser';
import { ImportResponse } from '@/lib/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const formData = await request.formData();
    const file = formData.get('file');
    const modeParam = (searchParams.get('mode') || String(formData.get('mode') || 'preview')).toLowerCase();
    const mode: 'preview' | 'commit' = modeParam === 'commit' ? 'commit' : 'preview';

    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { error: 'Debe adjuntar un archivo PDF en el campo "file".' },
        { status: 400 }
      );
    }

    if (!file.name.toLowerCase().endsWith('.pdf')) {
      return NextResponse.json(
        { error: 'Solo se permiten archivos PDF (.pdf) generados por WASH FIT.' },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const parsedFacility = await parseWashfitPdfBuffer(buffer, file.name);
    const alreadyExists = facilityExists(parsedFacility.id);

    if (mode === 'commit') {
      const db = getDb();
      upsertFacility(db, parsedFacility, { logImport: true });
      const response: ImportResponse = {
        mode: 'commit',
        success: true,
        facility: parsedFacility,
        alreadyExists,
        message: alreadyExists
          ? `Establecimiento "${parsedFacility.name}" actualizado correctamente en la plataforma.`
          : `Establecimiento "${parsedFacility.name}" incorporado correctamente a la plataforma.`,
      };
      return NextResponse.json(response, { status: 201 });
    }

    const response: ImportResponse = {
      mode: 'preview',
      success: true,
      facility: parsedFacility,
      alreadyExists,
      message: alreadyExists
        ? 'Vista previa generada. Este establecimiento ya existe y será actualizado al confirmar.'
        : 'Vista previa generada correctamente. Revise los datos detectados antes de confirmar.',
    };
    return NextResponse.json(response);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Error al procesar el archivo PDF WASH FIT.';
    console.error('[POST /api/import] Error:', error);
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
