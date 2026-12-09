-- ============================================================================
-- Remove 33 policies legadas que o banco reconstruido tem e a producao NAO tem
-- ----------------------------------------------------------------------------
-- POR QUE ESTE ARQUIVO EXISTE
-- O replay completo do repositorio (1252 migrations, 1248 ok, medido em
-- 09/12/2026) produz um banco com 33 policies PERMISSIVE que a producao nao
-- possui — conferido uma a uma por pg_policies nos dois lados. Policies
-- PERMISSIVE se combinam por OU: enquanto a legada vive, a canonica ao lado
-- nao protege nada (mesmo incidente que motivou scripts/audit-rls-tenant-open.mjs).
-- O pior caso medido esta em holerites: holerites_{select,insert,update,delete}
-- com USING/WITH CHECK `(auth.uid() IS NOT NULL)` e role `public` deixam o
-- contracheque de QUALQUER empresa legivel e gravavel por QUALQUER autenticado.
--
-- EFEITO POR AMBIENTE
-- - Producao: NO-OP medido. Nenhuma das 33 existe lá e cada tabela afetada já
--   tem o substituto canonico (listado tabela por tabela abaixo).
-- - Banco reconstruido / preview: remove os 33 buracos reais.
--
-- NAO PERDER FUNCIONALIDADE
-- Medido no clone de shadow_v2 em 09/12/2026: nenhuma das 17 tabelas afetadas
-- fica sem policy. O conjunto de tabelas com RLS ligado e zero policies e o
-- MESMO antes e depois (26 tabelas, nenhuma delas afetada aqui). Contagens por
-- tabela afetada, antes -> depois: admissoes 7->6, asos 4->3, audit_log 8->7,
-- auditoria_logs 6->3, candidatos 2->1, cargos 5->4, colaboradores 10->7,
-- dependentes 6->4, empresas 6->4, esocial_eventos 4->3, esocial_lotes 5->2,
-- ferias 8->7, holerites 8->3, jornadas 4->3, pensoes 7->2, treinamentos 3->2,
-- turnos 4->3. ATENCAO: `candidatos` fica com UMA policy, nao duas — o piso
-- real medido e 1, nao 2. Por isso a pos-condicao no fim deste arquivo testa
-- ZERO policies (perda de funcionalidade de fato) e nao um piso de 2, que
-- reprovaria `candidatos` sem haver perda nenhuma: a unica que sobra la,
-- "Users can manage candidatos of their empresa"[ALL], e exatamente o
-- substituto canonico que a producao tem.
-- A pos-condicao reprova se sobrar qualquer uma das 33 OU se alguma tabela
-- afetada (que exista) ficar com ZERO policies.
--
-- INVENTARIO — tabela | policy legada dropada [cmd] | predicado atual (copiado
-- de pg_policies em shadow_v2) | substituto que a producao ja tem | migration
-- que criou a legada
--
-- admissoes | admissoes_tenant_all [ALL]
--   USING/CHECK (empresa_id = get_auth_empresa_id())
--   prod: "Admissoes scoped by empresa"[ALL], admissoes_tenant_select,
--         tenant_admissoes_{select,insert,update,delete}
--   origem: 20260811000000_p0_001_rls_batch3_estrutura_treinamentos.sql
--
-- asos | asos_all [ALL] (role public)
--   USING/CHECK (auth.uid() IS NOT NULL)
--   prod: asos_rh_manage[ALL]
--   origem: 20251228131668_create_asos.sql (duplicada em
--           2025122813140122_create_asos.sql)
--
-- audit_log | audit_log_all [ALL] (role public)
--   USING/CHECK true
--   prod: "Admins podem ver todo audit_log", audit_log_rh_read_empresa,
--         audit_log_self_insert, audit_log_self_read
--   origem: 20260820000000_p0_fix_auditoria_rpc.sql
--
-- auditoria_logs | auditoria_logs_select [SELECT] (role public)
--                | auditoria_logs_update [UPDATE] (role public)
--   USING (auth.role() = 'authenticated'::text)
--   origem: 20251228192554864_auditoria_logs.sql
--                | auditoria_logs_empresa_isolation [ALL]
--   USING/CHECK (empresa_id = get_auth_empresa_id())
--   origem: 20260724000600_fix_audit_logs_rls_empresa_isolation.sql
--   prod: "Admins can view audit logs", "Multi-tenant access for
--         auditoria_logs"[ALL], "Usuarios autenticados podem ver
--         auditoria_logs", auditoria_logs_insert
--
-- candidatos | empresa_isolation_candidatos [ALL]
--   USING/CHECK (empresa_id = get_auth_empresa_id())
--   prod: "Users can manage candidatos of their empresa"[ALL]
--   origem: 20260724000700_fix_rls_recrutamento_onboarding.sql (nome montado em
--           EXECUTE format como 'empresa_isolation_' || t_name, por isso o
--           literal nao aparece em grep)
--
-- cargos | cargos_tenant_all [ALL]
--   USING/CHECK (empresa_id = get_auth_empresa_id())
--   prod: tenant_cargos[ALL]
--   origem: 20260811000000_p0_001_rls_batch3_estrutura_treinamentos.sql
--
-- colaboradores | colaboradores_tenant_delete [DELETE]
--   USING ((empresa_id = get_auth_empresa_id()) AND is_admin(auth.uid()))
--               | colaboradores_tenant_insert [INSERT]
--   CHECK ((empresa_id = get_auth_empresa_id()) AND (is_admin(auth.uid()) OR
--          has_role(auth.uid(), 'rh'::app_role)))
--               | colaboradores_tenant_update [UPDATE]
--   USING/CHECK (empresa_id = get_auth_empresa_id())
--   prod: colaboradores_rh_manage[ALL], colaboradores_self_read,
--         colaboradores_time_read
--   origem: 20260719100000_rls_tenant_scope_critical_tables.sql, recriadas em
--           20260809000000_p0_001_rls_batch1_core_rh.sql
--
-- dependentes | dependentes_tenant_select [SELECT]
--             | dependentes_tenant_write [ALL]
--   USING/CHECK (empresa_id = get_auth_empresa_id())
--   prod: dependentes_rh_manage[ALL], dependentes_tenant_read
--   origem: 20260813000000_p0_001_rls_batch5_final.sql
--
-- empresas | empresa_delete [DELETE] (role public)
--   USING ((auth.jwt() ->> 'role'::text) = 'super_admin'::text)
--          | empresa_insert [INSERT] (role public)
--   CHECK ((auth.jwt() ->> 'role'::text) = 'super_admin'::text)
--   autorizacao lida do payload do token, nao do servidor
--   prod: "Admins podem gerenciar empresas"[ALL], "Usuarios podem ver suas
--         empresas"[SELECT]
--   origem: 006_rls_policies.sql
--
-- esocial_eventos | esocial_eventos_tenant_all [ALL]
--   USING/CHECK (empresa_id = get_auth_empresa_id())
--   prod: esocial_eventos_tenant_select, tenant_esocial_eventos[ALL]
--   origem: 20260812000000_p0_001_rls_batch4_beneficios_workflows_esocial.sql
--
-- esocial_lotes | esocial_lotes_select [SELECT] USING (auth.role() = 'authenticated'::text)
--               | esocial_lotes_update [UPDATE] USING (auth.role() = 'authenticated'::text)
--               | esocial_lotes_insert [INSERT] CHECK (auth.role() = 'authenticated'::text)
--   todas role public
--   prod: tenant_esocial_lotes[ALL]
--   origem: 20251228192550856_esocial_lotes.sql
--
-- ferias | ferias_tenant_all [ALL]
--   USING/CHECK (empresa_id = get_auth_empresa_id())
--   prod: ferias_gestor_read, ferias_gestor_update, ferias_rh_manage[ALL]
--   origem: 20260728215236_1d4fc6b8-d299-4e89-9c17-1947254e65fd.sql, recriada em
--           20260809000000_p0_001_rls_batch1_core_rh.sql
--
-- holerites | holerites_select [SELECT] USING (auth.uid() IS NOT NULL)
--           | holerites_update [UPDATE] USING (auth.uid() IS NOT NULL)
--           | holerites_delete [DELETE] USING (auth.uid() IS NOT NULL)
--           | holerites_insert [INSERT] CHECK (auth.uid() IS NOT NULL)
--   todas role public — este e o vazamento de contracheque entre empresas
--   origem: 20251228131627_create_holerites.sql (duplicada em
--           2025122813134212_create_holerites.sql)
--           | holerites_tenant_all [ALL]
--   USING/CHECK (empresa_id = get_auth_empresa_id())
--   origem: 20260809000000_p0_001_rls_batch1_core_rh.sql
--   prod: holerites_rh_manage[ALL], holerites_self_read
--
-- jornadas | jornadas_insert [INSERT] (role public)
--   CHECK (auth.uid() IS NOT NULL)
--   prod: tenant_jornadas[ALL]
--   origem: 20251228131617_create_jornadas.sql (duplicada em
--           2025122813133602_create_jornadas.sql)
--
-- pensoes | pensoes_select [SELECT] USING (auth.uid() IS NOT NULL)
--         | pensoes_update [UPDATE] USING (auth.uid() IS NOT NULL)
--         | pensoes_delete [DELETE] USING (auth.uid() IS NOT NULL)
--         | pensoes_insert [INSERT] CHECK (auth.uid() IS NOT NULL)
--   todas role public
--   origem: 20251228131625_create_pensoes.sql (duplicada em
--           2025122813134010_create_pensoes.sql)
--         | pensoes_tenant_all [ALL]
--   USING/CHECK (empresa_id = get_auth_empresa_id())
--   origem: 20260813000000_p0_001_rls_batch5_final.sql
--   prod: pensoes_rh_{insert,update,delete}, pensoes_tenant_select
--
-- treinamentos | treinamentos_all [ALL] (role public)
--   USING/CHECK (auth.uid() IS NOT NULL)
--   prod: tenant_treinamentos[ALL]
--   origem: 20251228131671_create_treinamentos.sql (duplicada em
--           2025122813140325_create_treinamentos.sql)
--
-- turnos | turnos_insert [INSERT] (role public)
--   CHECK (auth.uid() IS NOT NULL)
--   prod: empresa_turnos[ALL]
--   origem: 20251228131619_create_turnos.sql (duplicada em
--           2025122813133704_create_turnos.sql)
--
-- CASO folhas — FORA DA LISTA, E SEM REESCRITA
-- `folhas` nao existe em producao e tem exatamente DUAS policies, ambas
-- derivando o tenant de claim do JWT (get_auth_empresa_id() le
-- app_metadata.empresa_id). Dropar as duas deixaria a tabela com ZERO policies
-- e RLS ligado (relrowsecurity = t, medido), ou seja: perda de funcionalidade.
-- Por isso elas ficaram FORA da lista de 33 -- e esta migration NAO as altera
-- de nenhuma outra forma. Uma versao anterior deste arquivo as reescrevia para
-- trocar a origem do tenant por `pertence_a_empresa`; a revisao adversarial
-- executou o contraexemplo e provou perda de acesso. O motivo completo esta
-- registrado no lugar onde o bloco de reescrita ficava, mais abaixo.
-- ============================================================================

