import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

// Roda o psql-lote.sh de verdade com um psql de mentira, que responde uma linha de `respostas` por chamada.
const SCRIPT = resolve(import.meta.dirname, '../db/psql-lote.sh');
const WORKFLOW = resolve(import.meta.dirname, '../../.github/workflows/canonical-migrations.yml');
const TRAVA = 'psql:lote.sql:7: ERROR:  deadlock detected';
const ESPERA = 'ERROR:  canceling statement due to lock timeout';
const LOTE = 'BEGIN;\nSELECT 1;\nCOMMIT;\n';

function rodar(respostas, sql = LOTE) {
  const dir = mkdtempSync(join(tmpdir(), 'lote-'));
  writeFileSync(join(dir, 'respostas'), respostas.join('\n') + '\n');
  writeFileSync(
    join(dir, 'psql'),
    `#!/usr/bin/env bash
n=$(( $(cat '${dir}/n' 2>/dev/null || echo 0) + 1 )); echo $n > '${dir}/n'
cat > "${dir}/entrada$n"; echo "$*" > '${dir}/argumentos'
r=$(sed -n "\${n}p" '${dir}/respostas')
[ "$r" = ok ] && { echo saida; exit 0; }
echo "$r" >&2; exit 3
`
  );
  chmodSync(join(dir, 'psql'), 0o755);
  const r = spawnSync('bash', [SCRIPT, 'postgres://alvo', '-X'], {
    input: sql,
    encoding: 'utf8',
    env: { PATH: `${dir}:${process.env.PATH}`, LOTE_ESPERA: '0' },
  });
  const ler = (nome) => readFileSync(join(dir, nome), 'utf8');
  const chamadas = Number(ler('n'));
  return { ...r, chamadas, ler, entradas: Array.from({ length: chamadas }, (_, i) => ler(`entrada${i + 1}`)) };
}

test('sem trava roda uma vez, com os mesmos argumentos e o mesmo SQL', () => {
  const r = rodar(['ok']);
  assert.deepEqual([r.status, r.chamadas, r.stdout, r.ler('argumentos').trim()], [0, 1, 'saida\n', 'postgres://alvo -X']);
  assert.deepEqual(r.entradas, [LOTE]);
});

test('deadlock e espera de trava: repete a transação inteira', () => {
  const r = rodar([TRAVA, ESPERA, 'ok']);
  assert.deepEqual([r.status, r.chamadas], [0, 3]);
  assert.deepEqual(r.entradas, [LOTE, LOTE, LOTE]);
  assert.match(r.stdout, /Repetindo \(3 de 5\)/);
});

test('desiste na quinta e devolve o erro do psql', () => {
  const r = rodar(Array(9).fill(TRAVA));
  assert.deepEqual([r.status, r.chamadas], [3, 5]);
  assert.match(r.stderr, /deadlock detected/);
});

test('outro erro sai na hora', () => {
  const r = rodar(['ERROR:  relation "x" does not exist', 'ok']);
  assert.deepEqual([r.status, r.chamadas], [3, 1]);
});

test('lote com COMMIT próprio no meio não se repete: parte dele pode ter ficado gravada', () => {
  assert.equal(rodar([TRAVA, 'ok'], 'BEGIN;\nBEGIN;\nSELECT 1;\ncommit;\nSELECT 2;\nCOMMIT;\n').chamadas, 1);
  const arquivo = join(mkdtempSync(join(tmpdir(), 'mig-')), 'a.sql');
  writeFileSync(arquivo, 'BEGIN;\nSELECT 1;\nCOMMIT;\n');
  assert.equal(rodar([TRAVA, 'ok'], `BEGIN;\n\\i ${arquivo}\nCOMMIT;\n`).chamadas, 1);
});

test('END de função não é COMMIT', () => {
  assert.equal(rodar([TRAVA, 'ok'], 'BEGIN;\nDO $$ BEGIN\n  NULL;\nEND;\n$$;\nROLLBACK;\n').chamadas, 2);
});

test('simular e aplicar usam a repetição, com limite de espera por trava', () => {
  const y = readFileSync(WORKFLOW, 'utf8');
  assert.equal(y.split('| scripts/db/psql-lote.sh "$SUPABASE_DB_URL"').length, 3);
  assert.equal(y.split("SET LOCAL lock_timeout = '15s';").length, 3);
});
