#!/usr/bin/env node

/**
 * Edge Function nova não pode nascer sem teste — o número de funções sem
 * teste só pode diminuir.
 *
 * Conta os diretórios de topo em `supabase/functions/` (exceto `_shared`,
 * que é biblioteca compartilhada e não uma função) que não têm nenhum
 * arquivo `*_test.ts`/`*.test.ts` em si ou em subpasta, e compara com o
 * baseline versionado. Regra do script é "existe arquivo de teste": a
 * qualidade do teste é problema da etapa 275, não daqui.
 *
 * Uso:
 *   node scripts/ratchet-edge-tests.mjs            # falha se o número subiu
 *   node scripts/ratchet-edge-tests.mjs --write    # grava o baseline (só após revisar a redução)
 *   node scripts/ratchet-edge-tests.mjs --list     # só lista, sem comparar
 */
import { readdir, readFile, stat, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const functionsDir = resolve(root, 'supabase/functions');
const baselinePath = resolve(root, 'scripts/.edge-tests-baseline.json');
const write = process.argv.includes('--write');
const listOnly = process.argv.includes('--list');

const IGNORED_DIRS = new Set(['_shared']);

/** Coleta recursivamente os nomes de arquivos de teste de um diretório. */
async function hasTestFiles(dir) {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return false;
  }
  for (const entry of entries) {
    if (entry.isFile() && /(_test|\.test)\.ts$/.test(entry.name)) return true;
  }
  for (const entry of entries) {
    if (entry.isDirectory() && (await hasTestFiles(join(dir, entry.name)))) return true;
  }
  return false;
}

const entries = await readdir(functionsDir, { withFileTypes: true }).catch(() => []);
const functions = entries
  .filter((e) => e.isDirectory() && !e.name.startsWith('.') && !e.name.startsWith('_'))
  .map((e) => e.name)
  .sort();

// Garantia estrutural: nenhuma função encontrada indica pasta movida ou glob
// quebrado — sem este check o ratchet reportaria "sem regressão" com 0 funções.
if (functions.length === 0) {
  console.error('❌ [ratchet-edge-tests] Nenhum diretório de função em supabase/functions/ — isso não é normal.');
  process.exit(1);
}

/** @type {string[]} */
const semTeste = [];
for (const name of functions) {
  const dir = join(functionsDir, name);
  if (!(await stat(dir).catch(() => null))) continue;
  if (!(await hasTestFiles(dir))) semTeste.push(name);
}

if (listOnly) {
  console.log(`sem teste (${semTeste.length} de ${functions.length}):`);
  for (const name of semTeste) console.log(`  - ${name}`);
  process.exit(0);
}

if (write) {
  await writeFile(baselinePath, `${JSON.stringify({ total: semTeste.length, funcoes: semTeste }, null, 2)}\n`, 'utf8');
  console.log(`✅ [ratchet-edge-tests] baseline gravado: ${semTeste.length} função(ões) sem teste.`);
  process.exit(0);
}

const baseline = JSON.parse(await readFile(baselinePath, 'utf8').catch(() => 'null'));
if (!baseline || typeof baseline.total !== 'number') {
  console.error('❌ [ratchet-edge-tests] baseline ausente ou inválido — rode com --write depois de revisar.');
  process.exit(1);
}

if (semTeste.length > baseline.total) {
  const conhecidas = new Set(baseline.funcoes ?? []);
  const novas = semTeste.filter((name) => !conhecidas.has(name));
  console.error(`❌ [ratchet-edge-tests] ${semTeste.length} função(ões) sem teste (${baseline.total} no baseline).`);
  if (novas.length > 0) {
    console.error('   Função(ões) nova(s) sem teste:');
    for (const name of novas) console.error(`     - supabase/functions/${name}`);
  } else {
    console.error('   Nomes conhecidos voltaram a ficar sem teste:');
    for (const name of semTeste) console.error(`     - supabase/functions/${name}`);
  }
  console.error('   Escreva o teste da função (ex.: supabase/functions/<nome>/<algo>_test.ts, via `deno test`).');
  process.exit(1);
}

if (semTeste.length < baseline.total) {
  console.log(
    `✅ [ratchet-edge-tests] ${semTeste.length} função(ões) sem teste (${baseline.total} no baseline). Redução não gravada — rode com --write para fixar.`
  );
  process.exit(0);
}

console.log(`✅ [ratchet-edge-tests] ${semTeste.length} função(ões) sem teste (${baseline.total} no baseline).`);
