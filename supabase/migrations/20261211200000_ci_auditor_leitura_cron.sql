-- Etapa 290 do QA (docs/qa/04-PLANO.md) — achado DB-15: ninguém consegue provar
-- se as rotinas agendadas do pg_cron estão mesmo rodando, porque "nenhum job"
-- e "não consigo ver os jobs" chegam ao inventário com a mesma cara.
--
-- Diagnóstico ao vivo no canônico (07/12/2026), antes de escrever isto:
--   * cron.job e cron.job_run_details têm RLS ligado e a única policy
--     (cron_job_policy / cron_job_run_details_policy, FOR ALL TO public) usa
--     `username = CURRENT_USER`;
--   * o ci_auditor JÁ tem SELECT nas duas tabelas (migration 20261015160000 e
--     o default a PUBLIC), e mesmo assim vê 0 linhas: nenhum job pertence a ele;
--   * as tabelas pertencem a supabase_admin e o role de migration não é membro
--     dele — CREATE POLICY na tabela da extensão falha por ownership.
--   Conclusão: GRANT não resolve (já existe), policy não é possível (ownership).
--
-- Solução: views num schema próprio. A view roda com os privilégios do seu dono
-- (postgres, que tem BYPASSRLS), então o ci_auditor vê a lista completa.
-- Verificado em transação com ROLLBACK: ci_auditor via 0 jobs; com as views,
-- 42 jobs (o total real da tabela naquele momento).
--
-- O que NÃO sai daqui: `command` e `return_message` da extensão (podem carregar
-- segredo). Das views saem só identificação, agenda, status e os nomes de
-- função chamados pelo job — a mesma informação que scripts/inventario/banco.sql
-- já extraía com regexp sobre o comando.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ci_auditor') THEN
    RAISE EXCEPTION
      'role ci_auditor ausente: e o role de SUPABASE_DB_URL_READONLY usado pelo CI. Confira o nome antes de aplicar.';
  END IF;

  IF to_regclass('cron.job') IS NULL OR to_regclass('cron.job_run_details') IS NULL THEN
    RAISE EXCEPTION
      'cron.job/cron.job_run_details ausentes: o pg_cron nao esta instalado neste banco.';
  END IF;
END
$$;

CREATE SCHEMA IF NOT EXISTS auditoria_ci;
REVOKE ALL ON SCHEMA auditoria_ci FROM PUBLIC;

DROP VIEW IF EXISTS auditoria_ci.cron_jobs;
DROP VIEW IF EXISTS auditoria_ci.cron_job_run_details;

CREATE VIEW auditoria_ci.cron_jobs AS
SELECT j.jobid,
       j.jobname,
       j.schedule,
       j.active,
       j.username,
       (SELECT coalesce(jsonb_agg(DISTINCT m[1] ORDER BY m[1]), '[]'::jsonb)
          FROM regexp_matches(j.command, '((?:public|net|cron)\.[a-z_0-9]+)\s*\(', 'g') AS m) AS funcoes
  FROM cron.job j;

CREATE VIEW auditoria_ci.cron_job_run_details AS
SELECT d.jobid,
       d.runid,
       d.status,
       d.start_time,
       d.end_time,
       d.username,
       d.database
  FROM cron.job_run_details d;

GRANT USAGE ON SCHEMA auditoria_ci TO ci_auditor;
GRANT SELECT ON auditoria_ci.cron_jobs TO ci_auditor;
GRANT SELECT ON auditoria_ci.cron_job_run_details TO ci_auditor;
