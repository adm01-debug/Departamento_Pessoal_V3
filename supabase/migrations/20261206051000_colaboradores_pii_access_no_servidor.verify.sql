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

WITH def AS (
  SELECT pg_get_functiondef('public.rpc_colaboradores_rh(uuid)'::regprocedure) AS v_def
  WHERE to_regprocedure('public.rpc_colaboradores_rh(uuid)') IS NOT NULL
)
SELECT CASE
         WHEN NOT EXISTS (SELECT 1 FROM def) THEN 'ok'
         WHEN position('pii_access_logs' IN (SELECT v_def FROM def)) = 0
         THEN 'QA-056: a RPC nao aponta para pii_access_logs'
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

SELECT 'ok';
