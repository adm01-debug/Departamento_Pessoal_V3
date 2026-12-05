/**
 * @fileoverview Escrita obrigatória para Edge Functions (Etapa 189 / ER-13).
 *
 * O supabase-js não lança em erro de escrita: devolve `{ data, error }`. Sem
 * destructurar e checar `error`, toda falha (RLS, coluna, permissão) vira
 * sucesso silencioso — foi o que acontecia nas cinco auditorias "bloqueantes"
 * que movimentam dinheiro (remessa CNAB, guia FGTS, DCTFWeb, adiantamento,
 * consignado).
 *
 * Não envolve o client inteiro de propósito: um wrapper global obrigaria a
 * tocar as ~69 funções. Este helper é opt-in, com diff de uma linha por ponto.
 */

export interface WriteResult<T> {
  data: T;
  error: { message: string; code?: string } | null;
}

/**
 * Executa uma escrita e lança se o banco recusar. Use onde a gravação é
 * pré-requisito para responder sucesso (auditoria bloqueante).
 */
export async function mustWrite<T>(label: string, p: PromiseLike<WriteResult<T>>): Promise<T> {
  const { data, error } = await p;
  if (error) {
    const code = error.code ? ` (${error.code})` : '';
    throw new Error(`${label}: ${error.message}${code}`);
  }
  return data;
}

/**
 * Executa uma escrita best-effort: nunca lança, mas também não engole —
 * registra no console e devolve o erro para quem quiser decidir.
 */
export async function tryWrite<T>(
  label: string,
  p: PromiseLike<WriteResult<T>>,
): Promise<{ ok: boolean; data: T | null; error: string | null }> {
  try {
    const { data, error } = await p;
    if (error) {
      const message = `${label}: ${error.message}${error.code ? ` (${error.code})` : ''}`;
      console.error(`[db-write] ${message}`);
      return { ok: false, data: null, error: message };
    }
    return { ok: true, data, error: null };
  } catch (e) {
    const message = `${label}: ${e instanceof Error ? e.message : String(e)}`;
    console.error(`[db-write] ${message}`);
    return { ok: false, data: null, error: message };
  }
}
