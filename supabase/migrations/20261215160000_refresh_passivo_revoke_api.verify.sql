-- =============================================================================
-- Sidecar de verificacao da 20261215160000_refresh_passivo_revoke_api.sql
-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.
-- =============================================================================

-- 1. anon nao executa a rotina de refresh.
SELECT CASE
  WHEN NOT has_function_privilege('anon', 'public.refresh_passivo_trabalhista()', 'EXECUTE')
  THEN 'ok'
  ELSE 'FALHOU: refresh_passivo_trabalhista ainda executavel por anon'
END;

-- 2. authenticated tambem nao (a autorizacao interna e por admin, mas a API nao a expoe).
SELECT CASE
  WHEN NOT has_function_privilege('authenticated', 'public.refresh_passivo_trabalhista()', 'EXECUTE')
  THEN 'ok'
  ELSE 'FALHOU: refresh_passivo_trabalhista ainda executavel por authenticated'
END;

-- 3. service_role mantem EXECUTE (caminho previsto de operacao/cron).
SELECT CASE
  WHEN has_function_privilege('service_role', 'public.refresh_passivo_trabalhista()', 'EXECUTE')
  THEN 'ok'
  ELSE 'FALHOU: service_role perdeu EXECUTE em refresh_passivo_trabalhista'
END;

-- 4. Continua SECURITY DEFINER com search_path fixo.
SELECT CASE
  WHEN count(*) = 1 THEN 'ok'
  ELSE 'FALHOU: refresh_passivo_trabalhista sem SECURITY DEFINER + search_path fixo'
END
  FROM pg_proc pr
  JOIN pg_namespace n ON n.oid = pr.pronamespace
 WHERE n.nspname = 'public'
   AND pr.proname = 'refresh_passivo_trabalhista'
   AND pr.prosecdef
   AND coalesce(array_to_string(pr.proconfig, ','), '') ILIKE '%search_path%';

-- 5. Defesa em profundidade: o corpo exige admin quando ha sessao de usuario.
SELECT CASE
  WHEN bool_or(pr.prosrc ILIKE '%is_admin%') THEN 'ok'
  ELSE 'FALHOU: refresh_passivo_trabalhista nao valida is_admin no corpo'
END
  FROM pg_proc pr
  JOIN pg_namespace n ON n.oid = pr.pronamespace
 WHERE n.nspname = 'public'
   AND pr.proname = 'refresh_passivo_trabalhista';