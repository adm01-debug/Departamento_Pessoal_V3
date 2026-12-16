import assert from 'node:assert/strict';
import { test } from 'node:test';

import { branchesParaConferir, tagsDeArquivo } from '../audit-branch-resgate.mjs';

test('descarta main, master, HEAD e dependabot', () => {
  const refs = [
    'refs/remotes/origin/HEAD',
    'refs/remotes/origin/main',
    'refs/remotes/origin/master',
    'refs/remotes/origin/dependabot/npm_and_yarn/x',
    'refs/remotes/origin/feat/real-261216',
  ];
  assert.deepEqual(branchesParaConferir(refs), ['feat/real-261216']);
});

test('preserva a barra do nome e ordena', () => {
  const refs = ['refs/remotes/origin/zeta/um-261216', 'refs/remotes/origin/alfa/dois-261216'];
  assert.deepEqual(branchesParaConferir(refs), ['alfa/dois-261216', 'zeta/um-261216']);
});

test('ignora refs que nao sao remotas', () => {
  assert.deepEqual(branchesParaConferir(['refs/tags/v1', 'refs/heads/local']), []);
});

test('tagsDeArquivo devolve so as tags arquivo/, sem o refs/tags/', () => {
  for (const t of tagsDeArquivo(process.cwd())) {
    assert.ok(t.startsWith('arquivo/'), `tag inesperada: ${t}`);
  }
});
