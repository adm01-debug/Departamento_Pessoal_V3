// Política única de arredondamento (etapa 114 do QA — ver docs/agentes/arredondamento.md).
// Regra: toda soma intermediária acontece em centavos inteiros e o
// arredondamento/truncamento acontece UMA vez, no fim da verba.
// • tributos e contribuições TRUNCAM (IN RFB 2110/2022, como em _shared/inss.ts)
// • verbas de pagamento ARREDONDAM half-up (0,005 sobe)
// O espelho para as edges é supabase/functions/_shared/money.ts; o teste de
// paridade entre os dois garante que não divergem.
export type Centavos = number;

/** Reais (float) → centavos inteiros, sem perder o centavo (1.005 → 101). */
export function centavos(valorReais: number): Centavos {
  if (!Number.isFinite(valorReais)) return 0;
  // O EPSILON desfaz o erro do binário (2.675 * 100 = 267.49999999999997).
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
