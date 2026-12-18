/**
 * Variação de proventos da folha contra as competências anteriores já
 * finalizadas (MTP/CLT: variação atípica é indício de erro de cálculo).
 *
 * Esta checagem existia só no banco, na função `verificar_divergencias_folha`,
 * cujo gatilho está desabilitado e não pode ser ligado: a função lê
 * `NEW.colaborador_id`, coluna que `folhas_pagamento` não tem. A regra de
 * negócio (30%) foi preservada e passou para o cliente, onde a tela de folha
 * já tem os dados.
 */

/** Acima disso a variação vira alerta na tela. */
export const LIMITE_VARIACAO_PROVENTOS = 0.3;

/** Quantas competências finalizadas entram na média de comparação. */
export const COMPETENCIAS_COMPARADAS = 3;

export interface VariacaoProventos {
  /** Média das competências anteriores; `null` quando não há histórico útil. */
  media: number | null;
  /** Variação percentual sobre a média, arredondada em 2 casas. */
  variacaoPercentual: number | null;
  /** `true` quando |variação| passa de LIMITE_VARIACAO_PROVENTOS. */
  excedeLimite: boolean;
}

/**
 * @param atual total de proventos da competência aberta na tela
 * @param anteriores totais das competências finalizadas, da mais recente para a mais antiga
 */
export function avaliarVariacaoProventos(atual: number, anteriores: readonly number[]): VariacaoProventos {
  const base = anteriores.filter((v) => Number.isFinite(v) && v > 0).slice(0, COMPETENCIAS_COMPARADAS);

  if (base.length === 0 || !Number.isFinite(atual) || atual <= 0) {
    return { media: null, variacaoPercentual: null, excedeLimite: false };
  }

  const media = base.reduce((a, b) => a + b, 0) / base.length;
  const variacao = (atual - media) / media;

  return {
    media: Math.round(media * 100) / 100,
    variacaoPercentual: Math.round(variacao * 100 * 100) / 100,
    excedeLimite: Math.abs(variacao) > LIMITE_VARIACAO_PROVENTOS,
  };
}
