#!/usr/bin/env node
// Glue: lê o contexto do workflow_run via env vars e mantém a issue [falha-main]
// (abre/rotaciona via issue-rotativa.mjs e fecha quando o workflow volta a passar).
// Chamado por notifica-falha-main.yml.
//
// Corrige dois bugs do github-script inline que substituiu:
//   1. listForRepo sem paginação (default 30) → perdia issues em repos com muita atividade
//   2. sem rotação → issue acumulava indefinidamente (viola política E51/W91)

import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { abrirOuRotacionar, fecharSeAberta, encontrarIssue } from './issue-rotativa.mjs';

// Etapa 270: o run nem sempre "falhou" -- cancelado, expirado e "exigiu acao"
// tambem somem do radar do dono. O rotulo entra no titulo para distinguir
// "quebrou" de "nao rodou".
const ROTULOS = {
  failure: 'falhou',
  cancelled: 'foi cancelado',
  timed_out: 'expirou',
  action_required: 'exigiu acao',
};
const LABEL = 'falha-main';
// Teto de issues duplicadas fechadas por titulo numa rodada.
const MAX_DUPLICADAS = 20;

const tituloDe = (workflow, rotulo) => `[falha-main] ${workflow} ${rotulo} na main`;

export async function tratarRun({ gh, owner, repo, env }) {
  const conclusao = env.WF_CONCLUSION ?? 'failure';
  const sha = env.WF_SHA ?? '';

  if (conclusao === 'success') {
    let fechadas = 0;
    for (const rotulo of Object.values(ROTULOS)) {
      const titulo = tituloDe(env.WF_NAME, rotulo);
      for (let i = 0; i < MAX_DUPLICADAS; i += 1) {
        if (!(await encontrarIssue(gh, owner, repo, LABEL, titulo))) break;
        await fecharSeAberta(gh, owner, repo, LABEL, titulo, `✅ Voltou a passar em ${sha.slice(0, 7)}: ${env.WF_URL}`);
        fechadas += 1;
      }
    }
    return { acao: 'fechar', fechadas };
  }

  // Run cancelado de um commit que ja nao e a ponta da main foi superado por
  // outro (concurrency do GitHub): nao e falha e so gerava ruido.
  if (conclusao === 'cancelled') {
    const ponta = (await gh('GET', `/repos/${owner}/${repo}/commits/main`)).sha;
    if (ponta && ponta !== sha) return { acao: 'ignorar' };
  }

  const rotulo = ROTULOS[conclusao] ?? `terminou como ${conclusao}`;
  const corpo = [
    `**Workflow:** ${env.WF_NAME}`,
    `**Conclusao:** \`${conclusao}\` (${rotulo})`,
    `**Branch:** ${env.WF_BRANCH}`,
    `**Commit:** ${sha.slice(0, 7)}`,
    `**Run:** ${env.WF_URL}`,
    `**Quando:** ${env.WF_AT}`,
  ].join('\n');

  const num = await abrirOuRotacionar({
    gh, owner, repo,
    label: LABEL,
    title: tituloDe(env.WF_NAME, rotulo),
    body: corpo,
  });
  return { acao: 'abrir', issue: num };
}

function ghCli(method, path, body) {
  const args = ['api', '--method', method, path];
  if (body) args.push('--input', '-');
  return JSON.parse(execFileSync('gh', args, {
    encoding: 'utf8',
    input: body ? JSON.stringify(body) : undefined,
  }) || '{}');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [owner, repo] = (process.env.REPO ?? '').split('/');
  console.log(JSON.stringify(await tratarRun({ gh: ghCli, owner, repo, env: process.env })));
}
