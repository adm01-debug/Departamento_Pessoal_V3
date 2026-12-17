-- Sidecar da 20261209125900_colaboradores_pii_access_no_servidor.sql. SO LEITURA.
--
-- CONTRATO DO GATE (.github/workflows/canonical-migrations.yml, passo
-- "Verificar sidecars das migracoes"): a saida roda com `psql -At` e reprova se
-- QUALQUER linha nao vazia for diferente de `ok` E reprova se a saida for
-- VAZIA. Um bloco DO imprime o rotulo "DO" no stdout e reprova o deploy mesmo
-- com todas as assercoes passando; por isso aqui ha um unico SELECT que emite
-- SEMPRE exatamente uma linha ('ok' ou a mensagem da primeira falha).
--
-- QA-056(a): a RPC que entrega PII tem de registrar o acesso no servidor, antes
-- do RETURN QUERY, e tem de ser VOLATILE (provolatile = 'v'), porque grava em
-- pii_access_logs via record_pii_access: STABLE a poria em transacao READ ONLY
-- no PostgREST e, sendo fail-closed, a derrubaria.
WITH f AS (
  SELECT
    to_regprocedure('public.rpc_colaboradores_rh(uuid)') AS rpc,
    to_regprocedure('public.record_pii_access(uuid, text, text, text, integer)') AS rec
), d AS (
  SELECT
    f.rpc,
    f.rec,
    CASE WHEN f.rpc IS NULL THEN NULL ELSE pg_get_functiondef(f.rpc) END AS def_rpc,
    CASE WHEN f.rec IS NULL THEN NULL ELSE pg_get_functiondef(f.rec) END AS def_rec,
    (SELECT p.provolatile FROM pg_proc p WHERE p.oid = f.rpc) AS vol
  FROM f
)
SELECT CASE
  WHEN rpc IS NULL
    THEN 'QA-056: falta a funcao public.rpc_colaboradores_rh(uuid)'
  WHEN position('record_pii_access' IN def_rpc) = 0
    THEN 'QA-056: a RPC nao registra o acesso a PII no servidor'
  WHEN rec IS NULL
    THEN 'QA-056: falta a funcao public.record_pii_access(uuid, text, text, text, integer)'
  WHEN position('pii_access_logs' IN def_rec) = 0
    THEN 'QA-056: record_pii_access nao grava em pii_access_logs'
  WHEN position('pode_gerir_rh' IN def_rpc) = 0
    THEN 'QA-056: a guarda de papel da etapa 052 se perdeu'
  WHEN position('record_pii_access' IN def_rpc) > position('RETURN QUERY' IN def_rpc)
    THEN 'QA-056: o registro acontece depois da entrega -- nao protege nada'
  WHEN vol IS DISTINCT FROM 'v'
    THEN 'QA-056: rpc_colaboradores_rh precisa ser VOLATILE (provolatile = v; ela grava em pii_access_logs)'
  WHEN NOT has_function_privilege('authenticated', rpc, 'EXECUTE')
    THEN 'QA-056: authenticated perdeu o EXECUTE da RPC de RH'
  WHEN has_function_privilege('anon', rpc, 'EXECUTE')
    THEN 'QA-056: anon consegue executar a RPC de RH'
  ELSE 'ok'
END
FROM d;
