-- A tela de clinicas parceiras volta a poder cadastrar, editar e excluir.
--
-- PROBLEMA MEDIDO NO CANONICO frjbfeamybqsejlvmqbl (17/12/2026)
--
-- `public.clinicas_partners` esta com RLS ligada e tem UMA unica policy:
--
--   clinicas_partners_select_empresa | SELECT | {authenticated}
--     USING (EXISTS (SELECT 1 FROM user_empresas ue
--                     WHERE ue.user_id = auth.uid()
--                       AND ue.empresa_id = clinicas_partners.empresa_id))
--
-- Nao existe policy de INSERT, UPDATE nem DELETE. As duas tabelas FILHAS
-- tem policy `ALL` deixando admin/RH da empresa gravar
-- (`clinicas_servicos_via_clinica`, `clinicas_horarios_via_clinica`): da para
-- manter os servicos e os horarios de uma clinica, mas nao da para cadastrar,
-- editar ou excluir a clinica.
--
-- A tela existe e esta roteada: `/admin/sst/clinicas`
-- (`src/App.tsx:471-476` -> `src/pages/AdminClinicasPartnersPage.tsx`), com
-- dialogo de cadastro, botao de editar e botao de remover, gravando direto na
-- tabela (`:144-155` insert/update, `:170` delete). Com RLS sem policy o
-- INSERT levanta 42501 e o UPDATE/DELETE nao levanta nada: afeta ZERO linhas e
-- a tela mostra "Clinica atualizada" / "Clinica removida" sem ter mudado nada.
--
-- Dados vivos no canonico: 3 clinicas, 9 servicos, 5 horarios, 6 agendamentos
-- de exame -- o modulo esta em uso, so o cadastro da clinica e que e
-- intocavel pela tela (as 3 linhas entraram por `service_role`, que ignora RLS).
--
-- O QUE ESTA MIGRATION FAZ
--
-- Cria as tres policies que faltam com EXATAMENTE a mesma regra ja aplicada
-- nas tabelas filhas: admin ou RH (`public.has_role`, decidido no servidor,
-- nunca pelo payload do JWT) E a empresa da linha tem que estar em
-- `user_empresas` do usuario. Nao afrouxa a leitura, nao mexe na policy de
-- SELECT, nao dropa policy nenhuma, nao toca nas tabelas filhas.
--
-- Nao ha brecha de tenant nulo: `ue.empresa_id = clinicas_partners.empresa_id`
-- nunca casa com `empresa_id` NULL.
--
-- ROLLBACK
--   DROP POLICY clinicas_partners_insert_rh_empresa ON public.clinicas_partners;
--   DROP POLICY clinicas_partners_update_rh_empresa ON public.clinicas_partners;
--   DROP POLICY clinicas_partners_delete_rh_empresa ON public.clinicas_partners;

DO $guarda$
DECLARE
  v_rls boolean;
  v_select integer;
  v_escrita integer;
BEGIN
  SELECT c.relrowsecurity INTO v_rls
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname = 'public' AND c.relname = 'clinicas_partners';

  IF v_rls IS NULL THEN
    RAISE EXCEPTION 'public.clinicas_partners nao existe';
  END IF;
  IF NOT v_rls THEN
    RAISE EXCEPTION 'public.clinicas_partners esta com RLS DESLIGADA -- criar policy aqui nao protege nada; ligue a RLS primeiro';
  END IF;

  SELECT count(*) INTO v_select
    FROM pg_policies
   WHERE schemaname = 'public' AND tablename = 'clinicas_partners' AND cmd = 'SELECT';
  IF v_select = 0 THEN
    RAISE EXCEPTION 'public.clinicas_partners perdeu a policy de SELECT -- estado diferente do medido; revise antes de aplicar';
  END IF;

  SELECT count(*) INTO v_escrita
    FROM pg_policies
   WHERE schemaname = 'public' AND tablename = 'clinicas_partners'
     AND cmd IN ('ALL', 'INSERT', 'UPDATE', 'DELETE');
  IF v_escrita > 0 THEN
    RAISE EXCEPTION 'public.clinicas_partners ja tem % policy(s) de escrita -- empilhar outra PERMISSIVE somaria por OU; revise antes de aplicar', v_escrita;
  END IF;
END
$guarda$;

CREATE POLICY clinicas_partners_insert_rh_empresa
  ON public.clinicas_partners
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'rh'::app_role))
    AND EXISTS (
      SELECT 1 FROM public.user_empresas ue
       WHERE ue.user_id = auth.uid()
         AND ue.empresa_id = clinicas_partners.empresa_id
    )
  );

CREATE POLICY clinicas_partners_update_rh_empresa
  ON public.clinicas_partners
  FOR UPDATE
  TO authenticated
  USING (
    (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'rh'::app_role))
    AND EXISTS (
      SELECT 1 FROM public.user_empresas ue
       WHERE ue.user_id = auth.uid()
         AND ue.empresa_id = clinicas_partners.empresa_id
    )
  )
  WITH CHECK (
    (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'rh'::app_role))
    AND EXISTS (
      SELECT 1 FROM public.user_empresas ue
       WHERE ue.user_id = auth.uid()
         AND ue.empresa_id = clinicas_partners.empresa_id
    )
  );

CREATE POLICY clinicas_partners_delete_rh_empresa
  ON public.clinicas_partners
  FOR DELETE
  TO authenticated
  USING (
    (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'rh'::app_role))
    AND EXISTS (
      SELECT 1 FROM public.user_empresas ue
       WHERE ue.user_id = auth.uid()
         AND ue.empresa_id = clinicas_partners.empresa_id
    )
  );
