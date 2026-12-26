-- Sidecar de 20261225200000_acesso_por_papel_tabelas_abertas.sql
-- So leitura. Uma linha: 'ok' quando o estado esta certo, 'FALHOU: ...' quando nao
-- (o canonical-migrations.yml so reprova linha com FALHOU; saida vazia passaria).
--
-- Prova, tabela a tabela e comando a comando:
--   1. a policy existe, e RESTRICTIVE e vale so para authenticated;
--   2. a regra confere o papel do nivel (gestor so entra onde foi previsto);
--   3. onde a leitura ou a inclusao fica aberta, nao sobrou policy;
--   4. o papel comum nao le folha nem admissoes na matriz.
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
    ('verbas_rescisorias', 'pessoas', 'rh', 'rh', 'rh'),
    ('homologacoes_rescisao', 'pessoas', 'rh', 'rh', 'rh'),
    ('admissoes', 'pessoas', 'pessoas', 'pessoas', 'pessoas'),
    ('documentos_admissao', 'pessoas', 'pessoas', 'pessoas', 'pessoas'),
    ('notificacoes_admissao', 'pessoas', 'pessoas', 'pessoas', 'pessoas'),
    ('tarefas_onboarding', 'pessoas', 'pessoas', 'pessoas', 'pessoas'),
    ('candidatos', 'pessoas', 'pessoas', 'pessoas', 'pessoas'),
    ('candidaturas', 'pessoas', 'pessoas', 'pessoas', 'pessoas'),
    ('curriculos_arquivos', 'pessoas', 'pessoas', 'pessoas', 'pessoas'),
    ('triagem_notas', 'pessoas', 'pessoas', 'pessoas', 'pessoas'),
    ('vagas', 'pessoas', 'pessoas', 'pessoas', 'pessoas'),
    ('vaga_entrevistas', 'pessoas', 'pessoas', 'pessoas', 'pessoas'),
    ('vaga_etapas', 'pessoas', 'pessoas', 'pessoas', 'pessoas'),
    ('recrutamento_agendamentos', 'pessoas', 'pessoas', 'pessoas', 'pessoas'),
    ('medidas_disciplinares_workflow_log', 'pessoas', 'pessoas', 'pessoas', 'pessoas'),
    ('onboarding_tarefas', 'pessoas', 'pessoas', 'pessoas', 'pessoas'),
    ('sst_cat_anexos', 'pessoas', 'pessoas', 'pessoas', 'pessoas'),
    ('sst_cat_testemunhas', 'pessoas', 'pessoas', 'pessoas', 'pessoas'),
    ('documentos_afastamento', 'pessoas', 'pessoas', 'pessoas', 'pessoas'),
    ('prorrogacoes_afastamento', 'pessoas', 'pessoas', 'pessoas', 'pessoas'),
    ('ferias_aprovacoes', 'pessoas', 'pessoas', 'pessoas', 'pessoas'),
    ('ferias_arquivos', 'pessoas', 'pessoas', 'pessoas', 'pessoas'),
    ('historico_ferias', 'pessoas', 'pessoas', 'pessoas', 'pessoas'),
    ('beneficiarios_seguro', 'proprio', 'pessoas', 'pessoas', 'pessoas'),
    ('beneficio_movimentacoes', 'proprio', 'pessoas', 'pessoas', 'pessoas'),
    ('beneficios_colaborador', 'proprio', 'pessoas', 'pessoas', 'pessoas'),
    ('beneficios_colaboradores', 'proprio', 'pessoas', 'pessoas', 'pessoas'),
    ('colaborador_beneficios', 'proprio', 'pessoas', 'pessoas', 'pessoas'),
    ('convenios_colaboradores', 'proprio', 'pessoas', 'pessoas', 'pessoas'),
    ('dados_estagiario', 'proprio', 'pessoas', 'pessoas', 'pessoas'),
    ('dados_estrangeiro', 'proprio', 'pessoas', 'pessoas', 'pessoas'),
    ('deficiencias', 'proprio', 'pessoas', 'pessoas', 'pessoas'),
    ('eventos_variaveis', 'proprio', 'pessoas', 'pessoas', 'pessoas'),
    ('historico_cargo', 'proprio', 'pessoas', 'pessoas', 'pessoas'),
    ('contratos', 'proprio', 'pessoas', 'pessoas', 'pessoas'),
    ('contratos_gerados', 'proprio', 'pessoas', 'pessoas', 'pessoas'),
    ('periodos_experiencia', 'proprio', 'pessoas', 'pessoas', 'pessoas'),
    ('promocoes', 'proprio', 'pessoas', 'pessoas', 'pessoas'),
    ('transferencias', 'proprio', 'pessoas', 'pessoas', 'pessoas'),
    ('vinculos', 'proprio', 'pessoas', 'pessoas', 'pessoas'),
    ('valores_campos_customizados', 'proprio', 'pessoas', 'pessoas', 'pessoas'),
    ('recargas_vale', 'proprio', 'pessoas', 'pessoas', 'pessoas'),
    ('seguros_colaboradores', 'proprio', 'pessoas', 'pessoas', 'pessoas'),
    ('sinistros_seguro', 'proprio', 'pessoas', 'pessoas', 'pessoas'),
    ('seguros_vida', 'proprio', 'pessoas', 'pessoas', 'pessoas'),
    ('vales_alimentacao', 'proprio', 'pessoas', 'pessoas', 'pessoas'),
    ('vales_transporte', 'proprio', 'pessoas', 'pessoas', 'pessoas'),
    ('planos_saude', 'proprio', 'pessoas', 'pessoas', 'pessoas'),
    ('pensoes', 'proprio', 'pessoas', 'pessoas', 'pessoas'),
    ('controle_acesso', 'proprio', 'pessoas', 'pessoas', 'pessoas'),
    ('medidas_disciplinares_integracao', 'proprio', 'pessoas', 'pessoas', 'pessoas'),
    ('onboarding_colaborador', 'proprio', 'pessoas', 'pessoas', 'pessoas'),
    ('colaborador_lotacoes', 'proprio', 'pessoas', 'pessoas', 'pessoas'),
    ('lotacoes', 'proprio', 'pessoas', 'pessoas', 'pessoas'),
    ('premiacoes_pagamentos', 'proprio', 'pessoas', 'pessoas', 'pessoas'),
    ('sst_exposicao_riscos', 'proprio', 'pessoas', 'pessoas', 'pessoas'),
    ('sst_incidentes', 'proprio', 'pessoas', 'pessoas', 'pessoas'),
    ('sst_cat', 'proprio', 'pessoas', 'pessoas', 'pessoas'),
    ('documentos', 'proprio', 'pessoas', 'pessoas', 'pessoas'),
    ('ferias_programacao', 'proprio', 'pessoas', 'pessoas', 'pessoas'),
    ('escalas_trabalho', 'proprio', 'pessoas', 'pessoas', 'pessoas'),
    ('epis_entregas', 'proprio', 'pessoas', 'pessoas', 'pessoas'),
    ('treinamento_participantes', 'proprio', 'pessoas', 'pessoas', 'pessoas'),
    ('metas_okrs', 'proprio', 'pessoas', 'pessoas', 'pessoas'),
    ('pdis', 'proprio', 'pessoas', 'pessoas', 'pessoas'),
    ('despesas', 'proprio', 'proprio_pendente', 'pessoas', 'pessoas'),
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
    ('beneficios', 'aberto', 'pessoas', 'pessoas', 'pessoas'),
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
    ('dependentes_beneficios', 'aberto', 'pessoas', 'pessoas', 'pessoas'),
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
    ('workflows_historico', 'aberto', 'pessoas', 'pessoas', 'pessoas')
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
      AND (regra LIKE '%''gestor''%') = (nivel <> 'rh')
      AND (regra LIKE '%sou_o_colaborador%') = (nivel LIKE 'proprio%')
      AND (regra LIKE '%''pendente''%') = (nivel = 'proprio_pendente')
      AND (regra LIKE '%IS NULL%') = (nivel = 'proprio_ou_anonimo')
    )
  END
)
AND NOT EXISTS (
  SELECT 1 FROM public.permissions
  WHERE role = 'user' AND action = 'read' AND resource IN ('folha', 'admissoes') AND allowed
)
THEN 'ok' ELSE 'FALHOU: trava por papel ausente, incompleta ou com regra errada' END;
