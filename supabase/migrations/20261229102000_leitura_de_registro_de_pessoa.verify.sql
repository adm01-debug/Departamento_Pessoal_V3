-- Sidecar de verificacao da 20261229102000_leitura_de_registro_de_pessoa.sql
-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.
SELECT CASE WHEN count(p.policyname) = count(*) THEN 'ok' ELSE 'FALHOU: falta regra em ' || string_agg(e.tabela, ', ') FILTER (WHERE p.policyname IS NULL) END
  FROM (VALUES
    ('epis_fichas', 'gestao_ou_propria', 'SELECT'),
    ('epis_fichas_itens', 'ficha_que_a_pessoa_le', 'SELECT'),
    ('epis_fichas_assinaturas', 'rh_ou_propria', 'SELECT'),
    ('sst_regimento_assinaturas', 'rh_ou_propria', 'SELECT'),
    ('pendencias', 'gestao_le', 'SELECT'),
    ('workflows_execucoes', 'processo_por_papel', 'SELECT'),
    ('workflows_historico', 'processo_que_a_pessoa_le', 'SELECT'),
    ('logs_sincronizacao', 'rh_le', 'SELECT')) AS e(tabela, regra, comando)
  LEFT JOIN pg_policies p ON p.schemaname = 'public' AND p.tablename = e.tabela AND p.policyname = e.regra
       AND p.cmd = e.comando AND p.permissive = 'RESTRICTIVE' AND p.roles = '{authenticated}'::name[];

SELECT CASE WHEN bool_and(relrowsecurity) AND count(*) = 8 THEN 'ok' ELSE 'FALHOU: tabela sem controle de acesso por linha' END
  FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relname IN ('epis_fichas', 'epis_fichas_assinaturas', 'epis_fichas_itens', 'logs_sincronizacao', 'pendencias', 'sst_regimento_assinaturas', 'workflows_execucoes', 'workflows_historico');
