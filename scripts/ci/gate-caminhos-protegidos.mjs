#!/usr/bin/env node
/**
 * Gate de caminhos protegidos — a revisão que o CODEOWNERS promete e o
 * ruleset não entrega.
 *
 * O PROBLEMA QUE ISTO RESOLVE
 * `.github/CODEOWNERS` afirma no cabeçalho: "Só os caminhos abaixo exigem
 * aprovação do owner". Não exigem. O ruleset vivo tem
 * `required_approving_review_count: 0` junto de `require_code_owner_review:
 * true` — com a contagem em 0 não há aprovação nenhuma para o GitHub cobrar, e
 * a revisão de code owner não morde. Medido em 24/12/2026: a PR #1892, que
 * toca `supabase/migrations/`, chegou a `mergeable_state: clean` com ZERO
 * reviews; a #1890, que toca `supabase/functions/_shared/`, idem.
 *
 * POR QUE NÃO BASTA SUBIR required_approving_review_count PARA 1
 * O repositório tem UMA identidade. Das 95 PRs abertas em 24/12, 91 são do
 * próprio `adm01-debug`, que é o único code owner e é conta de usuário, não
 * organização. O GitHub não deixa ninguém aprovar a própria PR: exigir 1
 * aprovação tornaria essas 91 PRs permanentemente immergíveis. Não é "falta
 * um clique" — não existe segunda pessoa para clicar.
 *
 * O QUE ESTE GATE FAZ ENTÃO
 * Troca "quem aprovou" por "houve decisão deliberada". Quando a PR toca um
 * caminho do CODEOWNERS, ela só passa com uma destas duas provas:
 *
 *   1. aprovação de um code owner que NÃO é o autor — o caminho certo, que
 *      volta a funcionar sozinho no dia em que existir um segundo revisor; ou
 *   2. o rótulo de liberação (LABEL_LIBERACAO), posto a mão na interface.
 *
 * O rótulo é quebra-molas, não muro: quem tem escrita no repo também consegue
 * pô-lo. Ele existe para que mudança de workflow, de Dockerfile, de
 * `vercel.json` ou de migration não entre por inércia no meio de uma esteira
 * que mergeia dezenas de PRs por dia. Muro de verdade exige um segundo code
 * owner — ver o bloco "Limitação conhecida" no README do gate.
 *
 * FONTE ÚNICA DOS CAMINHOS
 * Os padrões saem do próprio `.github/CODEOWNERS`, nunca de uma lista
 * duplicada aqui: acrescentar um caminho lá passa a valer aqui no mesmo
 * commit, sem drift.
 *
 * FALHA FECHADA
 * Qualquer erro de leitura (CODEOWNERS ausente, API fora, resposta
 * inesperada) reprova com motivo explícito. Um gate que falha aberto é pior
 * que gate nenhum, porque dá a sensação de cobertura que o ruleset já deu.
 *
 * USO
 *   node scripts/ci/gate-caminhos-protegidos.mjs --pr 1892
 *   node scripts/ci/gate-caminhos-protegidos.mjs \
 *     --files "supabase/migrations/x.sql,src/App.tsx" \
 *     --author alguem --labels "a,b" --approvers "adm01-debug"
 *
 * O segundo modo não toca a rede: é como os cenários de
 * `scripts/tests/gate-caminhos-protegidos.test.mjs` rodam.
 */
import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const LABEL_LIBERACAO = 'owner-ok';

/** Erro de gate: mensagem já pronta para o operador, sem stack. */
class GateErro extends Error {}

/**
 * Lê os padrões de `.github/CODEOWNERS`.
 * Formato por linha: `<padrão> @dono [@dono2...]`. Comentários e linhas
 * vazias são ignorados. Uma linha sem dono não protege nada.
 */