BEGIN;

DROP POLICY IF EXISTS "admissoes_tenant_all" ON public.admissoes;
DROP POLICY IF EXISTS "asos_all" ON public.asos;
DROP POLICY IF EXISTS "audit_log_all" ON public.audit_log;
DROP POLICY IF EXISTS "auditoria_logs_select" ON public.auditoria_logs;
DROP POLICY IF EXISTS "auditoria_logs_update" ON public.auditoria_logs;
DROP POLICY IF EXISTS "auditoria_logs_empresa_isolation" ON public.auditoria_logs;
DROP POLICY IF EXISTS "empresa_isolation_candidatos" ON public.candidatos;
DROP POLICY IF EXISTS "cargos_tenant_all" ON public.cargos;
DROP POLICY IF EXISTS "colaboradores_tenant_delete" ON public.colaboradores;
DROP POLICY IF EXISTS "colaboradores_tenant_insert" ON public.colaboradores;
DROP POLICY IF EXISTS "colaboradores_tenant_update" ON public.colaboradores;
DROP POLICY IF EXISTS "dependentes_tenant_select" ON public.dependentes;
DROP POLICY IF EXISTS "dependentes_tenant_write" ON public.dependentes;
DROP POLICY IF EXISTS "empresa_delete" ON public.empresas;
DROP POLICY IF EXISTS "empresa_insert" ON public.empresas;
DROP POLICY IF EXISTS "esocial_eventos_tenant_all" ON public.esocial_eventos;
DROP POLICY IF EXISTS "esocial_lotes_insert" ON public.esocial_lotes;
DROP POLICY IF EXISTS "esocial_lotes_select" ON public.esocial_lotes;
DROP POLICY IF EXISTS "esocial_lotes_update" ON public.esocial_lotes;
DROP POLICY IF EXISTS "ferias_tenant_all" ON public.ferias;
DROP POLICY IF EXISTS "holerites_delete" ON public.holerites;
DROP POLICY IF EXISTS "holerites_insert" ON public.holerites;
DROP POLICY IF EXISTS "holerites_select" ON public.holerites;
DROP POLICY IF EXISTS "holerites_update" ON public.holerites;
DROP POLICY IF EXISTS "holerites_tenant_all" ON public.holerites;
DROP POLICY IF EXISTS "jornadas_insert" ON public.jornadas;
DROP POLICY IF EXISTS "pensoes_delete" ON public.pensoes;
DROP POLICY IF EXISTS "pensoes_insert" ON public.pensoes;
DROP POLICY IF EXISTS "pensoes_select" ON public.pensoes;
DROP POLICY IF EXISTS "pensoes_update" ON public.pensoes;
DROP POLICY IF EXISTS "pensoes_tenant_all" ON public.pensoes;
DROP POLICY IF EXISTS "treinamentos_all" ON public.treinamentos;
DROP POLICY IF EXISTS "turnos_insert" ON public.turnos;

