-- Sidecar da QA-147 (replay do rate limit atomico, 20261211190000).
--
-- A migration existia sem prova de verificacao e por isso o gate de sidecar
-- (`scripts/audit-migration-sidecar.mjs`, corte 20261208000000) reprovava o
-- lote -- ou seja, a correcao do rate limit estava escrita e nunca chegava a
-- producao. Este arquivo fecha o buraco afirmando, no banco vivo, o contrato
-- que a migration implementa.
--
-- Contexto: `public.edge_rate_limit_check` deve existir com os 4 parametros do
-- canonico, com `p_now` DEFAULT NULL (sem o DEFAULT o CREATE OR REPLACE falha
-- com "cannot remove parameter defaults from existing function"), ser SECURITY
-- DEFINER com search_path fixo, conter o advisory lock da correcao T006 e NAO
-- ser executavel por anon/authenticated (a edge chama com service_role).

-- 1. A funcao existe com a assinatura completa.
SELECT CASE
         WHEN to_regprocedure('public.edge_rate_limit_check(text, integer, integer, bigint)') IS NULL
         THEN 'FALHOU: public.edge_rate_limit_check(text,int,int,bigint) ausente — replay nao aplicada'
         ELSE 'ok'
       END;

-- 2. `p_now` tem DEFAULT NULL. Sem ele o corpo endurecido do canonico nao
--    pode ser trocado por CREATE OR REPLACE sem erro.
SELECT CASE
         WHEN p.oid IS NULL THEN 'ok'
         WHEN position('p_now bigint DEFAULT NULL' IN pg_get_functiondef(p.oid)) > 0 THEN 'ok'
         ELSE 'FALHOU: edge_rate_limit_check sem DEFAULT NULL em p_now'
       END
FROM (SELECT to_regprocedure('public.edge_rate_limit_check(text, integer, integer, bigint)')::oid AS oid) x
LEFT JOIN pg_proc p ON p.oid = x.oid;

-- 3. Advisory lock presente (correcao da corrida TOCTOU do SELECT+INSERT).
SELECT CASE
         WHEN p.oid IS NULL THEN 'ok'
         WHEN position('pg_advisory_xact_lock' IN p.prosrc) > 0 THEN 'ok'
         ELSE 'FALHOU: edge_rate_limit_check sem pg_advisory_xact_lock — TOCTOU reaberto'
       END
FROM (SELECT to_regprocedure('public.edge_rate_limit_check(text, integer, integer, bigint)')::oid AS oid) x
LEFT JOIN pg_proc p ON p.oid = x.oid;

-- 4. SECURITY DEFINER com search_path fixo.
SELECT CASE
         WHEN p.oid IS NULL THEN 'ok'
         WHEN p.prosecdef AND position('search_path' IN coalesce(array_to_string(p.proconfig, ','), '')) > 0 THEN 'ok'
         ELSE 'FALHOU: edge_rate_limit_check sem SECURITY DEFINER com search_path fixo'
       END
FROM (SELECT to_regprocedure('public.edge_rate_limit_check(text, integer, integer, bigint)')::oid AS oid) x
LEFT JOIN pg_proc p ON p.oid = x.oid;

-- 5. anon e authenticated NAO executam (so service_role, que e quem a edge usa).
SELECT CASE
         WHEN to_regprocedure('public.edge_rate_limit_check(text, integer, integer, bigint)') IS NULL THEN 'ok'
         WHEN has_function_privilege('anon', 'public.edge_rate_limit_check(text, integer, integer, bigint)', 'EXECUTE')
           OR has_function_privilege('authenticated', 'public.edge_rate_limit_check(text, integer, integer, bigint)', 'EXECUTE')
           THEN 'FALHOU: edge_rate_limit_check executavel por anon ou authenticated'
         ELSE 'ok'
       END;

-- 6. service_role mantem EXECUTE (sem isso toda chamada da edge cai no
--    memoryFallback e o rate limit volta a ser nao atomico, em silencio).
SELECT CASE
         WHEN to_regprocedure('public.edge_rate_limit_check(text, integer, integer, bigint)') IS NULL THEN 'ok'
         WHEN has_function_privilege('service_role', 'public.edge_rate_limit_check(text, integer, integer, bigint)', 'EXECUTE') THEN 'ok'
         ELSE 'FALHOU: service_role perdeu EXECUTE em edge_rate_limit_check'
       END;

SELECT 'ok';