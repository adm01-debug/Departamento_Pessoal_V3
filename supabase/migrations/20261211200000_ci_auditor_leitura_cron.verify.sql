-- Sidecar de verificacao da 20261211200000 (renomeada de 20261207120000 para
-- evitar colisao de versao no ledger com 20261207120000_calendario_dias_e_horas_uteis.sql).
-- Roda no fim da transacao do apply/verify, com o mesmo role admin: as funcoes
-- has_*_privilege e os catalogos respondem mesmo que este role nao seja o dono
-- das views.
--
-- A prova de que a leitura atravessa o RLS do pg_cron e o dono da view: RLS
-- filtra por `username = CURRENT_USER` e nenhum job pertence ao ci_auditor, so
-- um dono com BYPASSRLS (ou superusuario) entrega a lista completa. Sem esse
-- item, GRANT SELECT sozinho passaria e o CI continuaria cego.
SELECT CASE
  WHEN has_schema_privilege('ci_auditor', 'auditoria_ci', 'USAGE')
   AND has_table_privilege('ci_auditor', 'auditoria_ci.cron_jobs', 'SELECT')
   AND has_table_privilege('ci_auditor', 'auditoria_ci.cron_job_run_details', 'SELECT')
   AND EXISTS (
         SELECT 1 FROM pg_class c JOIN pg_roles r ON r.oid = c.relowner
          WHERE c.oid = 'auditoria_ci.cron_jobs'::regclass
            AND (r.rolbypassrls OR r.rolsuper))
   AND EXISTS (
         SELECT 1 FROM pg_class c JOIN pg_roles r ON r.oid = c.relowner
          WHERE c.oid = 'auditoria_ci.cron_job_run_details'::regclass
            AND (r.rolbypassrls OR r.rolsuper))
   AND NOT EXISTS (
         SELECT 1 FROM pg_namespace n, aclexplode(n.nspacl) a
          WHERE n.nspname = 'auditoria_ci' AND a.grantee = 0)
  THEN 'ok'
  ELSE 'FALHOU: ci_auditor continua sem leitura confiavel do pg_cron (view ausente, sem GRANT, dono sem BYPASSRLS ou schema aberto a PUBLIC)'
END;
