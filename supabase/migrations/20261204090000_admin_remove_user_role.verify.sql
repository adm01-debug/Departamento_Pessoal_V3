-- ok só se public.admin_remove_user_role existe, é SECURITY DEFINER, fixa o
-- search_path, checa is_admin no corpo, barra auto-remoção e último admin,
-- audita o DELETE e não é executável por anon.
WITH f AS (
  SELECT p.oid, p.prosecdef, p.proconfig, pg_get_functiondef(p.oid) AS def,
         has_function_privilege('anon', p.oid, 'EXECUTE') AS anon_pode,
         has_function_privilege('authenticated', p.oid, 'EXECUTE') AS auth_pode
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public'
     AND p.proname = 'admin_remove_user_role'
     AND pg_get_function_identity_arguments(p.oid) = '_target_user_id uuid, _role app_role'
)
SELECT CASE
  WHEN NOT EXISTS (SELECT 1 FROM f) THEN 'FALHOU: admin_remove_user_role(uuid, app_role) ausente'
  WHEN (SELECT count(*) FROM f) > 1 THEN 'FALHOU: mais de uma sobrecarga de admin_remove_user_role'
  WHEN NOT (SELECT prosecdef FROM f) THEN 'FALHOU: função não é SECURITY DEFINER'
  WHEN NOT (SELECT coalesce(array_to_string(proconfig, ','), '') LIKE '%search_path=public%' FROM f)
    THEN 'FALHOU: função não fixa search_path=public'
  WHEN NOT (SELECT def LIKE '%is_admin%' FROM f) THEN 'FALHOU: corpo não checa is_admin'
  WHEN NOT (SELECT def LIKE '%auth.uid()%' FROM f) THEN 'FALHOU: corpo não compara alvo com auth.uid()'
  WHEN NOT (SELECT def LIKE '%count(*)%' FROM f) THEN 'FALHOU: corpo não conta admins (guarda do último admin)'
  WHEN NOT (SELECT def LIKE '%audit_log%' FROM f) THEN 'FALHOU: corpo não registra em audit_log'
  WHEN NOT (SELECT def LIKE '%''DELETE''%' FROM f) THEN 'FALHOU: auditoria não usa acao=DELETE'
  WHEN (SELECT anon_pode FROM f) THEN 'FALHOU: anon tem EXECUTE'
  WHEN NOT (SELECT auth_pode FROM f) THEN 'FALHOU: authenticated sem EXECUTE'
  ELSE 'ok'
END AS resultado;
