// Parcela do seguro-desemprego (Lei nº 7.998/1990, art. 5º; Resolução CODEFAT
// nº 957/2022). Valor informativo da rescisão: quem paga é o governo. Tela e
// Edge usam esta função.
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
    const { valor: t, provisoria } = consultar(SEGURO_DESEMPREGO, 'seguro-desemprego', data);
    if (provisoria) return null;
    // Contas em milésimos de centavo: em float, 2.166,655 virava 2.166,65.
    const cents = (v: number) => Math.round(v * 100);
    const media = cents(salarioMedio);
    let milesimos: number;
    if (media <= cents(t.faixa1Limite)) milesimos = media * (t.faixa1Mult * 1000);
    else if (media <= cents(t.faixa2Limite)) {
      milesimos = cents(t.faixa2Base) * 1000 + (media - cents(t.faixa1Limite)) * (t.faixa2Mult * 1000);
    } else milesimos = cents(t.teto) * 1000;
    const parcela = Math.min(Math.floor((milesimos + 500) / 1000), cents(t.teto)) / 100;
    return Math.max(salarioMinimo(data), parcela);
  } catch (e) {
    if (e instanceof TabelaLegalAusenteError) return null;
    throw e;
  }
}

export const OBSERVACAO_SEGURO =
  'Estimativa para 1ª solicitação (≥12 meses de vínculo nos últimos 36). ' +
  'Solicitações seguintes têm requisitos de vínculo menores — confirme no gov.br.';
export const SEGURO_SEM_TABELA = 'Valor a confirmar: a tabela oficial desta data ainda não foi publicada. ';
