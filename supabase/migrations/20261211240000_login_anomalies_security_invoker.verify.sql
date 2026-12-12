-- ok só se as três views existem com security_invoker=true (reloptions),
-- continuam sem SELECT para anon/authenticated e service_role continua
-- conseguindo ler (nada muda para o único consumidor real).
SELECT CASE
  WHEN NOT EXISTS (
    SELECT 1 FROM pg_class WHERE oid = to_regclass('public.v_login_anomalies')
      AND 'security_invoker=true' = ANY(reloptions)
  )
    THEN 'FALHOU: v_login_anomalies sem security_invoker=true'
  WHEN NOT EXISTS (
    SELECT 1 FROM pg_class WHERE oid = to_regclass('public.v_login_anomalies_ip')
      AND 'security_invoker=true' = ANY(reloptions)
  )
    THEN 'FALHOU: v_login_anomalies_ip sem security_invoker=true'
  WHEN NOT EXISTS (
    SELECT 1 FROM pg_class WHERE oid = to_regclass('public.v_login_anomalies_email')
      AND 'security_invoker=true' = ANY(reloptions)
  )
    THEN 'FALHOU: v_login_anomalies_email sem security_invoker=true'
  WHEN has_table_privilege('authenticated', 'public.v_login_anomalies', 'SELECT')
    THEN 'FALHOU: authenticated ganhou SELECT em v_login_anomalies'
  WHEN has_table_privilege('anon', 'public.v_login_anomalies', 'SELECT')
    THEN 'FALHOU: anon ganhou SELECT em v_login_anomalies'
  WHEN NOT has_table_privilege('service_role', 'public.v_login_anomalies', 'SELECT')
    THEN 'FALHOU: service_role perdeu SELECT em v_login_anomalies'
  ELSE 'ok'
END;
