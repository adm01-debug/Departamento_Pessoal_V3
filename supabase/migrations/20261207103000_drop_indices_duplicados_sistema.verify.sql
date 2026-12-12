-- Etapa 233 - sidecar da familia 'sistema'. SELECT puro: devolve 'ok' ou a primeira falha
-- (qualquer valor diferente de 'ok' reprova o sidecar no CI). Falha se: (a) algum dos
-- 7 indices que deveriam ter ficado nao existe ou esta INVALID; (b) existe indice
-- INVALID em public (resto de CREATE/DROP INDEX interrompido); (c) alguma tabela desta
-- familia continua com dois indices sobre exatamente as mesmas colunas/predicado.
SELECT CASE
  WHEN EXISTS (
    SELECT 1 FROM unnest(ARRAY['idx_auditoria_logs_created_at', 'idx_idempotency_keys_expires', 'idx_login_attempts_email_created', 'idx_metricas_processamento_timestamp_desc', 'idx_notificacoes_empresa_created_desc', 'idx_notificacoes_user_unread', 'idx_premiacoes_auditoria_entidade']::text[]) AS n
    WHERE NOT EXISTS (
      SELECT 1 FROM pg_index i
      JOIN pg_class c ON c.oid = i.indexrelid
      JOIN pg_namespace s ON s.oid = c.relnamespace
      WHERE s.nspname = 'public' AND c.relname = n AND i.indisvalid
    )
  ) THEN 'FALHOU: indice mantido ausente ou INVALID'
  WHEN EXISTS (
    SELECT 1 FROM pg_index i
    JOIN pg_class c ON c.oid = i.indexrelid
    JOIN pg_namespace s ON s.oid = c.relnamespace
    WHERE s.nspname = 'public' AND NOT i.indisvalid
  ) THEN 'FALHOU: indice INVALID em public - DROP INDEX e repita'
  WHEN EXISTS (
    SELECT 1
    FROM pg_index i
    JOIN pg_class c ON c.oid = i.indrelid
    JOIN pg_namespace s ON s.oid = c.relnamespace
    WHERE s.nspname = 'public'
      AND NOT i.indisunique
      AND NOT i.indisprimary
      AND c.relname = ANY (ARRAY['auditoria_logs', 'idempotency_keys', 'login_attempts', 'metricas_processamento', 'notificacoes', 'premiacoes_auditoria']::text[])
    GROUP BY c.relname, i.indkey, i.indoption, i.indpred, i.indexprs, i.indisunique
    HAVING count(*) > 1
  ) THEN 'FALHOU: ainda ha indices equivalentes nesta familia'
  ELSE 'ok'
END AS veredito;
