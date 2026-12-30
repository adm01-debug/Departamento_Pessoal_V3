// Cálculos base para Verbas Trabalhistas Complementares: Horas Extras, DSR, 13º Salário
// Etapa 116: provento de folha arredonda half-up pela pol?tica ?nica
// (docs/agentes/arredondamento.md). Antes esta base truncava, e a mesma
// hora extra fechava diferente do motor da folha.
import { roundCents } from '@/lib/money';

/**
 * Calcula o valor das Horas Extras
 * @param salarioBase Salário base do colaborador
 * @param jornadaMensal Divisor da hora na data (`divisorDaHora`)
 * @param horasExtras Quantidade de horas extras realizadas
 * @param percentual Adicional (ex: 0.5 para 50%, 1.0 para 100%)
 */
export function calcularHorasExtras(
  salarioBase: number,
  jornadaMensal: number,
  horasExtras: number,
  percentual = 0.5
): number {
  if (horasExtras <= 0 || jornadaMensal <= 0) return 0;
  const valorHora = salarioBase / jornadaMensal;
  const valorComAdicional = valorHora * (1 + percentual);
  return roundCents(valorComAdicional * horasExtras);
}

/**
 * Calcula o Descanso Semanal Remunerado (DSR) sobre verbas variáveis
 * Fórmula: (Total das Verbas Variáveis / Dias Úteis) * Domingos e Feriados
 */
export function calcularDSR(totalVariavel: number, diasUteis = 26, domingosFeriados = 4): number {
  if (totalVariavel <= 0 || diasUteis <= 0) return 0;
  return roundCents((totalVariavel / diasUteis) * domingosFeriados);
}

/**
 * Calcula o 13º Salário (Parcelas ou Integral)
 * @param salarioBase Salário atual
 * @param mesesTrabalhados Meses de direito no ano (1-12)
 * @param parcela 1 para primeira parcela (50%, sem descontos), 2 para segunda ou integral
 */
export function calcular13Salario(salarioBase: number, mesesTrabalhados = 12, parcela: 1 | 2 = 2): number {
  const valorIntegral = (salarioBase / 12) * mesesTrabalhados;

  if (parcela === 1) {
    // 1ª Parcela é sempre 50% do valor de direito, sem descontos de INSS/IRRF
    return roundCents(valorIntegral / 2);
  }

  // 2ª Parcela é o valor integral (sobre o qual incidirão descontos no cálculo principal)
  return roundCents(valorIntegral);
}
