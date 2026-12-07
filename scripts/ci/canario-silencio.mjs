#!/usr/bin/env node
// Etapa 272 -- o canario pos-deploy nao pode parar em silencio.
//
// `post-deploy-smoke.yml` depende de um rotulo de ambiente controlado pela
// Vercel. Quando o rotulo nao casa, o job e pulado e NADA avisa: o notificador
// so reagia a run que falhou, nao a run que nao existiu. Este script e o alarme
// de ausencia: compara o ultimo deploy de producao com o ultimo run
// bem-sucedido do canario e reprova quando o canario ficou para tras.
//
// Chamado por `.github/workflows/healthcheck.yml` (a cada 6h).

import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

/** Prazo tolerado entre um deploy de producao e o canario que o verifica. */
export const LIMITE_HORAS_PADRAO = 72;

const MS_POR_HORA = 3_600_000;

/**
 * Decide se o canario ficou em silencio.
 *
 * @param {{ ultimoSmokeEm?: string|null, ultimoDeployEm?: string|null, agora: number, limiteHoras?: number }} entrada
 * @returns {{ alertar: boolean, motivo: string }}
 */
export function deveAlertar({ ultimoSmokeEm, ultimoDeployEm, agora, limiteHoras = LIMITE_HORAS_PADRAO }) {
  if (!ultimoDeployEm) return { alertar: false, motivo: 'nenhum deploy de producao registrado ainda' };
  const deploy = Date.parse(ultimoDeployEm);
  if (Number.isNaN(deploy)) return { alertar: false, motivo: `data de deploy ilegivel (${ultimoDeployEm})` };

  const smoke = ultimoSmokeEm ? Date.parse(ultimoSmokeEm) : Number.NaN;
  if (Number.isNaN(smoke))
    return { alertar: true, motivo: 'nenhum run bem-sucedido do canario pos-deploy foi encontrado' };

  if (smoke >= deploy) return { alertar: false, motivo: 'o canario rodou depois do ultimo deploy' };

  const horas = (agora - deploy) / MS_POR_HORA;
  if (horas < limiteHoras) {
    return { alertar: false, motivo: `deploy de ${horas.toFixed(1)}h atras, ainda dentro do prazo de ${limiteHoras}h` };
  }
  return {
    alertar: true,
    motivo: `ultimo deploy de producao ha ${horas.toFixed(1)}h e o canario pos-deploy nao roda desde antes dele`,
  };
}

function gh(path) {
  return JSON.parse(execFileSync('gh', ['api', path], { encoding: 'utf8' }) || '{}');
}

function lerEstado(owner, repo) {
  const runs = gh(`/repos/${owner}/${repo}/actions/workflows/post-deploy-smoke.yml/runs?per_page=20`);
  const aprovado = (runs.workflow_runs ?? []).find((r) => r.conclusion === 'success');
  const deployments = gh(`/repos/${owner}/${repo}/deployments?per_page=30`);
  const producao = (deployments ?? []).find((d) => String(d.environment ?? '').toLowerCase() === 'production');
  return { ultimoSmokeEm: aprovado?.created_at ?? null, ultimoDeployEm: producao?.created_at ?? null };
}

const [owner, repo] = (process.env.REPO ?? '').split('/');
const limiteHoras = Number(process.env.LIMITE_HORAS ?? LIMITE_HORAS_PADRAO);

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (!owner || !repo) {
    console.error('[canario-silencio] ::error::REPO ausente (esperado owner/repo).');
    process.exit(1);
  }
  const estado = lerEstado(owner, repo);
  const { alertar, motivo } = deveAlertar({ ...estado, agora: Date.now(), limiteHoras });
  if (alertar) {
    console.error(`[canario-silencio] ::error::canario pos-deploy em silencio: ${motivo}`);
    process.exit(1);
  }
  console.log(`[canario-silencio] ok — ${motivo}`);
}
