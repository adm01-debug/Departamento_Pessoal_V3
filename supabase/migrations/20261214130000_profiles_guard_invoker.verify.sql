-- Sidecar de verificacao da 20261214130000 (somente leitura).
-- Prova, no catalogo pos-apply, que o guard de congelamento roda com o
-- privilegio do usuario corrente (SECURITY INVOKER). Com DEFINER o
-- `current_user` dentro do trigger vira o dono e o congelamento pega ate
-- service_role, quebrando a vinculacao gov.br e a atribuicao de cargo pelo
-- backend -- sem erro, com UPDATE retornando sucesso.

WITH guard AS (
  SELECT count(*) AS n_invoker
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public'
     AND p.proname = 'profiles_congela_colunas_privilegiadas'
     AND pg_get_function_identity_arguments(p.oid) = ''
     AND NOT p.prosecdef
),
guard_existe AS (
  SELECT count(*) AS n FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public'
     AND p.proname = 'profiles_congela_colunas_privilegiadas'
),
trigger_vivo AS (
  SELECT count(*) AS n FROM pg_trigger
   WHERE tgrelid = 'public.profiles'::regclass
     AND tgname = 'trg_profiles_congela_colunas_privilegiadas'
     AND tgenabled <> 'D'
)
SELECT CASE
  WHEN (SELECT n FROM guard_existe) = 0
    THEN 'FALHOU: profiles_congela_colunas_privilegiadas nao existe'
  WHEN (SELECT n_invoker FROM guard) <> (SELECT n FROM guard_existe)
    THEN 'FALHOU: profiles_congela_colunas_privilegiadas continua SECURITY DEFINER (congela ate service_role)'
  WHEN (SELECT n FROM trigger_vivo) <> 1
    THEN 'FALHOU: trigger trg_profiles_congela_colunas_privilegiadas ausente ou desabilitada em public.profiles'
  ELSE 'ok'
END;