/**
 * @fileoverview Etapa 072 (docs/qa/04-PLANO.md) — falha de consulta Supabase
 * precisa falhar de verdade.
 *
 * O client do Supabase não lança em erro: devolve `{ data: null, error }`. Todo
 * `queryFn` que só desestrutura `data` transforma falha em `undefined`/`[]`, e
 * a tela mostra "0", "nenhum registro" ou zeros em KPI — o usuário lê como
 * "não existe nada" quando na verdade não foi possível ler.
 *
 * `unwrap`/`unwrapCount` lançam o `error` dentro do `queryFn`, então o
 * react-query fica em `isError` e a tela consegue mostrar o estado de erro
 * (`EstadoErroConsulta`) em vez de zero.
 */

import type { PostgrestError } from '@supabase/supabase-js';

interface RespostaConsulta<T> {
  data: T;
  error: PostgrestError | null;
}

interface RespostaContagem {
  count: number | null;
  error: PostgrestError | null;
}

/** Devolve `data` ou lança o `error` da consulta (preserva `code`/`message`/`details`/`hint`). */
export function unwrap<T>(resposta: RespostaConsulta<T>): T {
  if (resposta.error) throw resposta.error;
  return resposta.data;
}

/** Mesma regra de `unwrap`, para consultas `head: true` (`count: 'exact'`). */
export function unwrapCount(resposta: RespostaContagem): number {
  if (resposta.error) throw resposta.error;
  return resposta.count ?? 0;
}

/** Mensagem para exibir no estado de erro, sem vazar detalhe técnico vazio. */
export function mensagemErroConsulta(erro: unknown, padrao = 'Não foi possível carregar os dados.'): string {
  if (erro instanceof Error && erro.message.trim()) return erro.message.trim();
  if (typeof erro === 'object' && erro !== null && 'message' in erro) {
    const message = (erro as { message?: unknown }).message;
    if (typeof message === 'string' && message.trim()) return message.trim();
  }
  return padrao;
}
