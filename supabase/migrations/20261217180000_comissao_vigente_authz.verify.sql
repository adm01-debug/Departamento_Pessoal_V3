-- =============================================================================
-- Sidecar de verificacao da 20261217180000_comissao_vigente_authz.sql
-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.
-- =============================================================================

-- 1. A funcao prova autorizacao no corpo: referencia pertence_a_empresa.
SELECT CASE
  WHEN EXISTS (
    SELECT 1 FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public'
       AND p.proname = 'comissao_percentual_vigente'
       AND p.prosrc ILIKE '%pertence_a_empresa%'
  ) THEN 'ok'
  ELSE 'FALHOU: comissao_percentual_vigente nao valida pertence_a_empresa no corpo'
END;

-- 2. Continua SECURITY DEFINER com search_path fixo (nao perde a guarda
--    contra sequestro de schema ao reescrever o corpo).
SELECT CASE
  WHEN count(*) = 1 THEN 'ok'
  ELSE 'FALHOU: ' || count(*)::text
       || ' definicao(oes) de comissao_percentual_vigente (esperado 1)'
END
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
 WHERE n.nspname = 'public'
   AND p.proname = 'comissao_percentual_vigente'
   AND p.prosecdef
   AND p.proconfig IS NOT NULL
   AND EXISTS (SELECT 1 FROM unnest(p.proconfig) c WHERE c LIKE 'search_path=%');

-- 3. `anon` continua sem EXECUTE; `authenticated` e `service_role` mantem.
SELECT CASE
  WHEN has_function_privilege('anon', 'public.comissao_percentual_vigente(uuid,text)', 'EXECUTE')
    THEN 'FALHOU: anon ainda pode executar comissao_percentual_vigente'
  WHEN NOT has_function_privilege('authenticated', 'public.comissao_percentual_vigente(uuid,text)', 'EXECUTE')
    THEN 'FALHOU: authenticated perdeu EXECUTE em comissao_percentual_vigente'
  WHEN NOT has_function_privilege('service_role', 'public.comissao_percentual_vigente(uuid,text)', 'EXECUTE')
    THEN 'FALHOU: service_role perdeu EXECUTE em comissao_percentual_vigente'
  ELSE 'ok'
END;

-- 4. Sem sessao (auth.uid() nulo) a leitura continua funcionando: e o caminho
--    do service_role, do cron e do Champions pelo bridge.
SELECT CASE
  WHEN count(*) = 1 THEN 'ok'
  ELSE 'FALHOU: comissao_percentual_vigente sem sessao devolveu '
       || count(*)::text || ' linha(s) (esperado 1)'
END
  FROM public.comissao_percentual_vigente(
         (SELECT id FROM public.empresas ORDER BY created_at, id LIMIT 1)
       );
