#!/usr/bin/env node
/**
 * E13/E14 + E95: confere o perimetro do GitHub contra o baseline versionado
 * (`github-settings-baseline.json`) e acusa a diferenca. Nunca escreve em configuracao.
 *
 * Política esperada (baseline):
 *   - repo: allow_auto_merge=true, squash-only, delete_branch_on_merge
 *   - actions: allowed_actions=selected, sha_pinning_required=true
 *   - workflow_permissions: default=read
 *   - rulesets: 1 (DP V3 usa rulesets, não classic branch protection)
 *
 * branch protection clássica retorna 404 em DP V3 (rulesets) → NaoVerificavel
 * esperado. Para cobrir isso, criar `perimetro-leitura` env com PAT fine-grained
 * com administration:read (W11 pendente) — ver AGENTS.md § 7 + docs/agentes/banco.md.
 *
 * Regressao: abre/atualiza a issue
 * [settings-guard]. Tudo OK: fecha a issue se estiver aberta.
 *
 * Portado de Zapp Web V2 (`scripts/ci/github-settings-guard.mjs`).
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const REPO = process.env.GITHUB_REPOSITORY ?? 'adm01-debug/Departamento_Pessoal_V3';
const TOKEN = process.env.GITHUB_TOKEN;
// W11/W12: PAT fine-grained com administration:read (secret `SETTINGS_GUARD_TOKEN` do
// environment `perimetro-leitura`) para remover o ponto cego de branch protection.
// `||`, NUNCA `??`: secret ausente chega ao processo como string VAZIA, nao `undefined`,
// e com `??` o guard mandava `Authorization: Bearer ` (401) em vez de cair no GITHUB_TOKEN.
const ADMIN_TOKEN_DEDICADO = (process.env.ADMIN_READ_TOKEN || '').trim();
const TEM_ADMIN_DEDICADO = ADMIN_TOKEN_DEDICADO !== '' && ADMIN_TOKEN_DEDICADO !== TOKEN;
let adminToken = TEM_ADMIN_DEDICADO ? ADMIN_TOKEN_DEDICADO : TOKEN;
let adminRejeitado = false;
const RUNBOOK_SEGREDOS = 'AGENTS.md § 7 (Fluxo Git) + docs/agentes/banco.md';
const [OWNER, REPO_NAME] = REPO.split('/');

const ISSUE_LABEL = 'settings-guard';
const ISSUE_TITLE = '[settings-guard] perimeter regression detected';
const BRANCH = 'main';
// W05: so comentarios escritos pelo proprio guard contam para o dedupe. Repo publico:
// qualquer pessoa pode colar o marcador `<!-- causa:... -->` num comentario e, sem esta
// checagem, silenciar o alerta por 6 h / 7 dias (achado do Codex na PR #1920).
const AUTOR_DO_GUARD = process.env.SETTINGS_GUARD_AUTOR ?? 'github-actions[bot]';
const escritoPeloGuard = (registro) => registro?.user?.login === AUTOR_DO_GUARD;

const baseline = JSON.parse(
  readFileSync(new URL('./github-settings-baseline.json', import.meta.url), 'utf8'),
);

// jssecurity:S5145 — valores vindos da API do GitHub entram no log. Quebras de linha /
// caracteres de controle são neutralizados para impedir que forjem linhas de log.
const semQuebra = (valor) => String(valor).replace(/[\r\n\u0000-\u001f\u007f]/g, ' ');

// javascript:S2871 — `.sort()` sem comparador. Ordem por código de caractere, deliberadamente
// NÃO `localeCompare`: a assinatura da causa é um hash desta ordem e precisa ser a mesma
// em qualquer runner/locale.
const porCodigo = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/** Erro de leitura por falta de escopo — não é repressão, é ponto cego. */
class NaoVerificavel extends Error {
  constructor(caminho, status, motivo) {
    super(`${status} em ${caminho}: ${motivo}`);
    this.caminho = caminho;
    this.status = status;
  }
}

/** 401: o token foi recusado (expirado, revogado ou malformado). */
class TokenRecusado extends Error {
  constructor(caminho) {
    super(`401 em ${caminho}: token recusado`);
    this.caminho = caminho;
  }
}

