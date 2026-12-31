// 13º salário. Tela (`src/calculators/beneficios.ts`) e Edge
// (`calcular-13-salario`) usam esta conta.
//
//  - Valor cheio: (salário + média das variáveis) ÷ 12 × avos
//    (Lei nº 4.090/1962; Decreto nº 10.854/2021, arts. 76 e 77).
//  - 1ª parcela: metade, SEM desconto. O INSS só sai na última parcela
//    (Decreto nº 3.048/1999, art. 216, §1º) e o IRRF só na quitação
//    (Lei nº 8.134/1990, art. 16, I e II). O FGTS incide nas duas
//    (Lei nº 8.036/1990, art. 15).
//  - 2ª parcela: o que falta, menos INSS e IRRF calculados sobre o valor CHEIO
//    e em separado do salário do mês.
import { dividirHalfUp } from './bigint-arredondamento.ts';
import { calcularINSSCents } from './inss.ts';
import { calcIRRF } from './irrf.ts';
import type { Referencia } from './tabelasLegais.ts';

export interface Entrada13 {
  salarioBase: number;
  /** Média mensal das variáveis (soma de janeiro a novembro ÷ 11; ver `mediaVariaveis13`). */
  mediaVariaveis?: number;
  avos: number;
  parcela: '1' | '2' | 'integral';
  /** O que já foi pago de 1ª parcela. Omitido: metade do valor cheio de hoje. */
  primeiraParcelaPaga?: number;
  dependentes?: number;
  /** Pensão sobre o 13º: desconta do líquido e abate da base do IRRF. */
  pensao?: number;
  competencia: Referencia;
}

export interface Resultado13 {
  brutoIntegral: number;
  valorParcela: number;
  adiantamento: number;
  inss: number;
  irrf: number;
  pensao: number;
  fgts: number;
  liquido: number;
}

const cents = (v: number) => BigInt(Math.round((v + Number.EPSILON) * 100));
const reais = (c: bigint) => Number(c) / 100;

export function calcular13(e: Entrada13): Resultado13 {
  const avos = BigInt(Math.min(12, Math.max(0, Math.trunc(e.avos))));
  const integral = dividirHalfUp((cents(e.salarioBase) + cents(e.mediaVariaveis ?? 0)) * avos, 12n);
  const metade = dividirHalfUp(integral, 2n);
  const pensao = cents(e.pensao ?? 0);

  let adiantamento = 0n;
  let valorParcela = integral;
  let inss = 0n;
  let irrf = 0n;
  if (e.parcela === '1') {
    valorParcela = metade;
  } else {
    if (e.parcela === '2') {
      adiantamento = e.primeiraParcelaPaga === undefined ? metade : cents(e.primeiraParcelaPaga);
      if (adiantamento > integral) adiantamento = integral;
      valorParcela = integral - adiantamento;
    }
    inss = calcularINSSCents(integral, e.competencia);
    irrf = cents(calcIRRF(reais(integral), e.dependentes ?? 0, e.competencia, e.pensao ?? 0));
  }
  return {
    brutoIntegral: reais(integral),
    valorParcela: reais(valorParcela),
    adiantamento: reais(adiantamento),
    inss: reais(inss),
    irrf: reais(irrf),
    pensao: reais(pensao),
    fgts: reais((valorParcela * 80n) / 1000n),
    liquido: reais(valorParcela - inss - irrf - pensao),
  };
}

/**
 * Média das variáveis (horas extras, comissões, adicionais) para o 13º.
 *  - 'dezembro': na 2ª parcela o mês de dezembro ainda não fechou; divide-se o
 *    que saiu de janeiro a novembro por 11 (Decreto nº 10.854/2021, art. 77).
 *  - 'acerto': até 10 de janeiro refaz-se por 12, com dezembro, e paga-se ou
 *    desconta-se a diferença (parágrafo único do art. 77).
 * Quem entrou no meio do ano divide pelos meses trabalhados: a conta dos avos já
 * reduz o resto.
 */
export function mediaVariaveis13(porMes: number[], momento: 'dezembro' | 'acerto', mesesTrabalhados = 12): number {
  const meses = momento === 'dezembro' ? mesesTrabalhados - 1 : mesesTrabalhados;
  if (meses <= 0) return 0;
  const usados = momento === 'dezembro' ? porMes.slice(0, meses) : porMes;
  return reais(dividirHalfUp(usados.reduce((soma, v) => soma + cents(v), 0n), BigInt(meses)));
}
