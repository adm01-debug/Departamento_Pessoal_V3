-- Fecha 2 achados da auditoria de 2026-11-28 (docs/auditoria/AUDITORIA_TECNICA_2026-11-28.md):
--
-- 1) Escalonamento de privilégio via profiles.role_display.
--    "Users can update their own profile" (UPDATE, USING auth.uid()=user_id)
--    não tem WITH CHECK, e a tabela não restringe coluna: qualquer usuário
--    logado grava o próprio role_display. As policies
--    solicitacoes_{select,update,delete}_policy em solicitacoes_ajuste_ponto
--    confiavam nesse campo (ANY ['admin','gestor']), sem filtrar por
--    empresa_id -- um PATCH em /rest/v1/profiles bastava para ler, alterar
--    ou apagar ajustes de ponto de qualquer empresa.
--    Nenhuma função ou trigger grava role_display hoje (conferido ao vivo:
--    0 ocorrências em pg_proc, nenhum trigger em user_roles) e
--    role_display_sem_user_roles = 0 -- a coluna não tem uso legítimo de
--    escrita por 'authenticated'. As outras duas policies de SELECT/UPDATE
--    de solicitacoes_ajuste_ponto (solicitacoes_ajuste_ponto_tenant_select e
--    "Gestores e RH aprovam solicitações", ambas via public.user_roles) já
--    cobrem o acesso legítimo de gestor/rh/admin e continuam ativas.
--
-- 2) DoS de lockout: record_failed_login() e record_failed_login(text,text)
--    e check_login_lock(text,text) têm EXECUTE para 'authenticated', e
--    gravam/leem public.login_lockouts por e-mail -- qualquer usuário logado
--    bloqueava o login de qualquer conta, admins incluídos. auth-login/
--    index.ts chama check_account_lockout (não listada aqui, mantém
--    EXECUTE) via service_role; nada no app chama as 3 acima como
--    'authenticated' (useBruteForceProtection.ts:62 documenta que esse hook
--    parou de chamá-las).
--
-- Mesmas duas provas do template (_template.md): confirma o estado antes,
-- falha alto e claro se a suposição estiver errada, confirma depois.

DO $migration$
DECLARE
  policy_count int;
  trigger_exists boolean;