async function gh(method, path, body, overrideToken) {
  const tok = overrideToken ?? TOKEN;
  const url = `https://api.github.com${path}`;
  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${tok}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'settings-guard/2.0',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 401) throw new TokenRecusado(path);
  if (res.status === 403 || res.status === 404) {
    const text = await res.text().catch(() => '');
    throw new NaoVerificavel(path, res.status, text.slice(0, 200));
  }
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`GitHub API ${method} ${path} → ${res.status}: ${text}`);
  }
  if (res.status === 204 || res.headers.get('content-length') === '0') return null;
  return res.json().catch(() => null);
}

// W11/W12: leituras administrativas usam o PAT fine-grained (administration:read);
// issues continuam com o GITHUB_TOKEN.
async function ghAdmin(method, path, body) {
  try {
    return await gh(method, path, body, adminToken);
  } catch (e) {
    if (!(e instanceof TokenRecusado) || adminToken === TOKEN) throw e;
    adminRejeitado = true;
    adminToken = TOKEN;
    console.log(
      `::warning::SETTINGS_GUARD_TOKEN recusado (401) — expirado ou revogado. Leituras administrativas voltam ao GITHUB_TOKEN neste run; rotacionar conforme ${RUNBOOK_SEGREDOS}.`,
    );
    return gh(method, path, body, adminToken);
  }
}

function fonteDaLeituraAdmin() {
  if (adminRejeitado) return 'GITHUB_TOKEN (SETTINGS_GUARD_TOKEN recusado com 401 — rotacionar)';
  if (TEM_ADMIN_DEDICADO) return 'SETTINGS_GUARD_TOKEN (environment perimetro-leitura)';
  return 'GITHUB_TOKEN (SETTINGS_GUARD_TOKEN ausente — W11 pendente)';
}

// ---------------------------------------------------------------- checagens

async function checarBranchProtection() {
  const protection = await ghAdmin('GET', `/repos/${OWNER}/${REPO_NAME}/branches/${BRANCH}/protection`);
  const esperado = baseline.branch_protection_main;
  const divergencias = [];

  if (!protection || typeof protection !== 'object') {
    throw new NaoVerificavel(`/branches/${BRANCH}/protection`, 200, 'resposta nao e um objeto de protecao');
  }
  const checks = protection.required_status_checks ?? null;
  const checksDesligados = checks === null || typeof checks !== 'object';

  const strict = checksDesligados ? null : (checks.strict ?? null);
  if (strict !== esperado.strict) {
    divergencias.push({
      campo: 'branch_protection_main.strict',
      esperado: esperado.strict,
      encontrado: checksDesligados ? 'required_status_checks desligado' : strict,
    });
  }

  const enforceAdmins = protection?.enforce_admins?.enabled ?? null;
  if (enforceAdmins !== esperado.enforce_admins) {
    divergencias.push({ campo: 'branch_protection_main.enforce_admins', esperado: esperado.enforce_admins, encontrado: enforceAdmins });
  }

  const contexts = checksDesligados ? [] : [...(checks.contexts ?? [])].sort(porCodigo);
  const esperados = [...esperado.required_status_checks].sort(porCodigo);
  if (contexts.join('|') !== esperados.join('|')) {
    divergencias.push({
      campo: 'branch_protection_main.required_status_checks',
      esperado: esperados.join(', '),
      encontrado: contexts.join(', ') || '(nenhum)',
    });
  }

  const linearHistory = protection?.required_linear_history?.enabled ?? null;
  if (linearHistory !== (esperado.required_linear_history ?? null)) {
    divergencias.push({ campo: 'branch_protection_main.required_linear_history', esperado: esperado.required_linear_history ?? null, encontrado: linearHistory });
  }

  const allowForcePushes = protection?.allow_force_pushes?.enabled ?? null;
  if (allowForcePushes !== (esperado.allow_force_pushes ?? null)) {
    divergencias.push({ campo: 'branch_protection_main.allow_force_pushes', esperado: esperado.allow_force_pushes ?? null, encontrado: allowForcePushes });
  }

  return divergencias;
}

