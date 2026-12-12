-- Etapa 233 - sidecar da familia 'ponto_folha'. SELECT puro: devolve 'ok' ou a primeira falha
-- (qualquer valor diferente de 'ok' reprova o sidecar no CI). Falha se: (a) algum dos
-- 9 indices que deveriam ter ficado nao existe ou esta INVALID; (b) existe indice
-- INVALID em public (resto de CREATE/DROP INDEX interrompido); (c) alguma tabela desta
-- familia continua com dois indices sobre exatamente as mesmas colunas/predicado.
SELECT CASE
  WHEN EXISTS (
    SELECT 1 FROM unnest(ARRAY['idx_batidas_ponto_colaborador_data', 'idx_batidas_ponto_empresa_data', 'idx_desligamentos_empresa_data', 'idx_ferias_reconciliacao_logs_empresa_executado', 'idx_folhas_pagamento_empresa_competencia', 'idx_folhas_pagamento_empresa_status', 'idx_holerites_folha_id', 'idx_registros_ponto_sem_batida']::text[]) AS n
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
      AND c.relname = ANY (ARRAY['batidas_ponto', 'desligamentos', 'ferias_reconciliacao_logs', 'folhas_pagamento', 'holerites', 'registros_ponto']::text[])
    GROUP BY c.relname, i.indkey, i.indoption, i.indpred, i.indexprs, i.indisunique
    HAVING count(*) > 1
  ) THEN 'FALHOU: ainda ha indices equivalentes nesta familia'
  ELSE 'ok'
END AS veredito;
