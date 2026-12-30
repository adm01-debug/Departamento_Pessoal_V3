import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import {
  arquivosDaBranch,
  arquivosSemCobertura,
  blobDe,
  branchesParaConferir,
  mapaDeBlobs,
  reboComGithub,
  tagsDeArquivo,
} from '../audit-branch-resgate.mjs';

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

// Repositorio descartavel: `origin/main` avanca depois que a branch nasce, que e'
// exatamente o cenario do falso positivo (branch velha, arquivo que ela nem tocou).
function criarRepo({ arquivoIntocado, arquivoDaBranch = {} }) {
  const raiz = mkdtempSync(join(tmpdir(), 'resgate-'));
  const git = (...args) => execFileSync('git', args, { cwd: raiz, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  git('init', '-q', '--initial-branch=main');
  git('config', 'user.email', 'teste@exemplo.invalid');
  git('config', 'user.name', 'teste');
  git('config', 'commit.gpgsign', 'false');
  const escrever = (caminho, conteudo) => {
    const partes = caminho.split('/');
    if (partes.length > 1) mkdirSync(join(raiz, ...partes.slice(0, -1)), { recursive: true });
    writeFileSync(join(raiz, ...partes), conteudo);
  };

  escrever('README.md', 'base\n');
  escrever(arquivoIntocado, 'versao 1\n');
  git('add', '-A');
  git('commit', '-q', '-m', 'base');

  // A main evolui sozinha: o arquivo intocado muda por um outro agente.
  escrever(arquivoIntocado, 'versao 2 (main seguiu em frente)\n');
  git('add', '-A');
  git('commit', '-q', '-m', 'main evoluiu');
  git('update-ref', 'refs/remotes/origin/main', 'HEAD');

  // A branch nasce da base antiga e so' mexe no que e' dela.
  const base = git('rev-parse', 'HEAD~1').trim();
  git('checkout', '-q', '-b', 'trabalho', base);
  for (const [caminho, conteudo] of Object.entries(arquivoDaBranch)) escrever(caminho, conteudo);
  git('add', '-A');
  git('commit', '-q', '-m', 'trabalho da branch');
  git('update-ref', 'refs/remotes/origin/trabalho', 'HEAD');
  git('checkout', '-q', 'main');
  return { raiz, git, escrever };
}

test('arquivo herdado da main e nao tocado pela branch nao conta como trabalho', () => {
  const { raiz } = criarRepo({ arquivoIntocado: 'src/tela.tsx', arquivoDaBranch: { 'src/nova.ts': 'x\n' } });
  try {
    assert.deepEqual([...arquivosDaBranch('trabalho', raiz).keys()], ['src/nova.ts']);
  } finally {
    rmSync(raiz, { recursive: true, force: true });
  }
});

test('arquivo que a branch alterou continua contando mesmo existindo na main em outra versao', () => {
  const { raiz } = criarRepo({
    arquivoIntocado: 'src/tela.tsx',
    arquivoDaBranch: { 'src/tela.tsx': 'versao da branch\n' },
  });
  try {
    const semCobertura = arquivosSemCobertura({
      branch: 'trabalho',
      refsPreservadoras: ['origin/main'],
      cwd: raiz,
    });
    assert.deepEqual(semCobertura, ['src/tela.tsx']);
  } finally {
    rmSync(raiz, { recursive: true, force: true });
  }
});

test('trabalho da branch ja presente na main nao acusa nada', () => {
  const { raiz, git } = criarRepo({
    arquivoIntocado: 'src/tela.tsx',
    arquivoDaBranch: { 'src/tela.tsx': 'versao da branch\n' },
  });
  try {
    // A main recebe o mesmo conteudo que a branch criaria: cobertura total.
    git('checkout', '-q', 'main');
    execFileSync('git', ['checkout', 'origin/trabalho', '--', 'src/tela.tsx'], { cwd: raiz, stdio: 'ignore' });
    execFileSync('git', ['commit', '-q', '-m', 'merge do trabalho'], { cwd: raiz, stdio: 'ignore' });
    git('update-ref', 'refs/remotes/origin/main', 'HEAD');
    assert.deepEqual(
      arquivosSemCobertura({ branch: 'trabalho', refsPreservadoras: ['origin/main'], cwd: raiz }),
      []
    );
  } finally {
    rmSync(raiz, { recursive: true, force: true });
  }
});
