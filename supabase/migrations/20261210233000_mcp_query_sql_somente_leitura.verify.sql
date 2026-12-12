-- Sidecar da 20261210233000_mcp_query_sql_somente_leitura.sql. SO LEITURA.
--
-- O que prova: o canal mcp_query_sql continua existindo (o MCP de leitura depende
-- dele), esta SECURITY DEFINER com search_path fixo, NAO esta exposto a anon nem a
-- authenticated, o corpo vigente tem as duas travas de somente-leitura
-- (SET LOCAL transaction_read_only = on e o ramo ELSE que RAISE EXCEPTION em vez de
-- EXECUTE) e nao sobrou nenhum ramo ELSE executando o SQL recebido.
--
-- Nao prova comportamento em execucao (isso exigiria escrever); prova estado. As
-- duas provas de comportamento estao registradas no cabecalho da migration
-- (Postgres 16.16 local, 6 tentativas de contorno, todas barradas com 25006).
WITH f AS (
  SELECT to_regprocedure('public.mcp_query_sql(text,integer,boolean)') AS rpc
), d AS (
  SELECT f.rpc, CASE WHEN f.rpc IS NULL THEN NULL ELSE pg_get_functiondef(f.rpc) END AS corpo
  FROM f
)
SELECT CASE
  WHEN rpc IS NULL
    THEN 'mcp-query-sql: falta a funcao public.mcp_query_sql(text,int,bool)'
  WHEN NOT (SELECT prosecdef FROM pg_proc WHERE oid = rpc)
    THEN 'mcp-query-sql: a funcao deixou de ser SECURITY DEFINER'
  WHEN NOT EXISTS (
    SELECT 1 FROM pg_proc
    WHERE oid = rpc AND 'search_path=public' = ANY (COALESCE(proconfig, ARRAY[]::text[]))
  )
    THEN 'mcp-query-sql: search_path fixo (public) foi perdido'
  WHEN has_function_privilege('anon', rpc, 'EXECUTE')
    THEN 'mcp-query-sql: anon consegue executar a funcao'
  WHEN has_function_privilege('authenticated', rpc, 'EXECUTE')
    THEN 'mcp-query-sql: authenticated consegue executar a funcao (deveria ser so service_role/dp_mcp_role)'
  WHEN NOT has_function_privilege('service_role', rpc, 'EXECUTE')
    THEN 'mcp-query-sql: service_role perdeu o EXECUTE (quebraria o MCP de leitura)'
  WHEN position('transaction_read_only = on' IN corpo) = 0
    THEN 'mcp-query-sql: a trava SET LOCAL transaction_read_only = on sumiu do corpo'
  WHEN position('RAISE EXCEPTION' IN corpo) = 0
    THEN 'mcp-query-sql: o ramo ELSE voltou a EXECUTE (RAISE EXCEPTION sumiu do corpo)'
  WHEN corpo ~* 'ELSE\s+EXECUTE'
    THEN 'mcp-query-sql: existe ramo ELSE executando SQL recebido'
  ELSE 'ok'
END
FROM d;
