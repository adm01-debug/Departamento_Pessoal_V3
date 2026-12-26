-- =============================================================================
-- Sidecar de verificacao da 20261226210000_pausa_rotinas_de_expurgo.sql
-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.
-- =============================================================================
SELECT CASE
  WHEN count(*) = 0 THEN 'ok'
  ELSE 'FALHOU: rotina de expurgo ainda ativa: ' || string_agg(jobname, ', ')
END
  FROM cron.job
 WHERE active AND jobname IN (
   'cleanup-logs-sistema-daily',
   'purge-lock-conflicts-daily',
   'purgar_ferias_reconciliacao_logs_diario',
   'purge-security-data-daily',
   'sec-policy-regressions-purge',
   'dp-retention-anonymize-90d',
   'dp-retention-delete-730d',
   'lgpd-fila-drenagem-daily'
 );
