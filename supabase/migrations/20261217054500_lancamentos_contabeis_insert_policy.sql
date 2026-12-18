-- 20261217054500_lancamentos_contabeis_insert_policy.sql
--
-- Causa: public.lancamentos_contabeis esta com RLS ligada e tem UMA policy,
-- "Empresas can view their own lancamentos" (SELECT, authenticated+dp_mcp_role,
-- USING pertence_a_empresa(empresa_id)). Nao existe policy de INSERT, embora
-- authenticated tenha o GRANT de INSERT na tabela. RLS sem policy nega: o botao
-- "Gerar lancamentos" da tela /contabilidade (src/pages/ContabilidadePage.tsx:102
-- -> contabilidadeService.gerarLancamentosFolha ->
-- src/services/contabilidadeService.ts:73 `.from('lancamentos_contabeis').insert`)
-- sempre levanta 42501 e cai no toast "Erro ao gerar lancamentos contabeis".
-- Sem lancamento gravado, a exportacao SPED (exportarSPED) sai vazia.
--
-- A bridge nao cobre esse buraco: lancamentos_contabeis esta no TABLE_ALLOWLIST
-- (supabase/functions/external-db-bridge/tableCatalog.ts:61) mas NAO esta em
-- TENANT_SCOPED_TABLES, e toda escrita generica roda com o JWT do chamador
-- (supabase/functions/external-db-bridge/index.ts:558-563). Ou seja: a policy
-- do banco e a unica guarda de tenant nessa escrita.
--
-- Correcao: uma policy de INSERT para authenticated com o MESMO predicado da
-- policy de leitura da propria tabela -- pertence_a_empresa(empresa_id), que e
-- SECURITY DEFINER, STABLE, search_path=public e ja recusa empresa_id nulo.
-- Mesma granularidade das irmas financeiras (tenant_guias_inss, tenant_guias_fgts,
-- empresa_despesas: todas por tenant, sem teste de papel) e da rota, que nao tem
-- guarda de papel (src/App.tsx:291). Exigir papel aqui seria mudanca de regra de
-- negocio, nao conserto do defeito -- fica para o dono.
--
-- Escopo: so INSERT. A tela nao faz UPDATE nem DELETE nessa tabela (as unicas
-- referencias em src sao select em :14 e insert em :73), entao nada alem disso
-- e aberto.
--
-- Rollback:
--   DROP POLICY IF EXISTS lancamentos_contabeis_insert_empresa ON public.lancamentos_contabeis;

BEGIN;

DO $guarda$
DECLARE
  v_rls       boolean;
  v_select    integer;
  v_escrita   integer;
BEGIN
  IF to_regclass('public.lancamentos_contabeis') IS NULL THEN
    RAISE EXCEPTION 'public.lancamentos_contabeis nao existe -- migration fora de contexto';
  END IF;

  SELECT c.relrowsecurity INTO v_rls
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname = 'public' AND c.relname = 'lancamentos_contabeis';

  IF NOT v_rls THEN
    RAISE EXCEPTION 'RLS esta DESLIGADA em public.lancamentos_contabeis -- abrir INSERT aqui sem RLS exporia a tabela inteira';
  END IF;

  SELECT count(*) INTO v_select
    FROM pg_policies
   WHERE schemaname = 'public' AND tablename = 'lancamentos_contabeis' AND cmd = 'SELECT';

  IF v_select = 0 THEN
    RAISE EXCEPTION 'a policy de SELECT de lancamentos_contabeis sumiu -- o estado do banco nao e o que esta migration diagnosticou';
  END IF;

  SELECT count(*) INTO v_escrita
    FROM pg_policies
   WHERE schemaname = 'public'
     AND tablename = 'lancamentos_contabeis'
     AND cmd IN ('INSERT', 'ALL')
     AND 'authenticated' = ANY (roles);

  IF v_escrita > 0 THEN
    RAISE EXCEPTION 'ja existe % policy(s) de INSERT/ALL para authenticated em lancamentos_contabeis -- policies PERMISSIVE somam por OU; revise antes de adicionar outra', v_escrita;
  END IF;

  IF to_regprocedure('public.pertence_a_empresa(uuid)') IS NULL THEN
    RAISE EXCEPTION 'public.pertence_a_empresa(uuid) nao existe -- sem ela a policy nao tem como decidir o tenant no servidor';
  END IF;
END
$guarda$;

-- Mesmo predicado da policy de leitura da tabela: o tenant e resolvido no
-- servidor por pertence_a_empresa (SECURITY DEFINER sobre get_user_empresas),
-- nunca por valor vindo do cliente nem pelo payload do JWT.
CREATE POLICY lancamentos_contabeis_insert_empresa
  ON public.lancamentos_contabeis
  FOR INSERT
  TO authenticated
  WITH CHECK (public.pertence_a_empresa(empresa_id));

COMMIT;
