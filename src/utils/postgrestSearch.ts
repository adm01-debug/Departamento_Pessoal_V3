/**
 * Sanitiza um termo digitado pelo usuário antes de interpolá-lo num filtro `.or()`
 * do PostgREST. Os caracteres `% _ . , ( )` têm significado na gramática do filtro
 * (curinga de LIKE e separadores da cláusula), então um termo livre poderia
 * ampliar a consulta e trazer dado fora do escopo do usuário.
 */
const CARACTERES_ESPECIAIS_OR = /[%_.,()]/g;

/** Comprimento máximo de um termo de busca — evita cláusula `.or()` acima do limite do bridge. */
export const LIMITE_TERMO_BUSCA = 230;

export function sanitizeOrTerm(termo: string, maxLen = LIMITE_TERMO_BUSCA): string {
  return termo.replace(CARACTERES_ESPECIAIS_OR, '').trim().slice(0, maxLen);
}

/**
 * Monta a expressão `.or()` de busca textual: `<coluna>.ilike.%termo%` para cada
 * coluna. Devolve string vazia quando o termo não sobra nada após a sanitização,
 * para o chamador não enviar um filtro que traria a base inteira.
 */
export function orIlike(colunas: readonly string[], termo: string, maxLen = LIMITE_TERMO_BUSCA): string {
  const limpo = sanitizeOrTerm(termo, maxLen);
  if (!limpo) return '';
  return colunas.map((coluna) => `${coluna}.ilike.%${limpo}%`).join(',');
}
