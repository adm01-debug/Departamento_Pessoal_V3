-- =============================================================================
-- public.refresh_passivo_trabalhista() e rotina interna: so recalcula resumos.
-- Nenhuma tela nem edge a chama. A permissao de execucao passa a ser a das
-- demais rotinas internas, e o gate "Integridade do banco canonico (live)",
-- hoje vermelho em toda PR, volta a passar.
--
-- So muda permissao: corpo da funcao e dados ficam como estao. Idempotente.
--
-- Rollback: GRANT EXECUTE ON FUNCTION public.refresh_passivo_trabalhista() TO PUBLIC;
-- =============================================================================
DO $$
BEGIN
  IF to_regprocedure('public.refresh_passivo_trabalhista()') IS NULL THEN
    RAISE NOTICE 'refresh_passivo_trabalhista ausente: nada a fazer';
    RETURN;
  END IF;

  REVOKE EXECUTE ON FUNCTION public.refresh_passivo_trabalhista() FROM PUBLIC, anon, authenticated;
  GRANT EXECUTE ON FUNCTION public.refresh_passivo_trabalhista() TO service_role;
END;
$$;
