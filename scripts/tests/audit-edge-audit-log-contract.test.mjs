#!/usr/bin/env node

import { copyFileSync, mkdtempSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const checker = resolve('scripts/audit-edge-audit-log-contract.mjs');
const actionContract = resolve('supabase/migrations/20260912206000_p1_audit_action_contract.sql');
const fixtureRoot = mkdtempSync(join(tmpdir(), 'edge-audit-contract-'));
const fixtureActionContract = join(fixtureRoot, 'supabase/migrations/20260912206000_p1_audit_action_contract.sql');
mkdirSync(dirname(fixtureActionContract), { recursive: true });
copyFileSync(actionContract, fixtureActionContract);
// O auditor resolve a definicao VIGENTE (a ultima migration que recria a
// constraint), nao so a base: sem replicar as revisoes aprovadas, qualquer
// acao adicionada depois da 20260912206000 (AUTO_PURGE, ENVIO_IA...) faz o
// fixture parecer regressao. Sincroniza todas as migrations reais.
copyFileSync(resolve('package.json'), join(fixtureRoot, 'package.json'));
for (const name of readdirSync(resolve('supabase/migrations'))) {
  if (!name.endsWith('.sql')) continue;
  copyFileSync(resolve('supabase/migrations', name), join(fixtureRoot, 'supabase/migrations', name));
}

function runFixture(source) {
  const target = join(fixtureRoot, 'supabase/functions/example/index.ts');
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, source);
  return spawnSync(process.execPath, [checker], {
    cwd: fixtureRoot,
    encoding: 'utf8',
  });
}

try {
  const valid = runFixture(`
    const audit = client.from('audit_log');
    await audit.insert({
      tabela: 'folhas_pagamento', registro_id: 'f1',
      empresa_id: 'e1', acao: 'PAYROLL_CLOSE'
    });
  `);
  if (valid.status !== 0 || !valid.stdout.includes('checked_inserts=1')) {
    throw new Error(`valid alias was not inspected:\n${valid.stdout}${valid.stderr}`);
  }

  const invalid = runFixture(`
    const audit = client.from('audit_log');
    await audit.insert({ tabela: 'folhas_pagamento', acao: 'NOT_ALLOWED' });
  `);
  if (
    invalid.status === 0 ||
    !invalid.stderr.includes('coluna obrigatória ausente em audit_log: registro_id') ||
    !invalid.stderr.includes('acao incompatível com audit_log_acao_check: NOT_ALLOWED')
  ) {
    throw new Error(`invalid alias escaped the checker:\n${invalid.stdout}${invalid.stderr}`);
  }

  const shorthand = runFixture(`
    const acao = 'PAYROLL_CLOSE';
    await client.from('audit_log').insert({
      tabela: 'folhas_pagamento', registro_id: 'f1', acao
    });
  `);
  if (shorthand.status === 0 || !shorthand.stderr.includes('acao de audit_log deve ser uma constante auditável')) {
    throw new Error(`shorthand action escaped the checker:\n${shorthand.stdout}${shorthand.stderr}`);
  }

  // Um INSERT válido ao lado mantém checked > 0: sem ele o guard de "nenhum
  // INSERT encontrado" reprovaria por outro motivo e mascararia o escape.
  const validInsert = `
    await client.from('audit_log').insert({ tabela: 't', registro_id: 'r', acao: 'INSERT' });
  `;
  const escapes = {
    'template literal table name': 'await client.from(`audit_log`).insert({ tabela: "t", acao: "NOT_ALLOWED" });',
    upsert: `await client.from('audit_log').upsert({ tabela: 't', acao: 'NOT_ALLOWED' });`,
  };
  for (const [name, source] of Object.entries(escapes)) {
    const escaped = runFixture(validInsert + source);
    if (
      escaped.status === 0 ||
      !escaped.stderr.includes('coluna obrigatória ausente em audit_log: registro_id') ||
      !escaped.stderr.includes('acao incompatível com audit_log_acao_check: NOT_ALLOWED')
    ) {
      throw new Error(`${name} escaped the checker:\n${escaped.stdout}${escaped.stderr}`);
    }
  }

  console.log('EDGE_AUDIT_LOG_ALIAS_TEST_OK');
} finally {
  rmSync(fixtureRoot, { recursive: true, force: true });
}
