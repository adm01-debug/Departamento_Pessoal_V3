import { assertEquals } from 'https://deno.land/std@0.208.0/assert/mod.ts';
import { ADIANTAMENTO_PCT_TETO, calcularLimiteCentavos, resolverPctMax } from './limite.ts';

Deno.test('RN-15: teto do adiantamento é 30% do salário', () => {
  assertEquals(ADIANTAMENTO_PCT_TETO, 30);
});

Deno.test('sem parâmetro da empresa vale o teto de 30%', () => {
  assertEquals(resolverPctMax(undefined), 30);
  assertEquals(resolverPctMax(null), 30);
  assertEquals(resolverPctMax(''), 30);
});

Deno.test('parâmetro da empresa pode reduzir o teto', () => {
  assertEquals(resolverPctMax('20'), 20);
  assertEquals(resolverPctMax(25.5), 25.5);
  assertEquals(resolverPctMax('30'), 30);
});

Deno.test('parâmetro acima de 30% ou inválido não fura o teto', () => {
  assertEquals(resolverPctMax('40'), 30);
  assertEquals(resolverPctMax(100), 30);
  assertEquals(resolverPctMax('abc'), 30);
  assertEquals(resolverPctMax(0), 30);
  assertEquals(resolverPctMax(-10), 30);
});

Deno.test('limite em centavos: 30% de R$ 3.000,00 = R$ 900,00', () => {
  assertEquals(calcularLimiteCentavos(300_000n, 30), 90_000n);
});

Deno.test('limite arredonda para baixo (nunca libera centavo a mais)', () => {
  // 30% de R$ 1.518,33 = R$ 455,499 → R$ 455,49
  assertEquals(calcularLimiteCentavos(151_833n, 30), 45_549n);
});