BEGIN
  -- ── 1a. Dropar as 3 policies baseadas em role_display ──────────────────
  SELECT count(*) INTO policy_count
    FROM pg_policies
   WHERE schemaname = 'public'
     AND tablename = 'solicitacoes_ajuste_ponto'
     AND policyname IN ('solicitacoes_select_policy', 'solicitacoes_update_policy', 'solicitacoes_delete_policy');

  IF policy_count <> 3 THEN
    RAISE EXCEPTION
      'Migration esperava as 3 policies solicitacoes_{select,update,delete}_policy vivas em public.solicitacoes_ajuste_ponto e achou %, não 3 -- nome pode ter mudado, confirmar ao vivo antes de reaplicar.',
      policy_count;
  END IF;

  DROP POLICY "solicitacoes_select_policy" ON public.solicitacoes_ajuste_ponto;
  DROP POLICY "solicitacoes_update_policy" ON public.solicitacoes_ajuste_ponto;
  DROP POLICY "solicitacoes_delete_policy" ON public.solicitacoes_ajuste_ponto;

  SELECT count(*) INTO policy_count
    FROM pg_policies
   WHERE schemaname = 'public'
     AND tablename = 'solicitacoes_ajuste_ponto'
     AND policyname IN ('solicitacoes_select_policy', 'solicitacoes_update_policy', 'solicitacoes_delete_policy');

  IF policy_count <> 0 THEN
    RAISE EXCEPTION 'As policies baseadas em role_display ainda existem após o DROP (%) -- não prosseguir.', policy_count;
  END IF;

  -- ── 1b. Congelar role_display e as colunas gov.br em profiles ──────────
  -- current_user = 'service_role' é a identidade com que a edge auth-gov-br
  -- grava (createClient com SUPABASE_SERVICE_ROLE_KEY); authenticated nunca
  -- passa por aqui gravando essas colunas.
  --
  -- SECURITY INVOKER é obrigatório: com SECURITY DEFINER o `current_user`
  -- dentro do trigger vira o DONO da função (postgres), então o guard
  -- `current_user <> 'service_role'` seria sempre verdadeiro e congelaria as
  -- colunas até para service_role -- a vinculação gov.br (auth-gov-br) e
  -- qualquer atribuição de cargo pelo backend passariam a não gravar nada,
  -- com UPDATE retornando sucesso. Provado em postgres:17-alpine.
  CREATE OR REPLACE FUNCTION public.profiles_congela_colunas_privilegiadas()
  RETURNS trigger
  LANGUAGE plpgsql
  SECURITY INVOKER
  SET search_path = public
  AS $fn$
  BEGIN
    IF current_user <> 'service_role' THEN
      NEW.role_display := OLD.role_display;
      NEW.govbr_uid := OLD.govbr_uid;
      NEW.govbr_nivel_autenticacao := OLD.govbr_nivel_autenticacao;
      NEW.cpf_validado_govbr := OLD.cpf_validado_govbr;
      NEW.gov_br_vinculado := OLD.gov_br_vinculado;
      NEW.gov_br_nivel := OLD.gov_br_nivel;
    END IF;
    RETURN NEW;
  END;
  $fn$;

  DROP TRIGGER IF EXISTS trg_profiles_congela_colunas_privilegiadas ON public.profiles;
  CREATE TRIGGER trg_profiles_congela_colunas_privilegiadas
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.profiles_congela_colunas_privilegiadas();

  SELECT EXISTS (
    SELECT 1 FROM pg_trigger
     WHERE tgrelid = 'public.profiles'::regclass
       AND tgname = 'trg_profiles_congela_colunas_privilegiadas'
       AND tgenabled <> 'D'
  ) INTO trigger_exists;

  IF NOT trigger_exists THEN
    RAISE EXCEPTION 'Trigger trg_profiles_congela_colunas_privilegiadas não ficou ativa em public.profiles.';
  END IF;

  -- ── 2. Revogar EXECUTE das RPCs de lockout para authenticated ───────────
  IF NOT (
    has_function_privilege('authenticated', 'public.record_failed_login()'::regprocedure, 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.record_failed_login(text, text)'::regprocedure, 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.check_login_lock(text, text)'::regprocedure, 'EXECUTE')
  ) THEN
    RAISE EXCEPTION 'authenticated já não tem EXECUTE em nenhuma das 3 RPCs de lockout -- suposição sobre o estado vivo está errada, confirmar antes de reaplicar.';
  END IF;

  -- FROM PUBLIC primeiro: EXECUTE implícito de PUBLIC em função nova não é
  -- removido por REVOKE FROM authenticated (authenticated continua herdando),
  -- e o guard abaixo abortaria o lote inteiro em banco onde o ACL não tenha
  -- sido fechado por migration anterior. Provado em postgres:17-alpine.
  REVOKE EXECUTE ON FUNCTION public.record_failed_login() FROM PUBLIC, authenticated;
  REVOKE EXECUTE ON FUNCTION public.record_failed_login(text, text) FROM PUBLIC, authenticated;
  REVOKE EXECUTE ON FUNCTION public.check_login_lock(text, text) FROM PUBLIC, authenticated;
  -- service_role readquire explicitamente: em banco onde o EXECUTE vinha só do
  -- grant implícito de PUBLIC, o REVOKE acima o tiraria também e o backend
  -- (auth-gov-br, hooks de login) perderia as RPCs de lockout.
  GRANT EXECUTE ON FUNCTION public.record_failed_login() TO service_role;
  GRANT EXECUTE ON FUNCTION public.record_failed_login(text, text) TO service_role;
  GRANT EXECUTE ON FUNCTION public.check_login_lock(text, text) TO service_role;

  IF has_function_privilege('authenticated', 'public.record_failed_login()'::regprocedure, 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.record_failed_login(text, text)'::regprocedure, 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.check_login_lock(text, text)'::regprocedure, 'EXECUTE')
  THEN
    RAISE EXCEPTION 'REVOKE não surtiu efeito -- authenticated ainda executa ao menos uma das 3 RPCs de lockout.';
  END IF;
END;
$migration$;
