#!/usr/bin/env node
// Nenhuma branch remota some com trabalho que nao esta na main.
//
// Contexto: em 16/12/2026 a #1650 foi fechada afirmando que o conteudo
// estava inteiro em outra PR. A conferencia byte a byte mostrou que 3
// migrations existiam APENAS naquela branch. So nao sumiram porque a branch
// foi taggeada antes. `git fetch --prune` e o "apagar branch apos o merge"
// fazem exatamente o que quase aconteceu: levam embora commit sem PR aberta.
//
// O que este script responde, branch por branch: "se eu apagar isso agora,
// perco algo?". Nao e diff textual -- e comparacao de blob SHA, porque o
// mesmo arquivo pode ter sido reescrito em outro lugar e continuar igual.
//
// Saida: uma linha por branch com os arquivos que existem nela e nao existem
// em nenhuma das refs que a preservam (main, PRs abertas, tags `arquivo/*`).

import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const VAZIO = '';

// `git for-each-ref` devolve o ref completo; as demais funcoes usam `origin/<nome>`.
const PREFIXO_REMOTA = 'refs/remotes/origin/';

/** Roda git e devolve stdout sem espacos nas pontas; '' quando o comando falha. */
function git(args, cwd) {
  try {
    return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return VAZIO;
  }
}

/** Nomes de arquivo de um commit/branch, em ordem estavel. */
export function arquivosDe(ref, cwd) {
  const bruto = git(['ls-tree', '-r', '--name-only', ref], cwd);
  return bruto ? bruto.split('\n').filter(Boolean) : [];
}

/** Blob SHA de um arquivo numa ref; null quando nao existe. */
export function blobDe(ref, caminho, cwd) {
  const saida = git(['rev-parse', '-q', '--verify', `${ref}:${caminho}`], cwd);
  return saida || null;
}

/**
 * Branches remotas que precisam de conferencia.
 *
 * Fora: `main`/`master` (sao o destino), `HEAD`, HEADs simbolicos e as de
 * dependabot (atualizacao automatica, recriada a cada execucao).
 */
export function branchesParaConferir(refs) {
  return (
    refs
      .filter((r) => r.startsWith(PREFIXO_REMOTA))
      .map((r) => r.slice(PREFIXO_REMOTA.length))
      .filter((n) => n && n !== 'HEAD' && n !== 'main' && n !== 'master')
      .filter((n) => !n.startsWith('dependabot/'))
      // Branch de contexto, regerada a cada push (`chore(contexto): ... @ main [skip ci]`).
      // Nao carrega trabalho de agente: e indice derivado do proprio codigo.
      .filter((n) => n !== 'contexto')
      .sort()
  );
}

/**
 * Mapa `caminho -> blob SHA` de uma ref, numa unica chamada ao git.
 *
 * `ls-tree -r` devolve `<modo> <tipo> <sha>\t<caminho>`; submodulos vem com
 * tipo `commit` e ficam de fora (o SHA deles e o do commit apontado, nao um blob).
 */
export function mapaDeBlobs(ref, cwd) {
  const bruto = git(['ls-tree', '-r', '--full-tree', ref], cwd);
  const mapa = new Map();
  if (!bruto) return mapa;
  for (const linha of bruto.split('\n')) {
    const tab = linha.indexOf('\t');
    if (tab < 0) continue;
    const [, tipo, sha] = linha.slice(0, tab).split(/\s+/);
    if (tipo === 'blob') mapa.set(linha.slice(tab + 1), sha);
  }
  return mapa;
}

/**
 * Commit-base comum entre `origin/main` e a branch (`''` quando nao ha ancestral
 * comum, ex.: clone raso ou historico sem relacao).
 */
export function baseComum(branch, cwd) {
  const refBranch = branch.startsWith('origin/') ? branch : `origin/${branch}`;
  return git(['merge-base', 'origin/main', refBranch], cwd);
}

/**
 * Arquivos que sao trabalho DA BRANCH: os que ela criou (ausentes no commit-base)
 * ou alterou (blob diferente do commit-base).
 *
 * Arquivo identico ao commit-base e copia antiga herdada da main: a main evoluiu
 * depois e ele difere dela hoje, mas a branch nao mudou nem uma linha. Sem este
 * filtro o script acusa toda branch velha como orfa por arquivos que ninguem
 * tocou nela. Sem commit-base conhecido, confere tudo (conservador).
 *
 * @returns {Map<string, string>} caminho -> blob SHA do trabalho proprio da branch
 */
export function arquivosDaBranch(branch, cwd) {
  const refBranch = branch.startsWith('origin/') ? branch : `origin/${branch}`;
  const meus = mapaDeBlobs(refBranch, cwd);
  if (!meus.size) return meus;
  const base = baseComum(branch, cwd);
  if (!base) return meus;
  const blobsBase = mapaDeBlobs(base, cwd);
  return new Map([...meus.entries()].filter(([caminho, sha]) => blobsBase.get(caminho) !== sha));
}

/**
 * Arquivos que existem na branch e nao existem, com o mesmo conteudo, em
 * nenhuma das refs preservadoras.
 *
 * Compara blob SHA (prova byte a byte), nunca diff textual: arquivo com o mesmo
 * conteudo em outro caminho tambem conta como perdido, porque ninguem o acha.
 * So entram os arquivos que a branch criou ou alterou (ver `arquivosDaBranch`).
 *
 * @param {{branch: string, refsPreservadoras: string[], cwd: string}} opts
 * @returns {string[]} caminhos sem cobertura (vazio = branch descartavel)
 */
