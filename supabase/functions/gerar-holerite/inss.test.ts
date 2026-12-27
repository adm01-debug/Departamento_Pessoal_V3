import { assertEquals, assertThrows } from 'https://deno.land/std@0.208.0/assert/mod.ts';
import { calcularInssEmpregado } from './inss.ts';
import { comPolitica } from '../_shared/tabelasLegais.ts';

Deno.test('INSS uses the 2025 progressive table for a 2025 competence', () => {
  assertEquals(calcularInssEmpregado(1518, '2025-12'), 113.85);
  assertEquals(calcularInssEmpregado(50_000, '2025-12'), 951.62);
});

Deno.test('INSS uses the official 2026 progressive table and ceiling', () => {
  // Cada faixa é cortada na 2ª casa, sem arredondar (Manual do eSocial S-1.3, S-5001, item 2.13).
  // 1.621,00 × 7,5% = 121,575 → 121,57; 1.281,84 × 9% = 115,3656 → 115,36.
  assertEquals(calcularInssEmpregado(1621, '2026-01'), 121.57);
  assertEquals(calcularInssEmpregado(2902.84, '2026-06'), 236.93);
  assertEquals(calcularInssEmpregado(50_000, '2026-12'), 988.07);
});

Deno.test('INSS fails closed for a competence without a homologated table', () => {
  comPolitica('recusar', () =>
    assertThrows(() => calcularInssEmpregado(3000, '2027-01'), Error, 'falta a tabela oficial de INSS'));
  assertThrows(() => calcularInssEmpregado(3000, '2026-13'), Error, 'Competência inválida');
  // Base não positiva não tributa — retorna 0 antes de avaliar a tabela.
  assertEquals(calcularInssEmpregado(0, '2028-01'), 0);
});

Deno.test('INSS de 2027 usa a tabela de 2026 até a portaria (provisório)', () => {
  assertEquals(calcularInssEmpregado(5000, '2027-01'), calcularInssEmpregado(5000, '2026-12'));
});
