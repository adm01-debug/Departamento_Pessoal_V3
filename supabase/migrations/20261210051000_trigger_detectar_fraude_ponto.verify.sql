-- Contrato do canonical-migrations.yml: UMA coluna, UMA linha, valor 'ok'.
--
-- Afirma: a funcao de trigger existe, NAO e SECURITY DEFINER (roda com o
-- privilegio de quem insere, e so chama a funcao original, que ja e
-- SECURITY DEFINER e faz suas proprias checagens) e tem search_path fixado;
-- a trigger esta presa a batidas_ponto, e e AFTER INSERT FOR EACH ROW pura
-- (tgtype = 5: bit ROW + bit INSERT, sem BEFORE/UPDATE/DELETE/TRUNCATE —
-- confirmado ao vivo no Postgres 16 local antes de escrever este arquivo).
SELECT CASE
         WHEN to_regprocedure('public.trg_detectar_fraude_ponto()') IS NULL
           THEN 'FALHOU: public.trg_detectar_fraude_ponto() ausente'
         WHEN (
           SELECT p.prosecdef FROM pg_proc p
            WHERE p.oid = to_regprocedure('public.trg_detectar_fraude_ponto()')::oid
         )
           THEN 'FALHOU: trg_detectar_fraude_ponto virou SECURITY DEFINER'
         WHEN (
           SELECT count(*) FROM pg_proc p
            WHERE p.oid = to_regprocedure('public.trg_detectar_fraude_ponto()')::oid
              AND array_to_string(coalesce(p.proconfig, ARRAY[]::text[]), ',') LIKE '%search_path%'
         ) <> 1
           THEN 'FALHOU: trg_detectar_fraude_ponto sem search_path fixado'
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
