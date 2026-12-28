-- Sidecar de verificacao da 20261227181000_decisao_so_por_outra_pessoa.sql
-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.
SELECT CASE WHEN count(*) = 9 AND bool_and(permissive = 'RESTRICTIVE' AND COALESCE(with_check, qual) LIKE '%pode_decidir_ajuste_ponto(%') THEN 'ok' ELSE 'FALHOU: decisao pela propria linha' END
  FROM pg_policies WHERE schemaname = 'public' AND tablename IN ('banco_horas', 'solicitacoes_hora_extra', 'despesas')
   AND policyname IN ('decide_por_outro_inclui', 'decide_por_outro_altera', 'decide_por_outro_exclui');

SELECT CASE WHEN count(*) = 2 AND bool_and(prosrc LIKE '%pode_decidir_ajuste_ponto(%') THEN 'ok' ELSE 'FALHOU: funcao de despesa decide pela propria linha' END
  FROM pg_proc WHERE pronamespace = 'public'::regnamespace AND proname IN ('aprovar_despesa', 'rejeitar_despesa');