async function checarRepo() {
  const repo = await ghAdmin('GET', `/repos/${OWNER}/${REPO_NAME}`);
  const divergencias = [];
  const ausentes = [];
  for (const [campo, esperado] of Object.entries(baseline.merge)) {
    if (campo.startsWith('_')) continue;
    // W04: o GET /repos so devolve os campos de merge para quem tem permissao push/admin.
    if (!repo || typeof repo !== 'object' || !Object.hasOwn(repo, campo) || repo[campo] === null) {
      ausentes.push(campo);
      continue;
    }
    const encontrado = repo[campo];
    if (encontrado !== esperado) {
      divergencias.push({ campo: `merge.${campo}`, esperado, encontrado });
    }
  }
  if (ausentes.length === Object.keys(baseline.merge).filter(k => !k.startsWith('_')).length) {
    throw new NaoVerificavel(`/repos (merge.*)`, 200, 'resposta sem os campos de merge: o token nao tem permissao push/admin para le-los');
  }
  // W14: security_and_analysis (secret_scanning*) — conferido antes do retorno parcial
  // para nao pular divergencias presentes na resposta quando merge fields estao ausentes.
  const blSec = baseline.security_and_analysis ?? {};
  const blSecChaves = Object.keys(blSec).filter((k) => !k.startsWith('_'));
  let cegoSec = null;
  if (blSecChaves.length > 0) {
    if (!repo?.security_and_analysis) {
      cegoSec = 'security_and_analysis ausente: escopo admin nao disponivel com este token';
    } else {
      for (const [chave, valorEsperado] of Object.entries(blSec)) {
        if (chave.startsWith('_')) continue;
        const encontrado = repo.security_and_analysis[chave]?.status ?? null;
        if (encontrado !== valorEsperado) {
          divergencias.push({ campo: `security_and_analysis.${chave}`, esperado: valorEsperado, encontrado });
        }
      }
    }
  }
  if (ausentes.length > 0 || cegoSec) {
    const camposCegos = [...ausentes, ...(cegoSec ? ['security_and_analysis'] : [])];
    const partes = [
      ausentes.length > 0 ? `campos nao expostos ao token: ${ausentes.join(', ')}` : null,
      cegoSec,
    ].filter(Boolean);
    return { divergencias, cego: `200 — ${partes.join('; ')}`, campos: camposCegos };
  }
  return divergencias;
}

async function checarActions() {
  const perms = await ghAdmin('GET', `/repos/${OWNER}/${REPO_NAME}/actions/permissions`);
  const divergencias = [];
  for (const [campo, esperado] of Object.entries(baseline.actions)) {
    const encontrado = perms?.[campo] ?? null;
    if (encontrado !== esperado) {
      divergencias.push({ campo: `actions.${campo}`, esperado, encontrado });
    }
  }
  return divergencias;
}

async function checarWorkflowPermissions() {
  const perms = await ghAdmin('GET', `/repos/${OWNER}/${REPO_NAME}/actions/permissions/workflow`);
  const divergencias = [];
  const bl = baseline.workflow_permissions ?? {};
  for (const [campo, esperado] of Object.entries(bl)) {
    if (campo.startsWith('_')) continue;
    const encontrado = perms?.[campo] ?? null;
    if (encontrado !== esperado) {
      divergencias.push({ campo: `workflow_permissions.${campo}`, esperado, encontrado });
    }
  }
  return divergencias;
}

async function checarSelectedActions() {
  const sel = await ghAdmin('GET', `/repos/${OWNER}/${REPO_NAME}/actions/permissions/selected-actions`);
  const divergencias = [];
  const blPatterns = [...(baseline.selected_actions_patterns ?? [])].sort();
  // A API devolve padrões com `@*` (wildcard total); strip só esse sufixo.
  // `@v1`, `@sha` e similares são preservados: diferem do baseline e disparam divergência.
  const normalizar = (p) => p.replace(/@\*$/, '');
  const encontradosPatterns = [...new Set((sel?.patterns_allowed ?? []).map(normalizar))].sort();
  if (blPatterns.join('|') !== encontradosPatterns.join('|')) {
    divergencias.push({
      campo: 'selected_actions.patterns_allowed',
      esperado: blPatterns.join(', '),
      encontrado: encontradosPatterns.join(', ') || '(nenhum)',
    });
  }
  const blVerified = baseline.selected_actions_verified_allowed ?? false;
  const encontradoVerified = sel?.verified_allowed ?? false;
  if (encontradoVerified !== blVerified) {
    divergencias.push({ campo: 'selected_actions.verified_allowed', esperado: blVerified, encontrado: encontradoVerified });
  }
  const blGithubOwned = baseline.selected_actions_github_owned_allowed ?? false;
  const encontradoGithubOwned = sel?.github_owned_allowed ?? false;
  if (encontradoGithubOwned !== blGithubOwned) {
    divergencias.push({ campo: 'selected_actions.github_owned_allowed', esperado: blGithubOwned, encontrado: encontradoGithubOwned });
  }
  return divergencias;
}

