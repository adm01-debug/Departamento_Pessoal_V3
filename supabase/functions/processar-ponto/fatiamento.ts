/**
 * QA-239 (ER-06): cálculo da fatia do lote de ponto.
 *
 * O laço de `index.ts` processa dia × colaborador e precisa parar em uma
 * fronteira segura para devolver `{ dataRef, cursor }`. Manter isso aqui, puro,
 * permite testar a retomada sem banco.
 */

export type FilaDia = ReadonlyArray<{ id: string }>;

/** Colaboradores ainda pendentes no dia, considerando o cursor salvo. */
export function filaDoDia(colabs: FilaDia, ehDiaDeRetomada: boolean, cursor: string | null): FilaDia {
  if (!ehDiaDeRetomada || !cursor) return colabs;
  return colabs.filter((c) => c.id > cursor);
}

/** Índice (no período) do dia onde a fatia anterior parou; 0 quando inválido. */
export function diaInicial(dataInicio: string, dataRetomada: string | null, totalDias: number): number {
  if (!dataRetomada) return 0;
  const ini = new Date(`${dataInicio}T00:00:00`).getTime();
  const idx = Math.round((new Date(`${dataRetomada}T00:00:00`).getTime() - ini) / 86400000);
  return Number.isFinite(idx) && idx >= 0 && idx < totalDias ? idx : 0;
}

/**
 * Quantos pares cabem nesta invocação, limitado a `tamanhoFatia`. `precisaParar`
 * responde se o próximo bloco de colaboradores ainda cabe.
 */
export function cabeProximoBloco(paresFeitos: number, tamanhoBloco: number, tamanhoFatia: number): boolean {
  return paresFeitos + tamanhoBloco <= tamanhoFatia;
}