export function lerCodeowners(texto) {
  const regras = [];
  for (const linha of texto.split('\n')) {
    const limpa = linha.replace(/#.*$/, '').trim();
    if (!limpa) continue;
    const partes = limpa.split(/\s+/);
    const padrao = partes[0];
    const donos = partes.slice(1).filter((p) => p.startsWith('@')).map((p) => p.slice(1).toLowerCase());
    if (!padrao || donos.length === 0) continue;
    regras.push({ padrao, donos });
  }
  if (regras.length === 0) {
    throw new GateErro('CODEOWNERS não tem nenhuma regra com dono — gate falha fechado');
  }
  return regras;
}

/**
 * Casa um arquivo contra um padrão do CODEOWNERS.
 *
 * Cobrimos as formas que o arquivo usa de verdade — prefixo absoluto de
 * diretório (`/.github/`) e caminho absoluto de arquivo (`/vercel.json`) —
 * mais `*` como curinga dentro de um segmento. Glob completo (`**`, `?`,
 * `[]`) NÃO é suportado: se alguém acrescentar um padrão assim ao CODEOWNERS,
 * `validarPadroesSuportados` reprova em vez de ignorar em silêncio.
 */
export function casa(arquivo, padrao) {
  const alvo = arquivo.startsWith('/') ? arquivo : `/${arquivo}`;
  const p = padrao.startsWith('/') ? padrao : `/${padrao}`;
  if (p.endsWith('/')) return alvo.startsWith(p);
  if (p.includes('*')) {
    const re = new RegExp('^' + p.split('*').map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*') + '$');
    return re.test(alvo);
  }
  return alvo === p || alvo.startsWith(`${p}/`);
}

/** Reprova padrão que este matcher não sabe avaliar, em vez de ignorá-lo. */
export function validarPadroesSuportados(regras) {
  const naoSuportados = regras
    .map((r) => r.padrao)
    .filter((p) => p.includes('**') || p.includes('?') || p.includes('[') || p.includes('!'));
  if (naoSuportados.length > 0) {
    throw new GateErro(
      `CODEOWNERS usa padrão que este gate não avalia (${naoSuportados.join(', ')}) — ` +
        'estenda scripts/ci/gate-caminhos-protegidos.mjs antes de confiar nele'
    );
  }
}

/**
 * Decide a PR. Função pura: toda a entrada vem por parâmetro, para os
 * cenários de teste rodarem sem rede.
 */
export function decidir({ arquivos, autor, labels, aprovadores, regras }) {
  validarPadroesSuportados(regras);

  const atingidos = [];
  for (const arquivo of arquivos) {
    for (const regra of regras) {
      if (casa(arquivo, regra.padrao)) {
        atingidos.push({ arquivo, padrao: regra.padrao, donos: regra.donos });
        break; // basta a primeira regra que casa: o arquivo já é protegido
      }
    }
  }

  if (atingidos.length === 0) {
    return { ok: true, motivo: 'nenhum caminho protegido tocado', atingidos };
  }

  const donos = new Set(atingidos.flatMap((a) => a.donos));
  const autorLower = (autor || '').toLowerCase();
  const aprovadorDono = (aprovadores || [])
    .map((a) => a.toLowerCase())
    .find((a) => donos.has(a) && a !== autorLower);

  if (aprovadorDono) {
    return { ok: true, motivo: `aprovada por code owner @${aprovadorDono}`, atingidos };
  }

  if ((labels || []).map((l) => l.toLowerCase()).includes(LABEL_LIBERACAO)) {
    return { ok: true, motivo: `liberada pelo rótulo "${LABEL_LIBERACAO}"`, atingidos };
  }

  // Autor é o único dono: dizer isso em vez de pedir uma aprovação que o
  // GitHub nunca vai aceitar (ninguém aprova a própria PR).
  const soDonoEhAutor = donos.size === 1 && donos.has(autorLower);
  const comoResolver = soDonoEhAutor
    ? `o autor @${autor} é o único code owner destes caminhos e o GitHub não permite aprovar a própria PR — ` +
      `aplique o rótulo "${LABEL_LIBERACAO}" para registrar a decisão`
    : `peça aprovação de um destes code owners: ${[...donos].map((d) => `@${d}`).join(', ')} ` +
      `(ou aplique o rótulo "${LABEL_LIBERACAO}")`;

  return { ok: false, motivo: comoResolver, atingidos };
}

/** Saída legível, igual nos dois modos. */
export function formatar(res) {
  const linhas = [];
  if (res.atingidos.length > 0) {
    linhas.push(`Caminhos protegidos tocados (${res.atingidos.length}):`);
    for (const a of res.atingidos) linhas.push(`  ${a.arquivo}  →  ${a.padrao}`);
  }
  linhas.push(res.ok ? `✅ ${res.motivo}` : `❌ ${res.motivo}`);
  return linhas.join('\n');
}

// ─── modo CLI ────────────────────────────────────────────────────────────────

function arg(nome) {
  const i = process.argv.indexOf(`--${nome}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

function lista(valor) {
  return (valor || '').split(',').map((s) => s.trim()).filter(Boolean);
}

async function api(caminho) {
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  if (!token) throw new GateErro('GITHUB_TOKEN ausente — gate falha fechado');
  const repo = process.env.GITHUB_REPOSITORY;
  if (!repo) throw new GateErro('GITHUB_REPOSITORY ausente — gate falha fechado');
  const url = `https://api.github.com/repos/${repo}${caminho}`;
  const r = await fetch(url, {
    headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json' },
  });
  if (!r.ok) throw new GateErro(`GitHub respondeu ${r.status} em ${caminho} — gate falha fechado`);
  return r.json();
}

/** Pagina até o fim: uma PR com mais de 100 arquivos não pode passar batido. */
async function apiTudo(caminho) {
  const out = [];
  for (let pagina = 1; pagina <= 30; pagina++) {
    const lote = await api(`${caminho}${caminho.includes('?') ? '&' : '?'}per_page=100&page=${pagina}`);
    if (!Array.isArray(lote)) throw new GateErro(`resposta inesperada em ${caminho} — gate falha fechado`);
    out.push(...lote);
    if (lote.length < 100) return out;
  }
  throw new GateErro(`mais de 3000 itens em ${caminho} — gate falha fechado`);
}

async function main() {
  const caminhoCodeowners = resolve(RAIZ, '.github', 'CODEOWNERS');
  if (!existsSync(caminhoCodeowners)) {
    throw new GateErro('.github/CODEOWNERS não encontrado — gate falha fechado');
  }
  const regras = lerCodeowners(readFileSync(caminhoCodeowners, 'utf8'));

  const pr = arg('pr');
  let entrada;
  if (pr) {
    const [detalhe, arquivos, reviews] = await Promise.all([
      api(`/pulls/${pr}`),
      apiTudo(`/pulls/${pr}/files`),
      apiTudo(`/pulls/${pr}/reviews`),
    ]);
    entrada = {
      arquivos: arquivos.map((a) => a.filename),
      autor: detalhe?.user?.login ?? '',
      labels: (detalhe?.labels ?? []).map((l) => l.name),
      // Só APPROVED conta, e só a review mais recente de cada pessoa: uma
      // aprovação seguida de CHANGES_REQUESTED não vale como aprovação.
      aprovadores: [
        ...new Map(reviews.map((r) => [r?.user?.login, r?.state])).entries(),
      ]
        .filter(([, estado]) => estado === 'APPROVED')
        .map(([login]) => login)
        .filter(Boolean),
    };
  } else {
    entrada = {
      arquivos: lista(arg('files')),
      autor: arg('author') || '',
      labels: lista(arg('labels')),
      aprovadores: lista(arg('approvers')),
    };
  }

  const res = decidir({ ...entrada, regras });
  console.log(formatar(res));
  if (!res.ok) process.exit(1);
}

// Só roda como CLI quando executado direto; o teste importa as funções.
if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
  main().catch((e) => {
    console.error(e instanceof GateErro ? `❌ ${e.message}` : `❌ erro inesperado: ${e?.message ?? e}`);
    process.exit(1);
  });
}
