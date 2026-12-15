import * as XLSX from 'xlsx';

export type ExportType = 'facilities' | 'actions' | 'monitoring';
export type ExportFormat = 'csv' | 'xlsx';

function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCsvBuffer(rows: Array<Record<string, unknown>>): Buffer {
  if (rows.length === 0) {
    return Buffer.from('\uFEFFSin registros\r\n', 'utf-8');
  }
  const headers = Object.keys(rows[0]);
  const lines: string[] = [headers.map(escapeCsvCell).join(',')];
  for (const row of rows) {
    lines.push(headers.map((h) => escapeCsvCell(row[h])).join(','));
  }
  // UTF-8 BOM so Microsoft Excel opens Spanish accents cleanly
  return Buffer.from('\uFEFF' + lines.join('\r\n'), 'utf-8');
}

export function buildXlsxBuffer(
  rows: Array<Record<string, unknown>>,
  sheetName: string
): Buffer {
  const safeRows = rows.length > 0 ? rows : [{ Mensaje: 'Sin registros disponibles' }];
  const worksheet = XLSX.utils.json_to_sheet(safeRows);

  // Set reasonable column widths
  const headers = Object.keys(safeRows[0]);
  worksheet['!cols'] = headers.map((h) => {
    const maxLen = Math.max(
      h.length,
      ...safeRows.slice(0, 100).map((r) => String(r[h] ?? '').length)
    );
    return { wch: Math.min(Math.max(maxLen + 3, 12), 48) };
  });

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31));
  const arrayBuffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
  return Buffer.from(arrayBuffer);
}
