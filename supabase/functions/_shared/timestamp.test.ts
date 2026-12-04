/**
 * QA 204 — timestamp sem "T" derrubava a batida para sempre. O formato
 * aceito e o recusado precisam ser explícitos.
 */
import { assert, assertEquals, assertFalse } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { ehDataISO, separarTimestampDataHora } from './timestamp.ts';

Deno.test('ISO com T e milissegundos', () => {
  assertEquals(separarTimestampDataHora('2026-11-20T08:13:59.123Z'), { data: '2026-11-20', hora: '08:13' });
});

Deno.test('formato com espaço (o que quebrava) é aceito', () => {
  assertEquals(separarTimestampDataHora('2026-11-20 08:00'), { data: '2026-11-20', hora: '08:00' });
  assertEquals(separarTimestampDataHora('2026-11-20 18:45:00'), { data: '2026-11-20', hora: '18:45' });
});

Deno.test('só a data, sem hora, é recusada com mensagem', () => {
  const r = separarTimestampDataHora('2026-11-20');
  assertEquals(r.data, undefined);
  assertEquals(typeof r.erro, 'string');
});

Deno.test('texto livre, vazio e não-texto são recusados (sem lançar)', () => {
  for (const entrada of ['ontem', '', '   ', null, undefined, 123, {}]) {
    const r = separarTimestampDataHora(entrada);
    assertEquals(r.data, undefined, String(entrada));
    assertEquals(typeof r.erro, 'string');
  }
});

Deno.test('data e hora fora de faixa são recusadas', () => {
  assertEquals(separarTimestampDataHora('2026-13-20T08:00').data, undefined);
  assertEquals(separarTimestampDataHora('2026-11-20T25:00').data, undefined);
  assertEquals(separarTimestampDataHora('2026-11-20T08:75').data, undefined);
});

Deno.test('data zero-padded é preservada como string', () => {
  assertEquals(separarTimestampDataHora('2026-01-05T00:05:00-03:00'), { data: '2026-01-05', hora: '00:05' });
});

Deno.test('ehDataISO aceita AAAA-MM-DD real e recusa o resto', () => {
  assert(ehDataISO('2026-11-20'));
  assert(ehDataISO('2024-02-29'));
  assertFalse(ehDataISO('2026-02-30'));
  assertFalse(ehDataISO('2026-13-01'));
  assertFalse(ehDataISO('20/11/2026'));
  assertFalse(ehDataISO('2026-11-20T08:00'));
  assertFalse(ehDataISO(''));
  assertFalse(ehDataISO(null));
  assertFalse(ehDataISO(20261120));
});
