-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.
SELECT CASE WHEN (SELECT relrowsecurity AND relforcerowsecurity FROM pg_class WHERE oid = 'public.comissao_regras'::regclass)
  THEN 'ok' ELSE 'FALHOU: comissao_regras sem RLS forcada' END;
SELECT CASE WHEN has_table_privilege('authenticated', 'public.comissao_regras', 'INSERT,UPDATE,DELETE,TRUNCATE')
  OR has_table_privilege('anon', 'public.comissao_regras', 'SELECT')
  THEN 'FALHOU: grants de comissao_regras abertos' ELSE 'ok' END;
SELECT CASE WHEN count(*) = 3 THEN 'ok' ELSE 'FALHOU: policies restritivas de comissao.* = ' || count(*)::text END
  FROM pg_policies WHERE schemaname = 'public' AND tablename = 'parametros_sistema'
   AND permissive = 'RESTRICTIVE' AND policyname LIKE 'parametros_comissao_%';
SELECT CASE WHEN has_function_privilege('authenticated', 'public.comissao_resolver(uuid,uuid,date)', 'EXECUTE')
  THEN 'FALHOU: comissao_resolver exposta' ELSE 'ok' END;
SELECT CASE WHEN bool_or(has_function_privilege('anon', p.oid, 'EXECUTE'))
  THEN 'FALHOU: anon executa funcao de comissao' ELSE 'ok' END
  FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
 WHERE n.nspname = 'public' AND p.proname LIKE '%comissao%';
