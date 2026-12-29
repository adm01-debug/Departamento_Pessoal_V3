// 13º na rescisão. Tela (`src/utils/rescisaoCalc.ts`) e Edge (`calcular-rescisao`)
// usam esta conta.
//
//  - Ano da saída: 1/12 por mês com 15 dias ou mais, contando o aviso indenizado
//    (Lei nº 4.090/1962, art. 1º, §2º; TST, OJ 82 da SDI-1).
//  - Ano seguinte: o aviso que passa de 15 de janeiro gera avo novo. Antes a conta
//    parava em 12/12 e esse avo se perdia.
//  - Só a 1ª parcela paga: o 13º entra inteiro e o que foi pago sai como desconto;
//    passou do devido, compensa com o resto da rescisão, até um salário (Decreto nº
//    10.854/2021, art. 82, parágrafo único; CLT, art. 477, §5º).
//  - 13º já quitado (as duas parcelas): entra só a diferença, se houver, e o avo novo.
//  - INSS e IRRF: tabela do mês da saída, e não a do ano do avo (Manual do eSocial
//    S-1.3, item 10.3.4; IN RFB nº 1.500/2014, art. 13, I e §1º). O INSS incide sem
//    abater o adiantamento (IN RFB nº 2.110/2022, art. 66, §2º).
//  - Com o 13º já quitado, a faixa é a do 13º total, menos o que já foi retido (IN RFB
//    nº 2.110/2022, art. 68, parágrafo único; IN RFB nº 1.500/2014, art. 13, IV e §3º).
//  - FGTS: o da 1ª parcela já foi depositado, então sai da base.
import { avosMesCivil } from './avos.ts';
import { roundCents } from './money.ts';

export interface DecimoTerceiroPago {
  /** Valor bruto pago do 13º do ano da saída, antes de INSS e IRRF. */
  valor: number;
  /** As duas parcelas já saíram, com INSS e IRRF retidos. */
  quitado: boolean;
}

export interface DecimoTerceiroRescisao {
  avosAno: number;
  avosAnoSeguinte: number;
  /** 13º do ano da saída, cheio. */
  devidoAno: number;
  /** 13º do ano seguinte, gerado pelo aviso indenizado. */
  valorAnoSeguinte: number;
  /** O que entra nos proventos: base do INSS e do IRRF do 13º. */
  provento: number;
  /** 1ª parcela descontada. Zero quando o 13º já estava quitado. */
  adiantamento: number;
  /** 13º que já teve INSS e IRRF retidos. */
  jaTributado: number;
}

/** INSS ou IRRF do 13º da rescisão: imposto do total, menos o do que já foi tributado. */
export function encargoDo13(imposto: (base: number) => number, d: DecimoTerceiroRescisao): number {
  if (d.jaTributado <= 0) return imposto(d.provento);
  return Math.max(0, roundCents(imposto(roundCents(d.jaTributado + d.provento)) - imposto(d.jaTributado)));
}

export function decimoTerceiroNaRescisao(e: {
  salario: number;
  admissao: Date;
  desligamento: Date;
  /** Último dia do aviso indenizado; igual ao desligamento quando não há projeção. */
  fimProjetado: Date;
  /** 1 = integral; 0,5 = culpa recíproca (Súmula 14 do TST); 0 = justa causa. */
  parte: 0 | 0.5 | 1;
  pago?: DecimoTerceiroPago;
}): DecimoTerceiroRescisao {
  const ano = e.desligamento.getFullYear();
  const janeiro = new Date(ano, 0, 1);
  const dezembro = new Date(ano, 11, 31);
  const avosAno = avosMesCivil(e.admissao > janeiro ? e.admissao : janeiro, e.fimProjetado < dezembro ? e.fimProjetado : dezembro);
  const avosAnoSeguinte = e.fimProjetado > dezembro ? avosMesCivil(new Date(ano + 1, 0, 1), e.fimProjetado) : 0;
  const valor = (avos: number) => roundCents((e.salario / 12) * avos * e.parte);
  const devidoAno = valor(avosAno);
  const valorAnoSeguinte = valor(avosAnoSeguinte);
  const pago = Math.max(0, e.pago?.valor ?? 0);

  if (e.pago?.quitado) {
    const diferenca = Math.max(0, roundCents(devidoAno - pago));
    return { avosAno, avosAnoSeguinte, devidoAno, valorAnoSeguinte, provento: roundCents(diferenca + valorAnoSeguinte), adiantamento: 0, jaTributado: pago };
  }
  const provento = roundCents(devidoAno + valorAnoSeguinte);
  const excedente = Math.min(Math.max(0, pago - provento), e.salario);
  return { avosAno, avosAnoSeguinte, devidoAno, valorAnoSeguinte, provento, adiantamento: roundCents(Math.min(pago, provento) + excedente), jaTributado: 0 };
}
