import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { avos13DoAno } from './avos.ts';

const anual = (extra: Partial<Parameters<typeof avos13DoAno>[0]> = {}) =>
  avos13DoAno({
    ano: 2026,
    inicio: { ano: 2020, mes: 3, dia: 10 },
    desligamento: null,
    ...extra,
  });

Deno.test('ano inteiro sem afastamento vale 12 avos', () => {
  assertEquals(anual().avos, 12);
});

Deno.test('quem sai em 20 de dezembro leva o avo de dezembro', () => {
  assertEquals(anual({ desligamento: { ano: 2026, mes: 12, dia: 20 } }).avos, 12);
});

Deno.test('quem sai em 10 de dezembro perde o avo de dezembro', () => {
  assertEquals(anual({ desligamento: { ano: 2026, mes: 12, dia: 10 } }).avos, 11);
});

Deno.test('desligamento em marco corta os meses seguintes', () => {
  assertEquals(anual({ desligamento: { ano: 2026, mes: 3, dia: 31 } }).avos, 3);
});

Deno.test('afastamento espalhado em meses diferentes nao perde avos por engano', () => {
  // 10 dias afastados em janeiro + 10 em fevereiro: sobra presenca >= 15 em
  // ambos, logo nenhum avo e perdido. A regra antiga (20/15 = 1) tirava um.
  const r = anual({ diasAfastamentoPorMes: { 1: 10, 2: 10 } });
  assertEquals(r.avos, 12);
  assertEquals(r.porMes[1], 1);
  assertEquals(r.porMes[2], 1);
});

Deno.test('afastamento que passa de 15 dias uteis no mes perde o avo daquele mes', () => {
  // Fevereiro tem 28 dias: 14 afastados deixam 14 de presenca, abaixo do corte.
  assertEquals(anual({ diasAfastamentoPorMes: { 2: 14 } }).avos, 11);
  assertEquals(anual({ diasAfastamentoPorMes: { 2: 13 } }).avos, 12);
});

Deno.test('mes com afastamento que deixa menos de 15 dias de presenca perde o avo', () => {
  // Maio tem 31 dias: 17 afastados deixam 14 de presenca (perde), 16 deixam 15 (mantem).
  assertEquals(anual({ diasAfastamentoPorMes: { 5: 17 } }).avos, 11);
  assertEquals(anual({ diasAfastamentoPorMes: { 5: 16 } }).avos, 12);
});

Deno.test('admissao no mesmo ano soma so do mes de entrada com 15 dias ou mais', () => {
  const entradaCheia = avos13DoAno({
    ano: 2026,
    inicio: { ano: 2026, mes: 6, dia: 10 },
    desligamento: null,
  });
  assertEquals(entradaCheia.avos, 7);
  const entradaCurta = avos13DoAno({
    ano: 2026,
    inicio: { ano: 2026, mes: 6, dia: 20 },
    desligamento: null,
  });
  assertEquals(entradaCurta.avos, 6);
});

Deno.test('porMes expoe o detalhe para o holerite', () => {
  const r = anual({ desligamento: { ano: 2026, mes: 2, dia: 28 } });
  assertEquals(r.porMes[2], 1);
  assertEquals(r.porMes[3], 0);
  assertEquals(r.avos, 2);
});
