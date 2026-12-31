-- Sidecar de verificacao da 20261231230000_dependente_arquivado_escopo_empresa.sql
SELECT CASE WHEN count(*) = 1 THEN 'ok' ELSE 'FALHOU: a politica de arquivado nao tem escopo de empresa' END
  FROM pg_policies
 WHERE schemaname = 'public' AND tablename = 'dependentes' AND policyname = 'dependente_arquivado_nao_aparece'
   AND permissive = 'RESTRICTIVE' AND cmd = 'SELECT'
   AND roles = '{authenticated}'
   AND qual LIKE '%fn_dependente_arquivado_nao_aparece%';

SELECT CASE WHEN count(*) = 0 THEN 'ok' ELSE 'FALHOU: sobrou a politica sem escopo' END
  FROM pg_policies
 WHERE schemaname = 'public' AND tablename = 'dependentes' AND policyname = 'dependente_arquivado_nao_aparece_novo';

SELECT CASE WHEN has_function_privilege('authenticated', 'public.fn_dependente_arquivado_nao_aparece(uuid)', 'EXECUTE') THEN 'ok' ELSE 'FALHOU: authenticated sem EXECUTE na funcao de escopo' END;

SELECT CASE WHEN NOT has_function_privilege('anon', 'public.fn_dependente_arquivado_nao_aparece(uuid)', 'EXECUTE') THEN 'ok' ELSE 'FALHOU: anon pode executar a funcao de escopo' END;
