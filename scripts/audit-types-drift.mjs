#!/usr/bin/env node

/**
 * Ratchet de drift: tabela criada em migration/baseline sem entrada em
 * `src/integrations/supabase/types.ts`.
 *
 * Cada tabela nova sem tipo correspondente é uma janela para queries
 * untyped (`.from('qualquer_coisa' as never)` / casts manuais). O baseline
 * versionado lista as tabelas já divergentes; novas divergências reprovam.
 *
 * Limitação conhecida: types.ts é gerado por `supabase gen types` e só pode
 * ficar 100% correto quando o schema vivo estiver reconciliado com o repo.
 * Por isso o baseline existe — cobre o estado atual sem fingir que ele é zero.
 *
 * Uso:
 *   node scripts/audit-types-drift.mjs            # falha se surgiu divergência nova
 *   node scripts/audit-types-drift.mjs --write    # regrava o baseline (após revisar)
 */
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const baselinePath = resolve(root, 'scripts/.types-drift-baseline.json');
const write = process.argv.includes('--write');

// Palavras-chave SQL que podem aparecer logo após "CREATE TABLE" em DDL
// incomum (partições, tabelas temporárias de teste) — nunca são nomes de tabela.
const KEYWORDS = new Set([
  'for',
  'if',
  'in',
  'to',
  'was',
  'with',
  'do',
  'does',
  'as',
  'on',
  'of',
  'or',
  'the',
  'a',
  'and',
  'not',
  'is',
  'temp',
  'temporary',
  'unlogged',
]);

function stripComments(sql) {
  // Um passo só, da esquerda para a direita: em três passes, um `--` ou `/*`
  // DENTRO de um literal ('passo 1 -- início') era cortado como comentário,
  // deixava a aspa sem par e o passe de literais engolia o SQL seguinte até a
  // próxima aspa -- escondendo o CREATE TABLE que vinha no meio.
  // Literais '...': COMMENT ON FUNCTION IS '... CREATE TABLE no schema ...'
  // gerava falso positivo de tabela. '' escapado é preservado.
  return sql.replace(/--[^\n]*|\/\*[\s\S]*?\*\/|'(?:[^']|'')*'/g, (token) => (token[0] === "'" ? "''" : ''));
}

function collect(dir) {
  const sqls = [];
  const walk = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = resolve(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith('.sql')) sqls.push(readFileSync(p, 'utf8'));
    }
  };
  try {
    walk(dir);
  } catch (err) {
    if (err.code === 'ENOENT') return '';
    throw err;
  }
  return sqls.map(stripComments).join('\n');
}

const allSql = collect(resolve(root, 'supabase/migrations')) + '\n' + collect(resolve(root, 'supabase/baseline'));

// Nomes com aspas duplas ("public"."tabela", formato do baseline canônico)
// ou sem — sem suportar aspas, toda tabela do baseline ficava invisível.
// Captura o schema quando qualificado: só tabelas de `public` (ou sem
// schema, que resolvem em public) têm tipo gerado em types.ts — objetos
// de auth./storage./partições internas não entram no `created`.
const created = new Set();
for (const m of allSql.matchAll(/CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:"?(\w+)"?\.)?"?(\w+)"?/gi)) {
  if (m[1] && m[1].toLowerCase() !== 'public') continue;
  created.add(m[2].toLowerCase());
}
const dropped = new Set();
for (const m of allSql.matchAll(/DROP\s+TABLE\s+(?:IF\s+EXISTS\s+)?(?:"?(\w+)"?\.)?"?(\w+)"?/gi)) {
  if (m[1] && m[1].toLowerCase() !== 'public') continue;
  dropped.add(m[2].toLowerCase());
}
const live = [...created].filter((t) => !dropped.has(t) && !KEYWORDS.has(t)).sort((a, b) => a.localeCompare(b));

