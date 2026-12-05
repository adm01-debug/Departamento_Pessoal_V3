/**
 * QA 142 — violação de unicidade tratada como duplicata, não como erro.
 *
 * A proteção contra guia duplicada nas edges `fgts-digital` e `dctfweb` era
 * só SELECT seguido de INSERT (TOCTOU): dois pedidos concorrentes passavam
 * pelos dois SELECTs e o segundo INSERT estourava. Com o índice único da
 * migration 20261204102000 a corrida é decidida pelo banco; aqui só traduzimos
 * o resultado para a resposta idempotente.
 */

/** Código do Postgres para violação de constraint UNIQUE. */
export const UNIQUE_VIOLATION = '23505';

/** `true` quando o erro do PostgREST é violação de índice único (`23505`). */
export function ehViolacaoDeUnicidade(erro: unknown): boolean {
  if (!erro || typeof erro !== 'object') return false;
  const codigo = (erro as { code?: unknown }).code;
  return typeof codigo === 'string' && codigo === UNIQUE_VIOLATION;
}
