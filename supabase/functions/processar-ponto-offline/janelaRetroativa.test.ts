// Janela de retroatividade da batida offline (etapa 313).
// O módulo de `index.ts` sobe o `serve()` do Deno ao ser importado, então a
// sanitização de recursos fica desligada nestes testes (há um listener aberto).
// Passe a lógica de faixas para um módulo puro quando ela crescer.
import {
  assert,
  assertEquals,
} from 'https://deno.land/std@0.208.0/assert/mod.ts';
import {
  atrasoEmHoras,
  JANELA_RETROATIVA_HORAS,
  LIMITE_ABSOLUTO_DIAS,
  partirTimestamp,
  TOLERANCIA_FUTURO_MIN,
} from './index.ts';

const opts = { sanitizeOps: false, sanitizeResources: false };

Deno.test({ name: 'partirTimestamp aceita ISO e formato com espaço', ...opts, fn: () => {
  assertEquals(partirTimestamp('2026-11-20T08:00:00.000Z'), { data: '2026-11-20', hora: '08:00' });
  assertEquals(partirTimestamp('2026-11-20 08:15:59'), { data: '2026-11-20', hora: '08:15' });
}});

Deno.test({ name: 'partirTimestamp devolve null em formato torto (ER-18)', ...opts, fn: () => {
  assertEquals(partirTimestamp('20/11/2026'), null);
  assertEquals(partirTimestamp(''), null);
}});

Deno.test({ name: 'atrasoEmHoras mede contra o relógio informado', ...opts, fn: () => {
  const agora = Date.parse('2026-12-03T12:00:00.000Z');
  assertEquals(atrasoEmHoras('2026-12-03T11:00:00.000Z', agora), 1);
  assert(atrasoEmHoras('2026-12-03T13:00:00.000Z', agora) < 0);
}});

Deno.test({ name: 'limites da janela batem com a decisão de negócio', ...opts, fn: () => {
  assertEquals(TOLERANCIA_FUTURO_MIN, 5);
  assertEquals(JANELA_RETROATIVA_HORAS, 72);
  assertEquals(LIMITE_ABSOLUTO_DIAS, 30);
  // O limite absoluto é a faixa externa: tem mais dias que a janela de conferência.
  assert(LIMITE_ABSOLUTO_DIAS * 24 > JANELA_RETROATIVA_HORAS);
}});
