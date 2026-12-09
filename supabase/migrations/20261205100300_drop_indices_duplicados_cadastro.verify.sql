-- ok so se nenhum dos indices droppados nesta familia ainda existir e nenhum indice
-- de public tiver ficado INVALID. Reexecuta o cruzamento do catalogo (pg_class).
SELECT CASE
  WHEN EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
               WHERE n.nspname = 'public'
                 AND c.relname IN ('idx_anotacoes_col','idx_asos_col','idx_beneficios_colaborador_colaborador','idx_contatos_emergencia_col','idx_despesas_colaborador','idx_formacoes_col','idx_historico_salarial_col','idx_onboarding_colab','idx_periodos_experiencia_col','idx_auditoria_logs_created','idx_auditoria_logs_user','idx_idempotency_expires','idx_login_attempts_email_hour'))
    THEN 'FALHOU: indice duplicado ainda presente na familia cadastro'
  WHEN EXISTS (SELECT 1 FROM pg_index i
               JOIN pg_class ci ON ci.oid = i.indexrelid
               JOIN pg_namespace n ON n.oid = ci.relnamespace
               WHERE n.nspname = 'public' AND NOT i.indisvalid)
    THEN 'FALHOU: indice invalido em public (DROP INDEX CONCURRENTLY falhou pela metade)'
  ELSE 'ok'
END AS veredito;