-- ---------------------------------------------------------------------------
-- SEGUNDA LEVA (19): resíduo medido DEPOIS da primeira leva de 33.
-- Origem: rodei os 5 gates de RLS num clone com a primeira leva aplicada.
-- `audit:rls-tenant` fechou em 0; sobraram 6 achados de `audit:rls-pii` por
-- role `public` e 9 por predicado que mistura claim do JWT. Conferi as 19 uma
-- por uma em pg_policies do projeto canonico (frjbfeamybqsejlvmqbl) em
-- 09/12/2026: NENHUMA das 19 existe em producao, e cada tabela afetada tem
-- substituta `authenticated` cobrindo o mesmo comando. Dropa-las faz o banco
-- reconstruido CONVERGIR para producao -- nao e aperto inventado: producao e a
-- verdade de hoje. Simulado em clone, em transacao revertida: `empresas`
-- termina com EXATAMENTE as 2 policies de producao, e nenhuma das 6 tabelas
-- fica sem caminho de leitura ou de escrita (menor caso: cargos 2, empresas 2).
--
-- As 6 ultimas sao as COPIAS que a 20261206240000 cria: ela renomeia as 6
-- legadas de role `public` para `<nome> (authenticated)` em vez de dropar, e
-- como 20261206 < 20261210 ela roda ANTES desta no lote (a ordem de aplicacao
-- do canonical-migrations.yml e lexicografica por nome de arquivo). Medido em
-- clone com as duas na ordem: as copias `(authenticated)` SOBREVIVEM ao DROP
-- dos nomes originais, porque o nome e outro -- `empresas` ficava com 6
-- policies contra 2 em producao. Por isso as 6 copias entram por nome proprio
-- aqui, e nao se mexe na 20261206240000, que e fail-closed por igualdade de
-- conjunto e cujo proposito (tirar `public` de tabela de PII) segue intacto.
--
-- tabela | policy [cmd] -> substituta medida em producao
-- cargos | cargos_all [ALL] -> tenant_cargos [ALL/authenticated] cobre SELECT e escrita
-- cargos | cargos_select [SELECT] -> tenant_cargos [ALL/authenticated]
-- colaboradores | colab_delete [DELETE] -> colaboradores_rh_manage [ALL/authenticated]
-- colaboradores | colab_insert [INSERT] -> colaboradores_rh_manage [ALL/authenticated]
-- colaboradores | colab_update [UPDATE] -> colaboradores_rh_manage [ALL/authenticated]
-- desligamentos | desligamentos_delete_by_empresa [DELETE] -> desligamentos_rh_manage [ALL/authenticated]
-- desligamentos | desligamentos_insert_by_empresa [INSERT] -> desligamentos_rh_manage [ALL/authenticated]
-- desligamentos | desligamentos_select_by_empresa [SELECT] -> desligamentos_rh_manage [ALL/authenticated]
-- desligamentos | desligamentos_update_by_empresa [UPDATE] -> desligamentos_rh_manage [ALL/authenticated]
-- empresas | empresa_select [SELECT] -> "Usuarios podem ver suas empresas" [SELECT]
-- empresas | empresa_update [UPDATE] -> "Admins podem gerenciar empresas" [ALL]
-- ferias | ferias_all [ALL] -> ferias_rh_manage [ALL] + ferias_gestor_read/update
-- ferias | ferias_select [SELECT] -> ferias_gestor_read [SELECT] + ferias_rh_manage [ALL]
-- auditoria_logs | auditoria_logs_select (authenticated) [SELECT] -> "Usuarios autenticados podem ver auditoria_logs" [SELECT]
-- auditoria_logs | auditoria_logs_update (authenticated) [UPDATE] -> "Multi-tenant access for auditoria_logs" [ALL]
-- empresas | empresa_select (authenticated) [SELECT] -> "Usuarios podem ver suas empresas" [SELECT]
-- empresas | empresa_insert (authenticated) [INSERT] -> "Admins podem gerenciar empresas" [ALL]
-- empresas | empresa_update (authenticated) [UPDATE] -> "Admins podem gerenciar empresas" [ALL]
-- empresas | empresa_delete (authenticated) [DELETE] -> "Admins podem gerenciar empresas" [ALL]
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "cargos_all" ON public.cargos;
DROP POLICY IF EXISTS "cargos_select" ON public.cargos;
DROP POLICY IF EXISTS "colab_delete" ON public.colaboradores;
DROP POLICY IF EXISTS "colab_insert" ON public.colaboradores;
DROP POLICY IF EXISTS "colab_update" ON public.colaboradores;
DROP POLICY IF EXISTS "desligamentos_delete_by_empresa" ON public.desligamentos;
DROP POLICY IF EXISTS "desligamentos_insert_by_empresa" ON public.desligamentos;
DROP POLICY IF EXISTS "desligamentos_select_by_empresa" ON public.desligamentos;
DROP POLICY IF EXISTS "desligamentos_update_by_empresa" ON public.desligamentos;
DROP POLICY IF EXISTS "empresa_select" ON public.empresas;
DROP POLICY IF EXISTS "empresa_update" ON public.empresas;
DROP POLICY IF EXISTS "ferias_all" ON public.ferias;
DROP POLICY IF EXISTS "ferias_select" ON public.ferias;
DROP POLICY IF EXISTS "auditoria_logs_select (authenticated)" ON public.auditoria_logs;
DROP POLICY IF EXISTS "auditoria_logs_update (authenticated)" ON public.auditoria_logs;
DROP POLICY IF EXISTS "empresa_select (authenticated)" ON public.empresas;
DROP POLICY IF EXISTS "empresa_insert (authenticated)" ON public.empresas;
DROP POLICY IF EXISTS "empresa_update (authenticated)" ON public.empresas;
DROP POLICY IF EXISTS "empresa_delete (authenticated)" ON public.empresas;

