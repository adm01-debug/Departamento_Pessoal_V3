/**
 * QA-238 — leitura paginada para arquivo legal.
 *
 * O PostgREST corta a resposta em `max_rows` (medido: 1000, ver
 * docs/agentes/arquitetura.md) sem avisar e sem erro. AFD e AEJ liam a lista de
 * colaboradores numa chamada só: acima do teto, parte do quadro sumia do arquivo
 * e o rodapé declarava o total como se estivesse completo — documento legal
 * errado em silêncio.
 *
 * A consulta DEVE ser ordenada por coluna estável (`id`) junto com o `.range()`,
 * senão o Postgres pode repetir ou pular linhas entre páginas. Quem chama monta
 * a consulta já ordenada e só aplica o range recebido aqui.
 */

/** Teto de uma página do PostgREST. Paginar abaixo disso garante resposta cheia. */
export const PAGINA_LEITURA = 1000;

type Resposta<T> = PromiseLike<{ data: T[] | null; error: { message?: string; code?: string } | null }>;

/**
 * Percorre todas as páginas e devolve as linhas concatenadas.
 *
 * @param consultar recebe (inicio, fim) inclusivos e devolve a consulta paginada
 * @param rotulo nome legível para a mensagem de erro
 */
export async function paginar<T>(consultar: (inicio: number, fim: number) => Resposta<T>, rotulo: string): Promise<T[]> {
  const linhas: T[] = [];
  for (let inicio = 0; ; inicio += PAGINA_LEITURA) {
    const { data, error } = await consultar(inicio, inicio + PAGINA_LEITURA - 1);
    if (error) throw new Error(`${rotulo}: ${error.message ?? error.code ?? 'erro na leitura'}`);
    linhas.push(...(data ?? []));
    if (!data || data.length < PAGINA_LEITURA) break;
  }
  return linhas;
}