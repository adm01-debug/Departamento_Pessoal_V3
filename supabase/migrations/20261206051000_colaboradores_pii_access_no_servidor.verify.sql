-- QA-056(a): a RPC que entrega PII tem de registrar o acesso no servidor.
-- Sem o `record_pii_access` dentro dela, a trilha volta a depender do navegador.
--
-- CONTRATO DO GATE (.github/workflows/canonical-migrations.yml, passo
-- "Verificar sidecars das migracoes"): a saida roda com `psql -At` e reprova se
-- QUALQUER linha nao vazia for diferente de `ok` (`grep -vx ok`) E reprova se a
-- saida for VAZIA. Um bloco DO imprime o rotulo "DO" no stdout, que reprova o
-- deploy mesmo com todas as assercoes passando -- por isso cada assercao abaixo
-- e um SELECT que emite SEMPRE exatamente uma linha ('ok' ou a falha), e o
-- arquivo termina com `SELECT 'ok';`.

-- 1. A funcao existe.
SELECT CASE
         WHEN to_regprocedure('public.rpc_colaboradores_rh(uuid)') IS NULL
         THEN 'QA-056: falta a funcao public.rpc_colaboradores_rh(uuid)'
         ELSE 'ok'
       END;

-- 2 a 5: leem a definicao completa da funcao (so quando ela existe).
WITH def AS (
  SELECT pg_get_functiondef('public.rpc_colaboradores_rh(uuid)'::regprocedure) AS v_def
  WHERE to_regprocedure('public.rpc_colaboradores_rh(uuid)') IS NOT NULL
)
SELECT CASE
         WHEN NOT EXISTS (SELECT 1 FROM def) THEN 'ok'
         WHEN position('record_pii_access' IN (SELECT v_def FROM def)) = 0
         THEN 'QA-056: a RPC nao registra o acesso a PII no servidor'
         ELSE 'ok'
       END;

-- 3. O registro tem de cair em pii_access_logs. A RPC delega a
-- public.record_pii_access(...), então o nome da tabela aparece no corpo
-- DESSA função, não no da RPC — checar o literal 'pii_access_logs' dentro da
-- RPC reprovava o sidecar com a trilha correta (medido em 2026-12-12).
WITH rpc AS (
  SELECT pg_get_functiondef('public.rpc_colaboradores_rh(uuid)'::regprocedure) AS v_rpc
  WHERE to_regprocedure('public.rpc_colaboradores_rh(uuid)') IS NOT NULL
), dlg AS (
  SELECT pg_get_functiondef('public.record_pii_access(uuid, text, text, text, integer)'::regprocedure) AS v_dlg
  WHERE to_regprocedure('public.record_pii_access(uuid, text, text, text, integer)') IS NOT NULL
)
SELECT CASE
         WHEN NOT EXISTS (SELECT 1 FROM rpc) THEN 'ok'
         WHEN NOT EXISTS (SELECT 1 FROM dlg) THEN 'QA-056: falta public.record_pii_access(...) — a RPC nao consegue registrar nada'
         WHEN position('record_pii_access' IN (SELECT v_rpc FROM rpc)) = 0
         THEN 'QA-056: a RPC nao delega o registro a public.record_pii_access'
         WHEN position('pii_access_logs' IN (SELECT v_dlg FROM dlg)) = 0
         THEN 'QA-056: record_pii_access nao grava em pii_access_logs'
         ELSE 'ok'
       END;

WITH def AS (
  SELECT pg_get_functiondef('public.rpc_colaboradores_rh(uuid)'::regprocedure) AS v_def
  WHERE to_regprocedure('public.rpc_colaboradores_rh(uuid)') IS NOT NULL
)
SELECT CASE
         WHEN NOT EXISTS (SELECT 1 FROM def) THEN 'ok'
         WHEN position('pode_gerir_rh' IN (SELECT v_def FROM def)) = 0
         THEN 'QA-056: a guarda de papel da etapa 052 se perdeu'
         ELSE 'ok'
       END;

-- 6. A trilha so vale se o registro acontecer ANTES do RETURN QUERY.
WITH def AS (
  SELECT pg_get_functiondef('public.rpc_colaboradores_rh(uuid)'::regprocedure) AS v_def
  WHERE to_regprocedure('public.rpc_colaboradores_rh(uuid)') IS NOT NULL
)
SELECT CASE
         WHEN NOT EXISTS (SELECT 1 FROM def) THEN 'ok'
         WHEN position('record_pii_access' IN (SELECT v_def FROM def))
              > position('RETURN QUERY' IN (SELECT v_def FROM def))
         THEN 'QA-056: o registro acontece depois da entrega -- nao protege nada'
         ELSE 'ok'
       END;

-- 7. Privilegios da RPC continuam corretos.
SELECT CASE
         WHEN to_regprocedure('public.rpc_colaboradores_rh(uuid)') IS NOT NULL
              AND NOT has_function_privilege('authenticated', 'public.rpc_colaboradores_rh(uuid)', 'EXECUTE')
         THEN 'QA-056: authenticated perdeu o EXECUTE da RPC de RH'
         ELSE 'ok'
       END;

SELECT CASE
         WHEN to_regprocedure('public.rpc_colaboradores_rh(uuid)') IS NOT NULL
              AND has_function_privilege('anon', 'public.rpc_colaboradores_rh(uuid)', 'EXECUTE')
         THEN 'QA-056: anon consegue executar a RPC de RH'
         ELSE 'ok'
       END;

-- 6. A RPC escreve (INSERT via record_pii_access): precisa ser VOLATILE.
--    STABLE a poria em transacao READ ONLY no PostgREST e a derrubaria.
SELECT CASE
         WHEN to_regprocedure('public.rpc_colaboradores_rh(uuid)') IS NULL THEN 'ok'
         WHEN (SELECT provolatile FROM pg_proc
                WHERE oid = 'public.rpc_colaboradores_rh(uuid)'::regprocedure) <> 'v'
         THEN 'QA-056: rpc_colaboradores_rh precisa ser VOLATILE (ela grava em pii_access_logs)'
         ELSE 'ok'
       END;

SELECT 'ok';
