-- Gate "Integridade do banco canônico (live)" de .github/workflows/ci.yml,
-- passo "Autorização em funções SECURITY DEFINER" (scripts/audit-secdef-authz.mjs).
--
-- O DEFEITO. A 20261129140000_fecha_escalada_role_display_lockout.sql cria a
-- rotina de gatilho profiles_congela_colunas_privilegiadas() com SECURITY
-- DEFINER, mas nao revoga o EXECUTE padrao que o Postgres concede a PUBLIC em
-- toda funcao nova. Medido no canonico em 12/12/2026:
--   proacl = "=X/postgres | postgres=X/postgres | service_role=X/postgres |
--             dp_mcp_role=X/postgres"
-- O primeiro item, "=X/postgres", e o GRANT a PUBLIC -- e PUBLIC inclui anon e
-- authenticated. Resultado: has_function_privilege('anon', oid, 'EXECUTE') =
-- true e o gate reprova a build, porque a API alcanca uma SECURITY DEFINER que
-- atravessa o RLS.
--
-- RISCO REAL: baixo, e vale registrar por que. A funcao retorna `trigger` e so
-- roda no contexto de gatilho; chamada direta pela API o Postgres recusa com
-- 34000 ("trigger functions can only be called as triggers") antes de executar
-- qualquer linha. Ainda assim o gate esta certo em reprovar: EXECUTE aberto a
-- anon em SECURITY DEFINER e superficie que nao se defende com "hoje nao da
-- para chamar" -- basta alguem transformar a rotina em `RETURNS void` numa
-- proxima migration para a exposicao virar real, sem que nada acuse.
--
-- POR QUE A CORRECAO E UM REVOKE, E NAO UM GRANT. Nenhum caminho legitimo
-- precisa de EXECUTE: PostgreSQL nao verifica privilegio de EXECUTE na
-- invocacao por gatilho (a checagem e de propriedade na criacao do gatilho),
-- entao o gatilho trg_profiles_congela_colunas_privilegiadas continua
-- disparando em BEFORE UPDATE de public.profiles exatamente como antes. Quem
-- grava por service_role continua coberto pelo mesmo corpo.
--
-- A 20261129140000 ja esta na lista fechada do canonical-migrations.yml e
-- CREATE OR REPLACE preserva a ACL, portanto reaplicar aquela migration nao
-- fecharia a exposicao: e preciso este passo separado, depois dela.

DO $mig$
BEGIN
  IF to_regprocedure('public.profiles_congela_colunas_privilegiadas()') IS NULL THEN
    RAISE EXCEPTION 'public.profiles_congela_colunas_privilegiadas() nao existe -- aplicar a 20261129140000 antes desta migration.';
  END IF;

  REVOKE EXECUTE ON FUNCTION public.profiles_congela_colunas_privilegiadas() FROM PUBLIC;
  REVOKE EXECUTE ON FUNCTION public.profiles_congela_colunas_privilegiadas() FROM anon;
  REVOKE EXECUTE ON FUNCTION public.profiles_congela_colunas_privilegiadas() FROM authenticated;

  IF has_function_privilege('anon', 'public.profiles_congela_colunas_privilegiadas()', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.profiles_congela_colunas_privilegiadas()', 'EXECUTE') THEN
    RAISE EXCEPTION 'REVOKE nao surtiu efeito -- anon/authenticated ainda executam profiles_congela_colunas_privilegiadas().';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
     WHERE tgrelid = 'public.profiles'::regclass
       AND tgname = 'trg_profiles_congela_colunas_privilegiadas'
       AND tgenabled <> 'D'
  ) THEN
    RAISE EXCEPTION 'Trigger trg_profiles_congela_colunas_privilegiadas deixou de estar ativa em public.profiles -- o REVOKE quebrou o congelamento de role_display.';
  END IF;
END
$mig$;
