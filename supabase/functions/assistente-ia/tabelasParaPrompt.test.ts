import { assert, assertStringIncludes } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { tabelasParaPrompt } from './tabelasParaPrompt.ts';

Deno.test('assistente cita a tabela em vigor na data, com a norma', () => {
  const texto = tabelasParaPrompt('2026-12-27');
  assertStringIncludes(texto, 'Portaria Interministerial MPS/MF nº 13, de 09/01/2026');
  assertStringIncludes(texto, 'R$8.475,55 = 14%');
  assertStringIncludes(texto, 'R$2.428,80 = isento');
  assertStringIncludes(texto, 'Salario minimo (Decreto nº 12.797, de 23/12/2025): R$1.621,00');
  assert(!texto.includes('2.259,20'));
});

Deno.test('assistente não apresenta a tabela do ano anterior como atual', () => {
  const texto = tabelasParaPrompt('2027-01-05');
  assertStringIncludes(texto, 'INSS: a tabela oficial de 2027 ainda nao foi publicada');
  assertStringIncludes(texto, 'R$1.743,00');
  assert(!texto.includes('8.475,55'));
});