-- ---------------------------------------------------------------------------
-- TERCEIRA LEVA (13): resíduo de `audit:rls-roles` medido DEPOIS das 52.
-- Todas sao policies `FOR ALL TO authenticated` que isolam o TENANT mas nao
-- separam PAPEL: qualquer autenticado do tenant grava folha, holerite,
-- emprestimo consignado, exame, anotacao de colaborador e solicitacao LGPD do
-- tenant inteiro. E o mesmo defeito de classe que a 20261114000600 fechou nas
-- 8 tabelas dela; aqui sao as 11 tabelas restantes.
--
-- Conferi as 13 uma por uma em pg_policies do projeto canonico
-- (frjbfeamybqsejlvmqbl) em 09/12/2026: NENHUMA existe em producao, e cada
-- tabela tem lá a substituta por papel (`*_rh_manage [ALL]`, as vezes com
-- `*_self_read [SELECT]` ou `*_gestor_read [SELECT]` ao lado). Ou seja:
-- producao JA fez essa separacao de papeis, e o replay deste repo e que estava
-- atrasado. Dropar faz convergir, e a pos-condicao (b) aborta se alguma tabela
-- ficar sem policy.
--
-- tabela | policy [cmd] -> substituta medida em producao
-- adiantamentos_salariais | adiantamentos_salariais_tenant [ALL] -> adiantamentos_salariais_rh_manage [ALL]
-- afastamentos | afastamentos_tenant_all [ALL] -> afastamentos_manage [ALL]
-- anotacoes_colaborador | anotacoes_colaborador_tenant [ALL] -> anotacoes_colaborador_manage [ALL]
-- beneficiarios_plano | beneficiarios_plano_tenant [ALL] -> beneficiarios_plano_rh_manage [ALL]
-- documentos_colaborador | Tenant isolation documentos_colaborador [ALL] -> documentos_colaborador_rh_manage [ALL] + _self_read [SELECT]
-- emprestimos_consignados | emprestimos_consignados_tenant [ALL] -> emprestimos_consignados_rh_manage [ALL]
-- emprestimos_consignados | emprestimos_consignados_tenant_all [ALL] -> emprestimos_consignados_rh_manage [ALL]
-- exames | exames_tenant [ALL] -> exames_rh_manage [ALL]
-- folhas_pagamento | folhas_pagamento_tenant_all [ALL] -> folhas_rh_manage [ALL] + folhas_gestor_read [SELECT]
-- holerites | holerites_tenant [ALL] -> holerites_rh_manage [ALL] + holerites_self_read [SELECT]
-- lancamentos_folha | lancamentos_folha_tenant [ALL] -> lancamentos_folha_rh_manage [ALL]
-- lancamentos_folha | lancamentos_folha_tenant_all [ALL] -> lancamentos_folha_rh_manage [ALL]
-- lgpd_solicitacoes | lgpd_solicitacoes_tenant [ALL] -> lgpd_solicitacoes_rh_manage [ALL]
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "adiantamentos_salariais_tenant" ON public.adiantamentos_salariais;
DROP POLICY IF EXISTS "afastamentos_tenant_all" ON public.afastamentos;
DROP POLICY IF EXISTS "anotacoes_colaborador_tenant" ON public.anotacoes_colaborador;
DROP POLICY IF EXISTS "beneficiarios_plano_tenant" ON public.beneficiarios_plano;
DROP POLICY IF EXISTS "Tenant isolation documentos_colaborador" ON public.documentos_colaborador;
DROP POLICY IF EXISTS "emprestimos_consignados_tenant" ON public.emprestimos_consignados;
DROP POLICY IF EXISTS "emprestimos_consignados_tenant_all" ON public.emprestimos_consignados;
DROP POLICY IF EXISTS "exames_tenant" ON public.exames;
DROP POLICY IF EXISTS "folhas_pagamento_tenant_all" ON public.folhas_pagamento;
DROP POLICY IF EXISTS "holerites_tenant" ON public.holerites;
DROP POLICY IF EXISTS "lancamentos_folha_tenant" ON public.lancamentos_folha;
DROP POLICY IF EXISTS "lancamentos_folha_tenant_all" ON public.lancamentos_folha;
DROP POLICY IF EXISTS "lgpd_solicitacoes_tenant" ON public.lgpd_solicitacoes;

