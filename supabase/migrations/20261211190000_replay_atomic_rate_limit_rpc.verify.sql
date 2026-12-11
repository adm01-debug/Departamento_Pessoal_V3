-- Sidecar da 20261211190000_replay_atomic_rate_limit_rpc.sql. SO LEITURA.
WITH f AS (
  SELECT to_regprocedure('public.edge_rate_limit_check(text,integer,integer,bigint)') AS rpc
), d AS (
  SELECT f.rpc
  FROM f
)
SELECT CASE
  WHEN rpc IS NULL
    THEN 'replay-rate-limit: falta a funcao public.edge_rate_limit_check(text,int,int,bigint)'
  WHEN has_function_privilege('anon', rpc, 'EXECUTE')
    THEN 'replay-rate-limit: anon consegue executar edge_rate_limit_check'
  WHEN has_function_privilege('authenticated', rpc, 'EXECUTE')
    THEN 'replay-rate-limit: authenticated consegue executar edge_rate_limit_check (deveria ser so service_role)'
  WHEN NOT has_function_privilege('service_role', rpc, 'EXECUTE')
    THEN 'replay-rate-limit: service_role perdeu o EXECUTE de edge_rate_limit_check'
  ELSE 'ok'
END
FROM d;