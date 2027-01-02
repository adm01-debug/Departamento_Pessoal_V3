// Cenários do gate de caminhos protegidos.
//
// A lista abaixo é a simulação que precedeu o gate: cada caso é uma forma
// conhecida de ele errar — falhar aberto (deixar passar o que deveria parar)
// ou falhar fechado demais (travar PR que não tem como ser destravada).
import { strict as assert } from 'node:assert';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  LABEL_LIBERACAO,
  casa,
  decidir,
  lerCodeowners,
  validarPadroesSuportados,
} from '../ci/gate-caminhos-protegidos.mjs';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const REGRAS = lerCodeowners(readFileSync(resolve(RAIZ, '.github', 'CODEOWNERS'), 'utf8'));

const base = { autor: 'adm01-debug', labels: [], aprovadores: [], regras: REGRAS };

test('CODEOWNERS real é lido e tem todos os caminhos protegidos', () => {
  const padroes = REGRAS.map((r) => r.padrao);
  for (const esperado of [
    '/.github/',
    '/infra/',
    '/supabase/migrations/',
    '/supabase/config.toml',
    '/supabase/functions/external-db-bridge/',
    '/supabase/functions/_shared/',
    '/Dockerfile.prod',
    '/nginx.conf',
    '/vercel.json',
    '/package.json',
    '/package-lock.json',
    '/.gitleaks.toml',
    '/.gitleaksignore',
  ]) {
    assert.ok(padroes.includes(esperado), `faltou ${esperado}`);
  }
  assert.ok(REGRAS.every((r) => r.donos.length > 0));
});

test('PR comum de front não é afetada', () => {
  const r = decidir({ ...base, arquivos: ['src/pages/Ponto.tsx', 'src/lib/money.ts'] });
  assert.equal(r.ok, true);
  assert.equal(r.atingidos.length, 0);
});

test('migration em produção para sem prova de decisão', () => {
  const r = decidir({ ...base, arquivos: ['supabase/migrations/20261223190000_x.sql'] });
  assert.equal(r.ok, false);
  assert.match(r.motivo, /único code owner|rótulo/);
});

test('rótulo de liberação destrava', () => {
  const r = decidir({
    ...base,
    arquivos: ['supabase/migrations/20261223190000_x.sql'],
    labels: [LABEL_LIBERACAO],
  });
  assert.equal(r.ok, true);
});

test('rótulo é case-insensitive (o GitHub deixa criar "Owner-OK")', () => {
  const r = decidir({ ...base, arquivos: ['vercel.json'], labels: ['Owner-OK'] });
  assert.equal(r.ok, true);
});

test('aprovação de code owner que NÃO é o autor destrava', () => {
  const r = decidir({
    ...base,
    autor: 'alguem-outro',
    arquivos: ['.github/workflows/ci.yml'],
    aprovadores: ['adm01-debug'],
  });
  assert.equal(r.ok, true);
  assert.match(r.motivo, /aprovada por code owner/);
});

test('auto-aprovação NÃO destrava — é o buraco que fecharia o gate por fora', () => {
  const r = decidir({
    ...base,
    autor: 'adm01-debug',
    arquivos: ['.github/workflows/ci.yml'],
    aprovadores: ['adm01-debug'],
  });
  assert.equal(r.ok, false);
});

test('autor único dono recebe a instrução certa, não um pedido impossível', () => {
  const r = decidir({ ...base, arquivos: ['package.json'] });
  assert.equal(r.ok, false);
  assert.match(r.motivo, /não permite aprovar a própria PR/);
  assert.doesNotMatch(r.motivo, /peça aprovação/);
});

test('aprovador que não é dono não destrava', () => {
  const r = decidir({
    ...base,
    autor: 'alguem',
    arquivos: ['nginx.conf'],
    aprovadores: ['passante-qualquer'],
  });
  assert.equal(r.ok, false);
});

test('diretório protegido casa em qualquer profundidade', () => {
  assert.equal(casa('.github/workflows/deep/x.yml', '/.github/'), true);
  assert.equal(casa('supabase/functions/_shared/schemas/common.ts', '/supabase/functions/_shared/'), true);
  assert.equal(casa('infra/github/ruleset-main.json', '/infra/'), true);
});

test('caminho parecido NÃO casa — o clássico falso positivo de prefixo', () => {
  // `/.github/` não pode casar `.github-notes/`, nem `/vercel.json` casar
  // `vercel.json.bak`, nem `/supabase/functions/_shared/` casar `_sharedx/`.
  assert.equal(casa('.github-notes/x.md', '/.github/'), false);
  assert.equal(casa('vercel.json.bak', '/vercel.json'), false);
  assert.equal(casa('supabase/functions/_sharedx/a.ts', '/supabase/functions/_shared/'), false);
  assert.equal(casa('src/package.json', '/package.json'), false);
});

test('arquivo de migration fora da pasta protegida não é pego', () => {
  const r = decidir({ ...base, arquivos: ['docs/agentes/banco.md'] });
  assert.equal(r.ok, true);
});

test('mistura: um arquivo protegido no meio de 50 comuns ainda para', () => {
  const arquivos = Array.from({ length: 50 }, (_, i) => `src/c${i}.tsx`);
  arquivos.splice(25, 0, 'Dockerfile.prod');
  const r = decidir({ ...base, arquivos });
  assert.equal(r.ok, false);
  assert.equal(r.atingidos.length, 1);
});

test('cada arquivo conta uma vez, mesmo casando duas regras', () => {
  const r = decidir({ ...base, arquivos: ['.github/CODEOWNERS'] });
  assert.equal(r.atingidos.length, 1);
});

test('padrão de glob não suportado reprova em vez de ignorar em silêncio', () => {
  const regras = lerCodeowners('/src/**/secreto.ts @dono\n');
  assert.throws(() => validarPadroesSuportados(regras), /não avalia/);
  assert.throws(() => decidir({ ...base, arquivos: ['x'], regras }), /não avalia/);
});

test('CODEOWNERS sem nenhuma regra com dono falha fechado', () => {
  assert.throws(() => lerCodeowners('# só comentário\n\n'), /falha fechado/);
  assert.throws(() => lerCodeowners('/sem/dono/\n'), /falha fechado/);
});

test('comentário no fim da linha não vira dono', () => {
  const regras = lerCodeowners('/infra/ @dono # governança\n');
  assert.deepEqual(regras, [{ padrao: '/infra/', donos: ['dono'] }]);
});

test('PR sem arquivo nenhum passa (não trava PR vazia/de merge)', () => {
  const r = decidir({ ...base, arquivos: [] });
  assert.equal(r.ok, true);
});
