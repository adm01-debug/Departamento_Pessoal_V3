/** Leitura paginada no front, irmã de supabase/functions/_shared/paginar.ts.
 *
 * Uma consulta do PostgREST sem `.range()` volta no máximo o teto da
 * plataforma (1000 linhas, medido na etapa 237 — ver
 * docs/agentes/arquitetura.md, "Teto de linhas do PostgREST") e **não** dá
 * erro: só corta. Era o caso das telas que montam seletor de colaborador: o
 * colaborador 1001 não aparecia e ninguém via mensagem.
 *
 * Exige `order` estável junto com o `range` — sem desempate o Postgres repete
 * ou pula linhas na fronteira entre páginas.
 */

export const PAGINA = 1000;

/** Teto de sanidade: 200 páginas = 200.000 linhas. Sem isto, uma consulta que
 * voltasse cheia para sempre travaria a aba. */
export const MAX_PAGINAS = 200;

export interface RespostaPagina<T> {
  data: T[] | null;
  error: { message?: string } | null;
}

/** Lê todas as páginas. `consultar` recebe o intervalo `[inicio, fim]`. */
export async function lerTodasAsPaginas<T>(
  consultar: (inicio: number, fim: number) => PromiseLike<RespostaPagina<T>>,
  rotulo: string,
): Promise<T[]> {
  const linhas: T[] = [];
  for (let pagina = 0; ; pagina += 1) {
    if (pagina >= MAX_PAGINAS) {
      throw new Error(
        `Leitura de ${rotulo} excedeu ${MAX_PAGINAS * PAGINA} linhas. Reduza o conjunto com um filtro.`,
      );
    }
    const inicio = pagina * PAGINA;
    const { data, error } = await consultar(inicio, inicio + PAGINA - 1);
    if (error) throw new Error(`${rotulo}: ${error.message ?? 'erro'}`);
    const lote = data ?? [];
    linhas.push(...lote);
    if (lote.length < PAGINA) break;
  }
  return linhas;
}