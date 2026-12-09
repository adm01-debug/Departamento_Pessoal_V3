-- Sidecar de 20261210010000_rls_dropa_policies_legadas_sem_escopo.sql.
-- Contrato medido do CI: roda com -X -v ON_ERROR_STOP=1 -At -f e SEM -q, e
-- reprova se QUALQUER linha nao-vazia do stdout for diferente de 'ok' ou se a
-- saida for vazia. Por isso nao ha bloco DO (o rotulo "DO" iria para o stdout),
-- nem \o, nem linha em branco: um unico SELECT sem FROM, que devolve sempre
-- exatamente uma linha, e coalesce em vez de string_agg puro (string_agg sem
-- linhas devolve NULL e imprimiria linha vazia).
-- Verifica tres invariantes:
--   (a) nenhuma das 65 policies legadas existe (33 + 19 + 13, as duas ultimas
--       levas medidas rodando os 5 gates num clone e conferindo cada nome em
--       producao);
--   (b) nenhuma tabela afetada que exista ficou com zero policies;
--   (c) se `folhas` existir (nao existe em producao), as suas 2 policies estao
--       DE PE (contagem = 2) -- esta migration nao as altera; ver cabecalho
--       de pe e nenhuma delas deriva o tenant de claim do JWT.
-- Em producao hoje as 65 nao existem, as tabelas afetadas tem o substituto
-- canonico `authenticated` e
-- `folhas` nao existe: a saida esperada e exatamente 'ok'.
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
), folhas_quebrada AS (
  -- so avalia se a tabela existir; em producao este CTE e vazio.
  SELECT nome FROM (
    SELECT 'policies esperadas=' || (
      SELECT count(*) FROM pg_policies
      WHERE schemaname = 'public' AND tablename = 'folhas'
        AND policyname IN ('empresa_isolation_folhas_legado', 'folhas_tenant_all')
    )::text AS nome
    WHERE to_regclass('public.folhas') IS NOT NULL
      AND (
        SELECT count(*) FROM pg_policies
        WHERE schemaname = 'public' AND tablename = 'folhas'
          AND policyname IN ('empresa_isolation_folhas_legado', 'folhas_tenant_all')
      ) <> 2
    -- NAO ha mais assercao de predicado aqui: esta migration deixa as 2
    -- policies de `folhas` como estao (ver a decisao medida no cabecalho da
    -- migration). O que o sidecar cobra e so que as 2 continuem de pe quando a
    -- tabela existir -- ou seja, que nenhum DROP as tenha levado.
  ) f
)
SELECT CASE
  WHEN (SELECT count(*) FROM legadas) = 65
   AND (SELECT count(*) FROM sobra) = 0
   AND (SELECT count(*) FROM vazia) = 0
   AND (SELECT count(*) FROM folhas_quebrada) = 0
  THEN 'ok'
  ELSE format(
    'FALHOU: lista=%s/65; legadas vivas=%s [%s]; tabelas afetadas sem policy=%s [%s]; folhas=%s [%s]',
    (SELECT count(*) FROM legadas),
    (SELECT count(*) FROM sobra),
    coalesce((SELECT string_agg(nome, ', ' ORDER BY nome) FROM sobra), '-'),
    (SELECT count(*) FROM vazia),
    coalesce((SELECT string_agg(nome, ', ' ORDER BY nome) FROM vazia), '-'),
    (SELECT count(*) FROM folhas_quebrada),
    coalesce((SELECT string_agg(nome, ', ' ORDER BY nome) FROM folhas_quebrada), '-'))
END AS resultado;