async function checarRulesets() {
  const lista = await ghAdmin('GET', `/repos/${OWNER}/${REPO_NAME}/rulesets`);
  if (!Array.isArray(lista)) throw new NaoVerificavel('/rulesets', 200, 'resposta nao e uma lista de regras');
  // Cada regra pelo nome, se esta ligada, em que ramo e o que exige: contar so a quantidade nao
  // acusaria alguem desligar a regra sem apaga-la. A guarda so compara; nunca escreve em regra.
  const regras = await Promise.all(lista.map((r) => ghAdmin('GET', `/repos/${OWNER}/${REPO_NAME}/rulesets/${r.id}`)));
  const juntar = (itens, vazio) => [...(itens ?? [])].sort(porCodigo).join(', ') || vazio;
  const retrato = (r) =>
    `${r.situacao}; alvo ${r.alvo ?? 'branch'}; ramos ${juntar(r.ramos, 'nenhum')}; fora ${juntar(r.fora, 'nenhum')}; exige ${juntar(r.verificacoes, 'nada')}; pula ${juntar(r.pula, 'ninguem')}`;
  const encontradas = new Map();
  for (const r of regras) {
    const visto = retrato({
      situacao: r.enforcement,
      alvo: r.target,
      ramos: r.conditions?.ref_name?.include,
      fora: r.conditions?.ref_name?.exclude,
      verificacoes: (r.rules ?? [])
        .flatMap((regra) => regra.parameters?.required_status_checks ?? [])
        .map((v) => (v.integration_id ? `${v.context} (app ${v.integration_id})` : v.context)),
      pula: (r.bypass_actors ?? []).map((p) => `${p.actor_type} ${p.actor_id}`),
    });
    // Duas regras com o mesmo nome nao podem se esconder uma atras da outra.
    encontradas.set(r.name, encontradas.has(r.name) ? `${encontradas.get(r.name)} + ${visto}` : visto);
  }
  const esperadas = new Map((baseline.rulesets ?? []).map((r) => [r.nome, retrato(r)]));
  const divergencias = [...new Set([...esperadas.keys(), ...encontradas.keys()])].sort(porCodigo)
    .filter((nome) => esperadas.get(nome) !== encontradas.get(nome))
    .map((nome) => ({
      campo: `rulesets.${nome}`, esperado: esperadas.get(nome) ?? '(regra fora do baseline)', encontrado: encontradas.get(nome) ?? '(ausente)',
    }));
  // O GitHub so mostra quem pode pular a regra a quem pode edita-la. Sem o campo, e ponto cego.
  if (regras.some((r) => !Object.hasOwn(r, 'bypass_actors'))) {
    return { divergencias, cego: '200 — quem pode pular a regra (bypass_actors) nao e exposto ao token', campos: ['bypass_actors'] };
  }
  return divergencias;
}

async function checarEnvironments() {
  const dados = await ghAdmin('GET', `/repos/${OWNER}/${REPO_NAME}/environments?per_page=100`);
  const encontrados = (dados?.environments ?? []).map((e) => e.name).sort();
  const esperados = [...baseline.environments].sort();
  const prefixosVercel = (baseline.environments_vercel_managed?.prefixos ?? []);
  const faltando = esperados.filter((e) => !encontrados.includes(e));
  const extras = encontrados.filter((e) => !esperados.includes(e));
  const extrasVercel = extras.filter((e) => prefixosVercel.some((p) => e.startsWith(p)));
  const extrasInesperados = extras.filter((e) => !extrasVercel.includes(e));

  const divergencias = [];
  if (faltando.length > 0) {
    divergencias.push({ campo: 'environments.faltando', esperado: faltando.join(', '), encontrado: '(ausente)' });
  }
  if (extrasVercel.length > 0) {
    console.error(`::warning::W13: environments gerenciados pela Vercel presentes (não é repressão): ${extrasVercel.join(', ')}`);
  }
  if (extrasInesperados.length > 0) {
    divergencias.push({ campo: 'environments.extras_inesperados', esperado: '(nenhum além dos do baseline)', encontrado: extrasInesperados.join(', ') });
  }
  return divergencias;
}

// ---------------------------------------------------------------- issue

async function findIssue() {
  const issues = await gh('GET', `/repos/${OWNER}/${REPO_NAME}/issues?labels=${ISSUE_LABEL}&state=open&per_page=10`);
  return Array.isArray(issues) ? issues.find((i) => i.title === ISSUE_TITLE) ?? null : null;
}