-- ----------------------------------------------------------------------------
-- folhas: DECISAO MEDIDA -- as 2 policies ficam EXATAMENTE COMO ESTAO.
--
-- A versao anterior deste arquivo as reescrevia, trocando
-- `c.empresa_id = get_auth_empresa_id()` (tenant pela claim
-- `app_metadata.empresa_id`) por `pertence_a_empresa(c.empresa_id)` (tenant
-- pela tabela `user_empresas`). A revisao adversarial EXECUTOU o
-- contraexemplo num clone, em transacao revertida: usuario admin com
-- `app_metadata.empresa_id = <empresa A>` e SEM linha em `user_empresas` via
-- 1 folha antes da reescrita e 0 depois -- `pertence_a_empresa(A) = false`.
-- Era perda de acesso, nao endurecimento.
--
-- Por que simplesmente nao reescrever e a decisao certa, e nao um debito:
--   1. `folhas` NAO EXISTE em producao (medido em information_schema.tables
--      do projeto canonico), logo a reescrita nunca teve efeito la: o ganho
--      era so no banco reconstruido, e o custo era a perda de acesso acima.
--   2. As 2 policies ja CORRELACIONAM: `get_auth_empresa_id()` le
--      `app_metadata.empresa_id`, gravavel apenas por `service_role` e
--      portanto nao forjavel pelo titular do token. O gate
--      scripts/audit-rls-tenant-open.mjs as aceita, e medido num clone com
--      esta migration aplicada o gate fecha em 0 achados com as 2 intactas.
--   3. Migrar a FONTE do tenant de claim para tabela e mudanca semantica de
--      autorizacao: precisa de backfill de `user_empresas` a partir de
--      `auth.users.raw_app_meta_data` e de janela acordada com o dono do
--      sistema (AGENTS.md 7.8). Nao cabe de carona numa migration cujo
--      proposito e dropar 33 policies sem escopo.
--
-- O sidecar continua exigindo, fail-closed, que as 2 policies de `folhas`
-- estejam de pe quando a tabela existir -- o que pega qualquer DROP acidental
-- --, mas nao exige mais predicado nenhum.

