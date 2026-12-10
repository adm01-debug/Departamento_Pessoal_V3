-- ok se medidas_analytics_reincidencia existe, a guarda de tenant está no
-- corpo, e PUBLIC/anon não têm EXECUTE.
WITH fn AS (
  SELECT p.oid, p.prosrc
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.proname = 'medidas_analytics_reincidencia'
     AND pg_get_function_identity_arguments(p.oid) = 'p_empresa_id uuid, p_data_inicio date, p_data_fim date'
)
SELECT CASE
  WHEN NOT EXISTS (SELECT 1 FROM fn) THEN
    'FALHOU: medidas_analytics_reincidencia(uuid,date,date) ausente'
  WHEN NOT EXISTS (SELECT 1 FROM fn WHERE prosrc ILIKE '%p_empresa_id NOT IN (SELECT public.get_user_empresas(v_uid))%') THEN
    'FALHOU: guarda de tenant ausente do corpo'
  WHEN EXISTS (SELECT 1 FROM fn WHERE has_function_privilege('anon', oid, 'EXECUTE')) THEN
    'FALHOU: anon ainda executa medidas_analytics_reincidencia'
  WHEN NOT EXISTS (SELECT 1 FROM fn WHERE has_function_privilege('authenticated', oid, 'EXECUTE')) THEN
    'FALHOU: authenticated sem EXECUTE em medidas_analytics_reincidencia'
  ELSE 'ok'
END;