export function arquivosSemCobertura({ branch, refsPreservadoras, cwd }) {
  const origem = arquivosDaBranch(branch, cwd);
  if (!origem.size) return [];

  const preservados = new Set();
  for (const ref of refsPreservadoras) {
    for (const sha of mapaDeBlobs(ref, cwd).values()) preservados.add(sha);
  }

  return [...origem.entries()].filter(([, sha]) => !preservados.has(sha)).map(([caminho]) => caminho);
}

/**
 * Branches com PR aberta. A PR e a rede de seguranca: fechar a PR exige (pelo
 * `CLAUDE.md` do repo) taggear a branch primeiro, entao nao se propoe apagar.
 * Sem `gh` ou sem rede, devolve vazio -- o script nao pode falhar por isso.
 */
export function branchesComPrAberta(cwd) {
  const args = ['pr', 'list', '--state', 'open', '--limit', '200', '--json', 'headRefName'];
  const repo = reboComGithub(cwd);
  if (repo) args.push('--repo', repo);
  try {
    const saida = execFileSync('gh', args, {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 20000,
    });
    return new Set(JSON.parse(saida).map((p) => p.headRefName));
  } catch {
    return new Set();
  }
}

/** `owner/repo` do remoto `origin`, para o `gh` nao depender do diretorio. */
export function reboComGithub(cwd) {
  const url = git(['remote', 'get-url', 'origin'], cwd);
  const m = url.match(/github\.com[:/]([^/]+\/[^/.]+)(\.git)?$/);
  return m ? m[1] : null;
}

/** Tags de arquivo que preservam branches (`arquivo/<data>/<nome>`). */

export function tagsDeArquivo(cwd) {
  const bruto = git(['for-each-ref', '--format=%(refname:lstrip=2)', 'refs/tags/arquivo/'], cwd);
  return bruto ? bruto.split('\n').filter(Boolean) : [];
}

/** Branches locais com worktree -- nao se propoe remocao de branch ativa. */
export function branchesEmWorktree(cwd) {
  const bruto = git(['worktree', 'list', '--porcelain'], cwd);
  if (!bruto) return new Set();
  return new Set(
    bruto
      .split('\n')
      .filter((l) => l.startsWith('branch refs/heads/'))
      .map((l) => l.slice('branch refs/heads/'.length).trim())
  );
}

/** Ha alguma branch remota sem PR aberta conhecida? (para avisar sem `gh`) */
function temBranchComTrabalhoPendente(branches, cwd) {
  return branches.some((b) => mapaDeBlobs(`origin/${b}`, cwd).size > 0);
}

function main(argv) {
  // --orfas: so as branches sem PR aberta (as que o prune leva embora hoje).
  const somenteOrfas = argv.includes('--orfas');
  const cwd = process.cwd();
  if (git(['rev-parse', '--git-dir'], cwd) === VAZIO) {
    console.error('[branch-resgate] ::error::rode dentro de um repositorio git');
    return 1;
  }

  const refs = (git(['for-each-ref', '--format=%(refname)', 'refs/remotes/'], cwd) || '').split('\n').filter(Boolean);
  const branches = branchesParaConferir(refs);
  const comPr = branchesComPrAberta(cwd);
  if (!comPr.size && temBranchComTrabalhoPendente(branches, cwd)) {
    console.error(
      '[branch-resgate] ::warning::`gh` indisponivel ou sem autenticacao -- toda branch sera tratada como orfa. ' +
        'Rode `gh auth login` ou exporte GH_TOKEN.'
    );
  }
  const preservadoras = ['origin/main', ...tagsDeArquivo(cwd).map((t) => `refs/tags/${t}`)];

  // Custo: uma passada por preservadora. Monta os blobs uma unica vez.
  const blobsPreservados = new Set();
  for (const ref of preservadoras) {
    for (const sha of mapaDeBlobs(ref, cwd).values()) blobsPreservados.add(sha);
  }

  let orfas = 0;
  let protegidas = 0;
  for (const branch of branches) {
    const refBranch = `origin/${branch}`;
    const meus = arquivosDaBranch(branch, cwd);
    if (!meus.size) continue;
    const semCobertura = [...meus.entries()].filter(([, sha]) => !blobsPreservados.has(sha)).map(([c]) => c);
    if (!semCobertura.length) continue;

    if (comPr.has(branch)) {
      protegidas += 1;
      if (somenteOrfas) continue;
      console.log(
        `[branch-resgate] protegida (PR aberta): ${branch} -- ${semCobertura.length} arquivo(s) fora da main`
      );
      continue;
    }

    orfas += 1;
    console.error(
      `[branch-resgate] ::warning::${branch} tem ${semCobertura.length} arquivo(s) sem cobertura e NENHUMA PR aberta`
    );
    for (const caminho of semCobertura) console.error(`[branch-resgate]     ${caminho}`);
  }

  if (orfas) {
    console.error(
      `[branch-resgate] ${orfas} branch(es) orfa(s) com trabalho que so existe nelas. ` +
        'Antes que o prune as apague: `git tag arquivo/<data>/<nome> <branch> && git push origin <tag>`.'
    );
    return 1;
  }

  console.log(
    `[branch-resgate] OK — ${branches.length} branch(es) conferidas; ${protegidas} com PR aberta, ` +
      'nenhuma orfa com trabalho fora da main e das tags arquivo/'
  );
  return 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exit(main(process.argv.slice(2)));
}
