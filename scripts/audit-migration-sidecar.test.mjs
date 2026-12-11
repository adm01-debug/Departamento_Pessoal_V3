import assert from 'node:assert/strict';
import test from 'node:test';

import { carimboDe, ehMigration, migrationsSemSidecar, sidecarDe } from './audit-migration-sidecar.mjs';

test('ehMigration ignora o proprio sidecar', () => {
  assert.equal(ehMigration('20261208090000_x.sql'), true);
  assert.equal(ehMigration('20261208090000_x.verify.sql'), false);
  assert.equal(ehMigration('leiame.md'), false);
});

test('sidecarDe troca a extensao .sql pelo par', () => {
  assert.equal(sidecarDe('20261208090000_x.sql'), '20261208090000_x.verify.sql');
});

test('carimboDe le os 14 digitos iniciais', () => {
  assert.equal(carimboDe('20261208090000_x.sql'), '20261208090000');
  assert.equal(carimboDe('sem_carimbo.sql'), null);
});

test('migration no diff da PR sem sidecar e cobrada', () => {
  const r = migrationsSemSidecar({
    migrations: ['20261208090000_x.sql'],
    existe: () => false,
    desde: '20261208000000',
    adicionadas: new Set(['20261208090000_x.sql']),
  });
  assert.deepEqual(r, ['20261208090000_x.sql']);
});

test('migration no diff da PR com sidecar passa', () => {
  const r = migrationsSemSidecar({
    migrations: ['20261208090000_x.sql'],
    existe: (n) => n === '20261208090000_x.verify.sql',
    desde: '20261208000000',
    adicionadas: new Set(['20261208090000_x.sql']),
  });
  assert.deepEqual(r, []);
});

test('o corte poupa o passivo antigo mesmo sem diff', () => {
  const r = migrationsSemSidecar({
    migrations: ['20260101000000_antiga.sql', '20261209000000_nova.sql'],
    existe: () => false,
    desde: '20261208000000',
  });
  assert.deepEqual(r, ['20261209000000_nova.sql']);
});

test('republicar uma migration antiga na PR nao passa pelo corte', () => {
  const r = migrationsSemSidecar({
    migrations: ['20260101000000_antiga.sql'],
    existe: () => false,
    desde: '20261208000000',
    adicionadas: new Set(['20260101000000_antiga.sql']),
  });
  assert.deepEqual(r, ['20260101000000_antiga.sql']);
});

test('desde null cobra todas -- usado no relatorio de passivo', () => {
  const r = migrationsSemSidecar({
    migrations: ['20200101000000_a.sql', '20261209000000_b.sql'],
    existe: () => false,
    desde: null,
  });
  assert.equal(r.length, 2);
});
