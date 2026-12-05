/**
 * O cliente Supabase NÃO lança exceção: devolve `{ data, error }`. Um `queryFn`
 * que só olha `data` termina com sucesso quando a consulta falhou (RLS, 400,
 * timeout) e o `|| 0` da tela transforma a falha em zero — o RH lê "0
 * colaboradores" como fato. Estas funções convertem `error` em exceção para
 * que o `queryFn` rejeite e a tela caia no ramo de erro (etapa 072 do QA).
 */

export type RespostaSupabase<T> = { data: T | null; error: SupabaseErro | null };
export type RespostaSupabaseContagem = { count: number | null; error: SupabaseErro | null };

export interface SupabaseErro {
  message: string;
  code?: string;
  details?: string | null;
  hint?: string | null;
}

/** Preserva `code`/`message` do PostgREST para o log e a mensagem da tela. */
export class ErroConsultaSupabase extends Error {
  readonly code?: string;
  readonly details?: string | null;
  readonly hint?: string | null;

  constructor(erro: SupabaseErro, contexto?: string) {
    super(contexto ? `${contexto}: ${erro.message}` : erro.message);
    this.name = 'ErroConsultaSupabase';
    this.code = erro.code;
    this.details = erro.details ?? null;
    this.hint = erro.hint ?? null;
  }
}

/** Devolve `data` ou lança — inclui o caso de resposta sem erro e sem dado. */
export function unwrap<T>(resposta: RespostaSupabase<T>, contexto?: string): T {
  if (resposta.error) throw new ErroConsultaSupabase(resposta.error, contexto);
  if (resposta.data === null || resposta.data === undefined) {
    throw new ErroConsultaSupabase({ message: 'resposta sem dados' }, contexto);
  }
  return resposta.data;
}

/** Idem para `data: null` legítimo (ex.: `maybeSingle` sem registro). */
export function unwrapNullable<T>(resposta: RespostaSupabase<T>, contexto?: string): T | null {
  if (resposta.error) throw new ErroConsultaSupabase(resposta.error, contexto);
  return resposta.data ?? null;
}

/**
 * Consultas `head: true` trazem `count`, não `data`. O erro vem no mesmo
 * objeto; sem checá-lo, `count ?? 0` relata zero para uma consulta que falhou.
 */
export function unwrapCount(resposta: RespostaSupabaseContagem, contexto?: string): number {
  if (resposta.error) throw new ErroConsultaSupabase(resposta.error, contexto);
  if (typeof resposta.count !== 'number') {
    throw new ErroConsultaSupabase({ message: 'resposta sem contagem' }, contexto);
  }
  return resposta.count;
}
