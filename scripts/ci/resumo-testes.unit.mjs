import assert from 'node:assert/strict';
import test from 'node:test';

import {
  lerCoberturaLinhas,
  lerIgnoradosDeno,
  lerResumoDeno,
  lerResumoVitest,
  limparAnsi,
  montarTabela,
} from './resumo-testes.mjs';

test('lerResumoDeno le a linha ok com ignored', () => {
  const r = lerResumoDeno('running 1 test\nok | 546 passed | 0 failed | 12 ignored (1s)');
  assert.deepEqual(r, { testes: 546, falhas: 0, ignorados: 12 });
});

test('lerResumoDeno trata ausencia de ignored como zero', () => {
  const r = lerResumoDeno('ok | 17 passed | 0 failed (9ms)');
  assert.deepEqual(r, { testes: 17, falhas: 0, ignorados: 0 });
});

test('lerResumoDeno le a linha FAILED', () => {
  const r = lerResumoDeno('FAILED | 3 passed | 2 failed | 1 ignored');
  assert.deepEqual(r, { testes: 3, falhas: 2, ignorados: 1 });
});

test('lerResumoDeno devolve null quando nao ha resumo', () => {
  assert.equal(lerResumoDeno('nada aqui'), null);
  assert.equal(lerResumoDeno(''), null);
});

test('lerResumoVitest le passed e skipped', () => {
  const r = lerResumoVitest('   Tests  7943 passed | 12 skipped (312s)');
  assert.deepEqual(r, { testes: 7943, falhas: 0, ignorados: 12 });
});

test('lerResumoVitest le failed antes de passed', () => {
  const r = lerResumoVitest('   Tests  2 failed | 7941 passed (312s)');
  assert.deepEqual(r, { testes: 7941, falhas: 2, ignorados: 0 });
});

test('lerResumoVitest ignora linhas que nao sao o resumo', () => {
  assert.equal(lerResumoVitest('Tests ...'), null);
});

test('lerCoberturaLinhas devolve o pct de linhas', () => {
  assert.equal(lerCoberturaLinhas({ total: { lines: { pct: 61.5 } } }), 61.5);
  assert.equal(lerCoberturaLinhas({}), null);
});

test('montarTabela marca ausencia como nao medido, nunca zero', () => {
  const t = montarTabela([
    { rotulo: 'React (src/**)', resumo: null, cobertura: null },
    { rotulo: 'Edge Functions', resumo: { testes: 546, falhas: 0, ignorados: 12 }, cobertura: null },
  ]);
  assert.match(t, /\| React \(src\/\*\*\) \| não medido \| não medido \| não medido \| não medido \|/u);
  assert.match(t, /\| Edge Functions \| 546 \| 0 \| 12 \| não medido \|/u);
});

test('limparAnsi remove os codigos de cor do deno', () => {
  // Medido: `deno test > log` grava `^[[33mignored^[[0m` -- sem isso o parser
  // lia "nao medido" para sempre.
  const bruto = 'calcular-folha: x ... \u001b[0m\u001b[33mignored\u001b[0m \u001b[38;5;245m(0ms)\u001b[0m';
  assert.equal(limparAnsi(bruto), 'calcular-folha: x ... ignored (0ms)');
});

test('lerResumoDeno le o formato com steps entre parenteses', () => {
  // Formato real da main: `ok | 528 passed (2 steps) | 0 failed | 20 ignored`.
  const r = lerResumoDeno('ok | 528 passed (2 steps) | 0 failed | 20 ignored (27s)');
  assert.deepEqual(r, { testes: 528, falhas: 0, ignorados: 20 });
});

test('lerResumoDeno le a linha ok real com cor', () => {
  const r = lerResumoDeno('\u001b[0m\u001b[32mok\u001b[0m | 528 passed (2 steps) | 0 failed | 20 ignored (27s)');
  assert.deepEqual(r, { testes: 528, falhas: 0, ignorados: 20 });
});

test('lerIgnoradosDeno qualifica o caso pelo arquivo de origem', () => {
  const log = [
    'running 2 tests from ./supabase/functions/_shared/x.test.ts',
    'a: convergem ... ok (1ms)',
    'b: sem tenant ... \u001b[33mignored\u001b[0m (0ms)',
    'running 1 test from ./supabase/functions/y.test.ts',
    'b: sem tenant ... ignored (0ms)',
  ].join('\n');
  assert.deepEqual(lerIgnoradosDeno(log), [
    './supabase/functions/_shared/x.test.ts::b: sem tenant',
    './supabase/functions/y.test.ts::b: sem tenant',
  ]);
});

test('lerIgnoradosDeno devolve lista vazia sem casos ignorados', () => {
  assert.deepEqual(lerIgnoradosDeno('ok | 3 passed | 0 failed'), []);
});
