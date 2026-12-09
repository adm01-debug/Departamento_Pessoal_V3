-- ok so se os 5 equivalentes saíram E os 5 substitutos continuam no catálogo.
SELECT CASE
  WHEN EXISTS (
    SELECT 1 FROM (VALUES
      ('idx_batidas_colab_data'),
      ('idx_batidas_ponto_colab_data'),
      ('idx_batidas_ponto_empresa_data'),
      ('idx_holerites_folha'),
      ('idx_registros_ponto_colaborador_data')
    ) AS t(nome)
    WHERE to_regclass('public.' || nome) IS NOT NULL)
    THEN 'FALHOU: sobrou indice duplicado do lote da etapa 233'
  WHEN EXISTS (
    SELECT 1 FROM (VALUES
      ('idx_batidas_colab_data_desc', 'batidas_ponto'),
      ('idx_batidas_ponto_colaborador_data', 'batidas_ponto'),
      ('idx_batidas_empresa_data', 'batidas_ponto'),
      ('idx_holerites_folha_id', 'holerites'),
      ('registros_ponto_colaborador_data_uq', 'registros_ponto')
    ) AS t(nome, tabela)
    WHERE NOT EXISTS (
      SELECT 1 FROM pg_index i
      WHERE i.indexrelid = to_regclass('public.' || t.nome)::oid
        AND i.indrelid = to_regclass('public.' || t.tabela)::oid
        AND i.indisvalid))
    THEN 'FALHOU: o indice que deveria ficar sumiu ou ficou invalido'
  ELSE 'ok'
END AS veredito;
