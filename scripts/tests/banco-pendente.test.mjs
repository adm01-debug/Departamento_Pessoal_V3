import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { arquivosDaLista, pendentes } from '../ci/banco-pendente.mjs';

const RAIZ = resolve(import.meta.dirname, '../..');
const SCRIPT = join(RAIZ, 'scripts/ci/banco-pendente.mjs');
const LISTA = arquivosDaLista(readFileSync(join(RAIZ, '.github/workflows/canonical-migrations.yml'), 'utf8'));
const AGORA = Date.parse('2026-12-28T20:00:00Z');
const ha = (min) => AGORA - min * 60_000;

test('banco em dia: nada pendente', () => {
  assert.deepEqual(pendentes({ lista: ['1_a.sql', '2_b.sql'], ledger: ['1', '2', '9'], entrouEm: () => ha(999), agora: AGORA }), []);
});

test('só vence depois do prazo', () => {
  const r = pendentes({
    lista: ['1_a.sql', '2_b.sql', '3_c.sql'],
    ledger: ['1'],
    entrouEm: (a) => ha(a === '2_b.sql' ? 30 : 31),
    agora: AGORA,
  });
  assert.deepEqual(r, [
    { arquivo: '2_b.sql', minutos: 30, vencida: false },
    { arquivo: '3_c.sql', minutos: 31, vencida: true },
  ]);
});

test('sem saber quando entrou, não se declara em dia', () => {
  assert.throws(() => pendentes({ lista: ['1_a.sql'], ledger: [], entrouEm: () => NaN, agora: AGORA }), /não achei quando/);
});

test('lista: ignora comentário, para no "do" e recusa formato desconhecido', () => {
  const texto = ['x', '          for migration in \\', '          # 0_velha.sql \\', '          1_a.sql \\', '          2_b.sql', '          do', '          3_fora.sql'];
  assert.deepEqual(arquivosDaLista(texto.join('\n')), ['1_a.sql', '2_b.sql']);
  assert.throws(() => arquivosDaLista('nada'), /formato da lista/);
  assert.throws(() => arquivosDaLista('for migration in \\\n do'), /vazia/);
});

test('a lista oficial de hoje é lida', () => {
  assert.ok(LISTA.length > 100);
  assert.ok(LISTA.includes('20261227160000_gravacoes_que_falhavam.sql'));
});

/** Roda o script de verdade com psql e gh de mentira. */
function rodar({ banco, entrou = '2026-01-01T00:00:00Z', falhaNoBanco = false, url = 'postgres://u:senha-que-nao-pode-aparecer@h/b' }) {
  const bin = mkdtempSync(join(tmpdir(), 'bp-'));
  writeFileSync(join(bin, 'ledger'), banco.join('\n'));
  writeFileSync(join(bin, 'psql'), falhaNoBanco ? '#!/bin/sh\necho "falhou $1" >&2\nexit 2\n' : `#!/bin/sh\ncat ${bin}/ledger\n`);
  writeFileSync(join(bin, 'gh'), `#!/bin/sh\necho '["${entrou}"]'\n`);
  for (const f of ['psql', 'gh']) chmodSync(join(bin, f), 0o755);
  const r = spawnSync(process.execPath, [SCRIPT], {
    encoding: 'utf8',
    env: { PATH: `${bin}:/usr/bin:/bin`, REPO: 'dono/repo', ...(url ? { DATABASE_URL: url } : {}) },
  });
  return { codigo: r.status, saida: r.stdout + r.stderr };
}
const versoes = LISTA.map((a) => a.split('_')[0]);

test('ponta a ponta: em dia aprova; falta antiga reprova; falta recente espera', () => {
  assert.equal(rodar({ banco: versoes }).codigo, 0);
  const antiga = rodar({ banco: versoes.slice(0, -1) });
  assert.equal(antiga.codigo, 1);
  assert.match(antiga.saida, new RegExp(`VENCIDA: ${LISTA.at(-1)}`));
  const recente = rodar({ banco: versoes.slice(0, -1), entrou: new Date().toISOString() });
  assert.equal(recente.codigo, 0);
  assert.match(recente.saida, /no prazo/);
});

test('sem ler o banco, reprova e não mostra a conexão', () => {
  for (const caso of [{ banco: [], falhaNoBanco: true }, { banco: [] }, { banco: [], url: '' }]) {
    const r = rodar(caso);
    assert.equal(r.codigo, 1);
    assert.match(r.saida, /NÃO CONFERIDO/);
    assert.doesNotMatch(r.saida, /senha-que-nao-pode-aparecer/);
  }
});
