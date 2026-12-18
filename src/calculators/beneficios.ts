// Cálculos de benefícios e adicionais
//
// QA 186: saíram daqui as cópias de regra sem consumidor. Onde cada uma roda:
// salário-família -> `calculoLoteService.ts:437` (dependente com
// `para_salario_familia`); banco de horas -> `bancoHorasService.ts`; consignado ->
// `useMargemConsignavel` + `MARGEM_CONSIGNAVEL_TELA` (NewLoanDialog).
// Ficam `calcularAdicionalNoturno` e `calcularDescontoVT`: `folhaCompleta.ts` os
// importa. A fórmula da hora noturna reduzida é a mesma de `folhaCalc.ts:132-141`.
import { SALARIO_MINIMO_2026, SALARIO_FAMILIA_TETO, SALARIO_FAMILIA_VALOR, VA_VR_MAX_DESCONTO_PAT } from './tabelas';
import { calcularINSS, calcularIRRF } from './impostos';
import { roundCents, somaCents } from '@/lib/money';
import { calcularDSR as calcularDSRBase } from './trabalhista-base';

export interface ParamsDecimo13 {
  salarioBase: number;
  mesesTrabalhados: number;
  mediasVariaveis?: number;
  parcela: 1 | 2;
  dependentes?: number;
}

export function calcularDecimo13(params: ParamsDecimo13): {
  bruto: number;
  inss: number;
  irrf: number;
  fgts: number;
  liquido: number;
  mensagem?: string;
} {
  const { salarioBase, mesesTrabalhados, mediasVariaveis = 0, parcela, dependentes = 0 } = params;
  const meses = Math.min(12, Math.max(0, mesesTrabalhados));

  if (meses < 1) {
    return { bruto: 0, inss: 0, irrf: 0, fgts: 0, liquido: 0, mensagem: 'Mínimo de 15 dias trabalhados no ano.' };
  }

  const valorIntegral = salarioBase + mediasVariaveis;
  const valorProporcional = (valorIntegral / 12) * meses;

  if (parcela === 1) {
    const bruto = Math.round((valorProporcional / 2) * 100) / 100;
    const fgts = Math.trunc(bruto * 0.08 * 100) / 100;
    return { bruto, inss: 0, irrf: 0, fgts, liquido: bruto };
  }
  const brutoTotal = Math.round(valorProporcional * 100) / 100;
  const primeiraParcelaJaPaga = Math.round((brutoTotal / 2) * 100) / 100;

  const inss = calcularINSS(brutoTotal);
  const irrf = calcularIRRF(brutoTotal, dependentes);
  const fgts = Math.trunc((brutoTotal - primeiraParcelaJaPaga) * 0.08 * 100) / 100;

  const brutoSegunda = Math.round((brutoTotal - primeiraParcelaJaPaga) * 100) / 100;
  const liquido = Math.round((brutoTotal - inss - irrf - primeiraParcelaJaPaga) * 100) / 100;

  return { bruto: brutoSegunda, inss, irrf, fgts, liquido };
}

// Etapa 115 do QA: mesma ordem e mesmo arredondamento da edge
// (supabase/functions/calcular-ferias) — cada verba arredonda UMA vez, em
// centavos inteiros, e a soma é feita sobre os centavos (ver docs/agentes/arredondamento.md).
// Antes o front truncava por verba e a edge arredondava: o recibo divergia em centavos.
// Etapa 128 do QA (RN-22, art. 137 da CLT): período aquisitivo em dobra paga o
// dobro das férias e do 1/3. A fonte da verdade é `periodos_aquisitivos.em_dobra`,
// mantida por `fn_recalcular_dobra_e_alertas` — aqui a flag chega pronta e a data
// nunca é recalculada. O abono pecuniário (art. 143) não entra na dobra.
export function calcularFerias(salarioBase: number, diasFerias = 30, diasAbono = 0, dependentes = 0, emDobra = false) {
  const valorDiario = salarioBase / 30;
  const valorFerias = roundCents(valorDiario * diasFerias);
  const tercoConstitucional = roundCents(valorFerias / 3);
  const valorAbono = roundCents(valorDiario * diasAbono);
  const tercoAbono = roundCents(valorAbono / 3);
  const dobraFerias = emDobra ? valorFerias : 0;
  const dobraTerco = emDobra ? tercoConstitucional : 0;
  const bruto = somaCents([valorFerias, tercoConstitucional, dobraFerias, dobraTerco, valorAbono, tercoAbono]);

  // Férias têm tributação separada (exclusiva na fonte); o abono não incide
  const baseTributavel = somaCents([valorFerias, tercoConstitucional, dobraFerias, dobraTerco]);
  const inss = calcularINSS(baseTributavel);
  const irrf = calcularIRRF(baseTributavel, dependentes);

  const liquido = roundCents(bruto - inss - irrf);

  return {
    valorFerias,
    tercoConstitucional,
    valorAbono,
    tercoAbono,
    emDobra,
    dobraFerias,
    dobraTerco,
    // O que é efetivamente pago vai para a linha `ferias`; a dobra fica separada
    // na resposta para o recibo poder exibi-la como linha própria.
    feriasPagas: somaCents([valorFerias, dobraFerias]),
    tercoPago: somaCents([tercoConstitucional, dobraTerco]),
    bruto,
    inss,
    irrf,
    liquido,
  };
}

