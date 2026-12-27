import { createErrorResponse } from './contract.ts';
import { TabelaLegalAusenteError } from './tabelasLegais.ts';

/**
 * Falta de tabela oficial não é falha do servidor: responde 422 com o motivo,
 * em vez do 500 genérico. Devolve nulo para qualquer outro erro.
 */
export function respostaTabelaAusente(erro: unknown, req?: Request): Response | null {
  if (!(erro instanceof TabelaLegalAusenteError)) return null;
  return createErrorResponse(erro.message, 422, erro.code, undefined, req);
}
