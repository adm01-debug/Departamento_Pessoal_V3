-- =============================================================================
-- Escopo de RLS: policies `{public}` passam a valer so para `authenticated` e
-- `dp_mcp_role`, e o ramo "linha global" (`empresa_id IS NULL`) deixa de valer
-- para nao-admin.
--
-- PROBLEMA MEDIDO NO CANONICO (14/12/2026, pg_policies + pg_auth_members)
--
-- 1) 90 policies de `public` foram criadas com role `{public}` -- a regra vale
--    tambem para `anon`, que nao tem JWT e portanto `auth.uid()` nulo. Em 67
--    tabelas essas policies usam o mesmo predicado
--        (empresa_id IS NULL) OR pertence_a_empresa(empresa_id)
--    que libera QUALQUER linha com `empresa_id` nulo para QUALQUER requisicao.
--    Hoje isso nao vaza nada apenas porque nenhuma dessas tabelas tem linha
--    global: medido 0 NULL em todas (cargos 14, epis 8, ferias_audit_log 26,
--    folhas_pagamento 5, recrutamento_* 2+2+2, trilhas_aprendizado 2, o resto
--    0 linhas). Divida latente: a primeira linha global criada passaria a ser
--    legivel por `anon` e por qualquer usuario de qualquer empresa.
--
-- 2) `is_admin(uuid)` medido: `(_user_id = auth.uid() OR auth.uid() IS NULL)`.
--    Sem usuario, `auth.uid()` e NULL, o primeiro fator vira NULL e o EXISTS em
--    `user_roles` ainda responde TRUE -- o predicado pode passar. Por isso a
--    role da policy e a barreira principal (passo A) e a checagem de admin e a
--    segunda condicao (passo B), nunca a unica.
--
-- 3) `dp_mcp_role` (grant SELECT nas 67 tabelas, `dp_mcp_user` e membro dele)
--    NAO tem policy propria: as policies `{public}` sao as unicas que respondem
--    por ele. Trocar apenas o role devolveria 0 linhas ao MCP, entao as 90
--    policies passam a `{authenticated, dp_mcp_role}`. O ramo global tambem
--    preserva o MCP via `pg_has_role('dp_mcp_role','USAGE')`, que e falso para
--    JWT de usuario comum -- sem ampliar acesso. O fragmento e montado em tempo
--    de execucao: base sem a role (dev/teste) aplica a migration igual.
--
-- O QUE ESTA MIGRATION FAZ
--
--   A. `ALTER POLICY ... TO authenticated, dp_mcp_role` nas 90 policies
--      `{public}` do schema `public`. Nenhum nome, comando, tabela ou predicado
--      muda -- so o conjunto de roles.
--   B. Redefine as 17 policies que tem `IS NULL` no predicado (16 tabelas; 3
--      delas filtram pela tabela dona `cargos`/`folhas_pagamento`, e
--      `folha_auditoria` tem duas policies -- INSERT com WITH CHECK e SELECT com
--      QUAL):
--        antes : (empresa_id IS NULL) OR pertence_a_empresa(empresa_id)
--        depois: (empresa_id IS NULL AND (is_admin(auth.uid()) OR <mcp>))
--                OR pertence_a_empresa(empresa_id)
--
-- POR QUE ISSO NAO REGRIDE NADA (medido antes de aplicar)
--
--   - 0 linhas com `empresa_id IS NULL` em todas as tabelas afetadas, entao o
--     ramo endurecido nao esconde nenhuma linha existente.
--   - `service_role` tem BYPASSRLS: os jobs, as Edge Functions e o pipeline nao
--     avaliam policy nenhuma e seguem identicos.
--   - `dp_mcp_role`/`dp_mcp_user` continuam enxergando catalogo global.
--   - `anon` nao tem consumidor no front: as rotas publicas
--     (`/assinar-contrato/:token`, `/ciencia-medida/:token`, onboarding) leem
--     por RPC SECURITY DEFINER validada por token, nao por estas 67 tabelas.
--
-- NADA E REMOVIDO: nenhuma policy e apagada, nenhuma tabela perde RLS, nenhum
-- GRANT muda, nenhuma coluna e tocada.
-- =============================================================================

BEGIN;