// Etapa 134 do QA: nome inequívoco. Existia outra `calcularHorasExtras` em
// `trabalhista-base.ts` com a ordem dos parâmetros invertida (a mesma chamada
// dava R$ 4.772 ou R$ 204). Esta devolve o objeto por faixa + DSR; a de
// `trabalhista-base.ts` (reexportada pelo barril) é a que paga.
export function calcularHorasExtrasComDsr(
  salarioBase: number,
  horasExtras50 = 0,
  horasExtras100 = 0,
  jornadaMensal = 220,
  diasUteis = 26,
  domingosEFeriados = 4
) {
  const valorHora = jornadaMensal > 0 ? salarioBase / jornadaMensal : 0;
  // Etapa 116: provento arredonda half-up (era truncado, contra a pol?tica).
  const valor50 = roundCents(valorHora * 1.5 * horasExtras50);
  const valor100 = roundCents(valorHora * 2.0 * horasExtras100);
  const totalExtras = roundCents(valor50 + valor100);
  const dsr = calcularDSR(totalExtras, diasUteis, domingosEFeriados);
  return { valor50, valor100, total: totalExtras, dsr, totalComDsr: roundCents(totalExtras + dsr) };
}

// Passo 46 do QA: uma única fórmula de DSR no projeto. Delega para
// `trabalhista-base.ts` (que também devolve 0 para total <= 0) em vez de
// manter duas implementações que podiam divergir com o tempo.
export function calcularDSR(totalVariaveis: number, diasUteis: number, domingosEFeriados: number): number {
  return calcularDSRBase(totalVariaveis, diasUteis, domingosEFeriados);
}

export function calcularAdicionalNoturno(
  salarioBase: number,
  horasNoturnas: number,
  jornadaMensal = 220,
  percentual = 20
): number {
  const valorHora = jornadaMensal > 0 ? salarioBase / jornadaMensal : 0;
  return roundCents(valorHora * (60 / 52.5) * (percentual / 100) * horasNoturnas);
}

export function calcularDescontoVT(salarioBase: number, valorVTMensal: number): number {
  const limiteDesconto = salarioBase * 0.06;
  return Math.round(Math.min(valorVTMensal, limiteDesconto) * 100) / 100;
}

export function calcularPericulosidade(salarioBase: number): number {
  return Math.round(salarioBase * 0.3 * 100) / 100;
}

export type GrauInsalubridade = 'minimo' | 'medio' | 'maximo';

/**
 * Salário mínimo por exercício — base do adicional de insalubridade (CLT art.
 * 192). Sem tabela por ano o cálculo aplicaria o mínimo de 2026 a qualquer
 * competência. Espelho de `supabase/functions/_shared/adicionaisRisco.ts`.
 */
export const SALARIO_MINIMO_POR_ANO: Record<string, number> = {
  '2024': 1412.0,
  '2025': 1518.0,
  '2026': SALARIO_MINIMO_2026,
};