/**
 * Assinatura estavel da causa: campos divergentes (com o valor lido) + checagens cegas.
 */
export function assinaturaDe(divergencias, naoVerificaveis) {
  const div = [...divergencias].map((d) => `${d.campo}=${String(d.encontrado)}`).sort(porCodigo);
  const cegos = [...naoVerificaveis]
    .map((n) => `${n.nome}:${[...(n.campos ?? [])].sort(porCodigo).join('|')}`)
    .sort(porCodigo);
  return createHash('sha256').update(JSON.stringify({ div, cegos })).digest('hex').slice(0, 16);
}

const MARCADOR = (assinatura) => `<!-- causa:${assinatura} -->`;
const SEIS_HORAS_MS = 6 * 60 * 60 * 1000;
const SETE_DIAS_MS = 7 * 24 * 60 * 60 * 1000;

async function registroMaisRecenteCom(issue, marcador) {
  const total = Number(issue.comments ?? 0);
  if (total > 0) {
    const ultimaPagina = Math.max(1, Math.ceil(total / 100));
    for (const pagina of [ultimaPagina, ultimaPagina - 1]) {
      if (pagina < 1) continue;
      const comentarios = await gh('GET', `/repos/${OWNER}/${REPO_NAME}/issues/${issue.number}/comments?per_page=100&page=${pagina}`);
      if (!Array.isArray(comentarios)) continue;
      for (let i = comentarios.length - 1; i >= 0; i -= 1) {
        const c = comentarios[i];
        if (escritoPeloGuard(c) && (c.body ?? '').includes(marcador)) return { body: c.body, created_at: c.created_at };
      }
    }
  }
  if (escritoPeloGuard(issue) && (issue.body ?? '').includes(marcador)) return { body: issue.body, created_at: issue.created_at };
  return null;
}

async function abrirOuAtualizarIssue(body, { assinatura, janelaMs } = {}) {
  const existing = await findIssue();
  if (existing) {
    if (assinatura) {
      const registro = await registroMaisRecenteCom(existing, MARCADOR(assinatura));
      const idadeMs = registro?.created_at ? Date.now() - new Date(registro.created_at).getTime() : Infinity;
      if (registro && idadeMs < janelaMs) {
        console.log(`Dedupe: mesma causa (${assinatura}) ha menos de ${Math.round(janelaMs / 3600000)} h; comentario suprimido (issue #${semQuebra(existing.number)}).`);
        return existing.number;
      }
    }
    await gh('POST', `/repos/${OWNER}/${REPO_NAME}/issues/${existing.number}/comments`, { body });
    console.log(`Issue #${semQuebra(existing.number)} atualizada com novo comentario.`);
    return existing.number;
  }
  await gh('POST', `/repos/${OWNER}/${REPO_NAME}/labels`, {
    name: ISSUE_LABEL,
    color: 'e11d48',
    description: 'Perimeter regression detected by settings-guard',
  }).catch(() => {});
  const issue = await gh('POST', `/repos/${OWNER}/${REPO_NAME}/issues`, {
    title: ISSUE_TITLE,
    body,
    labels: [ISSUE_LABEL],
  });
  console.log(`Issue #${semQuebra(issue.number)} aberta.`);
  return issue.number;
}

async function fecharIssue() {
  const existing = await findIssue();
  if (!existing) return;
  await gh('PATCH', `/repos/${OWNER}/${REPO_NAME}/issues/${existing.number}`, {
    state: 'closed',
    state_reason: 'completed',
  });
  await gh('POST', `/repos/${OWNER}/${REPO_NAME}/issues/${existing.number}/comments`, {
    body: '✅ Perimetro conferido contra o baseline — fechando automaticamente.',
  });
  console.log(`Issue #${existing.number} fechada.`);
}

// ---------------------------------------------------------------- principal

