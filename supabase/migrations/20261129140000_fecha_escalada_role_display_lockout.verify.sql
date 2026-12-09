-- Sidecar de verificacao da 20261129140000 (somente leitura).
--
-- Contrato de saida (canonical-migrations.yml, steps "Dry-run" e "Verificar
-- objetos e ledger"): psql roda este arquivo em modo -At e TODA linha nao-vazia
-- tem de ser exatamente `ok`; saida vazia tambem reprova. Logo: UM unico
-- SELECT, UMA coluna, UMA linha.
--
-- Prova, no catalogo pos-apply, que:
--   (1) as 3 policies baseadas em profiles.role_display sumiram de
--       public.solicitacoes_ajuste_ponto
--       (solicitacoes_select_policy / solicitacoes_update_policy /
--        solicitacoes_delete_policy) -- contagem esperada: 0;
--   (2) as 2 policies legitimas de solicitacoes_ajuste_ponto continuam vivas
--       (solicitacoes_ajuste_ponto_tenant_select e
--        "Gestores e RH aprovam solicitações", ambas via public.user_roles)
--       -- contagem esperada: 2;
--   (3) public.profiles tem o trigger de congelamento
--       trg_profiles_congela_colunas_privilegiadas presente e NAO desabilitado
--       (tgenabled <> 'D') -- contagem esperada: 1;
--   (4) authenticated perdeu EXECUTE nas 3 RPCs de lockout
--       (record_failed_login(), record_failed_login(text,text),
--        check_login_lock(text,text)) -- has_function_privilege esperado:
--       false nas tres.
--
-- Evidencia que a versao anterior deste sidecar calculava em CTEs e que agora
-- fica documentada aqui em vez de virar coluna de saida:
--   policies_removidas.n = 0 | policies_legitimas.n = 2 |
--   trigger_profiles.n = 1  | lockout_fns.{rfl0,rfl2,cll} = false,false,false.
--
-- Pre-condicoes de catalogo (0a..0c): a versao anterior resolvia
-- 'public.profiles'::regclass e '...'::regprocedure com cast direto. Objeto
-- ausente faz o cast levantar erro e, com ON_ERROR_STOP=1, psql aborta sem
-- imprimir nada -- o lote reprovava por SAIDA VAZIA, sem dizer o motivo. Aqui
-- a ausencia e testada com to_regclass/to_regprocedure e virou ramo `FALHOU: `
-- explicito: a migration faz REVOKE nas 3 funcoes e cria o trigger em
-- profiles, portanto qualquer um desses objetos ausente pos-apply e falha
-- real, nao migration inerte.

WITH alvos AS (
  SELECT
    to_regclass('public.solicitacoes_ajuste_ponto') AS t_solicitacoes,
    to_regclass('public.profiles')                  AS t_profiles,
    to_regprocedure('public.record_failed_login()')           AS f_rfl0,
    to_regprocedure('public.record_failed_login(text, text)')  AS f_rfl2,
    to_regprocedure('public.check_login_lock(text, text)')     AS f_cll
),
policies_removidas AS (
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
  SELECT count(*) AS n
    FROM pg_trigger tg, alvos a
   WHERE a.t_profiles IS NOT NULL
     AND tg.tgrelid = a.t_profiles
     AND tg.tgname = 'trg_profiles_congela_colunas_privilegiadas'
     AND tg.tgenabled <> 'D'
),
lockout_fns AS (
  SELECT
    coalesce(has_function_privilege('authenticated', a.f_rfl0, 'EXECUTE'), false) AS rfl0,
    coalesce(has_function_privilege('authenticated', a.f_rfl2, 'EXECUTE'), false) AS rfl2,
    coalesce(has_function_privilege('authenticated', a.f_cll,  'EXECUTE'), false) AS cll
    FROM alvos a
   WHERE a.f_rfl0 IS NOT NULL AND a.f_rfl2 IS NOT NULL AND a.f_cll IS NOT NULL
)
SELECT CASE
  -- (0a) pre-condicao: a tabela alvo das policies tem de existir
  WHEN (SELECT t_solicitacoes FROM alvos) IS NULL
    THEN 'FALHOU: public.solicitacoes_ajuste_ponto nao existe neste banco'
  -- (0b) pre-condicao: a tabela do trigger de congelamento tem de existir
  WHEN (SELECT t_profiles FROM alvos) IS NULL
    THEN 'FALHOU: public.profiles nao existe neste banco'
  -- (0c) pre-condicao: as 3 RPCs de lockout tem de existir (a migration faz REVOKE nelas)
  WHEN (SELECT f_rfl0 FROM alvos) IS NULL
    OR (SELECT f_rfl2 FROM alvos) IS NULL
    OR (SELECT f_cll FROM alvos) IS NULL
    THEN 'FALHOU: alguma das 3 RPCs de lockout (record_failed_login()/record_failed_login(text,text)/check_login_lock(text,text)) nao existe -- a migration faz REVOKE nelas'
  -- (1)
  WHEN (SELECT n FROM policies_removidas) <> 0
    THEN 'FALHOU: alguma policy baseada em role_display ainda existe em solicitacoes_ajuste_ponto'
  -- (2)
  WHEN (SELECT n FROM policies_legitimas) <> 2
    THEN 'FALHOU: as policies legitimas (tenant_select / Gestores e RH aprovam) nao estao as duas vivas'
  -- (3)
  WHEN (SELECT n FROM trigger_profiles) <> 1
    THEN 'FALHOU: trigger trg_profiles_congela_colunas_privilegiadas ausente ou desabilitada em public.profiles'
  -- (4)
  WHEN (SELECT rfl0 OR rfl2 OR cll FROM lockout_fns)
    THEN 'FALHOU: authenticated ainda executa ao menos uma das 3 RPCs de lockout'
  ELSE 'ok'
END;