const types = readFileSync(resolve(root, 'src/integrations/supabase/types.ts'), 'utf8');
const tablesSection = types.includes('Tables: {') ? types.split('Tables: {')[1].split('Functions:')[0] : types;
const typed = new Set();
for (const m of tablesSection.matchAll(/^\s{6}(\w+):\s*\{$/gm)) {
  typed.add(m[1].toLowerCase());
}

// Guard de false-green: sem nenhuma tabela no SQL, o gate não avalia nada
if (live.length === 0) {
  console.error(
    '❌ audit-types-drift: nenhuma tabela encontrada nas migrations — verifique supabase/migrations/ e supabase/baseline/'
  );
  process.exit(1);
}

const missing = live.filter((t) => !typed.has(t)).sort((a, b) => a.localeCompare(b));

/** Dias sem o baseline descer acima dos quais o script avisa. */
const DIAS_DE_ESTAGNACAO = 30;

if (write) {
  writeFileSync(
    baselinePath,
    JSON.stringify({ atualizadoEm: new Date().toISOString().slice(0, 10), tabelas: missing }, null, 2) + '\n'
  );
  console.log(`✅ Baseline gravado: ${missing.length} tabela(s) sem tipo.`);
  process.exit(0);
}

// Formato canônico: `{ atualizadoEm, tabelas }`. Array puro é o formato
// legado (sem data, sem meta) e continua aceito para não quebrar fork antigo.
let baselineData;
try {
  baselineData = JSON.parse(readFileSync(baselinePath, 'utf8'));
} catch {
  console.error(`❌ Baseline não encontrado em ${baselinePath}. Rode com --write para criar.`);
  process.exit(1);
}
const baseline = Array.isArray(baselineData) ? baselineData : (baselineData.tabelas ?? []);
const atualizadoEm = Array.isArray(baselineData) ? null : (baselineData.atualizadoEm ?? null);

if (!Array.isArray(baseline)) {
  console.error('❌ Baseline inválido: `tabelas` deve ser lista. Rode com --write.');
  process.exit(1);
}

const baselineSet = new Set(baseline);
const newMissing = missing.filter((t) => !baselineSet.has(t));
const resolved = baseline.filter((t) => !missing.includes(t));

/**
 * Baseline é dívida congelada: sem prazo, ele vira o teto permanente. Este
 * aviso é o prazo — não reprova (o dono decide o investimento), mas fica no
 * log de todo run até o baseline descer.
 */
function avisoDeEstagnacao() {
  const dias = atualizadoEm
    ? Math.floor((Date.now() - new Date(`${atualizadoEm}T00:00:00Z`).getTime()) / 86_400_000)
    : null;
  if (dias === null) {
    console.log('⚠️  Baseline sem `atualizadoEm` (formato legado) — impossível medir estagnação.');
    return;
  }
  if (dias > DIAS_DE_ESTAGNACAO) {
    console.log(
      `⚠️  Baseline parado há ${dias} dias (desde ${atualizadoEm}, limite ${DIAS_DE_ESTAGNACAO}). ` +
        'Meta: reduzir a cada lote.'
    );
  }
}

if (newMissing.length === 0) {
  console.log(
    `✅ Drift de tipos sob controle: ${missing.length}/${live.length} tabela(s) sem tipo ` +
      `(${baseline.length} no baseline).`
  );
  console.log(
    `🎯 Baseline atual ${baseline.length}; meta: reduzir a cada lote — tabela que ganhar tipo ` +
      'em types.ts sai da lista no mesmo PR (`--write`).'
  );
  avisoDeEstagnacao();
  if (resolved.length > 0) {
    console.log(
      `ℹ️  ${resolved.length} tabela(s) do baseline já têm tipo — rode com --write para reduzir o baseline:`,
      resolved.join(', ')
    );
  }
  process.exit(0);
}

console.error(`❌ ${newMissing.length} tabela(s) nova(s) sem entrada em types.ts:`);
for (const t of newMissing) console.error(`   - ${t}`);
console.error(
  '\nCorrija regenerando os tipos (scripts/regenerate-supabase-types.sh) ou, se a tabela\n' +
    'for intencionalmente interna/descartada, documente a exceção no baseline com --write.'
);
process.exit(1);
