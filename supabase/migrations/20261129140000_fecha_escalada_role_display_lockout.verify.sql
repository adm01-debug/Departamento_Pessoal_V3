-- Sidecar de verificacao da 20261129140000 (somente leitura).
-- Prova, no catalogo pos-apply, que: (1) as 3 policies baseadas em
-- role_display sumiram e as 2 policies legitimas de
-- solicitacoes_ajuste_ponto continuam; (2) profiles tem o trigger de
-- congelamento ativo; (3) authenticated perdeu EXECUTE nas 3 RPCs de
-- lockout.

WITH policies_removidas AS (
  SELECT count(*) AS n FROM pg_policies
   WHERE schemaname = 'public'
     AND tablename = 'solicitacoes_ajuste_ponto'
     AND policyname IN ('solicitacoes_select_policy', 'solicitacoes_update_policy', 'solicitacoes_delete_policy')
),
policies_legitimas AS (
  SELECT count(*) AS n FROM pg_policies
   WHERE schemaname = 'public'
     AND tablename = 'solicitacoes_ajuste_ponto'
     AND policyname IN ('solicitacoes_ajuste_ponto_tenant_select', 'Gestores e RH aprovam solicitações')
),
trigger_profiles AS (
  SELECT count(*) AS n FROM pg_trigger
   WHERE tgrelid = 'public.profiles'::regclass
     AND tgname = 'trg_profiles_congela_colunas_privilegiadas'
     AND tgenabled <> 'D'
),
lockout_fns AS (
  SELECT
    has_function_privilege('authenticated', 'public.record_failed_login()'::regprocedure, 'EXECUTE') AS rfl0,
    has_function_privilege('authenticated', 'public.record_failed_login(text, text)'::regprocedure, 'EXECUTE') AS rfl2,
    has_function_privilege('authenticated', 'public.check_login_lock(text, text)'::regprocedure, 'EXECUTE') AS cll
)
SELECT CASE
  WHEN (SELECT n FROM policies_removidas) <> 0
    THEN 'FALHOU: alguma policy baseada em role_display ainda existe em solicitacoes_ajuste_ponto'
  WHEN (SELECT n FROM policies_legitimas) <> 2
    THEN 'FALHOU: as policies legitimas (tenant_select / Gestores e RH aprovam) nao estao as duas vivas'
  WHEN (SELECT n FROM trigger_profiles) <> 1
    THEN 'FALHOU: trigger trg_profiles_congela_colunas_privilegiadas ausente ou desabilitada em public.profiles'
  WHEN (SELECT rfl0 OR rfl2 OR cll FROM lockout_fns)
    THEN 'FALHOU: authenticated ainda executa ao menos uma das 3 RPCs de lockout'
  ELSE 'ok'
END;
