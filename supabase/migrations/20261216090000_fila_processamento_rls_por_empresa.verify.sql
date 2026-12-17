-- Sidecar de 20261216090000_fila_processamento_rls_por_empresa.sql
-- So leitura: devolve 'ok' quando o estado esta certo, zero linhas quando nao.
SELECT 'ok'
WHERE NOT EXISTS (
  SELECT 1 FROM pg_policies
  WHERE schemaname = 'public' AND tablename = 'fila_processamento'
    AND policyname = 'Usu?rios podem ver suas pr?prias tarefas'
)
AND EXISTS (
  SELECT 1 FROM pg_policies
  WHERE schemaname = 'public' AND tablename = 'fila_processamento'
    AND policyname = 'fila_processamento_autor'
    AND cmd = 'SELECT' AND 'authenticated' = ANY (roles)
    AND COALESCE(qual, '') LIKE '%usuario_id%'
    AND COALESCE(qual, '') LIKE '%empresa_id%'
)
AND EXISTS (
  SELECT 1 FROM pg_policies
  WHERE schemaname = 'public' AND tablename = 'fila_processamento'
    AND policyname = 'fila_processamento_gestor_rh'
    AND cmd = 'SELECT' AND 'authenticated' = ANY (roles)
    AND COALESCE(qual, '') LIKE '%get_user_empresas%'
    AND (COALESCE(qual, '') LIKE '%dp_e_gestor_ou_rh%' OR COALESCE(qual, '') LIKE '%is_admin%')
)
AND EXISTS (
  SELECT 1 FROM pg_policies
  WHERE schemaname = 'public' AND tablename = 'fila_processamento'
    AND policyname = 'fila_processamento_admin'
    AND cmd = 'SELECT' AND 'authenticated' = ANY (roles)
    AND COALESCE(qual, '') LIKE '%is_admin%'
)
AND NOT EXISTS (
  SELECT 1 FROM pg_policies
  WHERE schemaname = 'public' AND tablename = 'fila_processamento'
    AND 'authenticated' = ANY (roles)
    AND cmd IN ('INSERT', 'UPDATE', 'DELETE', 'ALL')
)
AND has_function_privilege('authenticated', 'public.dp_e_gestor_ou_rh(uuid)', 'EXECUTE');