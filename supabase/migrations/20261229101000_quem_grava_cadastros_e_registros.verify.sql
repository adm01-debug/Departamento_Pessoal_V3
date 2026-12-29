-- Sidecar de verificacao da 20261229101000_quem_grava_cadastros_e_registros.sql
-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.
SELECT CASE WHEN count(p.policyname) = count(*) THEN 'ok' ELSE 'FALHOU: falta regra em ' || string_agg(e.tabela, ', ') FILTER (WHERE p.policyname IS NULL) END
  FROM (VALUES
    ('beneficio_regras_elegibilidade', 'rh_inclui', 'INSERT'),
    ('beneficio_regras_elegibilidade', 'rh_altera', 'UPDATE'),
    ('beneficio_regras_elegibilidade', 'rh_exclui', 'DELETE'),
    ('competencias_config', 'gestao_inclui', 'INSERT'),
    ('competencias_config', 'gestao_altera', 'UPDATE'),
    ('competencias_config', 'gestao_exclui', 'DELETE'),
    ('clinicas_partners_servicos', 'rh_altera', 'UPDATE'),
    ('clinicas_partners_servicos', 'rh_exclui', 'DELETE'),
    ('clinicas_partners_horarios', 'rh_altera', 'UPDATE'),
    ('clinicas_partners_horarios', 'rh_exclui', 'DELETE'),
    ('periodos_aquisitivos', 'rh_inclui', 'INSERT'),
    ('periodos_aquisitivos', 'rh_altera', 'UPDATE'),
    ('periodos_aquisitivos', 'rh_exclui', 'DELETE'),
    ('bitrix24_sync_logs', 'administrador_inclui', 'INSERT'),
    ('sst_regimento_assinaturas', 'assina_em_nome_proprio', 'INSERT'),
    ('pesquisas_respostas', 'responde_em_nome_proprio', 'INSERT'),
    ('documentos', 'proprio_entra_sem_validacao', 'INSERT'),
    ('documentos', 'validado_so_rh_exclui', 'DELETE'),
    ('ajustes_ponto', 'proprio_entra_pendente', 'INSERT')) AS e(tabela, regra, comando)
  LEFT JOIN pg_policies p ON p.schemaname = 'public' AND p.tablename = e.tabela AND p.policyname = e.regra
       AND p.cmd = e.comando AND p.permissive = 'RESTRICTIVE' AND p.roles = '{authenticated}'::name[];

SELECT CASE WHEN bool_and(relrowsecurity) AND count(*) = 10 THEN 'ok' ELSE 'FALHOU: tabela sem controle de acesso por linha' END
  FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relname IN ('ajustes_ponto', 'beneficio_regras_elegibilidade', 'bitrix24_sync_logs', 'clinicas_partners_horarios', 'clinicas_partners_servicos', 'competencias_config', 'documentos', 'periodos_aquisitivos', 'pesquisas_respostas', 'sst_regimento_assinaturas');
