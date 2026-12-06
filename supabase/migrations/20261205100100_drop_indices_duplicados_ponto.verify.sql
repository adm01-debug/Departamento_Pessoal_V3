-- ok so se nenhum dos indices droppados nesta familia ainda existir e nenhum indice
-- de public tiver ficado INVALID. Reexecuta o cruzamento do catalogo (pg_class).
SELECT CASE
  WHEN EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
               WHERE n.nspname = 'public'
                 AND c.relname IN ('idx_batidas_colab_data','idx_batidas_ponto_colab_data','idx_batidas_ponto_empresa_data','idx_registros_ponto_colaborador_data','idx_holerites_folha'))
    THEN 'FALHOU: indice duplicado ainda presente na familia ponto'
  WHEN EXISTS (SELECT 1 FROM pg_index i
               JOIN pg_class ci ON ci.oid = i.indexrelid
               JOIN pg_namespace n ON n.oid = ci.relnamespace
               WHERE n.nspname = 'public' AND NOT i.indisvalid)
    THEN 'FALHOU: indice invalido em public (DROP INDEX CONCURRENTLY falhou pela metade)'
  ELSE 'ok'
END AS veredito;
