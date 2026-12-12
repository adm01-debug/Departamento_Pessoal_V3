-- ok se mcp_query_sql(text,integer,boolean) continua somente-leitura: sem o ramo
-- ELSE de EXECUTE cru, com SET LOCAL transaction_read_only = on no corpo e
-- SECURITY DEFINER com search_path fixo.
WITH fn AS (
  SELECT p.oid, p.prosecdef, p.prosrc, p.proconfig
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.proname = 'mcp_query_sql'
     AND pg_get_function_identity_arguments(p.oid) = 'sql_b64 text, lim integer, allow_all_rows boolean'
)
SELECT CASE
  WHEN NOT EXISTS (SELECT 1 FROM fn) THEN
    'FALHOU: mcp_query_sql(text,integer,boolean) ausente'
  WHEN NOT EXISTS (SELECT 1 FROM fn WHERE prosrc ILIKE '%transaction_read_only = on%') THEN
    'FALHOU: SET LOCAL transaction_read_only ausente do corpo'
  WHEN NOT EXISTS (SELECT 1 FROM fn WHERE prosrc ILIKE '%e somente-leitura%') THEN
    'FALHOU: ramo ELSE de escrita nao foi substituido por RAISE EXCEPTION'
  WHEN EXISTS (SELECT 1 FROM fn WHERE prosrc ~* 'ELSE\s+EXECUTE\s+decoded_sql') THEN
    'FALHOU: ramo ELSE ainda executa o SQL recebido'
  WHEN EXISTS (SELECT 1 FROM fn WHERE NOT prosecdef) THEN
    'FALHOU: perdeu SECURITY DEFINER'
  WHEN EXISTS (SELECT 1 FROM fn WHERE proconfig IS NULL OR NOT (proconfig @> ARRAY['search_path=public'])) THEN
    'FALHOU: search_path fixo ausente'
  ELSE 'ok'
END;
