/**
 * Item folha-paga-0307: divisão BigInt em centavos arredondando para cima no
 * meio (half-up), como manda a prática trabalhista para provisões e parcelas
 * do 13º. A divisão nativa `/` trunca, e o truncamento somado em milhares de
 * colaboradores produz centavos a menos no passivo provisionado.
 *
 * IRRF e INSS continuam truncando (IN RFB); eles não usam este helper.
 */
export function dividirHalfUp(numerador: bigint, denominador: bigint): bigint {
  if (denominador <= 0n) throw new Error('denominador deve ser positivo');
  if (numerador < 0n) return -dividirHalfUp(-numerador, denominador);
  return (numerador * 2n + denominador) / (denominador * 2n);
}

/**
 * Percentual em basis points (10000 = 100%) arredondando half-up.
 * Ex.: 1000 bps sobre 123456 centavos.
 */
export function aplicarBps(valorCents: bigint, bps: bigint): bigint {
  return dividirHalfUp(valorCents * bps, 10000n);
}