-- ---------------------------------------------------------------------------
-- A. Role das 90 policies `{public}` -> {authenticated, dp_mcp_role}
-- ---------------------------------------------------------------------------
DO $roles$
DECLARE
  r record;
  v_roles text := 'authenticated';
  n int := 0;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'dp_mcp_role') THEN
    v_roles := v_roles || ', dp_mcp_role';
  END IF;

  FOR r IN
    SELECT tablename, policyname
      FROM pg_policies
     WHERE schemaname = 'public'
       AND 'public'::name = ANY (roles::name[])
     ORDER BY tablename, policyname
  LOOP
    EXECUTE format('ALTER POLICY %I ON public.%I TO %s',
                   r.policyname, r.tablename, v_roles);
    n := n + 1;
  END LOOP;
  RAISE NOTICE 'escopo: % policies `{public}` -> {%}', n, v_roles;
END;
$roles$;

-- ---------------------------------------------------------------------------
-- B. Ramo global (`empresa_id IS NULL`) exige admin (ou o MCP)
--
-- O comando de cada policy (SELECT/ALL/INSERT) e o WITH CHECK sao preservados
-- pelo `ALTER POLICY`: aqui so entram QUAL e/ou WITH CHECK que existem. `NULL`
-- na coluna significa "essa policy nao tem esse predicado".
-- ---------------------------------------------------------------------------
DO $global$
DECLARE
  r record;
  v_mcp text;
  n int := 0;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'dp_mcp_role') THEN
    v_mcp := ' OR pg_has_role(''dp_mcp_role''::name, ''USAGE''::text)';
  ELSE
    v_mcp := '';
  END IF;

  FOR r IN
    SELECT * FROM (VALUES
      ('beneficio_arquivos', 'Arquivos acessíveis por empresa',
       '((empresa_id IS NULL AND (public.is_admin(auth.uid()){{MCP}})) OR public.pertence_a_empresa(empresa_id))',
       '((empresa_id IS NULL AND (public.is_admin(auth.uid()){{MCP}})) OR public.pertence_a_empresa(empresa_id))'),
      ('beneficio_regras_elegibilidade', 'Regras acessíveis por empresa',
       '((empresa_id IS NULL AND (public.is_admin(auth.uid()){{MCP}})) OR public.pertence_a_empresa(empresa_id))',
       '((empresa_id IS NULL AND (public.is_admin(auth.uid()){{MCP}})) OR public.pertence_a_empresa(empresa_id))'),
      ('cargo_faixas_salariais', 'Faixas acessíveis por empresa',
       '(EXISTS ( SELECT 1 FROM cargos cg WHERE ((cg.id = cargo_faixas_salariais.cargo_id) AND ((cg.empresa_id IS NULL AND (public.is_admin(auth.uid()){{MCP}})) OR public.pertence_a_empresa(cg.empresa_id)))))',
       '(EXISTS ( SELECT 1 FROM cargos cg WHERE ((cg.id = cargo_faixas_salariais.cargo_id) AND ((cg.empresa_id IS NULL AND (public.is_admin(auth.uid()){{MCP}})) OR public.pertence_a_empresa(cg.empresa_id)))))'),
      ('competencias_config', 'Competências acessíveis por empresa',
       '((empresa_id IS NULL AND (public.is_admin(auth.uid()){{MCP}})) OR public.pertence_a_empresa(empresa_id))',
       '((empresa_id IS NULL AND (public.is_admin(auth.uid()){{MCP}})) OR public.pertence_a_empresa(empresa_id))'),
      ('conformidade_ponto_logs', 'View logs by company',
       '((empresa_id IS NULL AND (public.is_admin(auth.uid()){{MCP}})) OR public.pertence_a_empresa(empresa_id))',
       NULL),
      ('documento_templates', 'Templates acessíveis por empresa',
       '((empresa_id IS NULL AND (public.is_admin(auth.uid()){{MCP}})) OR public.pertence_a_empresa(empresa_id))',
       '((empresa_id IS NULL AND (public.is_admin(auth.uid()){{MCP}})) OR public.pertence_a_empresa(empresa_id))'),
      ('documentos_assinatura', 'Assinaturas acessíveis por empresa',
       '((empresa_id IS NULL AND (public.is_admin(auth.uid()){{MCP}})) OR public.pertence_a_empresa(empresa_id))',
       '((empresa_id IS NULL AND (public.is_admin(auth.uid()){{MCP}})) OR public.pertence_a_empresa(empresa_id))'),
      ('epis', 'Empresas can manage their own epis',
       '((empresa_id IS NULL AND (public.is_admin(auth.uid()){{MCP}})) OR public.pertence_a_empresa(empresa_id))',
       '((empresa_id IS NULL AND (public.is_admin(auth.uid()){{MCP}})) OR public.pertence_a_empresa(empresa_id))'),
      ('ferias_audit_log', 'View ferias audit by company',
       '((empresa_id IS NULL AND (public.is_admin(auth.uid()){{MCP}})) OR public.pertence_a_empresa(empresa_id))',
       NULL),
      ('folha_auditoria', 'Usuários autenticados podem inserir auditoria',
       NULL,
       '(EXISTS ( SELECT 1 FROM folhas_pagamento f WHERE ((f.id = folha_auditoria.folha_id) AND ((f.empresa_id IS NULL AND (public.is_admin(auth.uid()){{MCP}})) OR public.pertence_a_empresa(f.empresa_id)))))'),
      ('folha_auditoria', 'Usuários autenticados podem visualizar auditoria',
       '(EXISTS ( SELECT 1 FROM folhas_pagamento f WHERE ((f.id = folha_auditoria.folha_id) AND ((f.empresa_id IS NULL AND (public.is_admin(auth.uid()){{MCP}})) OR public.pertence_a_empresa(f.empresa_id)))))',
       NULL),
      ('metas_okrs', 'Metas acessíveis por empresa',
       '((empresa_id IS NULL AND (public.is_admin(auth.uid()){{MCP}})) OR public.pertence_a_empresa(empresa_id))',
       '((empresa_id IS NULL AND (public.is_admin(auth.uid()){{MCP}})) OR public.pertence_a_empresa(empresa_id))'),
      ('pdi_plano_desenvolvimento', 'PDIs acessíveis por empresa',
       '((empresa_id IS NULL AND (public.is_admin(auth.uid()){{MCP}})) OR public.pertence_a_empresa(empresa_id))',
       '((empresa_id IS NULL AND (public.is_admin(auth.uid()){{MCP}})) OR public.pertence_a_empresa(empresa_id))'),
      ('recrutamento_anotacoes', 'Anotações acessíveis por empresa',
       '((empresa_id IS NULL AND (public.is_admin(auth.uid()){{MCP}})) OR public.pertence_a_empresa(empresa_id))',
       '((empresa_id IS NULL AND (public.is_admin(auth.uid()){{MCP}})) OR public.pertence_a_empresa(empresa_id))'),
      ('recrutamento_entrevistas', 'Entrevistas acessíveis por empresa',
       '((empresa_id IS NULL AND (public.is_admin(auth.uid()){{MCP}})) OR public.pertence_a_empresa(empresa_id))',
       '((empresa_id IS NULL AND (public.is_admin(auth.uid()){{MCP}})) OR public.pertence_a_empresa(empresa_id))'),
      ('recrutamento_testes', 'Testes acessíveis por empresa',
       '((empresa_id IS NULL AND (public.is_admin(auth.uid()){{MCP}})) OR public.pertence_a_empresa(empresa_id))',
       '((empresa_id IS NULL AND (public.is_admin(auth.uid()){{MCP}})) OR public.pertence_a_empresa(empresa_id))'),
      ('trilhas_aprendizado', 'Trilhas acessíveis por empresa',
       '((empresa_id IS NULL AND (public.is_admin(auth.uid()){{MCP}})) OR public.pertence_a_empresa(empresa_id))',
       '((empresa_id IS NULL AND (public.is_admin(auth.uid()){{MCP}})) OR public.pertence_a_empresa(empresa_id))')
    ) AS t(tab, pol, qual, chk)
  LOOP
    IF r.qual IS NULL AND r.chk IS NULL THEN
      RAISE EXCEPTION 'FALHOU: policy % de % sem QUAL e sem WITH CHECK', r.pol, r.tab;
    END IF;

    IF r.qual IS NOT NULL AND r.chk IS NOT NULL THEN
      EXECUTE format('ALTER POLICY %I ON public.%I USING (%s) WITH CHECK (%s)',
                     r.pol, r.tab, replace(r.qual, '{{MCP}}', v_mcp), replace(r.chk, '{{MCP}}', v_mcp));
    ELSIF r.qual IS NOT NULL THEN
      EXECUTE format('ALTER POLICY %I ON public.%I USING (%s)',
                     r.pol, r.tab, replace(r.qual, '{{MCP}}', v_mcp));
    ELSE
      EXECUTE format('ALTER POLICY %I ON public.%I WITH CHECK (%s)',
                     r.pol, r.tab, replace(r.chk, '{{MCP}}', v_mcp));
    END IF;
    n := n + 1;
  END LOOP;
  RAISE NOTICE 'escopo: % policies com ramo global endurecidas (admin ou MCP)', n;
END;
$global$;

COMMIT;