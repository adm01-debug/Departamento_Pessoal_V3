-- Contrato do canonical-migrations.yml: UMA coluna, UMA linha, valor 'ok'.
--
-- Afirma: a funcao de trigger existe, E SECURITY DEFINER (obrigatorio: quem
-- registra ponto e `authenticated`, que nao tem EXECUTE na funcao de deteccao),
-- tem `search_path` fixado e nao e executavel por PUBLIC/anon/authenticated;
-- a trigger esta presa a batidas_ponto e e AFTER INSERT FOR EACH ROW pura
-- (tgtype = 5: bit ROW + bit INSERT).
SELECT CASE
         WHEN to_regprocedure('public.trg_detectar_fraude_ponto()') IS NULL
           THEN 'FALHOU: public.trg_detectar_fraude_ponto() ausente'
         WHEN (
           SELECT count(*) FROM pg_proc p
            WHERE p.oid = to_regprocedure('public.trg_detectar_fraude_ponto()')::oid
              AND p.prosecdef
         ) <> 1
           THEN 'FALHOU: trg_detectar_fraude_ponto sem SECURITY DEFINER -- todo registro de ponto por authenticated falharia com 42501'
         WHEN (
           SELECT count(*) FROM pg_proc p
            WHERE p.oid = to_regprocedure('public.trg_detectar_fraude_ponto()')::oid
              AND array_to_string(coalesce(p.proconfig, ARRAY[]::text[]), ',') LIKE '%search_path%'
         ) <> 1
           THEN 'FALHOU: trg_detectar_fraude_ponto sem search_path fixado'
         WHEN has_function_privilege('authenticated', 'public.trg_detectar_fraude_ponto()', 'EXECUTE')
           THEN 'FALHOU: authenticated pode chamar trg_detectar_fraude_ponto() diretamente'
         WHEN has_function_privilege('anon', 'public.trg_detectar_fraude_ponto()', 'EXECUTE')
           THEN 'FALHOU: anon pode chamar trg_detectar_fraude_ponto() diretamente'
         WHEN NOT EXISTS (
           SELECT 1 FROM pg_trigger t
            WHERE t.tgrelid = 'public.batidas_ponto'::regclass
              AND NOT t.tgisinternal
              AND t.tgname = 'trigger_detectar_fraude_ponto'
              AND t.tgtype = 5
              AND t.tgfoid = to_regprocedure('public.trg_detectar_fraude_ponto()')::oid
         )
           THEN 'FALHOU: trigger_detectar_fraude_ponto ausente, nao e AFTER INSERT FOR EACH ROW, ou aponta para outra funcao'
         ELSE 'ok'
       END AS canonical_verify_ok;