/** Leitura paginada de tabelas grandes para arquivo legal (AFD/AEJ).
 *
 * Uma consulta sem `.range()` volta no máximo `db_max_rows` linhas (1000 medi-
 * das na instância — ver docs/agentes/arquitetura.md, "Teto de linhas do
 * PostgREST") e **não** dá erro: só corta. Num arquivo entregue à fiscalização
 * isso vira documento incompleto sem ninguém perceber. Aqui a leitura vai até
 * o fim e a contagem é conferida contra o total real da tabela: se divergir,
 * é erro, e a função não gera o arquivo. */

const PAGINA = 1000;

export interface ResultadoPagina<T> {
  data: T[] | null;
  error: { message?: string; code?: string } | null;
  count?: number | null;
}

export class LeituraIncompletaError extends Error {
  constructor(rotulo: string, lidas: number, esperado: number) {
    super(
      `${rotulo} incompleto: ${lidas} de ${esperado} linhas. Arquivo legal não foi gerado ` +
      `para não sair pela metade — rode de novo; se persistir, verifique timeout ou RLS.`,
    );
    this.name = "LeituraIncompletaError";
  }
}

/** Lê TODAS as linhas, página por página, e confere contra o count exato.
 * A consulta precisa de ORDER BY estável junto com o range — sem desempate, o
 * Postgres repete ou pula linhas na fronteira entre páginas. */
export async function lerTodasAsPaginas<T>(
  consultar: (inicio: number, fim: number) => PromiseLike<ResultadoPagina<T>>,
  rotulo: string,
): Promise<T[]> {
  const linhas: T[] = [];
  let esperado: number | null = null;
  for (let inicio = 0; ; inicio += PAGINA) {
    const { data, error, count } = await consultar(inicio, inicio + PAGINA - 1);
    if (error) throw new Error(`${rotulo}: ${error.code ?? error.message ?? "erro"}`);
    if (inicio === 0 && typeof count === "number") esperado = count;
    linhas.push(...(data ?? []));
    // Página curta = fim. Se voltou PAGINA cheia, continua.
    if (!data || data.length < PAGINA) break;
  }
  if (esperado !== null && linhas.length !== esperado) {
    throw new LeituraIncompletaError(rotulo, linhas.length, esperado);
  }
  return linhas;
}

/** Versão que recebe o `count` de uma consulta `head: true` separada — para
 * quando a consulta paginada não pede contagem própria (mais barata). */
export function conferirContagem(rotulo: string, lidas: number, esperado: number | null): void {
  if (esperado !== null && lidas !== esperado) {
    throw new LeituraIncompletaError(rotulo, lidas, esperado);
  }
}
