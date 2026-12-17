-- Sidecar de 20261216092000_user_empresas_rls_por_empresa.sql
-- So leitura: devolve 'ok' quando o estado esta certo, zero linhas quando nao.
SELECT 'ok'
WHERE EXISTS (
  SELECT 1 FROM pg_policies
  WHERE schemaname = 'public' AND tablename = 'user_empresas'
    AND policyname = 'user_empresas_propria_leitura'
    AND cmd = 'SELECT' AND 'authenticated' = ANY (roles)
    AND COALESCE(qual, '') LIKE '%user_id%'
)
AND EXISTS (
  SELECT 1 FROM pg_policies
  WHERE schemaname = 'public' AND tablename = 'user_empresas'
    AND policyname = 'user_empresas_admin_da_empresa'
    AND cmd = 'ALL' AND 'authenticated' = ANY (roles)
    AND COALESCE(qual, '') LIKE '%is_admin%'
    AND COALESCE(qual, '') LIKE '%get_user_empresas%'
    AND COALESCE(with_check, '') LIKE '%is_admin%'
    AND COALESCE(with_check, '') LIKE '%get_user_empresas%'
)
AND NOT EXISTS (
  SELECT 1 FROM pg_policies
  WHERE schemaname = 'public' AND tablename = 'user_empresas'
    AND policyname NOT IN ('user_empresas_propria_leitura', 'user_empresas_admin_da_empresa')
);