-- ----------------------------------------------------------------------------
-- Pos-condicao (fail-closed, dentro da mesma transacao)
--   (a) nenhuma das 33 legadas pode sobrar;
--   (b) nenhuma tabela afetada que EXISTA pode ficar com zero policies.
-- Tabela ausente nao entra em (b): sem tabela nao ha linha para proteger, e em
-- producao `folhas` e as legacy_003 nao existem. Idempotente: na segunda
-- execucao os DROPs sao no-op e as duas contagens continuam zero.
-- ----------------------------------------------------------------------------
DO $pos$
DECLARE
  v_total     int;
  v_sobrantes text;
  v_vazias    text;
BEGIN
  WITH legadas(tabela, policy) AS (VALUES
    ('admissoes', 'admissoes_tenant_all'),
    ('asos', 'asos_all'),
    ('audit_log', 'audit_log_all'),
    ('auditoria_logs', 'auditoria_logs_select'),
    ('auditoria_logs', 'auditoria_logs_update'),
    ('auditoria_logs', 'auditoria_logs_empresa_isolation'),
    ('candidatos', 'empresa_isolation_candidatos'),
    ('cargos', 'cargos_tenant_all'),
    ('colaboradores', 'colaboradores_tenant_delete'),
    ('colaboradores', 'colaboradores_tenant_insert'),
    ('colaboradores', 'colaboradores_tenant_update'),
    ('dependentes', 'dependentes_tenant_select'),
    ('dependentes', 'dependentes_tenant_write'),
    ('empresas', 'empresa_delete'),
    ('empresas', 'empresa_insert'),
    ('esocial_eventos', 'esocial_eventos_tenant_all'),
    ('esocial_lotes', 'esocial_lotes_insert'),
    ('esocial_lotes', 'esocial_lotes_select'),
    ('esocial_lotes', 'esocial_lotes_update'),
    ('ferias', 'ferias_tenant_all'),
    ('holerites', 'holerites_delete'),
    ('holerites', 'holerites_insert'),
    ('holerites', 'holerites_select'),
    ('holerites', 'holerites_update'),
    ('holerites', 'holerites_tenant_all'),
    ('jornadas', 'jornadas_insert'),
    ('pensoes', 'pensoes_delete'),
    ('pensoes', 'pensoes_insert'),
    ('pensoes', 'pensoes_select'),
    ('pensoes', 'pensoes_update'),
    ('pensoes', 'pensoes_tenant_all'),
    ('treinamentos', 'treinamentos_all'),
    ('turnos', 'turnos_insert'),
    ('cargos', 'cargos_all'),
    ('cargos', 'cargos_select'),
    ('colaboradores', 'colab_delete'),
    ('colaboradores', 'colab_insert'),
    ('colaboradores', 'colab_update'),
    ('desligamentos', 'desligamentos_delete_by_empresa'),
    ('desligamentos', 'desligamentos_insert_by_empresa'),
    ('desligamentos', 'desligamentos_select_by_empresa'),
    ('desligamentos', 'desligamentos_update_by_empresa'),
    ('empresas', 'empresa_select'),
    ('empresas', 'empresa_update'),
    ('ferias', 'ferias_all'),
    ('ferias', 'ferias_select'),
    ('auditoria_logs', 'auditoria_logs_select (authenticated)'),
    ('auditoria_logs', 'auditoria_logs_update (authenticated)'),
    ('empresas', 'empresa_select (authenticated)'),
    ('empresas', 'empresa_insert (authenticated)'),
    ('empresas', 'empresa_update (authenticated)'),
    ('empresas', 'empresa_delete (authenticated)'),
    ('adiantamentos_salariais', 'adiantamentos_salariais_tenant'),
    ('afastamentos', 'afastamentos_tenant_all'),
    ('anotacoes_colaborador', 'anotacoes_colaborador_tenant'),
    ('beneficiarios_plano', 'beneficiarios_plano_tenant'),
    ('documentos_colaborador', 'Tenant isolation documentos_colaborador'),
    ('emprestimos_consignados', 'emprestimos_consignados_tenant'),
    ('emprestimos_consignados', 'emprestimos_consignados_tenant_all'),
    ('exames', 'exames_tenant'),
    ('folhas_pagamento', 'folhas_pagamento_tenant_all'),
    ('holerites', 'holerites_tenant'),
    ('lancamentos_folha', 'lancamentos_folha_tenant'),
    ('lancamentos_folha', 'lancamentos_folha_tenant_all'),
    ('lgpd_solicitacoes', 'lgpd_solicitacoes_tenant')
  ), sobra AS (
    SELECT l.tabela || '.' || l.policy AS nome
    FROM legadas l
    JOIN pg_policies p
      ON p.schemaname = 'public' AND p.tablename = l.tabela AND p.policyname = l.policy
  ), vazia AS (
    SELECT DISTINCT l.tabela AS nome
    FROM legadas l
    WHERE to_regclass('public.' || quote_ident(l.tabela)) IS NOT NULL
      AND NOT EXISTS (
        SELECT 1 FROM pg_policies p
        WHERE p.schemaname = 'public' AND p.tablename = l.tabela
      )
  )
  SELECT (SELECT count(*) FROM legadas),
         (SELECT string_agg(nome, ', ' ORDER BY nome) FROM sobra),
         (SELECT string_agg(nome, ', ' ORDER BY nome) FROM vazia)
    INTO v_total, v_sobrantes, v_vazias;

  -- guarda contra edicao da propria lista: tem de ser 65 (33 da primeira leva +
  -- 19 da segunda + 13 da terceira), nada a mais nem a menos.
  IF v_total <> 65 THEN
    RAISE EXCEPTION 'lista de legadas tem % linhas, esperado 65', v_total;
  END IF;

  IF v_sobrantes IS NOT NULL THEN
    RAISE EXCEPTION 'policies legadas sobreviveram ao DROP (nome divergente?): %', v_sobrantes;
  END IF;

  IF v_vazias IS NOT NULL THEN
    RAISE EXCEPTION 'tabela afetada ficou com ZERO policies e RLS ligado: %', v_vazias;
  END IF;
END
$pos$;

COMMIT;
