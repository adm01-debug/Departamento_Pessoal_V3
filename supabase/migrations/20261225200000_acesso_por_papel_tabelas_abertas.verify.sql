-- Sidecar de 20261225200000_acesso_por_papel_tabelas_abertas.sql
-- So leitura. Uma linha: 'ok' quando o estado esta certo, 'FALHOU: ...' quando nao
-- (o canonical-migrations.yml so reprova linha com FALHOU; saida vazia passaria).
--
-- Prova, tabela a tabela e comando a comando:
--   1. a policy existe, e RESTRICTIVE e vale so para authenticated;
--   2. a regra confere o papel do nivel (gestor so entra onde foi previsto);
--   3. onde a leitura ou a inclusao fica aberta, nao sobrou policy;
--   4. o papel comum nao le folha nem admissoes na matriz;
--   5. provisao_auditoria tem uma regra so, de leitura, sem o gestor.
WITH niveis(tabela, leitura, inclusao, alteracao, exclusao) AS (
  VALUES
    ('certificados_digitais', 'rh', 'rh', 'rh', 'rh'),
    ('webhooks', 'rh', 'rh', 'rh', 'rh'),
    ('webhooks_config', 'rh', 'rh', 'rh', 'rh'),
    ('webhook_logs', 'rh', 'rh', 'rh', 'rh'),
    ('webhooks_logs', 'rh', 'rh', 'rh', 'rh'),
    ('configuracoes_esocial', 'rh', 'rh', 'rh', 'rh'),
    ('cnab_configuracoes', 'rh', 'rh', 'rh', 'rh'),
    ('esocial_eventos', 'rh', 'rh', 'rh', 'rh'),
    ('esocial_lotes', 'rh', 'rh', 'rh', 'rh'),
    ('esocial_transmissao_logs', 'rh', 'rh', 'rh', 'rh'),
    ('dctfweb_declaracoes', 'rh', 'rh', 'rh', 'rh'),
    ('guias_fgts', 'rh', 'rh', 'rh', 'rh'),
    ('guias_fgts_digital', 'rh', 'rh', 'rh', 'rh'),
    ('fgts_digital_logs', 'rh', 'rh', 'rh', 'rh'),
    ('guias_inss', 'rh', 'rh', 'rh', 'rh'),
    ('sefip_arquivos', 'rh', 'rh', 'rh', 'rh'),
    ('simulacoes_fiscais', 'rh', 'rh', 'rh', 'rh'),
    ('provisao_logs', 'rh', 'rh', 'rh', 'rh'),
    ('provisoes_folha', 'rh', 'rh', 'rh', 'rh'),
    ('lancamentos_contabeis', 'rh', 'rh', 'rh', 'rh'),
    ('contabilidade_contatos', 'rh', 'rh', 'rh', 'rh'),
    ('contabilidade_mensagens', 'rh', 'rh', 'rh', 'rh'),
    ('contabilidade_threads', 'rh', 'rh', 'rh', 'rh'),
    ('pix_lotes', 'rh', 'rh', 'rh', 'rh'),
    ('workflows_config', 'rh', 'rh', 'rh', 'rh'),
    ('admissao_tokens', 'rh', 'rh', 'rh', 'rh'),
    ('contrato_assinatura_tokens', 'rh', 'rh', 'rh', 'rh'),
    ('contrato_token_eventos', 'rh', 'rh', 'rh', 'rh'),
    ('historico_contratos', 'rh', 'rh', 'rh', 'rh'),
    ('afdt_divergencias', 'rh', 'rh', 'rh', 'rh'),
    ('afdt_importacoes', 'rh', 'rh', 'rh', 'rh'),
    ('afdt_registros_raw', 'rh', 'rh', 'rh', 'rh'),
    ('whatsapp_mensagens_logs', 'rh', 'rh', 'rh', 'rh'),
    ('auditoria_contratual', 'rh', 'rh', 'rh', 'rh'),
    ('ia_provisoes_alertas', 'rh', 'rh', 'rh', 'rh'),
    ('verbas_rescisorias', 'rh', 'rh', 'rh', 'rh'),
    ('homologacoes_rescisao', 'rh', 'rh', 'rh', 'rh'),
    ('admissoes', 'rh', 'rh', 'rh', 'rh'),
    ('documentos_admissao', 'rh', 'rh', 'rh', 'rh'),
    ('notificacoes_admissao', 'rh', 'rh', 'rh', 'rh'),
    ('tarefas_onboarding', 'rh', 'rh', 'rh', 'rh'),
    ('candidatos', 'rh', 'rh', 'rh', 'rh'),
    ('candidaturas', 'pessoas', 'pessoas', 'pessoas', 'pessoas'),
    ('curriculos_arquivos', 'rh', 'rh', 'rh', 'rh'),
    ('triagem_notas', 'pessoas', 'pessoas', 'pessoas', 'pessoas'),
    ('vagas', 'pessoas', 'pessoas', 'pessoas', 'pessoas'),
    ('vaga_entrevistas', 'pessoas', 'pessoas', 'pessoas', 'pessoas'),
    ('vaga_etapas', 'pessoas', 'pessoas', 'pessoas', 'pessoas'),
    ('recrutamento_agendamentos', 'pessoas', 'pessoas', 'pessoas', 'pessoas'),
    ('medidas_disciplinares_workflow_log', 'rh', 'rh', 'rh', 'rh'),
    ('onboarding_tarefas', 'pessoas', 'pessoas', 'pessoas', 'pessoas'),
    ('sst_cat_anexos', 'rh', 'rh', 'rh', 'rh'),
    ('sst_cat_testemunhas', 'rh', 'rh', 'rh', 'rh'),
    ('documentos_afastamento', 'rh', 'rh', 'rh', 'rh'),
    ('prorrogacoes_afastamento', 'rh', 'rh', 'rh', 'rh'),
    ('ferias_aprovacoes', 'rh', 'rh', 'rh', 'rh'),
    ('ferias_arquivos', 'rh', 'rh', 'rh', 'rh'),
    ('historico_ferias', 'rh', 'rh', 'rh', 'rh'),
    ('beneficiarios_seguro', 'proprio_rh', 'rh', 'rh', 'rh'),
    ('beneficio_movimentacoes', 'proprio_rh', 'rh', 'rh', 'rh'),
    ('beneficios_colaborador', 'proprio_rh', 'rh', 'rh', 'rh'),
    ('beneficios_colaboradores', 'proprio_rh', 'rh', 'rh', 'rh'),
    ('colaborador_beneficios', 'proprio_rh', 'rh', 'rh', 'rh'),
    ('convenios_colaboradores', 'proprio_rh', 'rh', 'rh', 'rh'),
    ('dados_estagiario', 'proprio_rh', 'rh', 'rh', 'rh'),
    ('dados_estrangeiro', 'proprio_rh', 'rh', 'rh', 'rh'),
    ('deficiencias', 'proprio_rh', 'rh', 'rh', 'rh'),
    ('eventos_variaveis', 'proprio_rh', 'rh', 'rh', 'rh'),
    ('historico_cargo', 'proprio_rh', 'rh', 'rh', 'rh'),
    ('contratos', 'proprio_rh', 'rh', 'rh', 'rh'),
    ('contratos_gerados', 'proprio_rh', 'rh', 'rh', 'rh'),
    ('periodos_experiencia', 'proprio', 'pessoas', 'pessoas', 'pessoas'),
    ('promocoes', 'proprio_rh', 'rh', 'rh', 'rh'),
    ('transferencias', 'proprio', 'pessoas', 'pessoas', 'pessoas'),
    ('vinculos', 'proprio_rh', 'rh', 'rh', 'rh'),
    ('valores_campos_customizados', 'proprio_rh', 'rh', 'rh', 'rh'),
    ('recargas_vale', 'proprio_rh', 'rh', 'rh', 'rh'),
    ('seguros_colaboradores', 'proprio_rh', 'rh', 'rh', 'rh'),
    ('sinistros_seguro', 'proprio_rh', 'rh', 'rh', 'rh'),
    ('seguros_vida', 'proprio_rh', 'rh', 'rh', 'rh'),
    ('vales_alimentacao', 'proprio_rh', 'rh', 'rh', 'rh'),
    ('vales_transporte', 'proprio_rh', 'rh', 'rh', 'rh'),
    ('planos_saude', 'proprio_rh', 'rh', 'rh', 'rh'),
    ('pensoes', 'proprio_rh', 'rh', 'rh', 'rh'),
    ('controle_acesso', 'proprio', 'pessoas', 'pessoas', 'pessoas'),
    ('medidas_disciplinares_integracao', 'proprio_rh', 'rh', 'rh', 'rh'),
    ('onboarding_colaborador', 'proprio', 'pessoas', 'pessoas', 'pessoas'),
    ('colaborador_lotacoes', 'proprio', 'pessoas', 'pessoas', 'pessoas'),
    ('lotacoes', 'proprio', 'pessoas', 'pessoas', 'pessoas'),
    ('premiacoes_pagamentos', 'proprio_rh', 'rh', 'rh', 'rh'),
    ('sst_exposicao_riscos', 'proprio', 'pessoas', 'pessoas', 'pessoas'),
    ('sst_incidentes', 'proprio', 'pessoas', 'pessoas', 'pessoas'),
    ('sst_cat', 'proprio_rh', 'rh', 'rh', 'rh'),
    ('documentos', 'proprio_rh', 'proprio_rh', 'rh', 'proprio_rh'),
    ('ferias_programacao', 'proprio', 'pessoas', 'pessoas', 'pessoas'),
    ('escalas_trabalho', 'proprio', 'pessoas', 'pessoas', 'pessoas'),
    ('epis_entregas', 'proprio', 'pessoas', 'pessoas', 'pessoas'),
    ('treinamento_participantes', 'proprio', 'pessoas', 'pessoas', 'pessoas'),
    ('metas_okrs', 'proprio', 'pessoas', 'pessoas', 'pessoas'),
    ('pdis', 'proprio', 'pessoas', 'pessoas', 'pessoas'),
    ('despesas', 'proprio', 'proprio_pendente', 'proprio_pendente', 'pessoas'),
    ('ferias_solicitacoes', 'proprio', 'proprio_pendente', 'pessoas', 'pessoas'),
    ('solicitacoes_hora_extra', 'proprio', 'proprio_pendente', 'pessoas', 'pessoas'),
    ('documentos_assinatura', 'proprio', 'proprio', 'pessoas', 'pessoas'),
    ('inscricoes_cursos', 'proprio', 'proprio', 'proprio', 'pessoas'),
    ('lgpd_consentimentos', 'proprio', 'proprio', 'proprio', 'pessoas'),
    ('pesquisas_respostas', 'proprio_ou_anonimo', 'aberto', 'pessoas', 'pessoas'),
    ('treinamento_feedback', 'aberto', 'aberto', 'pessoas', 'pessoas'),
    ('cargos', 'aberto', 'rh', 'rh', 'rh'),
    ('centros_custo', 'aberto', 'rh', 'rh', 'rh'),
    ('banco_horas_config', 'aberto', 'rh', 'rh', 'rh'),
    ('configuracoes_intervalo', 'aberto', 'rh', 'rh', 'rh'),
    ('ponto_regras_aprovacao', 'aberto', 'rh', 'rh', 'rh'),
    ('rubricas_folha', 'aberto', 'rh', 'rh', 'rh'),
    ('campos_customizados', 'aberto', 'rh', 'rh', 'rh'),
    ('parametros_sistema', 'aberto', 'rh', 'rh', 'rh'),
    ('workflows_definicoes', 'aberto', 'rh', 'rh', 'rh'),
    ('workflows_etapas', 'aberto', 'rh', 'rh', 'rh'),
    ('beneficios', 'proprio_rh_ou_geral', 'rh', 'rh', 'rh'),
    ('jornadas', 'aberto', 'pessoas', 'pessoas', 'pessoas'),
    ('jornadas_horarios', 'aberto', 'pessoas', 'pessoas', 'pessoas'),
    ('feriados', 'aberto', 'pessoas', 'pessoas', 'pessoas'),
    ('ferias_coletivas', 'aberto', 'pessoas', 'pessoas', 'pessoas'),
    ('locais_trabalho', 'aberto', 'pessoas', 'pessoas', 'pessoas'),
    ('turnos', 'aberto', 'pessoas', 'pessoas', 'pessoas'),
    ('escalas', 'aberto', 'pessoas', 'pessoas', 'pessoas'),
    ('documento_templates', 'aberto', 'pessoas', 'pessoas', 'pessoas'),
    ('onboarding_templates', 'aberto', 'pessoas', 'pessoas', 'pessoas'),
    ('onboarding_template_tarefas', 'aberto', 'pessoas', 'pessoas', 'pessoas'),
    ('onboarding_documentos_obrigatorios', 'aberto', 'pessoas', 'pessoas', 'pessoas'),
    ('onboarding_kits', 'aberto', 'pessoas', 'pessoas', 'pessoas'),
    ('catalogo_infracoes', 'aberto', 'pessoas', 'pessoas', 'pessoas'),
    ('epis', 'aberto', 'pessoas', 'pessoas', 'pessoas'),
    ('dependentes_beneficios', 'rh', 'rh', 'rh', 'rh'),
    ('linhas_transporte', 'aberto', 'pessoas', 'pessoas', 'pessoas'),
    ('times', 'aberto', 'pessoas', 'pessoas', 'pessoas'),
    ('treinamentos', 'aberto', 'pessoas', 'pessoas', 'pessoas'),
    ('treinamento_instancias', 'aberto', 'pessoas', 'pessoas', 'pessoas'),
    ('trilhas_aprendizado', 'aberto', 'pessoas', 'pessoas', 'pessoas'),
    ('trilhas_cursos', 'aberto', 'pessoas', 'pessoas', 'pessoas'),
    ('catalogo_cursos', 'aberto', 'pessoas', 'pessoas', 'pessoas'),
    ('competencias_matriz', 'aberto', 'pessoas', 'pessoas', 'pessoas'),
    ('ciclos_avaliacao', 'aberto', 'pessoas', 'pessoas', 'pessoas'),
    ('pesquisas', 'aberto', 'pessoas', 'pessoas', 'pessoas'),
    ('pesquisas_perguntas', 'aberto', 'pessoas', 'pessoas', 'pessoas'),
    ('pendencias', 'aberto', 'pessoas', 'pessoas', 'pessoas'),
    ('workflows_execucoes', 'aberto', 'pessoas', 'pessoas', 'pessoas'),
    ('workflows_historico', 'aberto', 'pessoas', 'pessoas', 'pessoas'),
    ('aej_geracoes', 'rh', 'rh', 'rh', 'rh'),
    ('afd_geracoes', 'rh', 'rh', 'rh', 'rh'),
    ('backup_logs', 'rh', 'rh', 'rh', 'rh'),
    ('beneficio_arquivos', 'rh', 'rh', 'rh', 'rh'),
    ('personnel_budget', 'rh', 'rh', 'rh', 'rh'),
    ('afastamentos', 'proprio_rh', 'rh', 'rh', 'rh'),
    ('dependentes', 'proprio_rh', 'rh', 'rh', 'rh'),
    ('exames_agendamentos', 'proprio_rh', 'rh', 'rh', 'rh'),
    ('faltas', 'proprio_rh', 'rh', 'rh', 'rh'),
    ('ferias', 'proprio_rh', 'rh', 'rh', 'rh'),
    ('medidas_disciplinares', 'proprio_rh', 'rh', 'rh', 'rh'),
    ('contatos_emergencia', 'proprio_rh', 'proprio_rh', 'proprio_rh', 'proprio_rh'),
    ('audit_logs', 'rh', 'aberto', 'rh', 'rh'),
    ('auditoria', 'rh', 'aberto', 'rh', 'rh'),
    ('audit_log_unified', 'rh', 'aberto', 'rh', 'rh'),
    ('audit_log_unified_archive', 'rh', 'aberto', 'rh', 'rh'),
    ('ferias_audit_log', 'rh', 'aberto', 'rh', 'rh'),
    ('ferias_reconciliacao_logs', 'rh', 'aberto', 'rh', 'rh'),
    ('pii_access_logs', 'rh', 'aberto', 'rh', 'rh'),
    ('pcs_pesquisa_salarial', 'rh', 'rh', 'rh', 'rh'),
    ('cargo_faixas_salariais', 'rh', 'rh', 'rh', 'rh'),
    ('medidas_disciplinares_anexos', 'rh', 'rh', 'rh', 'rh'),
    ('provisoes_competencia_tributaria', 'rh', 'rh', 'rh', 'rh'),
    ('recrutamento_anotacoes', 'pessoas', 'pessoas', 'pessoas', 'pessoas'),
    ('recrutamento_entrevistas', 'pessoas', 'pessoas', 'pessoas', 'pessoas'),
    ('recrutamento_testes', 'pessoas', 'pessoas', 'pessoas', 'pessoas'),
    ('despesas_aprovacoes_log', 'pessoas', 'aberto', 'pessoas', 'pessoas'),
    ('conformidade_ponto_logs', 'pessoas', 'aberto', 'pessoas', 'pessoas'),
    ('solicitacoes_ajuste_ponto', 'proprio', 'aberto', 'aberto', 'aberto'),
    ('pdi_plano_desenvolvimento', 'proprio', 'pessoas', 'proprio', 'pessoas'),
    ('treinamento_certificados', 'proprio', 'rh', 'rh', 'rh')
),
esperado AS (
  SELECT n.tabela, x.cmd, x.nivel
  FROM niveis n
  CROSS JOIN LATERAL (VALUES
    ('SELECT', n.leitura), ('INSERT', n.inclusao), ('UPDATE', n.alteracao), ('DELETE', n.exclusao)
  ) AS x(cmd, nivel)
),
conferido AS (
  SELECT e.nivel, p.policyname IS NOT NULL AS existe, p.permissive, p.roles,
         CASE WHEN e.cmd = 'INSERT' THEN p.with_check ELSE p.qual END AS regra,
         e.cmd <> 'UPDATE' OR p.qual IS NOT DISTINCT FROM p.with_check AS simetrica
  FROM esperado e
  LEFT JOIN pg_policies p
    ON p.schemaname = 'public'
   AND p.tablename = e.tabela
   AND p.cmd = e.cmd
   AND p.policyname = 'acesso_por_papel_' || lower(e.cmd)
)
SELECT CASE WHEN NOT EXISTS (
  SELECT 1 FROM conferido
  WHERE CASE
    WHEN nivel = 'aberto' THEN existe
    ELSE NOT (
      existe
      AND permissive = 'RESTRICTIVE'
      AND roles = ARRAY['authenticated']::name[]
      AND simetrica
      AND regra LIKE '%is_admin%'
      AND regra LIKE '%''rh''%'
      AND (regra LIKE '%''gestor''%') = (nivel <> 'rh' AND nivel NOT LIKE 'proprio_rh%')
      AND (regra LIKE '%sou_o_colaborador%') = (nivel LIKE 'proprio%')
      AND (regra LIKE '%''pendente''%') = (nivel = 'proprio_pendente')
      AND (regra LIKE '%IS NULL%') = (nivel IN ('proprio_ou_anonimo', 'proprio_rh_ou_geral'))
    )
  END
)
AND NOT EXISTS (
  SELECT 1 FROM public.permissions
  WHERE role = 'user' AND action = 'read' AND resource IN ('folha', 'admissoes') AND allowed
)
AND (
  SELECT count(*) = 1 AND bool_and(cmd = 'SELECT' AND qual LIKE '%pode_gerir_rh%' AND qual NOT LIKE '%gestor%')
    FROM pg_policies WHERE schemaname = 'public' AND tablename = 'provisao_auditoria'
)
THEN 'ok' ELSE 'FALHOU: trava por papel ausente, incompleta ou com regra errada' END;
