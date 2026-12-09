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

/**
 * Dias corridos do período, inclusivo. `null` quando a faixa é incoerente
 * (`dataFim` antes de `dataInicio`) ou alguma data não resolve.
 *
 * Etapa 206 (ER-24): `dataFim < dataInicio` caía no mesmo 400 do teto de 31
 * dias, mas por acidente aritmético — a conta devolvia número negativo. A
 * incoerência passa a ser explícita e testável.
 */
export function diasDoPeriodo(dataInicio: string, dataFim: string): number | null {
  const ini = new Date(`${dataInicio}T00:00:00`).getTime();
  const fim = new Date(`${dataFim}T00:00:00`).getTime();
  if (!Number.isFinite(ini) || !Number.isFinite(fim) || fim < ini) return null;
  const dias = Math.round((fim - ini) / 86400000) + 1;
  return Number.isFinite(dias) ? dias : null;
}
