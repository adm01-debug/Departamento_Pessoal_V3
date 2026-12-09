/**
 * Escape de valor antes de entrar em HTML, e de campo antes de entrar em CSV.
 *
 * Os dois nomes sao distintos de proposito: havia cinco copias de `esc`/`escapeHtml`
 * nas Edge Functions e, em `relatorio/`, um `esc` que escapava CSV — o mesmo nome
 * para dois significados. Trocar um pelo outro corrompe o PDF ou o relatorio.
 */

const HTML_ENTIDADES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/** Escapa `& < > " '` para uso seguro em HTML (corpo de e-mail, PDF, tabela). */
export function escapeHtml(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, (c) => HTML_ENTIDADES[c]);
}

/**
 * Prepara um campo para uma linha de CSV (RFC 4180): so cerca entre aspas
 * quando o valor tem virgula, aspas ou quebra de linha, e dobra as aspas.
 */
export function escapeCsvField(value: unknown): string {
  if (value === null || value === undefined) return '';
  const s = typeof value === 'object' ? JSON.stringify(value) : String(value);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
