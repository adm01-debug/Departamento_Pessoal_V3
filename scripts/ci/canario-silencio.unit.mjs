import assert from 'node:assert/strict';
import test from 'node:test';

import { LIMITE_HORAS_PADRAO, deveAlertar } from './canario-silencio.mjs';

const AGORA = Date.parse('2026-12-08T12:00:00Z');

test('LIMITE_HORAS_PADRAO e 72', () => {
  assert.equal(LIMITE_HORAS_PADRAO, 72);
});

test('nao alerta quando nao existe deploy de producao', () => {
  const r = deveAlertar({ ultimoDeployEm: null, agora: AGORA });
  assert.equal(r.alertar, false);
  assert.match(r.motivo, /nenhum deploy/u);
});

test('alerta quando nunca houve run bem-sucedido do canario', () => {
  const r = deveAlertar({ ultimoDeployEm: '2026-12-01T00:00:00Z', ultimoSmokeEm: null, agora: AGORA });
  assert.equal(r.alertar, true);
  assert.match(r.motivo, /nenhum run bem-sucedido/u);
});

test('nao alerta quando o canario rodou depois do deploy', () => {
  const r = deveAlertar({
    ultimoDeployEm: '2026-12-06T00:00:00Z',
    ultimoSmokeEm: '2026-12-06T00:05:00Z',
    agora: AGORA,
  });
  assert.equal(r.alertar, false);
});

test('nao alerta quando o deploy e recente, mesmo sem canario depois dele', () => {
  const r = deveAlertar({
    ultimoDeployEm: '2026-12-08T06:00:00Z',
    ultimoSmokeEm: '2026-12-01T00:00:00Z',
    agora: AGORA,
  });
  assert.equal(r.alertar, false);
  assert.match(r.motivo, /dentro do prazo/u);
});

test('alerta quando o deploy passou do prazo sem canario', () => {
  const r = deveAlertar({
    ultimoDeployEm: '2026-12-04T00:00:00Z',
    ultimoSmokeEm: '2026-12-01T00:00:00Z',
    agora: AGORA,
  });
  assert.equal(r.alertar, true);
  assert.match(r.motivo, /108\.0h/u);
});

test('data de deploy ilegivel nao vira alarme falso', () => {
  const r = deveAlertar({ ultimoDeployEm: 'ontem', agora: AGORA });
  assert.equal(r.alertar, false);
  assert.match(r.motivo, /ilegivel/u);
});
