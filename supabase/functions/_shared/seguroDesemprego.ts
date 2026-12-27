// Parcela do seguro-desemprego (Lei nº 7.998/1990, art. 5º; Resolução CODEFAT
// nº 957/2022). Valor informativo da rescisão: quem paga é o governo. Tela e
// Edge usam esta função.
import { roundCents } from './money.ts';
import {
  consultar,
  type Referencia,
  salarioMinimo,
  SEGURO_DESEMPREGO,
  TabelaLegalAusenteError,
} from './tabelasLegais.ts';

/**
 * `null` quando a tabela da data ainda não foi publicada: a rescisão segue e o
 * seguro aparece como "a confirmar", em vez de sair com a tabela antiga.
 */
export function parcelaSeguroDesemprego(salarioMedio: number, data: Referencia): number | null {
  try {
    const t = consultar(SEGURO_DESEMPREGO, 'seguro-desemprego', data).valor;
    let valor: number;
    if (salarioMedio <= t.faixa1Limite) valor = salarioMedio * t.faixa1Mult;
    else if (salarioMedio <= t.faixa2Limite) valor = t.faixa2Base + (salarioMedio - t.faixa1Limite) * t.faixa2Mult;
    else valor = t.teto;
    return Math.max(salarioMinimo(data), roundCents(Math.min(valor, t.teto)));
  } catch (e) {
    if (e instanceof TabelaLegalAusenteError) return null;
    throw e;
  }
}

export const OBSERVACAO_SEGURO =
  'Estimativa para 1ª solicitação (≥12 meses de vínculo nos últimos 36). ' +
  'Solicitações seguintes têm requisitos de vínculo menores — confirme no gov.br.';
export const SEGURO_SEM_TABELA = 'Valor a confirmar: a tabela oficial desta data ainda não foi publicada. ';
