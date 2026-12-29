#!/usr/bin/env node
/**
 * Gate do pg_cron: as rotinas agendadas estao visiveis e ativas?
 *
 * Etapa 290 de docs/qa/04-PLANO.md (achado DB-15). O pg_cron protege
 * `cron.job` e `cron.job_run_details` com RLS `username = CURRENT_USER`: o role
 * de leitura do CI nao e dono de nenhum job e recebia lista vazia SEM erro.
 * Resultado pratico: "nenhuma rotina agendada" e "nao consigo ver as rotinas"
 * chegavam ao inventario com a mesma cara, e a quebra de uma rotina noturna so
 * apareceria quando um dado sumisse ou um numero ficasse velho.
 *
 * A migration 20261211200000_ci_auditor_leitura_cron publica as views `auditoria_ci.cron_jobs` e
 * `auditoria_ci.cron_job_run_details`: a view roda com os privilegios do dono
 * (BYPASSRLS) e entrega a lista completa ao role de leitura.
 *
 * Regras de veredito:
 * - view ausente  -> aviso e exit 0 (migration nao aplicada; nao ha o que medir
 *   e reprovar o build por divida conhecida so esconde o resto do gate);
 * - view presente e 0 jobs -> exit 1. Com a view no ar, zero job significa
 *   leitura cega de novo, nunca "banco sem rotina";
 * - job desativado -> exit 1. Rotina noturna que parou de rodar e incidente,
 *   nao configuracao;
 * - as rotinas de EXPURGO_PAUSADO sao o inverso: pausadas por decisao do dono
 *   (guardar tudo; 20261226210000_pausa_rotinas_de_expurgo). Ativa -> exit 1.
 *
 * Sem credencial o script encerra em 0 e explica: um gate que nao rodou nao
 * pode se declarar aprovado nem derrubar o build.
 */
import { conferirUrl, consultarViaPsql } from './inventario/gerar-banco.mjs';

/** Pausadas de proposito. Religar so com ordem do dono, tirando o nome daqui na mesma PR. */
export const EXPURGO_PAUSADO = [
  'cleanup-logs-sistema-daily',
  'dp-retention-anonymize-90d',
  'dp-retention-delete-730d',
  'lgpd-fila-drenagem-daily',
  'purgar_ferias_reconciliacao_logs_diario',
  'purge-lock-conflicts-daily',
  'purge-security-data-daily',
  'sec-policy-regressions-purge',
];

export const SECOES = [
  {
    nome: 'view',
    sql: `SELECT jsonb_build_object(
            'existe', to_regclass('auditoria_ci.cron_jobs') IS NOT NULL
          ) AS j`,
  },
  {
    nome: 'jobs',
    sql: `SELECT jsonb_build_object(
            'total', count(*)::int,
            'ativos', coalesce(jsonb_agg(jobname ORDER BY jobname) FILTER (WHERE active), '[]'::jsonb),
            'inativos', coalesce(jsonb_agg(jobname ORDER BY jobname) FILTER (WHERE NOT active), '[]'::jsonb)
          ) AS j
            FROM auditoria_ci.cron_jobs`,
  },
];

/** Veredito puro (testavel sem banco): { codigo, mensagens }. */
export function avaliar(respostas, falhas = {}) {
  const view = respostas.view;
  if (!view || view.existe !== true) {
    const motivo = falhas.view ? ` (${falhas.view})` : '';
    return {
      codigo: 0,
      mensagens: [
        `::warning::auditoria_ci.cron_jobs ausente${motivo} — aplique a migration 20261211200000_ci_auditor_leitura_cron; ` +
          'sem ela o gate nao afirma nada sobre as rotinas agendadas',
      ],
    };
  }
  const jobs = respostas.jobs;
  if (!jobs || typeof jobs.total !== 'number') {
    return {
      codigo: 1,
      mensagens: [
        '::error::a view de auditoria do cron existe mas nao respondeu — ' +
          `o role do CI perdeu a leitura do pg_cron${falhas.jobs ? ` (${falhas.jobs})` : ''}`,
      ],
    };
  }
  if (jobs.total === 0) {
    return {
      codigo: 1,
      mensagens: [
        '::error::nenhuma rotina agendada visivel pelo role do CI — a leitura do cron voltou a ficar cega ' +
          '(a view deveria atravessar o RLS do pg_cron)',
      ],
    };
  }
  const inativos = (jobs.inativos ?? []).filter((nome) => !EXPURGO_PAUSADO.includes(nome));
  const religadas = (jobs.ativos ?? []).filter((nome) => EXPURGO_PAUSADO.includes(nome));
  const mensagens = [];
  if (inativos.length) {
    mensagens.push(`::error::${inativos.length} rotina(s) agendada(s) desativada(s): ${inativos.join(', ')}`);
  }
  if (religadas.length) {
    mensagens.push(`::error::${religadas.length} rotina(s) de expurgo voltou(aram) a rodar: ${religadas.join(', ')}`);
  }
  if (mensagens.length) return { codigo: 1, mensagens };
  const pausadas = (jobs.inativos ?? []).length;
  return {
    codigo: 0,
    mensagens: [
      `ok: ${jobs.total} rotinas agendadas, ${jobs.total - pausadas} ativas e ${pausadas} de expurgo pausadas`,
    ],
  };
}

function main() {
  const url = process.env.DATABASE_URL || process.env.SUPABASE_DB_URL;
  if (!url) {
    console.warn('[cron-jobs] Defina DATABASE_URL (role de leitura) para habilitar o gate.');
    return 0;
  }
  conferirUrl(url);
  const { respostas, falhas } = consultarViaPsql(url, SECOES);
  const { codigo, mensagens } = avaliar(respostas, falhas);
  for (const m of mensagens) console.log(m);
  return codigo;
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  process.exit(main());
}
