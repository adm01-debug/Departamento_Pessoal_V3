// Espelho de src/lib/money.ts para as edges (etapa 114 do QA).
// Ver docs/agentes/arredondamento.md — qualquer mudança aqui precisa passar
// também pelo original, e o teste de paridade acusa divergência.
export type Centavos = number;

/** Reais (float) → centavos inteiros, sem perder o centavo (1.005 → 101). */
export function centavos(valorReais: number): Centavos {
  if (!Number.isFinite(valorReais)) return 0;
  return Math.round((valorReais + Number.EPSILON * Math.sign(valorReais)) * 100);
}

/** Centavos inteiros → reais (float), para exibição ou gravação. */
export function reais(centavos: Centavos): number {
  return centavos / 100;
}

/** Trunca em centavos — tributos e contribuições. */
export function truncCents(valorReais: number): number {
  if (!Number.isFinite(valorReais)) return 0;
  return Math.trunc(valorReais * 100) / 100;
}

/** Arredonda half-up em centavos (0,005 sobe) — verbas de pagamento. */
export function roundCents(valorReais: number): number {
  if (!Number.isFinite(valorReais)) return 0;
  return centavos(valorReais) / 100;
}

/**
 * Soma em centavos inteiros e devolve reais ? nunca acumula float verba a verba.
 * Recebe uma LISTA (n?o varargs) para que o motor possa somar um array de
 * eventos com `somaCents(itens.map(...))`; a vers?o varargs obrigava o
 * chamador a abrir m?o do tipo do array (etapa 116).
 */
export function somaCents(valores: readonly number[]): number {
  let total = 0;
  for (const v of valores) total += centavos(v);
  return total / 100;
}
