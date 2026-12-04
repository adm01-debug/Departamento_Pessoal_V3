import { assertEquals, assert } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { baseDaDarf, competenciaTemFolha } from './baseDarf.ts';

Deno.test('competenciaTemFolha: só folha calculada, fechada ou paga serve de base', () => {
  assertEquals(competenciaTemFolha('calculada'), true);
  assertEquals(competenciaTemFolha('fechada'), true);
  assertEquals(competenciaTemFolha('paga'), true);
  // 'aberta' ainda não teve cálculo: usá-la como base seria somar zero.
  assertEquals(competenciaTemFolha('aberta'), false);
  assertEquals(competenciaTemFolha(null), false);
  assertEquals(competenciaTemFolha(undefined), false);
});

Deno.test('baseDaDarf: folha vence o cadastro e a diferença fica auditável', () => {
  const r = baseDaDarf(12_345n, 20_000n);
  assertEquals(r.origem, 'folha');
  assertEquals(r.valorCents, 12_345n);
  assertEquals(r.estimativaCadastroCents, 20_000n);
  assertEquals(r.aviso, undefined);
});

Deno.test('baseDaDarf: sem folha a guia é estimativa e vem avisada', () => {
  const r = baseDaDarf(null, 20_000n);
  assertEquals(r.origem, 'cadastro');
  assertEquals(r.valorCents, 20_000n);
  assertEquals(r.estimativaCadastroCents, null);
  assert(r.aviso?.includes('estimada'));
});

Deno.test('baseDaDarf: folha com IRRF zero é base válida, não "sem folha"', () => {
  const r = baseDaDarf(0n, 5_000n);
  assertEquals(r.origem, 'folha');
  assertEquals(r.valorCents, 0n);
});

Deno.test('baseDaDarf: valores iguais não geram campo de diferença', () => {
  const r = baseDaDarf(5_000n, 5_000n);
  assertEquals(r.estimativaCadastroCents, null);
});
