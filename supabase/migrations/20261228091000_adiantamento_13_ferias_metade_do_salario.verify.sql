SELECT CASE WHEN
  position('Decreto 10.854/2021' in (
    SELECT prosrc FROM pg_proc WHERE oid = 'public.solicitar_adiantamento_13_ferias(uuid)'::regprocedure)) > 0
  AND position('actor_id' in (
    SELECT prosrc FROM pg_proc WHERE oid = 'public.solicitar_adiantamento_13_ferias(uuid)'::regprocedure)) = 0
  AND has_function_privilege('authenticated', 'public.solicitar_adiantamento_13_ferias(uuid)', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.solicitar_adiantamento_13_ferias(uuid)', 'EXECUTE')
THEN 'ok' ELSE 'FALHOU: adiantamento do 13o nas ferias' END
UNION ALL
SELECT CASE WHEN NOT EXISTS (
  SELECT 1 FROM public.rubricas_folha WHERE codigo = '1056' AND incide_fgts IS DISTINCT FROM true
) THEN 'ok' ELSE 'FALHOU: rubrica 1056 fora do FGTS' END
UNION ALL
SELECT CASE WHEN (SELECT count(*) FROM public.rubricas_folha
      WHERE codigo IN ('5018', '5019') AND empresa_id IS NULL AND tipo = 'desconto' AND ativo) = 2
THEN 'ok' ELSE 'FALHOU: rubricas do que o recibo de férias já pagou' END;
