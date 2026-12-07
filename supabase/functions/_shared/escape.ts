// Utilitarios de escape compartilhados das Edge Functions.
// Os nomes sao explicitos de proposito: antes, `esc` significava HTML num
// arquivo e CSV em outro, e trocar um pelo outro corrompia o PDF ou o relatorio.

/**
 * Escapa `&`, `<`, `>`, `"` e `'` para uso seguro em HTML/PDF/e-mail.
 * `null` e `undefined` viram string vazia.
 */
export function escapeHtml(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value).replace(/[&<>"']/g, (c) => HTML_ENTITIES[c]);
}

/**
 * Escapa um campo de CSV (RFC 4180): so adiciona aspas quando o valor tem
 * virgula, aspas ou quebra de linha. Nao tem relacao com HTML.
 */
export function escapeCsvField(value: unknown): string {
  if (value === null || value === undefined) return '';
  const s = typeof value === 'object' ? JSON.stringify(value) : String(value);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const HTML_ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};
