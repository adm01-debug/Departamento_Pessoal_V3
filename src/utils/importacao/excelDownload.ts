import type ExcelJS from 'exceljs';

/**
 * O ExcelJS pesa ~930 KB. Carregar por import dinâmico impede que ele entre no
 * chunk da página (import estático vazava para 30+ telas via useExcelExport e
 * ainda duplicava o chunk porque este módulo também era importado sob demanda).
 */
function loadExcelJS(): Promise<typeof ExcelJS> {
  return import('exceljs').then((m) => m.default);
}

export const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/**
 * Trigger a browser download of an ExcelJS workbook. Requires DOM (window + document).
 * Centralized here so every exporter (template, useExcelExport, desligamentos, …)
 * shares the exact same blob/mime/anchor logic.
 */
export async function downloadWorkbook(wb: ExcelJS.Workbook, filename: string): Promise<void> {
  const buf = await wb.xlsx.writeBuffer();
  const blob = new Blob([buf], { type: XLSX_MIME });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Build a simple workbook from tabular data (headers + rows). Column widths auto-fit
 * to the widest cell content. Matches the layout of the import template so exports
 * and templates stay visually consistent. Async because ExcelJS is loaded on demand.
 */
export async function buildTabularWorkbook(
  sheetName: string,
  headers: string[],
  rows: unknown[][]
): Promise<ExcelJS.Workbook> {
  const ExcelJS = await loadExcelJS();
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet((sheetName || 'Sheet1').substring(0, 31));
  // Item outros-0431: o `headers.indexOf(h)` rodava por linha por coluna
  // (O(n*m*h)). O indice da coluna e o proprio indice do map.
  ws.columns = headers.map((h, coluna) => ({
    header: h,
    key: h,
    width: Math.max(h.length, ...rows.map((r) => String(r[coluna] ?? '').length)) + 2,
  }));
  // ws.columns already added the header row
  for (const r of rows) ws.addRow(r);
  return wb;
}
