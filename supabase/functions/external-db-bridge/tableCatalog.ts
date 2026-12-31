// tableCatalog.ts — catálogo deny-by-default de relações acessíveis via bridge.
// DERIVADO de src/schemas/tableColumns.ts (gerado por scripts/gen-table-columns.mjs)
// + views realmente consultadas pelo frontend (v_*/vw_*).
// Qualquer tabela/view nova precisa entrar aqui antes de ser acessível —
// tabela desconhecida = negada. Denylist (validation.ts) tem prioridade e
// nenhuma tabela denylisted consta aqui.
//
// Regenerar: mesmo fluxo de gen-table-columns; views entram manualmente nesta lista.
export const TABLE_ALLOWLIST = new Set<string>([
  "adiantamentos_salariais", "admissao_tokens", "admissoes", "aej_geracoes", "afastamentos",
  "afd_geracoes", "afdt_divergencias", "afdt_importacoes", "afdt_registros_raw", "ajustes_ponto",
  "anotacoes_colaborador", "asos", "audit_log_unified_archive", "audit_logs", "auditoria",
  "auditoria_contratual", "auditoria_logs", "auth_gov_br_sessions", "automacao_logs", "banco_horas",
  "backup_logs",
  "banco_horas_config", "batidas_ponto", "beneficiarios_plano", "beneficiarios_seguro",
  "beneficio_arquivos", "beneficio_movimentacoes", "beneficio_regras_elegibilidade",
  "beneficio_utilizacao", "beneficios", "beneficios_colaborador", "beneficios_colaboradores",
  "campos_customizados", "canal_etica", "candidatos",
  "candidaturas", "cargo_faixas_salariais", "cargos", "catalogo_cursos", "catalogo_infracoes",
  "categorias_trabalhador", "cbo", "centros_custo", "certificados_digitais", "ciclos_avaliacao",
  "cid10", "ciencia_rate_limits", "clinicas_partners", "clinicas_partners_horarios",
  "clinicas_partners_servicos", "cnab_configuracoes", "cnab_itens", "cnab_remessas", "cnae",
  "colaborador_beneficios", "colaborador_lotacoes", "colaboradores", "colaboradores_publicos",
  "colaboradores_conferencia", "legado_people_hub", "cargos_publicos",
  "competencias_config", "competencias_matriz",
  "comissao_percentual_autorizados", "comissao_percentual_historico",
  "comunicados", "comunicados_leituras", "condicoes_ingresso", "config_afastamentos",
  "config_alertas_indicadores", "configuracoes", "configuracoes_alertas", "configuracoes_esocial",
  "configuracoes_intervalo", "configuracoes_ponto", "conformidade_ponto_logs",
  "contabilidade_contatos", "contabilidade_mensagens", "contabilidade_threads", "contas_bancarias",
  "contatos_emergencia", "contrato_assinatura_tokens", "contrato_templates",
  "contrato_token_eventos", "contratos", "contratos_gerados", "controle_acesso", "convenios",
  "convenios_colaboradores", "curriculos_arquivos", "dados_estagiario", "dados_estrangeiro",
  "dctfweb_declaracoes", "deficiencias", "departamentos", "dependentes", "dependentes_beneficios",
  "descricoes_logradouro", "desligamentos", "despesas", "despesas_aprovacoes_log",
  "documento_templates", "documentos", "documentos_admissao", "documentos_afastamento",
  "documentos_assinatura", "documentos_colaborador", "documentos_historico",
  "documentos_pessoais_arquivos",
  // Telas de governança/observabilidade do DP (resgate 09/12/2026, PR #1300/#1331):
  // dp_mcp_config_safe ainda não existe no canônico (migration 20261209230000
  // pendente em outra PR) — fica no allowlist já agora, sem efeito até a migration
  // aplicar; as outras 7 já existem em produção.
  "dp_audit_config", "dp_backup_runbook", "dp_data_catalog", "dp_environments",
  "dp_mcp_config_safe", "dp_security_advisors", "dp_slow_queries", "dp_user_roles",
  "empresas", "emprestimos_consignados", "epis", "epis_entregas",
  "epis_fichas", "epis_fichas_assinaturas", "epis_fichas_itens", "escalas", "escalas_trabalho",
  "esocial_eventos", "esocial_lotes", "esocial_transmissao_logs", "etnias", "eventos_variaveis",
  "exames", "exames_agendamentos", "faixas_inss", "faixas_irrf", "faltas", "feedbacks_360",
  // NineBox/Avaliacao 360: RLS por empresa_id ligada nas tres (policies em
  // 20261017090000_ninebox_aprovacao_gestor.sql e irmas); a view herda do dono.
  "feedbacks_360_aprovacoes_gestor", "feedbacks_360_consolidacoes",
  "feedbacks_360_validacoes_potencial",
  "feriados", "ferias", "ferias_aprovacoes", "ferias_aprovacoes_log", "ferias_arquivos",
  "ferias_audit_log", "ferias_coletivas", "ferias_programacao", "ferias_reconciliacao_logs",
  "ferias_solicitacoes", "fgts_digital_logs", "fila_notificacoes", "fila_processamento",
  "folha_assinaturas", "folha_auditoria", "folha_eventos_auditoria", "folha_itens",
  "folha_lock_conflicts", "folhas_pagamento", "formacoes_academicas", "generos_documento",
  "geo_blocked_attempts", "guias_fgts", "guias_fgts_digital", "guias_inss", "health_checks",
  "historico_alertas", "historico_calculos_folha", "historico_cargo", "historico_contratos",
  "historico_ferias", "historico_rescisoes", "historico_salarial", "holerite_distribuicoes",
  "holerites", "homologacoes_rescisao", "ia_provisoes_alertas", "idempotency_keys",
  "identidades_genero", "inscricoes_cursos", "integracao_logs", "integracoes", "itens_folha",
  "jornadas", "jornadas_horarios", "lancamentos_contabeis", "lancamentos_folha",
  "lgpd_consentimentos", "lgpd_fila_limpeza", "lgpd_politicas_retencao", "lgpd_retencao_logs",
  "lgpd_solicitacoes", "linhas_transporte", "locais_trabalho", "log_envio_relatorios",
  "logs_integracoes", "logs_sincronizacao", "logs_sistema", "lotacoes", "medidas_ciencia_tokens",
  "medidas_disciplinares", "medidas_disciplinares_anexos",
  "medidas_disciplinares_contestacao_anexos", "medidas_disciplinares_integracao",
  "medidas_disciplinares_workflow_log", "metas_okrs", "metricas_processamento",
  "motivos_afastamento", "nacionalidades", "notificacoes", "notificacoes_admissao",
  "onboarding_colaborador", "onboarding_documentos_obrigatorios", "onboarding_kits",
  "onboarding_tarefas", "onboarding_template_tarefas", "onboarding_templates", "paises",
  "parametros_fiscais", "parametros_sistema", "password_history", "password_reset_config",
  "password_reset_requests", "pcs_avaliacoes_cargo", "pcs_fatores", "pcs_grades",
  "pcs_pesquisa_salarial", "pcs_planos", "pdi_plano_desenvolvimento", "pdis", "pendencias",
  "pensoes", "periodos_aquisitivos", "periodos_experiencia", "periodos_ponto", "permissao_perfis",
  "permissao_recursos", "permissions", "personnel_budget", "pesquisas", "pesquisas_perguntas",
  "pesquisas_respostas", "pix_itens", "pix_lotes", "plano_contas", "planos_saude", "ponto_ajustes",
  "ponto_auditoria", "ponto_auditoria_fraude", "ponto_espelhos_assinados",
  "ponto_espelhos_papel", "ponto_espelhos_revogacoes", "ponto_regras_aprovacao",
  "ponto_rep_dispositivos", "ponto_rep_funcionarios", "ponto_rep_justificativas", "ponto_rep_lotes",
  "ponto_seguranca_blacklist",
  "pontos_abertos", "portal_notificacoes_settings", "premiacoes_alertas", "premiacoes_auditoria",
  "premiacoes_campanhas", "premiacoes_cenarios_simulacao", "premiacoes_pagamentos",
  "premiacoes_regras", "premiacoes_roi_cenarios", "profiles", "promo_brindes", "promocoes",
  "prorrogacoes_afastamento", "provisao_auditoria", "provisao_logs", "provisoes_folha",
  "provisoes_mensais", "push_subscriptions", "query_telemetry", "rate_limits", "recargas_vale",
  "recibos_ferias", // FeriasActions.tsx grava o recibo (§6.2) — sem isto a bridge dava 403
  "recrutamento_agendamentos", "recrutamento_anotacoes", "recrutamento_entrevistas",
  "recrutamento_testes", "registros_ponto", "relacionamentos_contato_emergencia",
  "relacionamentos_dependentes", "relatorios_agendados", "report_dispatch_attempts",
  "role_permissions", "rubricas_folha", "saved_filters", "sec_policy_regressions",
  "sec_seal_events", "sefip_arquivos", "seguros_colaboradores", "seguros_vida",
  "simulacoes_fiscais", "sindicatos", "sinistros_seguro", "solicitacoes_ajuste_ponto",
  "solicitacoes_hora_extra", "sst_cat", "sst_cat_anexos", "sst_cat_testemunhas",
  "sst_exposicao_riscos", "sst_extintores", "sst_extintores_inspecoes", "sst_incidentes",
  "sst_ltcat_laudos", "sst_ordens_servico", "sst_programas",   "sst_regimento_assinaturas", "sst_regimento_papel",
  "sst_regimento_documentos", "sst_regimento_interno", "sst_riscos_ambientais",
  "tarefas_onboarding", "taxas_cambio", "tempos_residencia", "times", "times_brindes",
  "tipos_admissao", "tipos_aviso_previo", "tipos_beneficio", "tipos_deficiencia",
  "tipos_desligamento", "tipos_estabilidade", "tipos_pagamento", "tipos_salario", "tipos_visto",
  "transferencias", "treinamento_certificados", "treinamento_feedback", "treinamento_feedbacks",
  "training_images",
  "treinamento_instancias", "treinamento_participantes", "treinamentos", "triagem_notas",
  "trilha_auditoria_ponto", "trilhas_aprendizado", "trilhas_cursos", "turnos", "user_mfa",
  "user_sessions",
  "v_audit_events_unified", // useTrilhaAuditoriaUnificada.ts — view já existe (20260712220109)
  "v_colaboradores_pii_projetada", "v_contrato_token_timeline",
  "v_contratos_assinatura_kpi",
  // Janelas suspeitas de acesso a PII, lida por listarSuspeitosPii()
  // (src/services/lgpd/trilhaAcessoPiiService.ts) na trilha de acesso da
  // tela de LGPD. Medido no canonico: view com security_invoker=true, logo
  // a policy de pii_access_logs vale para quem chama, e as 8 colunas sao
  // agregados (user_id, empresa_id, tabela, acao, janela e contagens) --
  // nenhum valor de PII sai daqui. Sem esta linha o deny-by-default da
  // bridge devolve 403 TABLE_NOT_CATALOGED e a tela quebra em runtime.
  "v_pii_access_suspeitos",
  // Alertas criticos de ferias (useAlertasCriticosFerias.ts). Medido no
  // canonico: view com security_invoker=true e SELECT so para authenticated,
  // logo a policy de ferias/colaboradores vale para quem chama e o recorte
  // por empresa_id vem dela -- igual a v_ferias_alerta_pagamento_d2, ja
  // catalogada. Sem esta linha o deny-by-default devolve 403
  // TABLE_NOT_CATALOGED e o card quebra em runtime.
  "v_ferias_alertas_criticos",
  // Saude do sistema (painel de /admin/security). Medido no canonico: view
  // com security_invoker=true e SELECT so para authenticated -- as policies
  // das tabelas de origem valem para quem chama. Sem esta linha o
  // deny-by-default devolve 403 TABLE_NOT_CATALOGED e o painel quebra.
  "v_system_health",
  "v_contratos_tokens_pendentes", "v_contratos_vencendo", "v_ferias_alerta_pagamento_d2",
  // Elegibilidade do adiantamento do 13o nas ferias
  // (useElegibilidadeAdiantamento13.ts). Medido no canonico: view com
  // security_invoker=true e SELECT so para authenticated -- quem corta por
  // empresa_id e a policy de ferias/colaboradores aplicada ao chamador.
  // Sem esta linha a bridge devolve 403 TABLE_NOT_CATALOGED e o botao de
  // adiantamento nunca sabe se o colaborador tem direito.
  "v_ferias_adiant13_elegibilidade",
  // Porta da equipe (20261229120000 e 20261229122000). As duas nascem com
  // security_invoker=false e security_barrier=true: quem corta a linha e o
  // WHERE da propria view (RH da empresa, gestor direto ou a propria pessoa,
  // decidido dentro de SECURITY DEFINER), nao a policy da tabela de origem.
  // Sem estas linhas o deny-by-default devolve 403 TABLE_NOT_CATALOGED e a
  // aba "Minha equipe" quebra em runtime.
  "ausencias_da_equipe",
  "v_ferias_folha_reconciliacao", "vaga_entrevistas", "vaga_etapas", "vagas", "vales_alimentacao",
  "vales_transporte", "valores_campos_customizados", "verbas_rescisorias", "verification_tokens",
  "versao_banco", "vinculos", "vw_alertas_compensacao", "vw_alertas_rh", "vw_banco_horas_saldo",
  "vw_batidas_dia", "vw_batidas_resumo", "vw_cadastro_incompleto", "vw_colaboradores_completo",
  "vw_colaboradores_situacao_cadastro",
  "vw_dashboard_time", "vw_faltas_mensal", "vw_feedbacks_360_versao",
  "vw_ferias_resumo", "vw_folha_compliance",
  "vw_folha_ponto_mensal", "vw_kpi_absenteismo", "vw_kpi_beneficios_custo", "vw_kpi_ponto_resumo",
  "vw_kpi_turnover", "vw_saldo_compensacao_mensal", "webauthn_challenges", "webauthn_credentials",
  "webhook_logs", "webhooks", "webhooks_config", "webhooks_logs", "whatsapp_config",
  "whatsapp_mensagens_logs", "whatsapp_templates", "workflows_config", "workflows_definicoes",
  "workflows_etapas", "workflows_execucoes", "workflows_historico",
]);
