-- Regra do dono (14 e 15/12/2026): nenhuma informacao e apagada do sistema.
--
-- Quatro rotinas agendadas apagam trilha de auditoria por idade. Nenhuma alcancou
-- linha ainda; a primeira alcanca em 17/12/2026 03:00 UTC (audit_log_unified, 180 dias).
--
--   lovable-log-retention          0 3 * * *   SELECT public.enforce_log_retention();
--   lovable-audit-retention-daily  0 3 * * *   SELECT public.maintenance_archive_old_audit(180, 5000);
--   purge-pii-access-logs-daily    20 3 * * *  SELECT public.purge_pii_access_logs(180);
--   audit_log_monthly_purge        0 3 1 * *   SELECT public._purge_audit_log_internal(365);
--
-- So tira da agenda: nenhuma funcao e removida e nenhuma linha e tocada.
-- As limpezas tecnicas (chaves vencidas, limite de requisicoes, sessoes) continuam.
-- Efeito colateral aceito: query_telemetry e metricas_processamento deixam de ser
-- limpas, porque saiam pela mesma enforce_log_retention().
--
-- Rollback: SELECT cron.schedule('<nome>', '<horario>', '<comando>') com os valores acima.

DO $agenda$
DECLARE
  _nome text;
BEGIN
  -- Replay em banco sem pg_cron: nao ha agenda para limpar.
  IF to_regclass('cron.job') IS NULL THEN
    RAISE NOTICE 'pg_cron ausente, nada a desagendar';
    RETURN;
  END IF;

  FOREACH _nome IN ARRAY ARRAY[
    'lovable-log-retention',
    'lovable-audit-retention-daily',
    'purge-pii-access-logs-daily',
    'audit_log_monthly_purge'
  ]
  LOOP
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = _nome) THEN
      PERFORM cron.unschedule(_nome);
      RAISE NOTICE 'cron: desagendado %', _nome;
    ELSE
      RAISE NOTICE 'cron: % ja ausente', _nome;
    END IF;
  END LOOP;
END
$agenda$;
