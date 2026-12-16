-- Sidecar da 20261215120000 (somente leitura): nenhuma rotina agendada apaga auditoria por idade.
SELECT CASE
  WHEN EXISTS (
    SELECT 1
      FROM cron.job
     WHERE active
       AND command ~ '(enforce_log_retention|maintenance_archive_old_audit|purge_pii_access_logs|_purge_audit_log_internal)'
  ) THEN 'FALHOU: ainda ha rotina agendada que apaga auditoria'
  WHEN NOT EXISTS (SELECT 1 FROM cron.job WHERE active AND jobname = 'purge-rate-limits-hourly')
    THEN 'FALHOU: limpeza tecnica de limite de requisicoes saiu da agenda'
  ELSE 'ok'
END;
