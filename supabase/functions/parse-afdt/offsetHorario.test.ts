import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { offsetHorarioBrasilia } from './offsetHorario.ts';

Deno.test('horário de verão 2018/2019 usa -02:00', () => {
  assertEquals(offsetHorarioBrasilia('2019-01-15T08:00:00'), '-02:00');
  assertEquals(offsetHorarioBrasilia('2018-12-24T23:30:00'), '-02:00');
});

Deno.test('fora do horário de verão usa -03:00', () => {
  assertEquals(offsetHorarioBrasilia('2019-06-10T08:00:00'), '-03:00');
  assertEquals(offsetHorarioBrasilia('2026-12-03T07:59:00'), '-03:00');
});

Deno.test('data inválida não quebra e cai no padrão', () => {
  assertEquals(offsetHorarioBrasilia('nao-e-data'), '-03:00');
});

Deno.test('marcação do AFDT vira o instante correto do relógio de parede', () => {
  // 08:00 de 15/01/2019 em Brasília = 10:00Z
  const iso = `2019-01-15T08:00:00${offsetHorarioBrasilia('2019-01-15T08:00:00')}`;
  assertEquals(new Date(iso).toISOString(), '2019-01-15T10:00:00.000Z');
});
