-- Sidecar de verificacao da 20261013130000 (somente leitura, SELECT puro).
-- Contrato: UMA linha, UMA coluna: 'ok' ou 'FALHOU: <motivo>'.
-- Prova no catalogo que as duas funcoes que a migration conserta existem com a
-- assinatura final: purge_rate_limits(integer) e
-- fn_atualizar_status_ferias_diario() retornando integer (e nao o jsonb antigo).
SELECT CASE
  WHEN to_regprocedure('public.purge_rate_limits(integer)') IS NULL
    THEN 'FALHOU: public.purge_rate_limits(integer) ausente'
  WHEN to_regprocedure('public.fn_atualizar_status_ferias_diario()') IS NULL
    THEN 'FALHOU: public.fn_atualizar_status_ferias_diario() ausente'
  WHEN pg_get_function_result(to_regprocedure('public.fn_atualizar_status_ferias_diario()')) <> 'integer'
    THEN 'FALHOU: fn_atualizar_status_ferias_diario() nao retorna integer'
  ELSE 'ok'
END;
