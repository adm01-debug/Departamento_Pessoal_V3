-- Etapa 234 - sidecar: prova que a retencao P3-065 existe e que o DELETE conta por ROW_COUNT.
-- Falha se: purge_old_records ausente ou sem GET DIAGNOSTICS; config_retencao/lgpd_purge_log
-- ausentes ou sem RLS; EXECUTE aberto a anon/authenticated/PUBLIC. SO LEITURA.
--
-- CONTRATO DO GATE (.github/workflows/canonical-migrations.yml, passo
-- "Verificar sidecars das migracoes"): a saida roda com `psql -At` e reprova se
-- QUALQUER linha nao vazia for diferente de `ok` (`grep -vx ok`) E reprova se a
-- saida for VAZIA. Um bloco DO imprime o rotulo "DO" no stdout, que reprova o
-- deploy mesmo com todas as assercoes passando -- por isso aqui cada assercao e
-- um SELECT que emite SEMPRE exatamente uma linha de uma coluna ('ok' ou a
-- mensagem de falha), e o arquivo termina com `SELECT 'ok';`.
--
-- Sao as 7 assercoes do bloco DO original, na mesma ordem. Como no original, as
-- checagens 2 a 4 leem o CORPO da funcao (prosrc) achada por nome em public, e
-- as 6 e 7 leem o privilegio da assinatura completa. Quando a funcao nao
-- existe, as assercoes 2 a 4, 6 e 7 ficam 'ok' e a ausencia e reportada uma vez
-- so, pela assercao 1 -- era o que o bloco DO fazia, interrompendo no primeiro
-- RAISE. O `RAISE NOTICE 'OK: ...'` final do original era mensagem de stderr,
-- nao assercao; aqui o equivalente e o `SELECT 'ok';` do fim.

-- 1. A funcao existe.
SELECT CASE
         WHEN EXISTS (
           SELECT 1 FROM pg_proc p
           WHERE p.pronamespace = 'public'::regnamespace
             AND p.proname = 'purge_old_records'
         ) THEN 'ok'
         ELSE 'FALHOU: public.purge_old_records nao existe'
       END;

-- 2. TR-16: a contagem do DELETE vem de GET DIAGNOSTICS ... = ROW_COUNT.
WITH src AS (
  SELECT p.prosrc
  FROM pg_proc p
  WHERE p.pronamespace = 'public'::regnamespace
    AND p.proname = 'purge_old_records'
)
SELECT CASE
         WHEN count(*) FILTER (WHERE prosrc NOT LIKE '%GET DIAGNOSTICS%') = 0 THEN 'ok'
         ELSE 'FALHOU: purge_old_records sem GET DIAGNOSTICS — TR-16 nao corrigido'
       END
FROM src;

-- 3. TR-16: o DELETE nao voltou a usar EXECUTE ... INTO, que o Postgres rejeita
--    com "INTO used with a command that cannot return data" -- com ele, o
--    expurgo nunca apagava nada.
WITH src AS (
  SELECT p.prosrc
  FROM pg_proc p
  WHERE p.pronamespace = 'public'::regnamespace
    AND p.proname = 'purge_old_records'
)
SELECT CASE
         WHEN count(*) FILTER (WHERE prosrc LIKE '%EXECUTE format(%DELETE%INTO v_deleted%') = 0 THEN 'ok'
         ELSE 'FALHOU: purge_old_records ainda usa EXECUTE ... INTO no DELETE'
       END
FROM src;

-- 4. QA-048: a configuracao ativa de config_retencao e exigida SEMPRE. Sem os
--    dois filtros, p_dias explicito pulava a lista branca e liberava DELETE em
--    QUALQUER tabela.
WITH src AS (
  SELECT p.prosrc
  FROM pg_proc p
  WHERE p.pronamespace = 'public'::regnamespace
    AND p.proname = 'purge_old_records'
)
SELECT CASE
         WHEN count(*) FILTER (
                WHERE prosrc NOT LIKE '%ativo = true%'
                   OR prosrc NOT LIKE '%legal_hold = false%'
              ) = 0 THEN 'ok'
         ELSE 'FALHOU: purge_old_records nao exige config_retencao ativa — QA-048 reaberto'
       END
FROM src;

-- 5. As 2 tabelas da retencao existem E com RLS ligada. Uma linha cobre a lista
--    inteira e a mensagem nomeia QUAIS falharam.
SELECT CASE
         WHEN count(*) = 0 THEN 'ok'
         ELSE 'FALHOU: tabela ausente ou sem RLS: ' || string_agg(t, ', ' ORDER BY t)
       END
FROM unnest(ARRAY['config_retencao', 'lgpd_purge_log']) AS u(t)
WHERE NOT EXISTS (
  SELECT 1
  FROM pg_class c
  WHERE c.relnamespace = 'public'::regnamespace
    AND c.relname = u.t
    AND c.relrowsecurity
);

-- 6. Nem `anon` nem `authenticated` executam o purge. E SECURITY DEFINER e
--    apaga linha de tabela de auditoria: so o cron com service_role chama.
--    to_regprocedure (que devolve NULL) em vez do cast direto, para funcao
--    ausente virar 'ok' aqui e falha legivel na assercao 1 -- nunca erro de psql.
WITH f AS (
  SELECT to_regprocedure('public.purge_old_records(text, integer, integer, boolean)') AS p
)
SELECT CASE
         WHEN p IS NULL THEN 'ok'
         WHEN has_function_privilege('anon', p::oid, 'EXECUTE')
           OR has_function_privilege('authenticated', p::oid, 'EXECUTE')
           THEN 'FALHOU: purge_old_records executavel por anon ou authenticated'
         ELSE 'ok'
       END
FROM f;

-- 7. `service_role` CONTINUA com EXECUTE: e quem o cron de expurgo usa. Sem o
--    GRANT, a limpeza para em silencio.
WITH f AS (
  SELECT to_regprocedure('public.purge_old_records(text, integer, integer, boolean)') AS p
)
SELECT CASE
         WHEN p IS NULL THEN 'ok'
         WHEN has_function_privilege('service_role', p::oid, 'EXECUTE') THEN 'ok'
         ELSE 'FALHOU: service_role perdeu EXECUTE em purge_old_records'
       END
FROM f;

SELECT 'ok';
