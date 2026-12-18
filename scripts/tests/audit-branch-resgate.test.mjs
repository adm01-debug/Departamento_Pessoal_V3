import assert from 'node:assert/strict';
import { test } from 'node:test';

import { blobDe, branchesParaConferir, mapaDeBlobs, reboComGithub, tagsDeArquivo } from '../audit-branch-resgate.mjs';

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

test('reboComGithub extrai owner/repo do remoto', () => {
  assert.equal(reboComGithub(process.cwd()), 'adm01-debug/Departamento_Pessoal_V3');
});

test('mapaDeBlobs da main devolve caminho -> sha', () => {
  const mapa = mapaDeBlobs('origin/main', process.cwd());
  assert.ok(mapa.size > 100, `esperado projeto real, veio ${mapa.size}`);
  for (const [caminho, sha] of mapa) {
    assert.ok(!caminho.includes('\\t'), `caminho com tab: ${caminho}`);
    assert.match(sha, /^[0-9a-f]{40}$/);
  }
});

test('arquivo identico em outra ref conta como coberto', () => {
  const caminho = 'package.json';
  const sha = blobDe('origin/main', caminho, process.cwd());
  assert.ok(sha);
  assert.equal(blobDe('origin/main', 'nao/existe/123', process.cwd()), null);
});
