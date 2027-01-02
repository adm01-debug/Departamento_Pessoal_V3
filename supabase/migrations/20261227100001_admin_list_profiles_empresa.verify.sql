-- Sidecar de verificacao da 20261227100001_admin_list_profiles_empresa.sql
-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.
SELECT CASE
  WHEN count(*) = 1
   AND bool_and(prosecdef)
   AND bool_and(prosrc LIKE '%p_empresa_id%')
   AND bool_and(prosrc LIKE '%is_admin(auth.uid())%')
   AND bool_and(prosrc LIKE '%user_empresas%')
  THEN 'ok' ELSE 'FALHOU: admin_list_profiles sem filtro por empresa' END
  FROM pg_proc
 WHERE pronamespace = 'public'::regnamespace
   AND proname = 'admin_list_profiles'
   AND pg_get_function_identity_arguments(oid) = 'p_empresa_id uuid';

SELECT CASE
  WHEN count(*) = 1
   AND bool_and(has_function_privilege('anon', oid, 'EXECUTE') = false)
   AND bool_and(has_function_privilege('authenticated', oid, 'EXECUTE') = true)
  THEN 'ok' ELSE 'FALHOU: grants de admin_list_profiles(uuid)' END
  FROM pg_proc
 WHERE pronamespace = 'public'::regnamespace
   AND proname = 'admin_list_profiles'
   AND pg_get_function_identity_arguments(oid) = 'p_empresa_id uuid';