async function main() {
  if (!TOKEN) {
    console.error('::error::GITHUB_TOKEN ausente');
    process.exit(1);
  }
  console.log(`Leitura administrativa: ${fonteDaLeituraAdmin()}`);
  const checagens = [
    ['branch protection', checarBranchProtection],
    ['merge/repo', checarRepo],
    ['actions', checarActions],
    ['workflow permissions', checarWorkflowPermissions],
    ['selected actions', checarSelectedActions],
    ['rulesets', checarRulesets],
    ['environments', checarEnvironments],
  ];

  const divergencias = [];
  const naoVerificaveis = [];

  for (const [nome, fn] of checagens) {
    try {
      const resultado = await fn();
      const encontradas = Array.isArray(resultado) ? resultado : resultado.divergencias;
      if (!Array.isArray(resultado) && resultado.cego) {
        console.log(`::warning::${nome}: PARCIALMENTE VERIFICAVEL — ${semQuebra(resultado.cego)}`);
        naoVerificaveis.push({ nome: `${nome} (parcial)`, motivo: resultado.cego, campos: resultado.campos ?? [] });
      }
      console.log(`${nome}: ${encontradas.length === 0 ? 'OK' : `${encontradas.length} divergencia(s)`}`);
      divergencias.push(...encontradas);
    } catch (e) {
      if (e instanceof NaoVerificavel) {
        console.log(`::warning::${nome}: NAO VERIFICAVEL — ${semQuebra(e.message)}`);
        naoVerificaveis.push({ nome, motivo: `${e.status} — ${e.message.split(': ').slice(1).join(': ')}`, campos: [String(e.status)] });
      } else {
        throw e;
      }
    }
  }

  for (const d of divergencias) {
    console.log(`divergencia: ${semQuebra(d.campo)} esperado=${semQuebra(d.esperado)} encontrado=${semQuebra(d.encontrado)}`);
  }

  const snapshotPath = process.env.PERIMETER_SNAPSHOT_PATH;
  if (snapshotPath) {
    const snapshot = {
      medido_em: new Date().toISOString(),
      run_id: process.env.GITHUB_RUN_ID ?? 'manual',
      divergencias,
      nao_verificaveis: naoVerificaveis,
    };
    writeFileSync(snapshotPath, JSON.stringify(snapshot, null, 2));
    console.log(`Snapshot do perimetro salvo em ${snapshotPath}`);
  }

  if (divergencias.length === 0 && naoVerificaveis.length === 0) {
    console.log('✅ Perimetro OK — nenhuma regressao detectada.');
    await fecharIssue();
    return;
  }

  const soCegos = divergencias.length === 0;
  const assinatura = assinaturaDe(divergencias, naoVerificaveis);
  const linhas = [
    MARCADOR(assinatura),
    soCegos ? '## 👁️ Ponto cego do perímetro (nada divergiu do que foi possível ler)' : '## ⚠️ Divergência de perímetro detectada',
    '',
    `Baseline: \`scripts/ci/github-settings-baseline.json\` (medido em ${semQuebra(baseline.medido_em)})`,
    '',
  ];

  if (divergencias.length > 0) {
    linhas.push(
      '### Divergências',
      '',
      '| Campo | Esperado | Encontrado |',
      '|---|---|---|',
      ...divergencias.map(
        (d) => `| \`${semQuebra(d.campo)}\` | \`${semQuebra(d.esperado)}\` | \`${semQuebra(d.encontrado)}\` |`,
      ),
      '',
    );
  }

  if (naoVerificaveis.length > 0) {
    linhas.push(
      '### Não verificável com o token do workflow',
      '',
      'Estes campos **não puderam ser conferidos** — a API exige escopo que o token usado não tem.',
      'Não é "está tudo certo": é "não consegui olhar".',
      '',
      `Leitura administrativa deste run: ${fonteDaLeituraAdmin()}. Credencial e rotação: \`${RUNBOOK_SEGREDOS}\`.`,
      '',
      '| Checagem | Motivo |',
      '|---|---|',
      ...naoVerificaveis.map((n) => `| ${n.nome} | ${n.motivo.replace(/\|/g, '/')} |`),
      '',
    );
  }


  linhas.push(
    `Run: https://github.com/${REPO}/actions/runs/${process.env.GITHUB_RUN_ID ?? 'manual'}`,
    `Timestamp: ${new Date().toISOString()}`,
  );

  await abrirOuAtualizarIssue(linhas.join('\n'), {
    assinatura,
    janelaMs: soCegos ? SETE_DIAS_MS : SEIS_HORAS_MS,
  });

  if (soCegos) {
    console.log(`::warning::Perimetro com ${naoVerificaveis.length} ponto(s) cego(s) e nenhuma divergencia lida. Ver issue [settings-guard].`);
    return;
  }
  process.exit(1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => {
    console.error('::error::' + e.message);
    process.exit(1);
  });
}
