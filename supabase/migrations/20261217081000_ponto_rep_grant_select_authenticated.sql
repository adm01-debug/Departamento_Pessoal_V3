-- 20261217081000_ponto_rep_grant_select_authenticated.sql
--
-- Causa: public.ponto_rep_dispositivos e public.ponto_rep_funcionarios tem RLS
-- ligada e policy de SELECT para authenticated -- mas NAO tem o GRANT de SELECT
-- para authenticated. Policy sem GRANT nao serve de nada: o PostgREST para
-- antes, em "permission denied for table" (42501). A policy existe e e letra
-- morta.
--
--   relacl medida das quatro irmas da familia ponto_rep:
--     ponto_rep_dispositivos   postgres service_role dp_mcp_role          <-- falta authenticated
--     ponto_rep_funcionarios   postgres service_role dp_mcp_role          <-- falta authenticated
--     ponto_rep_lotes          postgres service_role dp_mcp_role authenticated=r
--     ponto_rep_justificativas postgres service_role dp_mcp_role authenticated=r
--
-- O GRANT foi esquecido em duas das quatro; as quatro tem a MESMA policy de
-- SELECT (mesmo nome de padrao, mesmo predicado).
--
-- Efeito na tela, que existe e esta roteada: /integracoes (src/App.tsx:724) ->
-- src/pages/IntegracoesPage.tsx:291 monta RelogiosPanel, que le
-- ponto_rep_dispositivos (src/services/relogio/coletoresService.ts:36); a aba
-- Vinculos (RelogiosPanel.tsx:417) monta VinculosRelogioTab, que le
-- ponto_rep_funcionarios (src/services/relogio/vinculosService.ts:77). As duas
-- quebram com 42501 em toda carga, independente de haver dado.
--
-- Correcao: o GRANT que falta, igual ao das irmas. Nao abre nada que a policy
-- ja nao decida: as quatro policies sao
--   pertence_a_empresa(empresa_id) AND (has_role(admin) OR has_role(rh))
-- ou seja, empresa E papel, ambos resolvidos no servidor. Sem GRANT de escrita:
-- quem grava nessas tabelas e a edge ingest-ponto-rep, com service_role
-- (verify_jwt = false, token proprio de coletor no cabecalho).
--
-- Escopo: dois GRANT de SELECT. Nenhuma policy criada, alterada ou removida,
-- nenhuma coluna, nenhuma tabela nova, nada tocado em service_role.
--
-- Rollback:
--   REVOKE SELECT ON public.ponto_rep_dispositivos FROM authenticated;
--   REVOKE SELECT ON public.ponto_rep_funcionarios FROM authenticated;

BEGIN;

DO $guarda$
DECLARE
  v_tabela  text;
  v_rls     boolean;
  v_policy  integer;
  v_escrita integer;
BEGIN
  FOREACH v_tabela IN ARRAY ARRAY['ponto_rep_dispositivos', 'ponto_rep_funcionarios'] LOOP
    IF to_regclass('public.' || v_tabela) IS NULL THEN
      RAISE EXCEPTION 'public.% nao existe -- migration fora de contexto', v_tabela;
    END IF;

    SELECT c.relrowsecurity INTO v_rls
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public' AND c.relname = v_tabela;

    IF NOT v_rls THEN
      RAISE EXCEPTION 'RLS esta DESLIGADA em public.% -- dar SELECT a authenticated aqui exporia a tabela inteira', v_tabela;
    END IF;

    -- O GRANT so e seguro porque a policy ja filtra empresa E papel no servidor.
    -- Se ela nao estiver exatamente assim, nao concede.
    SELECT count(*) INTO v_policy
      FROM pg_policies
     WHERE schemaname = 'public'
       AND tablename = v_tabela
       AND cmd = 'SELECT'
       AND 'authenticated' = ANY (roles)
       AND coalesce(qual, '') ~ 'pertence_a_empresa'
       AND coalesce(qual, '') ~ 'has_role';

    IF v_policy = 0 THEN
      RAISE EXCEPTION 'public.% nao tem policy de SELECT para authenticated filtrando por pertence_a_empresa e has_role -- sem ela o GRANT abriria a tabela', v_tabela;
    END IF;

    SELECT count(*) INTO v_escrita
      FROM pg_policies
     WHERE schemaname = 'public'
       AND tablename = v_tabela
       AND cmd IN ('INSERT', 'UPDATE', 'DELETE', 'ALL')
       AND 'authenticated' = ANY (roles);

    IF v_escrita > 0 THEN
      RAISE EXCEPTION 'public.% tem % policy(s) de escrita para authenticated -- esta migration so contempla leitura; revise', v_tabela, v_escrita;
    END IF;
  END LOOP;

  IF to_regprocedure('public.pertence_a_empresa(uuid)') IS NULL THEN
    RAISE EXCEPTION 'public.pertence_a_empresa(uuid) nao existe -- a policy nao teria como decidir a empresa';
  END IF;
END
$guarda$;

GRANT SELECT ON public.ponto_rep_dispositivos TO authenticated;
GRANT SELECT ON public.ponto_rep_funcionarios TO authenticated;

COMMIT;
