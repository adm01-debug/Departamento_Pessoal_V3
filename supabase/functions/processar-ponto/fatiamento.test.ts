import { assert, assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { cabeProximoBloco, diaInicial, diasDoPeriodo, filaDoDia } from './fatiamento.ts';

const colabs = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }];

Deno.test('filaDoDia devolve tudo quando não é dia de retomada', () => {
  assertEquals(filaDoDia(colabs, false, 'b').length, 4);
});

Deno.test('filaDoDia devolve tudo quando não há cursor', () => {
  assertEquals(filaDoDia(colabs, true, null).length, 4);
});

Deno.test('filaDoDia retoma depois do cursor no dia de retomada', () => {
  assertEquals(filaDoDia(colabs, true, 'b').map((c) => c.id), ['c', 'd']);
});

Deno.test('filaDoDia devolve vazio quando o cursor é o último', () => {
  assertEquals(filaDoDia(colabs, true, 'd').length, 0);
});

Deno.test('diaInicial usa 0 sem retomada', () => {
  assertEquals(diaInicial('2026-10-01', null, 31), 0);
});

Deno.test('diaInicial resolve o deslocamento dentro do período', () => {
  assertEquals(diaInicial('2026-10-01', '2026-10-11', 31), 10);
});

Deno.test('diaInicial ignora data fora do período', () => {
  assertEquals(diaInicial('2026-10-01', '2026-09-20', 31), 0);
  assertEquals(diaInicial('2026-10-01', '2026-11-20', 31), 0);
});

Deno.test('cabeProximoBloco respeita a fronteira exata', () => {
  assert(cabeProximoBloco(195, 5, 200));
  assert(!cabeProximoBloco(195, 10, 200));
  assert(cabeProximoBloco(0, 5, 200));
});
Deno.test('diasDoPeriodo conta o período inclusivo', () => {
  assertEquals(diasDoPeriodo('2026-10-01', '2026-10-31'), 31);
  assertEquals(diasDoPeriodo('2026-10-01', '2026-10-01'), 1);
});

Deno.test('diasDoPeriodo recusa dataFim anterior a dataInicio (etapa 206)', () => {
  assertEquals(diasDoPeriodo('2026-10-31', '2026-10-01'), null);
});

Deno.test('diasDoPeriodo recusa data que nao resolve', () => {
  assertEquals(diasDoPeriodo('nao-e-data', '2026-10-01'), null);
});
