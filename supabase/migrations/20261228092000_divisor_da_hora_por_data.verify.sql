SELECT CASE WHEN
  NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public'
      AND tablename = 'parametros_fiscais' AND cmd <> 'SELECT')
  AND EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid = 'public.parametros_fiscais'::regclass
      AND tgname = 'audit_parametros_fiscais' AND tgenabled = 'O')
  AND EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.parametros_fiscais'::regclass
      AND conname = 'parametros_fiscais_divisor_hora_ck' AND convalidated)
  AND EXISTS (SELECT 1 FROM pg_proc WHERE oid = 'public.definir_divisor_hora(date,numeric,text)'::regprocedure AND prosecdef)
  AND has_function_privilege('authenticated', 'public.definir_divisor_hora(date,numeric,text)', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.definir_divisor_hora(date,numeric,text)', 'EXECUTE')
THEN 'ok' ELSE 'FALHOU: regras do divisor da hora' END
UNION ALL
SELECT CASE WHEN EXISTS (SELECT 1 FROM public.parametros_fiscais
      WHERE tipo = 'divisor_hora' AND ativo AND vigencia_inicio <= DATE '2026-12-01')
  AND EXISTS (SELECT 1 FROM public.parametros_fiscais
      WHERE tipo = 'divisor_hora' AND ativo AND vigencia_inicio = DATE '2026-12-16')
THEN 'ok' ELSE 'FALHOU: divisor da hora sem os valores iniciais' END;
