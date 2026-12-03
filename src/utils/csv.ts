/**
 * Neutralização de CSV para exportações do navegador.
 *
 * Uma célula iniciada por `= + - @` (ou tab/CR antes deles) é interpretada como
 * fórmula por Excel/LibreOffice/Sheets. Como o texto exportado carrega dados
 * digitados pelo usuário (nome, observação etc.), isso é injeção de fórmula.
 * Prefixar com `'` força o leitor a tratar a célula como texto.
 */

const FORMULA_START = /^[\t\r ]*[=+\-@]/;

export function csvSafeValue(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  const value = String(raw);
  return FORMULA_START.test(value) ? `'${value}` : value;
}

export function csvEscapeCell(raw: unknown, delimiter = ','): string {
  const value = csvSafeValue(raw);
  const precisaAspas = value.includes('"') || value.includes(delimiter) || /[\r\n]/.test(value);
  if (!precisaAspas) return value;
  return `"${value.replace(/"/g, '""')}"`;
}

export function toCsv(
  rows: Record<string, unknown>[],
  columns: string[],
  { delimiter = ',' }: { delimiter?: string } = {}
): string {
  const linha = (valores: unknown[]) => valores.map((valor) => csvEscapeCell(valor, delimiter)).join(delimiter);
  return [linha(columns), ...rows.map((row) => linha(columns.map((coluna) => row[coluna])))].join('\n');
}
