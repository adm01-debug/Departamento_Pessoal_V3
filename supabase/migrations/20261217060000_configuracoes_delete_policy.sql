-- 20261217060000_configuracoes_delete_policy.sql
--
-- Causa: public.configuracoes e public.config_alertas_indicadores estao com RLS
-- ligada e tem policies de SELECT, INSERT e UPDATE para authenticated, todas
-- decididas por is_admin(auth.uid()) -- mas NENHUMA de DELETE. O GRANT de DELETE
-- existe nas duas; RLS sem policy nega.
--
-- Por que isso e pior do que um erro na tela: um DELETE que nao casa nenhuma
-- linha NAO e erro no PostgREST. A mutation recebe `error: null`, o `onSuccess`
-- dispara e o usuario le "Configuracao removida" -- com a linha ainda no banco,
-- reaparecendo na lista no proximo refetch.
--   · src/components/settings/ConfiguracoesGeraisTab.tsx:87-96  (configuracoes)
--   · src/components/settings/InlineTabs.tsx:407-416            (config_alertas_indicadores)
-- As duas abas estao montadas em src/pages/ConfiguracoesPage.tsx:100 e :129,
-- na rota /configuracoes (src/App.tsx:390-396), atras de AdminRoute.
--
-- Resultado hoje: da para CRIAR (INSERT tem policy) e nao da para EXCLUIR --
-- fluxo pela metade, com a tela afirmando o contrario.
--
-- Correcao: uma policy de DELETE por tabela, com exatamente o mesmo predicado
-- da policy de UPDATE que ja existe em cada uma -- is_admin(auth.uid()), que e
-- SECURITY DEFINER e le o papel no servidor, nunca o payload do JWT. Nao abre
-- poder novo: quem ja pode dar UPDATE em qualquer coluna da linha ja podia
-- esvazia-la; o que faltava era so o comando.
--
-- Escopo: so DELETE, so nessas duas tabelas. Nada de INSERT/UPDATE/SELECT novo,
-- nenhuma policy removida, nenhuma outra tabela de configuracao tocada.
--
-- Rollback:
--   DROP POLICY IF EXISTS configuracoes_delete_admin ON public.configuracoes;
--   DROP POLICY IF EXISTS config_alertas_indicadores_delete_admin ON public.config_alertas_indicadores;

BEGIN;

DO $guarda$
DECLARE
  v_tabela  text;
  v_rls     boolean;
  v_update  integer;
  v_delete  integer;
BEGIN
  IF to_regprocedure('public.is_admin(uuid)') IS NULL THEN
    RAISE EXCEPTION 'public.is_admin(uuid) nao existe -- sem ela a policy nao tem como decidir o papel no servidor';
  END IF;

  FOREACH v_tabela IN ARRAY ARRAY['configuracoes', 'config_alertas_indicadores'] LOOP
    IF to_regclass('public.' || v_tabela) IS NULL THEN
      RAISE EXCEPTION 'public.% nao existe -- migration fora de contexto', v_tabela;
    END IF;

    SELECT c.relrowsecurity INTO v_rls
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public' AND c.relname = v_tabela;

    IF NOT v_rls THEN
      RAISE EXCEPTION 'RLS esta DESLIGADA em public.% -- abrir DELETE aqui sem RLS exporia a tabela inteira', v_tabela;
    END IF;

    -- A policy de UPDATE e a referencia do predicado. Se ela sumiu, o estado do
    -- banco nao e o que esta migration diagnosticou.
    SELECT count(*) INTO v_update
      FROM pg_policies
     WHERE schemaname = 'public'
       AND tablename = v_tabela
       AND cmd = 'UPDATE'
       AND 'authenticated' = ANY (roles)
       AND coalesce(qual, '') ~ 'is_admin';

    IF v_update = 0 THEN
      RAISE EXCEPTION 'public.% nao tem mais a policy de UPDATE por is_admin que serve de referencia a esta migration', v_tabela;
    END IF;

    SELECT count(*) INTO v_delete
      FROM pg_policies
     WHERE schemaname = 'public'
       AND tablename = v_tabela
       AND cmd IN ('DELETE', 'ALL')
       AND 'authenticated' = ANY (roles);

    IF v_delete > 0 THEN
      RAISE EXCEPTION 'ja existe % policy(s) de DELETE/ALL para authenticated em public.% -- policies PERMISSIVE somam por OU; revise antes de adicionar outra', v_delete, v_tabela;
    END IF;
  END LOOP;
END
$guarda$;

-- Mesmo predicado das policies de UPDATE de cada tabela: papel resolvido no
-- servidor por is_admin(auth.uid()).
CREATE POLICY configuracoes_delete_admin
  ON public.configuracoes
  FOR DELETE
  TO authenticated
  USING (public.is_admin(auth.uid()));

CREATE POLICY config_alertas_indicadores_delete_admin
  ON public.config_alertas_indicadores
  FOR DELETE
  TO authenticated
  USING (public.is_admin(auth.uid()));

COMMIT;
