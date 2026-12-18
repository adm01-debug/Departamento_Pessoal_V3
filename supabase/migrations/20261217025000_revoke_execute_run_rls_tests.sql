-- Fecha a exposicao de `public.run_rls_tests()`: funcao MORTA, executavel por
-- qualquer um, inclusive anonimo. Medido no canonico frjbfeamybqsejlvmqbl,
-- read-only, em 17/12/2026:
--
--   grants = PUBLIC:EXECUTE, anon:EXECUTE, authenticated:EXECUTE,
--            dp_mcp_role:EXECUTE, postgres:EXECUTE, service_role:EXECUTE
--   prosecdef = false  (SECURITY INVOKER)
--   select * from public.run_rls_tests()
--     -> ERRO 42883: function has_extension(unknown) does not exist
--
-- Esta morta porque depende do pgtap, que nao existe neste banco:
--   select count(*) from pg_extension where extname = 'pgtap'  -> 0
--   to_regprocedure('public.has_extension(text)')              -> NULL
--   to_regprocedure('public.is_rls_enabled(text,text)')         -> NULL
--   to_regprocedure('public.has_policy(text,text,text)')        -> NULL
--
-- Ou seja: TODA chamada levanta 42883. Nenhum chamador no repositorio (`src/`,
-- `supabase/functions/`, `e2e/`) — aparece so em `src/integrations/supabase/
-- types.ts`. Mantê-la aberta a `anon` e superficie de API sem nenhum uso.
--
-- O `REVOKE ... FROM anon, authenticated` sozinho NAO resolve: o Postgres
-- concede EXECUTE a PUBLIC na criacao e o privilegio efetivo inclui PUBLIC
-- (mesma licao de 20260924230000_p0_secdef_revoke_public_grant.sql e de
-- 20261213100000_revoke_execute_folha_itens_trigger.sql).
--
-- NAO dropa a funcao: remover objeto e destrutivo e so com o dono. Quem quiser
-- os testes de RLS instala o pgtap e devolve o grant ao papel que for rodar.
-- `postgres`, `service_role` e `dp_mcp_role` continuam com EXECUTE.
--
-- Sem risco funcional: nao e funcao de gatilho, nao e dependencia de view nem
-- de outra funcao, e qualquer chamada hoje ja falha. Idempotente: rodar duas
-- vezes nao muda nada.

DO $guard$
BEGIN
  IF to_regprocedure('public.run_rls_tests()') IS NOT NULL THEN
    EXECUTE $sql$REVOKE EXECUTE ON FUNCTION public.run_rls_tests() FROM PUBLIC, anon, authenticated;$sql$;
  END IF;

  -- Mesmo defeito, mais duas funcoes sem uso nenhum no banco. Medido no
  -- canonico em 17/12/2026, cruzando pg_trigger, pg_views, pg_matviews,
  -- pg_policies, cron.job, pg_proc.prosrc, constraints, defaults e indices,
  -- alem de grep em src/, supabase/functions/, e2e/ e scripts/:
  --
  --   dp_soft_delete_trigger()  -> RETURNS trigger, 0 gatilhos ligados,
  --                                EXECUTE para PUBLIC/anon/authenticated
  --   dp_table_template(text)   -> andaime de desenvolvimento,
  --                                EXECUTE para PUBLIC/anon/authenticated
  --
  -- dp_soft_delete_trigger grava NEW.deleted_at / NEW.deleted_by: so faz
  -- sentido como gatilho de tabela com essas colunas, e nenhuma tabela o usa.
  -- Nao dropa nenhuma das duas: remover objeto e destrutivo e so com o dono.
  IF to_regprocedure('public.dp_soft_delete_trigger()') IS NOT NULL THEN
    EXECUTE $sql$REVOKE EXECUTE ON FUNCTION public.dp_soft_delete_trigger() FROM PUBLIC, anon, authenticated;$sql$;
  END IF;

  IF to_regprocedure('public.dp_table_template(text)') IS NOT NULL THEN
    EXECUTE $sql$REVOKE EXECUTE ON FUNCTION public.dp_table_template(text) FROM PUBLIC, anon, authenticated;$sql$;
  END IF;
END $guard$;

COMMENT ON FUNCTION public.dp_soft_delete_trigger() IS
  'Rotina de gatilho de soft delete (NEW.deleted_at / NEW.deleted_by). Sem nenhum gatilho ligado desde que existe. Sem EXECUTE para PUBLIC/anon/authenticated desde 20261217025000; ligar um gatilho nao depende desse grant.';

COMMENT ON FUNCTION public.dp_table_template(text) IS
  'Andaime de desenvolvimento: devolve o texto-modelo de uma tabela. Sem uso no banco nem no repositorio. Sem EXECUTE para PUBLIC/anon/authenticated desde 20261217025000.';

-- `colaborador_id_do_usuario(uuid)` tambem nao tem chamador, mas FICA com o
-- grant de propósito: e SECURITY DEFINER escopada em `auth.uid()` (devolve so o
-- colaborador do proprio usuario), resolve sem erro e e exatamente o auxiliar
-- que uma tela do portal usaria. Tirar o grant seria churn, nao correcao.

COMMENT ON FUNCTION public.run_rls_tests() IS
  'Suite de testes de RLS em pgtap. INATIVA: o pgtap nao esta instalado neste banco, entao toda chamada levanta 42883. Sem EXECUTE para PUBLIC/anon/authenticated desde 20261217025000; para reativar, instale o pgtap e conceda EXECUTE ao papel que for rodar a suite.';
