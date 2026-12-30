// 13º na rescisão. Tela (`src/utils/rescisaoCalc.ts`) e Edge (`calcular-rescisao`)
// usam esta conta.
//
//  - Ano da saída: 1/12 por mês com 15 dias ou mais, contando o aviso indenizado
//    (Lei nº 4.090/1962, art. 1º, §2º; TST, OJ 82 da SDI-1).
//  - Ano seguinte: o aviso que passa de 15 de janeiro gera avo novo. Antes a conta
//    parava em 12/12 e esse avo se perdia.
//  - Pago até novembro é adiantamento, mesmo que tenha sido o 13º inteiro (Manual do
//    eSocial S-1.3, item 10.3.4.1): o 13º entra cheio e o que foi pago sai como
//    desconto. O que passar do devido compensa com o resto da rescisão, até um
//    salário (Decreto nº 10.854/2021, art. 82, parágrafo único; CLT, art. 477, §5º).
//  - Pago em dezembro (2ª parcela): o 13º do ano está quitado. Entra só a diferença,
//    se houver, e o avo novo. O que passou do devido não é descontado sozinho.
//  - INSS e IRRF: tabela do mês da saída, e não a do ano do avo (Manual do eSocial
//    S-1.3, item 10.3.4; IN RFB nº 1.500/2014, art. 13, I e §1º). O INSS incide sem
//    abater o adiantamento (IN RFB nº 2.110/2022, art. 66, §2º).
//  - Com o 13º quitado, a faixa é a do 13º total, menos o que já foi retido (IN RFB
//    nº 2.110/2022, art. 68, parágrafo único; IN RFB nº 1.500/2014, art. 13, IV e §3º).
//  - FGTS: o da 1ª parcela já foi depositado. O da 2ª venceria em janeiro, e a
//    rescisão antecipa (Nota Orientativa FGTS Digital nº 11/2025, itens 6 a 9).
import { avosMesCivil } from './avos.ts';
import { roundCents } from './money.ts';

/** 13º do ano da saída já pago, em valores brutos. */
export interface DecimoTerceiroPago {
  /** Pago até novembro: a 1ª parcela ou, em quem adianta tudo, o 13º inteiro. */
  primeira: number;
  /** Pago em dezembro, com INSS e IRRF retidos. Acima de zero, o 13º está quitado. */
  segunda: number;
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
  /** O que falta depositar de FGTS sobre o 13º: a base, não o depósito. */
  baseFgts: number;
  /** Pago acima do devido e não descontado: o RH decide. */
  pagoAMais: number;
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
  const inicio = e.admissao > janeiro ? e.admissao : janeiro;
  const avosAno = avosMesCivil(inicio, e.fimProjetado < dezembro ? e.fimProjetado : dezembro);
  const avosAnoSeguinte = e.fimProjetado > dezembro ? avosMesCivil(new Date(ano + 1, 0, 1), e.fimProjetado) : 0;
  const valor = (avos: number) => roundCents((e.salario / 12) * avos * e.parte);
  const devidoAno = valor(avosAno);
  const valorAnoSeguinte = valor(avosAnoSeguinte);
  const comum = { avosAno, avosAnoSeguinte, devidoAno, valorAnoSeguinte };
  const primeira = Math.max(0, e.pago?.primeira ?? 0);
  const segunda = Math.max(0, e.pago?.segunda ?? 0);

  if (segunda > 0) {
    const total = roundCents(primeira + segunda);
    const provento = roundCents(Math.max(0, devidoAno - total) + valorAnoSeguinte);
    return {
      ...comum,
      provento,
      adiantamento: 0,
      jaTributado: total,
      baseFgts: roundCents(provento + segunda),
      pagoAMais: Math.max(0, roundCents(total - devidoAno)),
    };
  }
  const provento = roundCents(devidoAno + valorAnoSeguinte);
  const adiantamento = roundCents(Math.min(primeira, provento + e.salario));
  return {
    ...comum,
    provento,
    adiantamento,
    jaTributado: 0,
    baseFgts: roundCents(provento - adiantamento),
    pagoAMais: roundCents(primeira - adiantamento),
  };
}
