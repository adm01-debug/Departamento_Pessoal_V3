-- ok só se os dois índices únicos parciais existem com o predicado correto e
-- não sobrou duplicata ativa nas duas tabelas.
SELECT CASE
  WHEN NOT EXISTS (SELECT 1 FROM pg_index i
                    WHERE i.indexrelid = to_regclass('public.guias_fgts_digital_competencia_tipo_uidx')
                      AND i.indisunique)
    THEN 'FALHOU: indice unico parcial de guias_fgts_digital ausente'
  WHEN NOT EXISTS (SELECT 1 FROM pg_index i
                    WHERE i.indexrelid = to_regclass('public.dctfweb_declaracoes_competencia_uidx')
                      AND i.indisunique)
    THEN 'FALHOU: indice unico parcial de dctfweb_declaracoes ausente'
  WHEN pg_get_expr((SELECT i.indpred FROM pg_index i
                     WHERE i.indexrelid = to_regclass('public.guias_fgts_digital_competencia_tipo_uidx')),
                   (SELECT i.indrelid FROM pg_index i
                     WHERE i.indexrelid = to_regclass('public.guias_fgts_digital_competencia_tipo_uidx')))
       NOT LIKE '%cancelada%'
    THEN 'FALHOU: indice do FGTS deveria ser parcial (WHERE status <> cancelada)'
  WHEN pg_get_expr((SELECT i.indpred FROM pg_index i
                     WHERE i.indexrelid = to_regclass('public.dctfweb_declaracoes_competencia_uidx')),
                   (SELECT i.indrelid FROM pg_index i
                     WHERE i.indexrelid = to_regclass('public.dctfweb_declaracoes_competencia_uidx')))
       NOT LIKE '%transmitida%'
    THEN 'FALHOU: indice da DCTF deveria ser parcial pelos status ativos'
  WHEN EXISTS (SELECT 1 FROM public.guias_fgts_digital
                WHERE status IS DISTINCT FROM 'cancelada'
                GROUP BY empresa_id, competencia, tipo HAVING count(*) > 1)
    THEN 'FALHOU: ainda existem guias FGTS duplicadas'
  WHEN EXISTS (SELECT 1 FROM public.dctfweb_declaracoes
                WHERE status IN ('pendente', 'gerada', 'transmitida')
                GROUP BY empresa_id, competencia HAVING count(*) > 1)
    THEN 'FALHOU: ainda existem DCTFWeb duplicadas'
  ELSE 'ok'
END AS resultado;
