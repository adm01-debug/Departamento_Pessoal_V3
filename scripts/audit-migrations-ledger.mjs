#!/usr/bin/env node
/**
 * Etapa 289 (achado DB-19) — mostra quais migrations da `main` nunca entraram
 * num lote do workflow canônico canônico e cruza, opcionalmente, com o ledger
 * do banco.
 *
 * POR QUE EXISTE
 * --------------
 * O único caminho de DDL em produção aplica uma lista FECHADA, escrita à mão
 * em `.github/workflows/canonical-migrations.yml` (`for migration in \ ...`),
 * reescrita a cada lote. Migration mergeada na `main` que ninguém cita no lote
 * não tem caminho de aplicação — e nada no CI apontava essa omissão.
 *
 * O QUE ESTE SCRIPT NÃO É
 * -----------------------
 * Não é o gate. `scripts/audit-schema-drift.mjs` já reprova migration sem
 * registro no ledger (com `--since` e `--warn-only`). Este script é
 * DIAGNÓSTICO: imprime listas para leitura humana, incluindo a comparação
 * repo × lote, que aquele gate não faz. Ter um segundo gate divergente seria
 * duas verdades sobre o mesmo assunto.
 *
 * NADA É APLICADO AQUI. A consulta ao ledger é leitura; para rodá-la no CI use
 * `.github/workflows/canonical-sql-diag.yml` (read-only, workflow_dispatch) e
 * passe a saída em `--ledger=<arquivo>` (uma versão por linha).
 *
 * USO
 * ---
 *   node scripts/audit-migrations-ledger.mjs
 *   node scripts/audit-migrations-ledger.mjs --since=20261001
 *   node scripts/audit-migrations-ledger.mjs --ledger=/tmp/ledger.txt --since=20261001
 *   node scripts/audit-migrations-ledger.mjs --json > relatorio.json
 *
 * Saída: 0 sempre (diagnóstico). `--fail-on-gap` muda para 1 quando houver
 * migration na `main` fora do lote, para uso futuro como gate.
 */

import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIGRATIONS_DIR = path.join(RAIZ, 'supabase', 'migrations');
const WORKFLOW_PADRAO = path.join(RAIZ, '.github', 'workflows', 'canonical-migrations.yml');

/** Carimbo (prefixo numérico) de um nome de migration, ou null. */
export function carimboDe(nomeArquivo) {
  const m = /^(\d+)_/.exec(nomeArquivo);
  return m ? m[1] : null;
}

/** Migrations do repositório: todos os `*.sql` exceto sidecars `*.verify.sql`. */
export function lerMigrationsDoRepo(dir = MIGRATIONS_DIR) {
  return readdirSync(dir)
    .filter((f) => f.endsWith('.sql') && !f.endsWith('.verify.sql'))
    .map(carimboDe)
    .filter(Boolean)
    .sort();
}

/**
 * Versões citadas no lote ativo do workflow (`for migration in \ ... do`).
 * Só as linhas ATIVAS: comentário cita muitos arquivos para explicar por que
 * saíram do lote, e contá-los como "entrou no lote" inverteria o diagnóstico.
 */
export function lerLoteDoWorkflow(caminho = WORKFLOW_PADRAO) {
  const texto = readFileSync(caminho, 'utf8');
  const linhas = texto.split(/\r?\n/);
  const inicio = linhas.findIndex((l) => /for\s+migration\s+in\s*\\?\s*$/.test(l));
  if (inicio === -1) {
    throw new Error(`Bloco "for migration in" não encontrado em ${caminho} — o formato do lote mudou.`);
  }
  const versoes = [];
  for (let i = inicio + 1; i < linhas.length; i += 1) {
    const l = linhas[i].trim();
    if (l === 'do' || l.startsWith('do ')) break;
    if (!l || l.startsWith('#')) continue;
    const carimbo = carimboDe(l.replace(/\\$/, '').trim());
    if (carimbo) versoes.push(carimbo);
  }
  return versoes.sort();
}