export function calcularInsalubridade(grau: GrauInsalubridade, ano = 2026): number {
  const percentuais = { minimo: 0.1, medio: 0.2, maximo: 0.4 };
  const minimo = SALARIO_MINIMO_POR_ANO[String(ano)];
  if (!minimo) {
    // Fail-closed como o motor da rescisão: exercício sem mínimo homologado é
    // erro explícito, nunca o valor do ano errado.
    throw new Error(`Salário mínimo não homologado para o exercício ${ano}`);
  }
  return Math.round(minimo * percentuais[grau] * 100) / 100;
}

export function calcularValeAlimentacao(
  valorMensal: number,
  salarioBase: number,
  usaPAT = true
): { valor: number; desconto: number } {
  const percentualMaximo = usaPAT ? VA_VR_MAX_DESCONTO_PAT : 1.0;
  const desconto = Math.round(Math.min(valorMensal * percentualMaximo, salarioBase * 0.2) * 100) / 100;
  return { valor: valorMensal, desconto };
}

export function calcularPlanoSaude(custoTotal: number, coparticipacao = 0, mensalidadeFixa = 0): number {
  return Math.round((mensalidadeFixa + coparticipacao) * 100) / 100;
}

export function calcularPensaoAlimenticia(baseCalculo: number, percentual: number): number {
  // Item beneficios-0156: sem limite, um percentual digitado errado (1100 ou
  // negativo) descontava mais do que o salário inteiro.
  const pct = Number.isFinite(percentual) ? Math.min(Math.max(percentual, 0), 100) : 0;
  return Math.round(baseCalculo * (pct / 100) * 100) / 100;
}

// Etapa 132 do QA: critério único nos três motores (aqui, `calcular-folha/index.ts:471`
// e `calculoLoteService.ts:439`): a comparação com o teto é pelo SALÁRIO-BASE e o
// valor é arredondado por dependente. Antes este arquivo comparava o bruto e
// truncava — remuneração variável perto do teto recebia o benefício em um cálculo
// e não no outro.
export function calcularSalarioMaternidade(salarioBase: number, diasLicenca = 120): number {
  return Math.round((salarioBase / 30) * diasLicenca * 100) / 100;
}

export function calcularAuxilioDoenca(mediaSalarial: number): number {
  const beneficio = mediaSalarial * 0.91;
  return Math.round(Math.max(SALARIO_MINIMO_2026, beneficio) * 100) / 100;
}

export function calcularSobreaviso(salarioBase: number, horas: number, jornadaMensal = 220): number {
  if (jornadaMensal <= 0 || horas <= 0) return 0;
  const valorHora = salarioBase / jornadaMensal;
  return Math.round(valorHora * (1 / 3) * horas * 100) / 100;
}

export function calcularProntidao(salarioBase: number, horas: number, jornadaMensal = 220): number {
  if (jornadaMensal <= 0 || horas <= 0) return 0;
  const valorHora = salarioBase / jornadaMensal;
  return Math.round(valorHora * (2 / 3) * horas * 100) / 100;
}

export function calcularGratificacao(salarioBase: number, percentual: number): number {
  return Math.round(salarioBase * (percentual / 100) * 100) / 100;
}

export function calcularComissao(valorVendas: number, percentualComissao: number): number {
  return Math.round(valorVendas * (percentualComissao / 100) * 100) / 100;
}

export function calcularDiarias(valorDiaria: number, dias: number, percentualDesconto = 0) {
  const total = Math.round(valorDiaria * dias * 100) / 100;
  const desconto = Math.round(total * (percentualDesconto / 100) * 100) / 100;
  return { total, desconto, liquido: Math.round((total - desconto) * 100) / 100 };
}

export function calcularQuilometragem(km: number, valorPorKm = 1.2): number {
  return Math.round(km * valorPorKm * 100) / 100;
}

export function calcularMedias(valores: number[]): number {
  if (valores.length === 0) return 0;
  const soma = valores.reduce((acc, val) => acc + val, 0);
  return Math.round((soma / valores.length) * 100) / 100;
}

export function calcularLiquido(bruto: number, descontos: number): number {
  return Math.round((bruto - descontos) * 100) / 100;
}

export function calcularAdicionalTransferencia(salarioBase: number, percentual = 25): number {
  return Math.round(salarioBase * (percentual / 100) * 100) / 100;
}
