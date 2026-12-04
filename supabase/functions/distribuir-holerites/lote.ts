/**
 * Etapa 192 do QA (ER-11).
 *
 * A distribuição lia a folha inteira de uma vez (sem paginação) e disparava
 * TODAS as entregas pendentes num único `Promise.all`. Numa folha grande isso
 * abre centenas de conexões simultâneas para Resend/Evolution, estoura o rate
 * limit do provedor e o tempo da função — os que falham ficam `falhou` por
 * rate limit. Mesmo desenho de `processar-agendamentos` (CONCURRENCY = 5).
 */

/** Quantas entregas ficam em voo ao mesmo tempo. */
export const CONCURRENCY = 5;

/** Tamanho da página na leitura de `holerites`. */
export const TAMANHO_PAGINA = 1000;

/**
 * Executa `fn` sobre `itens` em fatias de `concorrencia`, preservando a ordem
 * dos resultados e nunca com mais de `concorrencia` chamadas em voo.
 */
export async function emLotes<T, R>(
  itens: readonly T[],
  fn: (item: T, indice: number) => Promise<R>,
  concorrencia: number = CONCURRENCY,
): Promise<R[]> {
  if (!Number.isInteger(concorrencia) || concorrencia < 1) {
    throw new RangeError(`concorrência inválida: ${concorrencia}`);
  }
  const saida: R[] = new Array(itens.length);
  for (let i = 0; i < itens.length; i += concorrencia) {
    const fatia = itens.slice(i, i + concorrencia);
    const resultados = await Promise.all(
      fatia.map((item, j) => fn(item, i + j)),
    );
    resultados.forEach((r, j) => { saida[i + j] = r; });
  }
  return saida;
}

/**
 * Lê todas as linhas de uma consulta paginando por `range`.
 * `pagina` recebe o intervalo inclusivo e devolve as linhas daquela página.
 */
export async function lerTodasAsPaginas<T>(
  pagina: (de: number, ate: number) => Promise<T[]>,
  tamanho: number = TAMANHO_PAGINA,
  limiteDeSeguranca = 200,
): Promise<T[]> {
  const todas: T[] = [];
  let deslocamento = 0;
  for (let volta = 0; volta < limiteDeSeguranca; volta++) {
    const lote = await pagina(deslocamento, deslocamento + tamanho - 1);
    todas.push(...lote);
    if (lote.length < tamanho) return todas;
    deslocamento += tamanho;
  }
  throw new Error(`leitura paginada excedeu ${limiteDeSeguranca} páginas`);
}
