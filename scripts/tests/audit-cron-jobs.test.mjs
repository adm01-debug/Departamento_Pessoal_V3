// Contrato do gate do pg_cron (etapa 290, achado DB-15): a diferenca entre "nenhuma rotina
// agendada" e "nao consigo ver as rotinas" tem de cair para lados opostos do veredito.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { avaliar, SECOES } from '../audit-cron-jobs.mjs';

test('sem a view de auditoria, o gate avisa e nao reprova por divida conhecida', () => {
  const v = avaliar({ view: { existe: false } }, { view: 'relation does not exist' });
  assert.equal(v.codigo, 0);
  assert.match(v.mensagens[0], /^::warning::/);
  assert.match(v.mensagens[0], /20261211200000_ci_auditor_leitura_cron/);
});

test('view no ar e zero jobs e leitura cega: reprova', () => {
  const v = avaliar({ view: { existe: true }, jobs: { total: 0, inativos: [] } });
  assert.equal(v.codigo, 1);
  assert.match(v.mensagens[0], /cega/);
});

test('view responde mas a secao de jobs falhou: reprova citando o motivo', () => {
  const v = avaliar({ view: { existe: true } }, { jobs: 'permission denied for schema auditoria_ci' });
  assert.equal(v.codigo, 1);
  assert.match(v.mensagens[0], /permission denied/);
});

test('rotina desativada reprova nomeando o job', () => {
  const v = avaliar({ view: { existe: true }, jobs: { total: 42, inativos: ['dp-retention-anonymize-90d'] } });
  assert.equal(v.codigo, 1);
  assert.match(v.mensagens[0], /dp-retention-anonymize-90d/);
});

test('tudo ativo passa com o total medido', () => {
  const v = avaliar({ view: { existe: true }, jobs: { total: 42, inativos: [] } });
  assert.equal(v.codigo, 0);
  assert.match(v.mensagens[0], /42 rotinas/);
});

test('as duas secoes devolvem a coluna j e so leem', () => {
  assert.equal(SECOES.length, 2);
  for (const s of SECOES) {
    assert.match(s.sql, /\bAS j\b/);
    assert.doesNotMatch(s.sql, /\b(INSERT|UPDATE|DELETE|TRUNCATE|DROP|ALTER|CREATE|GRANT)\b/i);
  }
});
