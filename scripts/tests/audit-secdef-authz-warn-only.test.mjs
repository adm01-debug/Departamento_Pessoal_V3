// Teste do contrato --warn-only do audit-secdef-authz.mjs (gate db-integrity-live).
//
// Em pull_request o gate roda com --warn-only. A correção de uma função
// SECURITY DEFINER insegura é uma migration, e o canonical-migrations.yml só
// aceita `apply` a partir de main: o gate lê o banco AO VIVO, então a PR
// traria a função já corrigida no código e ainda assim reprovaria. Sem o
// --warn-only toda PR que corrige uma função insegura é bloqueada por
// construção — o que empurra o time a desligar o gate.
//
// Roda o script de verdade, com `psql` falso no PATH devolvendo uma função
// SECURITY DEFINER exposta e sem marcador de autorização.
import { mkdtempSync, mkdirSync, copyFileSync, writeFileSync, chmodSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import path from 'node:path';

const RAIZ = path.resolve(import.meta.dirname, '../..');
const SEP = '\u0001';

function preparar() {
  const dir = mkdtempSync(path.join(tmpdir(), 'secdef-warn-only-'));
  mkdirSync(path.join(dir, 'scripts', 'lib'), { recursive: true });
  mkdirSync(path.join(dir, 'bin'), { recursive: true });
  copyFileSync(path.join(RAIZ, 'scripts', 'audit-secdef-authz.mjs'), path.join(dir, 'scripts', 'audit-secdef-authz.mjs'));
  copyFileSync(path.join(RAIZ, 'scripts', 'lib', 'audit-alvo.mjs'), path.join(dir, 'scripts', 'lib', 'audit-alvo.mjs'));

  // Uma função exposta, sem nenhum marcador de autorização: SELECT 1; devolve
  // a linha pronta do formato que o auditor consome.
  const linha = ['funcao_insegura', 'true', 'false', 'true', 'select 1;'].join(SEP);
  const psql = path.join(dir, 'bin', 'psql');
  writeFileSync(psql, `#!/bin/sh\nprintf '%s\\n' '${linha}'\nexit 0\n`);
  chmodSync(psql, 0o755);
  return dir;
}

function rodar(dir, args) {
  const r = spawnSync('node', [path.join(dir, 'scripts', 'audit-secdef-authz.mjs'), ...args], {
    encoding: 'utf8',
    env: {
      ...process.env,
      PATH: `${path.join(dir, 'bin')}:${process.env.PATH}`,
      DATABASE_URL: 'postgres://fake/db',
    },
  });
  return { status: r.status, out: `${r.stdout ?? ''}${r.stderr ?? ''}` };
}

test('sem --warn-only, função exposta sem autorização reprova', () => {
  const dir = preparar();
  const r = rodar(dir, ['--require-db']);
  assert.equal(r.status, 1, r.out);
  assert.match(r.out, /funcao_insegura/);
  assert.match(r.out, /SECURITY DEFINER atravessa o RLS/);
});

test('com --warn-only, o mesmo achado vira aviso e não reprova', () => {
  const dir = preparar();
  const r = rodar(dir, ['--require-db', '--warn-only']);
  assert.equal(r.status, 0, r.out);
  assert.match(r.out, /funcao_insegura/);
  assert.match(r.out, /--warn-only: aviso, não reprova/);
});

test('sem banco continua falhando fechado com --require-db, mesmo com --warn-only', () => {
  const dir = preparar();
  const r = spawnSync('node', [path.join(dir, 'scripts', 'audit-secdef-authz.mjs'), '--require-db', '--warn-only'], {
    encoding: 'utf8',
    env: { ...process.env, PATH: `${path.join(dir, 'bin')}:${process.env.PATH}`, DATABASE_URL: '', SUPABASE_DB_URL: '', PGHOST: '' },
  });
  assert.equal(r.status, 1, `${r.stdout ?? ''}${r.stderr ?? ''}`);
  assert.match(`${r.stdout ?? ''}${r.stderr ?? ''}`, /NAO AUDITADO/);
});

// Prova o encanamento: quem decide se o gate bloqueia é o ci.yml, e a flag
// não pode vazar para o push na main.
test('ci.yml só ativa --warn-only em pull_request', () => {
  const ci = readFileSync(path.join(RAIZ, '.github', 'workflows', 'ci.yml'), 'utf8');
  const linha = ci.split('\n').find((l) => l.includes('run: node scripts/audit-secdef-authz.mjs --require-db'));
  assert.ok(linha, 'passo do gate secdef-authz ausente no ci.yml');

  const [fixo, condicional] = linha.split('${{');
  assert.doesNotMatch(fixo, /--warn-only/, 'o comando fixo não pode ativar --warn-only: push na main precisa reprovar');
  assert.match(condicional ?? '', /github\.event_name == 'pull_request' && '--warn-only' \|\| ''/);
});
