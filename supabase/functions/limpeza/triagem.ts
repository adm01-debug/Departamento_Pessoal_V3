// Etapa 195 do QA (ER-15): a rotina de limpeza lia só `data` nos cinco DELETE.
// Delete recusado devolve `error` com `data` nulo, que o código traduzia como
// "nada havia para limpar" — a rotina podia falhar há meses relatando sucesso.
// A limpeza precisa tentar TODAS as tabelas mesmo quando uma falha, então o
// erro é acumulado (não lançado) e o resumo decide o HTTP.

export const SUFIXO_ERRO = '_erro';

/**
 * Marca a falha da tabela no acumulador e registra a causa.
 * Devolve `true` para permitir uso direto em `if`.
 */
export function registrarFalhaDeTabela(
  acc: Record<string, number>,
  tabela: string,
  error: { message?: string } | null,
  reportar: (error: unknown, fn: string) => void,
): boolean {
  acc[`${tabela}${SUFIXO_ERRO}`] = 1;
  console.error(`[limpeza] delete em ${tabela} falhou:`, error?.message ?? 'sem mensagem');
  try {
    reportar(error, `limpeza:${tabela}`);
  } catch {
    /* relatório nunca derruba a limpeza */
  }
  return true;
}

/** `true` quando qualquer tabela registrou erro: o HTTP vira 500. */
export function houveFalhaNaLimpeza(results: Record<string, number>): boolean {
  return Object.keys(results).some(
    (k) => k.endsWith(SUFIXO_ERRO) && results[k] === 1,
  );
}
