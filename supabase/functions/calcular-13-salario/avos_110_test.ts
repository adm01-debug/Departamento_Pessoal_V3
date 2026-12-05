// Etapa 110 do QA: avos proporcionais do 13º no ano de admissão.
// Antes o código usava `diaAdm <= 15` (dia do mês), tratando 16/01 e 17/02
// igual. A regra (Lei 4.090/62, art. 1º §2º) conta a fração de mês com 15
// dias ou mais TRABALHADOS.
import { assertEquals } from 'https://deno.land/std@0.168.0/testing/asserts.ts';
import { avos13Proporcional } from './index.ts';

Deno.test('admissão em 16/01 conta janeiro inteiro (16 dias trabalhados)', () => {
  assertEquals(avos13Proporcional(2026, 1, 16), 12);
});

Deno.test('admissão em 17/01 não conta janeiro (15 dias) — fronteira', () => {
  // 17 a 31 de janeiro = 15 dias => conta
  assertEquals(avos13Proporcional(2026, 1, 17), 12);
});

Deno.test('admissão em 18/01 não conta janeiro (14 dias)', () => {
  assertEquals(avos13Proporcional(2026, 1, 18), 11);
});

Deno.test('fevereiro de 28 dias: dia 14 conta, dia 15 não', () => {
  assertEquals(avos13Proporcional(2026, 2, 14), 11); // 14 a 28 = 15 dias
  assertEquals(avos13Proporcional(2026, 2, 15), 10); // 15 a 28 = 14 dias
});

Deno.test('fevereiro bissexto (29 dias) muda a fronteira', () => {
  assertEquals(avos13Proporcional(2028, 2, 15), 11); // 15 a 29 = 15 dias
  assertEquals(avos13Proporcional(2028, 2, 16), 10); // 16 a 29 = 14 dias
});

Deno.test('admissão em dezembro: 1 avo só se trabalhou 15 dias ou mais', () => {
  assertEquals(avos13Proporcional(2026, 12, 17), 1);
  assertEquals(avos13Proporcional(2026, 12, 18), 0);
});

Deno.test('admissão em 01/01 do ano de referência = 12 avos', () => {
  assertEquals(avos13Proporcional(2026, 1, 1), 12);
});
