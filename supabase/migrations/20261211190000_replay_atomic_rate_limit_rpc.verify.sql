-- Sidecar da 20261211190000_replay_atomic_rate_limit_rpc.sql. SO LEITURA.
--
-- O original (20260724120000_atomic_rate_limit_rpc.sql) nunca rodou: colidiu
-- de versao no ledger com p3_064_query_telemetry_trace_id. Este replay poe a
-- RPC no ar com o corpo endurecido; o que se afirma aqui e o que a torna
-- utilizavel e nao-regressiva:
--   * a funcao existe com a assinatura que _shared/rateLimit.ts chama;
--   * p_now continua com DEFAULT (a versao sem default abortava o lote com
--     "cannot remove parameter defaults from existing function");
--   * e SECURITY DEFINER com search_path fixado (escreve em rate_limits);
--   * anon/authenticated NAO executam, service_role executa.
WITH f AS (
  SELECT to_regprocedure('public.edge_rate_limit_check(text,integer,integer,bigint)') AS rpc
)
SELECT CASE
  WHEN rpc IS NULL
    THEN 'replay-rate-limit: falta a funcao public.edge_rate_limit_check(text,integer,integer,bigint)'
  WHEN (SELECT pronargdefaults FROM pg_proc WHERE oid = rpc::oid) <> 1
    THEN 'replay-rate-limit: p_now perdeu o DEFAULT NULL'
  WHEN NOT (SELECT prosecdef FROM pg_proc WHERE oid = rpc::oid)
    THEN 'replay-rate-limit: a RPC nao e SECURITY DEFINER'
  WHEN NOT EXISTS (
    SELECT 1 FROM pg_proc
     WHERE oid = rpc::oid
       AND array_to_string(coalesce(proconfig, ARRAY[]::text[]), ',') LIKE '%search_path%'
  )
    THEN 'replay-rate-limit: a RPC esta sem search_path fixado'
  WHEN has_function_privilege('anon', rpc, 'EXECUTE')
    THEN 'replay-rate-limit: anon consegue executar a RPC'
  WHEN has_function_privilege('authenticated', rpc, 'EXECUTE')
    THEN 'replay-rate-limit: authenticated consegue executar a RPC'
  WHEN NOT has_function_privilege('service_role', rpc, 'EXECUTE')
    THEN 'replay-rate-limit: service_role perdeu o EXECUTE da RPC'
  ELSE 'ok'
END
FROM f;
