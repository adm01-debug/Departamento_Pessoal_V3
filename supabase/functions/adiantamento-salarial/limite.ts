// RN-15 (regra do dono): vale/adiantamento salarial de até 30% do salário,
// 1 por competência, aprovado pelo Financeiro e descontado na folha seguinte.

/** Teto do adiantamento, em % do salário base. */
export const ADIANTAMENTO_PCT_TETO = 30;

/**
 * Percentual aplicado à empresa. O parâmetro `ADIANTAMENTO_PCT_MAX`
 * (`parametros_sistema`) só pode reduzir o teto; valor ausente, inválido ou
 * acima de 30% cai no teto.
 */
export function resolverPctMax(valorParametro: unknown): number {
  if (valorParametro === null || valorParametro === undefined || valorParametro === '') {
    return ADIANTAMENTO_PCT_TETO;
  }
  const n = Number(valorParametro);
  if (Number.isFinite(n) && n > 0 && n <= ADIANTAMENTO_PCT_TETO) return n;
  return ADIANTAMENTO_PCT_TETO;
}

/** Valor máximo do adiantamento, em centavos inteiros (arredonda para baixo). */
export function calcularLimiteCentavos(salarioCentavos: bigint, pctMax: number): bigint {
  return (salarioCentavos * BigInt(Math.round(pctMax * 100))) / 10_000n;
}
