import { assertEquals } from 'https://deno.land/std@0.208.0/assert/mod.ts';
import { contarDiasComMarcacao } from './diasTrabalhados.ts';

Deno.test('conta dias distintos, não o número de batidas', () => {
  // 4 batidas no mesmo dia + 1 no dia seguinte = 2 dias, não 5.
  assertEquals(
    contarDiasComMarcacao([
      { data: '2026-01-05' },
      { data: '2026-01-05' },
      { data: '2026-01-05' },
      { data: '2026-01-05' },
      { data: '2026-01-06' },
    ]),
    2
  );
});

Deno.test('mantém 30 quando não há marcação', () => {
  assertEquals(contarDiasComMarcacao([]), 30);
  assertEquals(contarDiasComMarcacao(null), 30);
  assertEquals(contarDiasComMarcacao(undefined), 30);
});

Deno.test('ignora registros sem data', () => {
  assertEquals(contarDiasComMarcacao([{ data: null }, { data: '2026-01-10' }]), 1);
});
