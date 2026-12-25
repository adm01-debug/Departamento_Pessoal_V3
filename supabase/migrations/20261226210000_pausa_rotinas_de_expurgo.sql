-- Pausa as rotinas de expurgo: a regra é guardar tudo, sempre auditável.
-- Nada é apagado, agendamento nenhum é removido e nenhuma tabela muda. Pode rodar mais de uma vez.
--
-- Para religar (só com ordem do dono):
--   SELECT cron.alter_job(jobid, active := true) FROM cron.job
--    WHERE jobname IN ('cleanup-logs-sistema-daily', 'purge-lock-conflicts-daily', 'purgar_ferias_reconciliacao_logs_diario', 'purge-security-data-daily', 'sec-policy-regressions-purge', 'dp-retention-anonymize-90d', 'dp-retention-delete-730d', 'lgpd-fila-drenagem-daily');

DO $pausa$
DECLARE
  r record;
BEGIN
  IF to_regclass('cron.job') IS NULL THEN
    RETURN;
  END IF;
  FOR r IN
    SELECT jobid FROM cron.job
     WHERE active AND jobname IN (
       'cleanup-logs-sistema-daily',
       'purge-lock-conflicts-daily',
       'purgar_ferias_reconciliacao_logs_diario',
       'purge-security-data-daily',
       'sec-policy-regressions-purge',
       'dp-retention-anonymize-90d',
       'dp-retention-delete-730d',
       'lgpd-fila-drenagem-daily'
     )
  LOOP
    PERFORM cron.alter_job(r.jobid, active := false);
  END LOOP;
END
$pausa$;
