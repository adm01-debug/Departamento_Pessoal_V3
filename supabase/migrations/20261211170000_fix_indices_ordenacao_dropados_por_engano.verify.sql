-- Sidecar da 20261211170000_fix_indices_ordenacao_dropados_por_engano.sql. SO
-- LEITURA. Confere que os 6 indices citados existem com a definicao correta
-- (coluna/ordenacao), independente de a migration de drop concorrente ja ter
-- rodado ou nao.
WITH alvo (nome, def_esperada) AS (
  VALUES
    ('idx_registros_ponto_colab_data', 'btree (colaborador_id, data)'),
    ('idx_registros_ponto_sem_batida', 'btree (empresa_id, data DESC)'),
    ('idx_batidas_colab_data', 'btree (colaborador_id, data DESC)'),
    ('idx_batidas_empresa_data', 'btree (empresa_id, data DESC)'),
    ('idx_desligamentos_data', 'btree (empresa_id, data_desligamento)'),
    ('idx_folhas_empresa_competencia', 'btree (empresa_id, competencia DESC)')
), checado AS (
  SELECT
    a.nome,
    a.def_esperada,
    i.indexdef
  FROM alvo a
  LEFT JOIN pg_indexes i
    ON i.schemaname = 'public' AND i.indexname = a.nome
)
SELECT CASE
  WHEN EXISTS (SELECT 1 FROM checado WHERE indexdef IS NULL)
    THEN 'fix-indices-ordenacao: falta o indice ' || (SELECT nome FROM checado WHERE indexdef IS NULL LIMIT 1)
  WHEN EXISTS (SELECT 1 FROM checado WHERE position(def_esperada IN indexdef) = 0)
    THEN 'fix-indices-ordenacao: ' || (SELECT nome FROM checado WHERE position(def_esperada IN indexdef) = 0 LIMIT 1) || ' nao bate com a definicao esperada'
  ELSE 'ok'
END
FROM checado
LIMIT 1;