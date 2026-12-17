-- =============================================================================
-- 20261214170000_revoke_execute_refresh_passivo_trabalhista.sql
--
-- Problema medido no canonico em 13/12/2026 (somente leitura):
--   public.refresh_passivo_trabalhista() e SECURITY DEFINER e tem EXECUTE para
--   PUBLIC (proacl `=X/postgres`), entao anon e authenticated conseguem
--   disparar o REFRESH MATERIALIZED VIEW CONCURRENTLY das 4 views de passivo
--   (ferias, 13o, FGTS, consolidado) pela API. O gate audit-secdef-authz
--   (Integridade do banco canonico, live) reprova a funcao.
--
-- Chamadores medidos: nenhum em src/, supabase/functions/, scripts/, cron.job
--   nem em outra funcao do schema public. A rotina e de uso interno (o
--   agendamento previsto em 20260725130000 ficou comentado).
--
-- Correcao: REVOKE EXECUTE de PUBLIC, anon e authenticated. service_role e
--   dp_mcp_role mantem o GRANT explicito que ja tem.
-- =============================================================================

DO $guard$
BEGIN
  IF to_regprocedure('public.refresh_passivo_trabalhista()') IS NOT NULL THEN
    EXECUTE $sql$REVOKE EXECUTE ON FUNCTION public.refresh_passivo_trabalhista() FROM PUBLIC, anon, authenticated;$sql$;
    EXECUTE $sql$GRANT EXECUTE ON FUNCTION public.refresh_passivo_trabalhista() TO service_role;$sql$;
  END IF;
END $guard$;
