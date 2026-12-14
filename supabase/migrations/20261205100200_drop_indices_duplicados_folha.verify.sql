-- ok so se nenhum dos indices droppados nesta familia ainda existir e nenhum indice
-- de public tiver ficado INVALID. Reexecuta o cruzamento do catalogo (pg_class).
SELECT CASE
  WHEN EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
               WHERE n.nspname = 'public'
                 AND c.relname IN ('idx_folhas_empresa_competencia','idx_folhas_empresa_status','idx_desligamentos_data','idx_ferias_reconc_logs_empresa','idx_premiacoes_aud_entidade','idx_premiacoes_aud_usuario_id','idx_metricas_processamento_timestamp'))
    THEN 'FALHOU: indice duplicado ainda presente na familia folha'
  WHEN EXISTS (SELECT 1 FROM pg_index i
               JOIN pg_class ci ON ci.oid = i.indexrelid
               JOIN pg_namespace n ON n.oid = ci.relnamespace
               WHERE n.nspname = 'public' AND NOT i.indisvalid)
    THEN 'FALHOU: indice invalido em public (DROP INDEX CONCURRENTLY falhou pela metade)'
  ELSE 'ok'
END AS veredito;
