-- Sidecar de verificacao da 20261229100000_regra_da_empresa_pelo_registro_pai.sql
-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.
SELECT CASE WHEN count(p.policyname) = count(*) THEN 'ok' ELSE 'FALHOU: falta regra em ' || string_agg(e.tabela, ', ') FILTER (WHERE p.policyname IS NULL) END
  FROM (VALUES
    ('medidas_disciplinares_anexos', 'empresa_da_medida', 'ALL'),
    ('documentos_admissao', 'empresa_da_admissao', 'ALL'),
    ('ferias_aprovacoes_log', 'ferias_que_a_pessoa_le', 'SELECT'),
    ('premiacoes_pagamentos', 'empresa_da_campanha', 'ALL'),
    ('premiacoes_regras', 'empresa_da_campanha', 'ALL'),
    ('automacao_logs', 'so_administrador', 'SELECT')) AS e(tabela, regra, comando)
  LEFT JOIN pg_policies p ON p.schemaname = 'public' AND p.tablename = e.tabela AND p.policyname = e.regra
       AND p.cmd = e.comando AND p.permissive = 'RESTRICTIVE' AND p.roles = '{authenticated}'::name[];

SELECT CASE WHEN bool_and(relrowsecurity) AND count(*) = 6 THEN 'ok' ELSE 'FALHOU: tabela sem controle de acesso por linha' END
  FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relname IN ('automacao_logs', 'documentos_admissao', 'ferias_aprovacoes_log', 'medidas_disciplinares_anexos', 'premiacoes_pagamentos', 'premiacoes_regras');
