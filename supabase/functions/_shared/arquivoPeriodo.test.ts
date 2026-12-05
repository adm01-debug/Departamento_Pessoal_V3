import { assert, assertEquals, assertFalse } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { ArquivoBody, DIAS_MAXIMOS_ARQUIVO, diasDoPeriodo } from './arquivoPeriodo.ts';

const EMPRESA = '11111111-1111-1111-1111-111111111111';

Deno.test('aceita o payload que os diálogos enviam hoje', () => {
  const r = ArquivoBody.safeParse({
    empresa_id: EMPRESA,
    periodo_inicio: '2026-01-01',
    periodo_fim: '2026-01-31',
  });
  assert(r.success);
});

Deno.test('recusa data em formato de tela (2026/01/01)', () => {
  const r = ArquivoBody.safeParse({ empresa_id: EMPRESA, periodo_inicio: '2026/01/01', periodo_fim: '2026-01-31' });
  assertFalse(r.success);
  if (!r.success) assertEquals(Object.keys(r.error.flatten().fieldErrors), ['periodo_inicio']);
});

Deno.test('recusa data de calendário impossível', () => {
  assertFalse(ArquivoBody.safeParse({ empresa_id: EMPRESA, periodo_inicio: '2026-01-01', periodo_fim: '2026-02-30' }).success);
});

Deno.test('recusa período invertido', () => {
  const r = ArquivoBody.safeParse({ empresa_id: EMPRESA, periodo_inicio: '2026-03-01', periodo_fim: '2026-01-31' });
  assertFalse(r.success);
});

Deno.test('recusa empresa_id que não é UUID e campo extra', () => {
  assertFalse(ArquivoBody.safeParse({ empresa_id: 'empresa-1', periodo_inicio: '2026-01-01', periodo_fim: '2026-01-31' }).success);
  assertFalse(ArquivoBody.safeParse({ empresa_id: EMPRESA, periodo_inicio: '2026-01-01', periodo_fim: '2026-01-31', x: 1 }).success);
});

Deno.test('janela conta dias inclusivos e respeita o teto de 366', () => {
  assertEquals(diasDoPeriodo('2026-01-01', '2026-01-31'), 31);
  assertEquals(diasDoPeriodo('2026-01-01', '2026-01-01'), 1);
  assertEquals(diasDoPeriodo('2026-01-01', '2026-12-31'), 365);
  assertEquals(diasDoPeriodo('2024-01-01', '2024-12-31'), 366);
  assert(diasDoPeriodo('2026-01-01', '2026-12-31') <= DIAS_MAXIMOS_ARQUIVO);
});
