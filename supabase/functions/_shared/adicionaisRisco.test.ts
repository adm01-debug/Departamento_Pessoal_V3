import { assertEquals, assertThrows } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import {
  calcularInsalubridade,
  calcularPericulosidade,
  normalizarGrauInsalubridade,
} from './adicionaisRisco.ts';

Deno.test('periculosidade é 30% do salário contratual', () => {
  assertEquals(calcularPericulosidade(3000), 900);
  assertEquals(calcularPericulosidade(0), 0);
  assertEquals(calcularPericulosidade(Number.NaN), 0);
});

Deno.test('insalubridade incide sobre o salário mínimo do exercício', () => {
  assertEquals(calcularInsalubridade('10', 2024), 141.2);
  assertEquals(calcularInsalubridade('20', 2024), 282.4);
  assertEquals(calcularInsalubridade('40', 2024), 564.8);
  assertEquals(calcularInsalubridade('40', 2026), 648.4);
  // Decreto 13.219/2026: 40% de R$ 1.743,00.
  assertEquals(calcularInsalubridade('40', '2027-01'), 697.2);
});

Deno.test('grau ausente ou inválido não gera adicional', () => {
  assertEquals(calcularInsalubridade(null, 2026), 0);
  assertEquals(calcularInsalubridade('30', 2026), 0);
  assertEquals(normalizarGrauInsalubridade('  '), null);
});

Deno.test('competência sem salário mínimo oficial falha em vez de usar o valor errado', () => {
  assertThrows(() => calcularInsalubridade('20', 2030), Error, 'falta a tabela oficial de salário mínimo');
});
