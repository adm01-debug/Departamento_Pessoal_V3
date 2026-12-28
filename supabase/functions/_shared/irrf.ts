// IRRF na fonte. Faixas, deduções e redução vêm da fonte única por vigência
// (./tabelasLegais.ts); a tela usa esta mesma função (src/calculators/impostos.ts).
import { calcularINSS } from './inss.ts';
import { type FaixaComDeducao, type Referencia, tabelaIrrf, tabelaPlr } from './tabelasLegais.ts';

const centavos = (v: number) => BigInt(Math.round(v * 100));
/** Unidade das contas: centavo de real × 1.000.000 (a alíquota da redução tem 6 casas). */
const ESCALA = 1_000_000n;
const emReais = (v: bigint) => (v > 0n ? Number(v / ESCALA) / 100 : 0);

/** Base × alíquota − parcela a deduzir, como a Receita publica. */
function pelaTabela(base: number, faixas: FaixaComDeducao[]): bigint {
  const baseCents = centavos(base);
  const faixa = faixas.find((f) => f.limite === Infinity || baseCents <= centavos(f.limite))!;
  return baseCents * BigInt(Math.round(faixa.aliquota * 1_000_000)) - centavos(faixa.deducao) * ESCALA;
}

/**
 * Imposto sobre uma base já apurada, pelo método oficial: base × alíquota −
 * parcela a deduzir − redução da Lei 15.270/2025.
 *
 * A conta corre em inteiros e corta na 2ª casa uma vez, no fim (o eSocial apura
 * sem arredondar: Manual de Orientação S-1.3, S-5012 item 1.5). Antes somava
 * faixa a faixa: como a parcela a deduzir publicada é arredondada, saía 1 ou 2
 * centavos a mais que a tabela da Receita.
 */
export function impostoSobreBase(base: number, rendimento: number, referencia: Referencia): number {
  const { faixas, reducao } = tabelaIrrf(referencia);
  if (!(base > 0)) return 0;
  let devido = pelaTabela(base, faixas);
  if (reducao && rendimento <= reducao.reduzAte) {
    // A redução é sobre o rendimento tributável do mês, não sobre a base.
    const abate = rendimento <= reducao.isentoAte
      ? centavos(reducao.maximo) * ESCALA
      : centavos(reducao.a) * ESCALA - centavos(rendimento) * BigInt(Math.round(reducao.b * 1_000_000));
    if (abate > 0n) devido -= abate;
  }
  return emReais(devido);
}

/** PLR: tabela anual própria, só na fonte, sem somar com o salário (Lei nº 10.101/2000, art. 3º, §5º). */
export function impostoPlr(valorNoAno: number, referencia: Referencia): number {
  const faixas = tabelaPlr(referencia);
  return valorNoAno > 0 ? emReais(pelaTabela(valorNoAno, faixas)) : 0;
}

/**
 * Imposto do mês. Vale a base mais favorável ao contribuinte: deduções legais
 * (INSS, dependentes, pensão) ou desconto simplificado. `inssDescontado`: quando o
 * INSS deste rendimento não é o da tabela sobre ele (salário em mês de férias).
 */
export function calcIRRF(
  bruto: number,
  dependentes = 0,
  referencia: Referencia,
  outrasDeducoes = 0,
  inssDescontado?: number
): number {
  if (!Number.isFinite(bruto) || bruto <= 0) return 0;
  const { simplificado, dependente } = tabelaIrrf(referencia);
  const inss = inssDescontado ?? calcularINSS(bruto, referencia);
  const baseLegal = bruto - inss - dependentes * dependente - outrasDeducoes;
  return impostoSobreBase(Math.max(0, Math.min(baseLegal, bruto - simplificado)), bruto, referencia);
}
