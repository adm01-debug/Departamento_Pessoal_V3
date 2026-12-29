-- Acesso por papel nas tabelas que conferiam so a empresa.
--
-- As policies existentes conferem a empresa e ficam como estao. Entram policies RESTRICTIVE, que o
-- Postgres soma com AND: a empresa continua sendo conferida pela policy antiga
-- e o papel passa a ser conferido por estas. Valem para `authenticated`; as
-- Edge Functions (service_role) nao passam por RLS.
--
-- Regra de acesso (26/12): o gestor ve nome, cargo, setor e ponto da equipe, e nada
-- de CPF, salario, conta, documento ou atestado. Tabela com esses dados fica em rh
-- ou proprio_rh.
--
-- Niveis: rh = admin ou rh; proprio_rh = rh ou o dono da linha;
-- proprio_rh_ou_geral = proprio_rh ou linha sem colaborador; pessoas = rh ou
-- gestor; proprio = pessoas ou o dono da linha; proprio_pendente = pessoas, ou o
-- dono com status 'pendente';
-- proprio_ou_anonimo = proprio ou linha sem colaborador; aberto = sem policy.
--
-- Fora daqui, por ja estarem em 20261225120000_folha_ponto_restritos_rh: folhas_pagamento, itens_folha, holerite_distribuicoes,
-- historico_calculos_folha, provisoes_mensais, registros_ponto, batidas_ponto,
-- ajustes_ponto e banco_horas.

DO $migration$
DECLARE
  c_rh constant text :=
    '(SELECT public.is_admin(auth.uid()) OR public.has_role(auth.uid(), ''rh''::public.app_role))';
  c_pessoas constant text :=
    '(SELECT public.is_admin(auth.uid()) OR public.has_role(auth.uid(), ''rh''::public.app_role)'
    || ' OR public.has_role(auth.uid(), ''gestor''::public.app_role))';
  v_linha record;
  v_cmd text;
  v_nivel text;
  v_regra text;
  v_nome text;
BEGIN
  FOR v_linha IN
    SELECT * FROM (VALUES
      -- Fiscal, bancario, integracoes, contabil e trilhas: so admin e rh.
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
      -- Rescisao: so admin e rh.
      ('verbas_rescisorias', 'rh', 'rh', 'rh', 'rh'),
      ('homologacoes_rescisao', 'rh', 'rh', 'rh', 'rh'),
      -- Processos de RH sem dono individual: admin, rh e gestor.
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
      -- Registro de uma pessoa: ela le o proprio; quem gere pessoas le tudo e altera.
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
      -- Autoatendimento: a pessoa abre o proprio pedido, sempre pendente; so quem gere aprova.
      ('despesas', 'proprio', 'proprio_pendente', 'proprio_pendente', 'pessoas'),
      ('ferias_solicitacoes', 'proprio', 'proprio_pendente', 'pessoas', 'pessoas'),
      ('solicitacoes_hora_extra', 'proprio', 'proprio_pendente', 'pessoas', 'pessoas'),
      -- Autoatendimento sem aprovacao: assinatura, inscricao em curso e consentimento LGPD.
      ('documentos_assinatura', 'proprio', 'proprio', 'pessoas', 'pessoas'),
      ('inscricoes_cursos', 'proprio', 'proprio', 'proprio', 'pessoas'),
      ('lgpd_consentimentos', 'proprio', 'proprio', 'proprio', 'pessoas'),
      -- Resposta de pesquisa pode ser anonima: quem envia precisa ler a linha de volta.
      ('pesquisas_respostas', 'proprio_ou_anonimo', 'aberto', 'pessoas', 'pessoas'),
      ('treinamento_feedback', 'aberto', 'aberto', 'pessoas', 'pessoas'),
      -- Parametros da empresa: todos leem, so rh altera.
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
      -- Cadastros de gestao: todos leem, quem gere pessoas altera.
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
      -- Dado pessoal, de saude ou de valor.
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
      -- Trilhas, pesquisa salarial e recrutamento.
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
    ) AS t(tabela, leitura, inclusao, alteracao, exclusao)
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_class
      WHERE oid = to_regclass(format('public.%I', v_linha.tabela)) AND relrowsecurity
    ) THEN
      RAISE EXCEPTION 'public.% nao existe ou esta sem RLS', v_linha.tabela;
    END IF;

    FOREACH v_cmd IN ARRAY ARRAY['select', 'insert', 'update', 'delete'] LOOP
      v_nivel := CASE v_cmd
        WHEN 'select' THEN v_linha.leitura
        WHEN 'insert' THEN v_linha.inclusao
        WHEN 'update' THEN v_linha.alteracao
        ELSE v_linha.exclusao
      END;
      v_nome := 'acesso_por_papel_' || v_cmd;

      -- audit-migration-style: allow-silent-drop policy criada por esta propria migration, para reaplicar
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', v_nome, v_linha.tabela);
      CONTINUE WHEN v_nivel = 'aberto';

      v_regra := CASE v_nivel
        WHEN 'rh' THEN c_rh
        WHEN 'pessoas' THEN c_pessoas
        WHEN 'proprio' THEN c_pessoas || ' OR public.sou_o_colaborador(colaborador_id)'
        WHEN 'proprio_rh' THEN c_rh || ' OR public.sou_o_colaborador(colaborador_id)'
        WHEN 'proprio_rh_ou_geral' THEN
          c_rh || ' OR colaborador_id IS NULL OR public.sou_o_colaborador(colaborador_id)'
        WHEN 'proprio_pendente' THEN
          c_pessoas || ' OR (public.sou_o_colaborador(colaborador_id) AND status = ''pendente'')'
        WHEN 'proprio_ou_anonimo' THEN
          c_pessoas || ' OR colaborador_id IS NULL OR public.sou_o_colaborador(colaborador_id)'
      END;
      IF v_regra IS NULL THEN
        RAISE EXCEPTION 'nivel % desconhecido em public.%', v_nivel, v_linha.tabela;
      END IF;

      EXECUTE format('CREATE POLICY %I ON public.%I AS RESTRICTIVE FOR %s TO authenticated',
                     v_nome, v_linha.tabela, upper(v_cmd))
        || CASE v_cmd
             WHEN 'insert' THEN format(' WITH CHECK (%s)', v_regra)
             WHEN 'update' THEN format(' USING (%1$s) WITH CHECK (%1$s)', v_regra)
             ELSE format(' USING (%s)', v_regra)
           END;
    END LOOP;
  END LOOP;
END
$migration$;

-- provisao_auditoria tem uma regra so, e o invariante oficial exige que continue assim: o gestor sai dela.
ALTER POLICY "Auditoria de provisao para perfis internos" ON public.provisao_auditoria
  USING (public.is_admin(auth.uid()) OR public.pode_gerir_rh(empresa_id));

-- O papel comum estava com leitura de folha e de admissoes liberada na matriz
-- que o front consulta.
UPDATE public.permissions
SET allowed = false
WHERE role = 'user'
  AND action = 'read'
  AND resource IN ('folha', 'admissoes')
  AND allowed;
