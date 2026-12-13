-- =============================================================================
-- 20261214160000_folha_recursao_policies.sql
--
-- BUG DE PRODUCAO medido em 14/12 (somente leitura, fora de qualquer migration):
--   `select count(*) from folhas_pagamento` / `folha_itens` / `folha_auditoria`
--   executado como `authenticated` (usuario real, inclusive ADMIN) devolve
--   "infinite recursion detected in policy for relation ...".
--   Consequencia: a folha de pagamento inteira nao abre para nenhum usuario --
--   FolhaPagamentoPage, HoleritesPage, CNAB, eSocial, calculo em lote,
--   relatorios contabeis. Jobs e Edge Functions nao sentem porque rodam como
--   service_role (BYPASSRLS), por isso o defeito passou despercebido.
--
-- Causa raiz (ciclo real, medido em pg_policies):
--   folhas_pagamento.folhas_pagamento_self_read (SELECT)
--     -> EXISTS (SELECT 1 FROM folha_itens fi JOIN colaboradores c ...)
--   folha_itens.folha_itens_rh_manage (ALL)
--     -> EXISTS (SELECT 1 FROM folhas_pagamento f ...)
--   Cada policy le a outra tabela, entao o avaliador entra em laco infinito.
--
-- Correcao: quebrar o ciclo no lado de folhas_pagamento, movendo a leitura de
--   folha_itens para uma funcao SECURITY DEFINER (avaliada FORA do RLS da
--   outra tabela, como ja acontece com pode_gerir_rh / pode_gerir_pessoas /
--   sou_o_colaborador). O comportamento para o usuario e identico: continua
--   enxergando a folha em que ele tem item como colaborador.
--
-- Tambem restaura `folha_itens_self_read` para a forma versionada no repo
--   (`public.sou_o_colaborador(colaborador_id)`, DEFINER e indexavel), que
--   substitui o EXISTS inline em `colaboradores` hoje em producao -- mesmo
--   resultado, sem leitura cruzada sob RLS e sem custo de join por linha.
-- =============================================================================
BEGIN;

CREATE OR REPLACE FUNCTION public.folha_do_colaborador(_folha_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
  SELECT auth.uid() IS NOT NULL
     AND _folha_id IS NOT NULL
     AND EXISTS (
       SELECT 1
         FROM public.folha_itens fi
         JOIN public.colaboradores c ON c.id = fi.colaborador_id
        WHERE fi.folha_id = _folha_id
          AND (c.user_id = auth.uid() OR c.id = auth.uid())
     );
$function$;

REVOKE ALL ON FUNCTION public.folha_do_colaborador(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.folha_do_colaborador(uuid) TO authenticated, service_role;
DO $g$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'dp_mcp_role') THEN
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.folha_do_colaborador(uuid) TO dp_mcp_role';
  END IF;
END
$g$;

DO $p$
DECLARE
  roles_txt text := 'authenticated';
BEGIN
  -- dp_mcp_role existe em producao e no canonico, mas a migration tem de rodar
  -- tambem em banco limpo onde a role ainda nao foi criada.
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'dp_mcp_role') THEN
    roles_txt := 'authenticated, dp_mcp_role';
  END IF;

  EXECUTE 'DROP POLICY IF EXISTS folhas_pagamento_self_read ON public.folhas_pagamento';
  EXECUTE format(
    'CREATE POLICY folhas_pagamento_self_read ON public.folhas_pagamento '
    'FOR SELECT TO %s USING (public.folha_do_colaborador(id))', roles_txt);

  EXECUTE 'DROP POLICY IF EXISTS folha_itens_self_read ON public.folha_itens';
  EXECUTE format(
    'CREATE POLICY folha_itens_self_read ON public.folha_itens '
    'FOR SELECT TO %s USING (public.sou_o_colaborador(colaborador_id))', roles_txt);
END
$p$;

COMMIT;