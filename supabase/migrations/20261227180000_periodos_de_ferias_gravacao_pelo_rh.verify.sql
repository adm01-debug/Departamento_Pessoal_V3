-- Sidecar de verificacao da 20261227180000_periodos_de_ferias_gravacao_pelo_rh.sql
-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.
SELECT CASE WHEN count(*) = 3 AND bool_and(permissive = 'RESTRICTIVE' AND COALESCE(with_check, qual) LIKE '%pode_gerir_rh(%') AND array_agg(cmd ORDER BY cmd) = ARRAY['DELETE', 'INSERT', 'UPDATE']
            THEN 'ok' ELSE 'FALHOU: gravacao de ' || t || ' sem a regra do RH' END
  FROM (VALUES ('periodos_aquisitivos'), ('beneficio_regras_elegibilidade')) x(t)
  LEFT JOIN pg_policies p ON p.schemaname = 'public' AND p.tablename = x.t AND p.policyname IN ('rh_inclui', 'rh_altera', 'rh_exclui')
 GROUP BY t;