/** Saída do `canonical-sql-diag.yml` (psql -Atq, uma versão por linha). */
export function lerLedger(texto) {
  return texto
    .split(/\r?\n/)
    .map((l) => l.trim())
    .map((l) => carimboDe(l) ?? (/^\d{8,14}$/.test(l) ? l : null))
    .filter(Boolean)
    .sort();
}

export function comparar({ repo, lote, ledger = null, desde = null }) {
  const filtrar = (lista) => (desde ? lista.filter((v) => v >= desde) : lista);
  const repoFiltrado = filtrar(repo);
  const loteSet = new Set(lote);
  const ledgerSet = ledger ? new Set(ledger) : null;

  const foraDoLote = repoFiltrado.filter((v) => !loteSet.has(v));
  const resultado = {
    totalRepo: repo.length,
    totalLote: new Set(lote).size,
    escopo: repoFiltrado.length,
    desde,
    foraDoLote,
    noLedgerForaDoRepo: ledgerSet ? [...ledgerSet].filter((v) => !repo.includes(v)).sort() : null,
    foraDoLedger: ledgerSet ? repoFiltrado.filter((v) => !ledgerSet.has(v)) : null,
  };
  return resultado;
}

function lerArgumento(nome) {
  const arg = process.argv.find((a) => a.startsWith(`--${nome}=`));
  return arg ? arg.slice(nome.length + 3) : null;
}

function imprimirLista(titulo, lista) {
  console.log(`\n${titulo}: ${lista.length}`);
  lista.forEach((v) => console.log(`  - ${v}`));
}

function main() {
  const desde = lerArgumento('since');
  if (desde && !/^\d{8,14}$/.test(desde)) {
    console.error(`[ledger] --since inválido: "${desde}" (use AAAAMMDD ou a versão de 14 dígitos).`);
    return 1;
  }
  const caminhoLedger = lerArgumento('ledger');
  const caminhoWorkflow = lerArgumento('workflow') ?? WORKFLOW_PADRAO;
  const json = process.argv.includes('--json');
  const failOnGap = process.argv.includes('--fail-on-gap');

  const repo = lerMigrationsDoRepo();
  const lote = lerLoteDoWorkflow(caminhoWorkflow);
  const ledger = caminhoLedger ? lerLedger(readFileSync(caminhoLedger, 'utf8')) : null;

  if (repo.length === 0) {
    console.error(`[ledger] ERRO: nenhuma migration em ${MIGRATIONS_DIR} — diretório vazio ou caminho errado.`);
    return 1;
  }

  const r = comparar({ repo, lote, ledger, desde });

  if (json) {
    console.log(JSON.stringify(r, null, 2));
  } else {
    console.log(`[ledger] migrations no repositório: ${r.totalRepo}`);
    console.log(`[ledger] migrations no lote do workflow: ${r.totalLote}`);
    if (desde) console.log(`[ledger] escopo --since=${desde}: ${r.escopo} migration(ões) avaliadas`);
    imprimirLista('[ledger] na main e FORA do lote do workflow', r.foraDoLote);
    if (r.foraDoLedger) {
      imprimirLista('[ledger] no repositório e FORA do ledger do banco', r.foraDoLedger);
      imprimirLista('[ledger] no ledger e SEM arquivo no repositório', r.noLedgerForaDoRepo);
    } else {
      console.log('\n[ledger] ledger do banco não fornecido — comparação com o banco NÃO executada.');
      console.log(
        '[ledger] gere com canonical-sql-diag.yml: SELECT version FROM supabase_migrations.schema_migrations ORDER BY version;'
      );
    }
    console.log(
      '\n[ledger] "fora do lote" prova que a migration não entrou em lote; NÃO prova que não foi aplicada.' +
        '\n[ledger] Algumas podem ser no-op (objeto já existe) e outras reverteriam correções posteriores.' +
        '\n[ledger] Nada é aplicado por este script: a decisão é do dono, com o relatório em mãos.'
    );
  }

  if (failOnGap && r.foraDoLote.length > 0) return 1;
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  process.exit(main());
}
