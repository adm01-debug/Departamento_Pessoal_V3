-- Sidecar de 20261216091000_query_telemetry_rls_admin_da_empresa.sql
-- So leitura: 'ok' quando o estado esta certo, zero linhas quando nao.
SELECT 'ok'
WHERE NOT EXISTS (
  SELECT 1 FROM pg_policies
  WHERE schemaname = 'public' AND tablename = 'query_telemetry'
    AND policyname = 'Telemetria vis?vel apenas para admins'
)
AND EXISTS (
  SELECT 1 FROM pg_policies
  WHERE schemaname = 'public' AND tablename = 'query_telemetry'
    AND policyname = 'query_telemetry_admin_da_empresa'
    AND cmd = 'SELECT' AND 'authenticated' = ANY (roles)
    AND COALESCE(qual, '') LIKE '%is_admin%'
    AND COALESCE(qual, '') LIKE '%pertence_a_empresa%'
)
AND NOT EXISTS (
  SELECT 1 FROM pg_policies
  WHERE schemaname = 'public' AND tablename = 'query_telemetry'
    AND 'authenticated' = ANY (roles)
    AND cmd IN ('SELECT', 'ALL')
    AND COALESCE(qual, '') LIKE '%jwt()%'
)
AND NOT has_table_privilege('authenticated', 'public.query_telemetry', 'SELECT');