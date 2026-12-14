-- =============================================================================
-- Sidecar de verificacao da 20261211190000_replay_atomic_rate_limit_rpc.sql
-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.
--
-- A migration e um replay: o CREATE OR REPLACE restaura a RPC atomica de rate
-- limit que o ledger pulava por colisao de prefixo de timestamp. O que importa
-- verificar e que a funcao existe com a assinatura canonica, com o corpo
-- endurecido (nao a versao antiga, que regrediria os limites e a semantica de
-- reset) e com as garantias de seguranca que o helper das edge functions assume.
-- =============================================================================

-- 1. A RPC existe uma unica vez, no schema public, com a assinatura canonica.
SELECT CASE
  WHEN count(*) = 1 THEN 'ok'
  ELSE 'FALHOU: public.edge_rate_limit_check(text,integer,integer,bigint) ausente ou duplicada (encontradas ' || count(*)::text || ')'
END
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
 WHERE n.nspname = 'public'
   AND p.proname = 'edge_rate_limit_check'
   AND pg_get_function_identity_arguments(p.oid) = 'p_key text, p_limit integer, p_window_sec integer, p_now bigint';

-- 2. p_now continua com DEFAULT. Sem isso o lote canonico aborta inteiro com
--    "cannot remove parameter defaults from existing function" -- foi a causa
--    da correcao de 13/12/2026 registrada no cabecalho da migration.
SELECT CASE
  WHEN count(*) = 1 THEN 'ok'
  ELSE 'FALHOU: edge_rate_limit_check sem DEFAULT em p_now (pronargdefaults <> 1)'
END
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
 WHERE n.nspname = 'public'
   AND p.proname = 'edge_rate_limit_check'
   AND p.pronargdefaults = 1;

-- 3. O corpo e o endurecido, byte a byte igual ao do lote canonico. O hash esta
--    declarado no cabecalho da propria migration; se divergir, algum replay
--    regrediu os limites 512/10000/86400 ou a semantica de reset.
SELECT CASE
  WHEN count(*) = 1 THEN 'ok'
  ELSE 'FALHOU: corpo de edge_rate_limit_check divergente do canonico (md5 esperado 530408da5de3ebbad25db1befec20601)'
END
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
 WHERE n.nspname = 'public'
   AND p.proname = 'edge_rate_limit_check'
   AND md5(p.prosrc) = '530408da5de3ebbad25db1befec20601';

-- 4. SECURITY DEFINER com search_path fixo: a RPC escreve em public.rate_limits
--    em nome do chamador, entao nao pode rodar com o search_path dele.
SELECT CASE
  WHEN count(*) = 1 THEN 'ok'
  ELSE 'FALHOU: edge_rate_limit_check nao e SECURITY DEFINER com search_path fixo'
END
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
 WHERE n.nspname = 'public'
   AND p.proname = 'edge_rate_limit_check'
   AND p.prosecdef
   AND coalesce(array_to_string(p.proconfig, ','), '') ILIKE '%search_path%';

-- 5. Retorna jsonb: e o contrato que supabase/functions/_shared/rateLimit.ts le
--    (checkRateLimit) antes de cair no fallback em memoria.
SELECT CASE
  WHEN count(*) = 1 THEN 'ok'
  ELSE 'FALHOU: edge_rate_limit_check nao retorna jsonb'
END
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
 WHERE n.nspname = 'public'
   AND p.proname = 'edge_rate_limit_check'
   AND pg_get_function_result(p.oid) = 'jsonb';

-- 6. A tabela que a RPC manipula existe e tem RLS ligada.
SELECT CASE
  WHEN count(*) = 1 THEN 'ok'
  ELSE 'FALHOU: public.rate_limits ausente ou sem RLS'
END
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
 WHERE n.nspname = 'public' AND c.relname = 'rate_limits' AND c.relkind = 'r' AND c.relrowsecurity;

-- 7. Quem executa: so service_role. anon/authenticated nao podem alcancar a RPC
--    direto (PUBLIC recebe EXECUTE por padrao na criacao da funcao, e um REVOKE
--    ausente deixaria qualquer JWT chamar o limitador em nome do projeto).
SELECT CASE
  WHEN has_function_privilege('anon', 'public.edge_rate_limit_check(text,integer,integer,bigint)', 'EXECUTE')
    THEN 'FALHOU: anon consegue executar edge_rate_limit_check'
  WHEN has_function_privilege('authenticated', 'public.edge_rate_limit_check(text,integer,integer,bigint)', 'EXECUTE')
    THEN 'FALHOU: authenticated consegue executar edge_rate_limit_check'
  WHEN NOT has_function_privilege('service_role', 'public.edge_rate_limit_check(text,integer,integer,bigint)', 'EXECUTE')
    THEN 'FALHOU: service_role perdeu o EXECUTE de edge_rate_limit_check'
  ELSE 'ok'
END;