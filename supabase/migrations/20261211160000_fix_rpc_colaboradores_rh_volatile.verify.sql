-- Sidecar da 20261211160000_fix_rpc_colaboradores_rh_volatile.sql. SO LEITURA.
--
-- CONTRATO DO GATE (.github/workflows/canonical-migrations.yml, passo
-- "Verificar sidecars das migracoes"): a saida roda com `psql -At` e reprova se
-- QUALQUER linha nao vazia for diferente de `ok` E reprova se a saida for
-- VAZIA. Um bloco DO imprime o rotulo "DO" no stdout e reprova o deploy mesmo
-- com todas as assercoes passando; por isso aqui ha um unico SELECT que emite
-- SEMPRE exatamente uma linha ('ok' ou a mensagem da primeira falha).
--
-- Confere que rpc_colaboradores_rh ficou VOLATILE (provolatile = 'v'): a
-- migration anterior (20261206051000) a marcou STABLE por engano, mesmo
-- gravando em pii_access_logs via record_pii_access -- o que faria o
-- PostgREST rodar a chamada em transacao READ ONLY e o INSERT falhar.
WITH f AS (
  SELECT to_regprocedure('public.rpc_colaboradores_rh(uuid)') AS rpc
), d AS (
  SELECT
    f.rpc,
    (SELECT p.provolatile FROM pg_proc p WHERE p.oid = f.rpc) AS vol,
    CASE WHEN f.rpc IS NULL THEN NULL ELSE pg_get_functiondef(f.rpc) END AS def_rpc
  FROM f
)
SELECT CASE
  WHEN rpc IS NULL
    THEN 'QA-056b: falta a funcao public.rpc_colaboradores_rh(uuid)'
  WHEN vol IS DISTINCT FROM 'v'
    THEN 'QA-056b: rpc_colaboradores_rh continua sem ser VOLATILE (provolatile = v; ela grava em pii_access_logs)'
  WHEN position('record_pii_access' IN def_rpc) = 0
    THEN 'QA-056b: a RPC deixou de registrar o acesso a PII no servidor'
  WHEN NOT has_function_privilege('authenticated', rpc, 'EXECUTE')
    THEN 'QA-056b: authenticated perdeu o EXECUTE da RPC de RH'
  WHEN has_function_privilege('anon', rpc, 'EXECUTE')
    THEN 'QA-056b: anon consegue executar a RPC de RH'
  ELSE 'ok'
END
FROM d;