SELECT CASE WHEN
  (SELECT count(*) FROM public.parametros_fiscais WHERE ativo AND vigencia_inicio <= DATE '2026-12-01'
      AND ((tipo = 'jornada_semanal' AND valor_fixo = 44) OR (tipo = 'dias_por_semana' AND valor_fixo = 6))) = 2
  AND EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.parametros_fiscais'::regclass
      AND conname = 'parametros_fiscais_jornada_ck' AND convalidated)
  AND has_function_privilege('authenticated', 'public.definir_jornada_padrao(date,numeric,integer,text)', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.definir_jornada_padrao(date,numeric,integer,text)', 'EXECUTE')
THEN 'ok' ELSE 'FALHOU: jornada padrão' END;
