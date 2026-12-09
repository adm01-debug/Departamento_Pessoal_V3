import assert from 'node:assert/strict';
import { test } from 'node:test';

import { carimboDe, comparar, lerLedger, lerLoteDoWorkflow, lerMigrationsDoRepo } from './audit-migrations-ledger.mjs';

test('carimboDe extrai o prefixo numérico e ignora nome sem carimbo', () => {
  assert.equal(carimboDe('20261203150000_storage_drop.sql'), '20261203150000');
  assert.equal(carimboDe('001_legado.sql'), '001');
  assert.equal(carimboDe('sem_carimbo.sql'), null);
});

test('lerMigrationsDoRepo ignora sidecar .verify.sql', () => {
  const repo = lerMigrationsDoRepo();
  assert.ok(repo.length > 1000, `esperava mais de 1000 migrations, veio ${repo.length}`);
  assert.equal(
    repo.some((v) => v === '20261203150000'),
    true
  );
});

test('lerLoteDoWorkflow lê só linhas ativas, não comentários nem casos documentados', () => {
  const lote = lerLoteDoWorkflow();
  assert.ok(lote.length >= 30, `esperava ao menos 30 arquivos no lote, veio ${lote.length}`);
  assert.ok(lote.includes('20261203150000'), 'lote deve conter 20261203150000');
  // 20260912140000 aparece apenas em comentário (caso que reverteria correção) — não é lote.
  assert.equal(lote.includes('20260912140000'), false);
});

test('lerLedger aceita saída do psql e ignora cabeçalho/linhas vazias', () => {
  const ledger = lerLedger('version\n20261201000000\n\n20261203150000\n');
  assert.deepEqual(ledger, ['20261201000000', '20261203150000']);
});

test('comparar separa fora do lote, fora do ledger e órfãs do ledger', () => {
  const r = comparar({
    repo: ['20261201000000', '20261203150000', '20261205000000'],
    lote: ['20261203150000'],
    ledger: ['20261201000000', '20260901000000'],
  });
  assert.deepEqual(r.foraDoLote, ['20261201000000', '20261205000000']);
  assert.deepEqual(r.foraDoLedger, ['20261203150000', '20261205000000']);
  assert.deepEqual(r.noLedgerForaDoRepo, ['20260901000000']);
});

test('comparar aplica --since e não inventa comparação de ledger quando ausente', () => {
  const r = comparar({ repo: ['20260101000000', '20261205000000'], lote: [], desde: '20261001' });
  assert.equal(r.escopo, 1);
  assert.deepEqual(r.foraDoLote, ['20261205000000']);
  assert.equal(r.foraDoLedger, null);
  assert.equal(r.noLedgerForaDoRepo, null);
});
