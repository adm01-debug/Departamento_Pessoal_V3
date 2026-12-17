-- A tela "Ambientes e DR" para de nascer em branco para o administrador.
--
-- PROBLEMA MEDIDO NO CANONICO frjbfeamybqsejlvmqbl (17/12/2026)
--
-- `public.dp_environments` e `public.dp_backup_runbook` estao com RLS ligada e
-- tem UMA policy cada, so para `service_role`:
--
--   service_role_env          | ALL | {service_role} | USING true WITH CHECK true
--   service_role_full_runbook | ALL | {service_role} | USING true WITH CHECK true
--
-- Nenhuma policy para `authenticated`. O GRANT de tabela existe
-- (`authenticated` tem SELECT/INSERT/UPDATE/DELETE nas duas), mas RLS sem
-- policy nega tudo: o administrador logado no navegador le ZERO linhas e
-- grava ZERO linhas.
--
-- Dados que existem e ninguem ve pela tela: `dp_environments` 4 linhas,
-- `dp_backup_runbook` 24 passos.
--
-- A tela existe e esta roteada: `/admin/ambientes-dr`
-- (`src/App.tsx:424-428` -> `src/pages/AmbientesDrPage.tsx`), atras de
-- `AdminRoute`. Ela le `dp_environments` (`src/hooks/useEnvironments.ts:82`) e
-- `dp_backup_runbook` (`src/hooks/useBackupRunbook.ts:138`), e edita passo do
-- runbook em `:382`. O proprio arquivo ja carrega a mensagem de vazio
-- ("A tabela dp_environments nao devolveu nenhum ambiente para este usuario",
-- `AmbientesDrPage.tsx:404`) -- escrita como se fosse falta de dado, quando e
-- a RLS barrando.
--
-- POR QUE POLICY, E NAO EDGE FUNCTION
--
-- As tabelas irmas do mesmo console de governanca ja seguem este padrao:
-- `service_role ALL` + uma policy por comando para `authenticated`, com papel
-- conferido no servidor (`dp_audit_config`: `governanca_readonly`,
-- `dpo_admin_update_audit_config`; `dp_data_catalog`: `dpo_readonly`,
-- `rh_readonly`, `dpo_admin_update`; `dp_user_roles`: `admin_full`). So as que
-- guardam segredo foram pelo outro caminho -- `dp_mcp_config` por view segura
-- (`dp_mcp_config_safe`) e `dp_retention_policy` por edge function. Ambiente,
-- RTO/RPO e titulo/comando de passo de runbook nao sao segredo; o que falta
-- aqui e a policy que nunca foi escrita.
--
-- O QUE ESTA MIGRATION FAZ
--
-- Tres policies, so para `authenticated`, com a autorizacao decidida no
-- servidor por `public.is_admin(auth.uid())` OU
-- `public.dp_has_role('admin'::dp_user_role)` -- nunca pelo payload do JWT.
--
-- Os DOIS porque sao dois cadastros de papel diferentes e medidos:
-- `user_roles` (`app_role`) tem 8 admins; `dp_user_roles` (`dp_user_role`) tem
-- 5, e so 5 dos 8 estao nos dois. A tela esta atras de `AdminRoute`, que
-- decide por `app_role`; exigir so `dp_has_role` deixaria 3 administradores
-- vendo a tela em branco do mesmo jeito.
--
-- Escopo igual ao que a tela faz, nada alem: leitura nas duas tabelas e
-- UPDATE so no runbook. Sem INSERT e sem DELETE -- criar e apagar passo
-- continua sendo do `service_role`/migration. Nao dropa policy nenhuma, nao
-- mexe na policy de `service_role`, nao toca em `dp_mcp_config` nem em
-- `dp_retention_policy`.
--
-- ROLLBACK
--   DROP POLICY dp_environments_select_admin ON public.dp_environments;
--   DROP POLICY dp_backup_runbook_select_admin ON public.dp_backup_runbook;
--   DROP POLICY dp_backup_runbook_update_admin ON public.dp_backup_runbook;

DO $guarda$
DECLARE
  v_tabela text;
  v_rls boolean;
  v_auth integer;
BEGIN
  FOREACH v_tabela IN ARRAY ARRAY['dp_environments', 'dp_backup_runbook'] LOOP
    SELECT c.relrowsecurity INTO v_rls
      FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public' AND c.relname = v_tabela;

    IF v_rls IS NULL THEN
      RAISE EXCEPTION 'public.% nao existe', v_tabela;
    END IF;
    IF NOT v_rls THEN
      RAISE EXCEPTION 'public.% esta com RLS DESLIGADA -- criar policy aqui nao protege nada; ligue a RLS primeiro', v_tabela;
    END IF;

    SELECT count(*) INTO v_auth
      FROM pg_policies
     WHERE schemaname = 'public' AND tablename = v_tabela
       AND 'authenticated' = ANY (roles);
    IF v_auth > 0 THEN
      RAISE EXCEPTION 'public.% ja tem % policy(s) para authenticated -- estado diferente do medido; PERMISSIVE soma por OU, revise antes de aplicar', v_tabela, v_auth;
    END IF;
  END LOOP;

  IF to_regprocedure('public.is_admin(uuid)') IS NULL THEN
    RAISE EXCEPTION 'public.is_admin(uuid) nao existe -- as policies ficariam sem como decidir admin';
  END IF;
  IF to_regprocedure('public.dp_has_role(dp_user_role)') IS NULL THEN
    RAISE EXCEPTION 'public.dp_has_role(dp_user_role) nao existe -- as policies ficariam sem como decidir admin';
  END IF;
END
$guarda$;

CREATE POLICY dp_environments_select_admin
  ON public.dp_environments
  FOR SELECT
  TO authenticated
  USING (
    public.is_admin(auth.uid()) OR public.dp_has_role('admin'::dp_user_role)
  );

CREATE POLICY dp_backup_runbook_select_admin
  ON public.dp_backup_runbook
  FOR SELECT
  TO authenticated
  USING (
    public.is_admin(auth.uid()) OR public.dp_has_role('admin'::dp_user_role)
  );

CREATE POLICY dp_backup_runbook_update_admin
  ON public.dp_backup_runbook
  FOR UPDATE
  TO authenticated
  USING (
    public.is_admin(auth.uid()) OR public.dp_has_role('admin'::dp_user_role)
  )
  WITH CHECK (
    public.is_admin(auth.uid()) OR public.dp_has_role('admin'::dp_user_role)
  );
