SELECT CASE WHEN
  EXISTS (SELECT 1 FROM public.parametros_fiscais
      WHERE tipo = 'jornada_semanal' AND ativo AND vigencia_inicio <= DATE '2026-12-01' AND valor_fixo = 44)
  AND EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.parametros_fiscais'::regclass
      AND conname = 'parametros_fiscais_jornada_ck' AND convalidated)
  AND has_function_privilege('authenticated', 'public.definir_jornada_padrao(date,numeric,text)', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.definir_jornada_padrao(date,numeric,text)', 'EXECUTE')
THEN 'ok' ELSE 'FALHOU: jornada padrão' END;
