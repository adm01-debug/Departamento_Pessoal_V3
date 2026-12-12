# CHANGELOG do snapshot Supabase

Diff semântico gerado a cada coleta em que algo mudou.

## 2026-12-12 06:11 UTC

- **colunas** adicionado (5): `public.qa148_backfill_log.aplicado_em`, `public.qa148_backfill_log.empresa_id_novo`, `public.qa148_backfill_log.id`, `public.qa148_backfill_log.registro_id`, `public.qa148_backfill_log.tabela`
- **colunas** alterado (1): `public.adiantamentos_salariais.status`
- **constraints** adicionado (1): `public.qa148_backfill_log.qa148_backfill_log_pkey`
- **constraints** alterado (3): `public.adiantamentos_salariais.adiantamentos_salariais_status_check`, `public.audit_log.audit_log_acao_check`, `public.ferias.chk_ferias_status`
- **functions** adicionado (6): `public.calendario_eh_dia_util(p_empresa_id uuid, p_data date)`, `public.calendario_feriados(p_empresa_id uuid, p_de date, p_ate date)`, `public.calendario_horas_uteis_entre(p_empresa_id uuid, p_inicio timestamp with time zone, p_fim timestamp with time zone, p_expediente_inicio time without time zone, p_expediente_fim time without time zone, p_fuso text)`, `public.calendario_somar_horas_uteis(p_empresa_id uuid, p_inicio timestamp with time zone, p_horas numeric, p_expediente_inicio time without time zone, p_expediente_fim time without time zone, p_fuso text)`, `public.ferias_exigir_vinculo_ativo()`, `public.profiles_congela_colunas_privilegiadas()`
- **functions** alterado (36): `public._admissao_tokens_set_hash()`, `public.admin_list_profiles()`, `public.admissao_anexar_documento_rh(_admissao_id uuid, _tipo text, _nome_arquivo text, _url text, _tamanho_bytes bigint)`, `public.check_login_lock(p_identifier text, p_identifier_type text)`, `public.dp_has_role(p_role dp_user_role)`, `public.edge_rate_limit_check(p_key text, p_limit integer, p_window_sec integer, p_now bigint)`, `public.eh_dia_util_br(p_data date)`, `public.eh_feriado_fixo_br(p_data date)`, `public.enfileirar_esocial_medida_disciplinar(p_medida_id uuid)`, `public.enforce_log_retention()`, `public.fn_atualizar_status_ferias_diario()`, `public.fn_update_ferias_status_by_date()`, `public.get_audit_trail(p_empresa_id uuid, p_limit integer, p_before timestamp with time zone, p_tabela text, p_registro_id text, p_tabelas text[], p_before_id uuid)`, `public.get_auth_empresa_id()`, `public.get_user_empresas(_user_id uuid)`, `public.has_role(_user_id uuid, _role app_role)`, `public.is_admin(_user_id uuid)`, `public.mcp_query_sql(sql_b64 text, lim integer, allow_all_rows boolean)`, `public.medidas_analytics_reincidencia(p_empresa_id uuid, p_data_inicio date, p_data_fim date)`, `public.pagar_desligamento(_desligamento_id uuid, _comprovante_url text, _actor_id uuid)`, `public.pertence_a_empresa(_empresa_id uuid)`, `public.pode_aprovar_colaborador(p_colaborador_id uuid)`, `public.pode_gerir_rh(_empresa_id uuid)`, `public.pode_gerir_rh_para(_user_id uuid, _empresa_id uuid)`, `public.purge_rate_limits(p_older_than_sec integer)`, `public.record_backup_run(p_empresa_id uuid, p_status text, p_duration_ms integer, p_records integer, p_tables integer, p_error text, p_created_by uuid, p_metadata jsonb)`, `public.record_failed_login()`, `public.record_failed_login(p_identifier text, p_identifier_type text)`, `public.record_pii_access(p_empresa_id uuid, p_tabela text, p_acao text, p_registro_id text, p_registro_count integer)`, `public.registrar_auditoria(p_tabela text, p_registro_id text, p_acao text, p_dados_anteriores jsonb, p_dados_novos jsonb, p_empresa_id uuid)`, `public.rpc_colaboradores_rh(_empresa_id uuid)`, `public.run_lgpd_purge(p_dry_run boolean)`, `public.update_updated_at_column()`, `public.user_belongs_to_empresa(_user_id uuid, _empresa_id uuid)`, `public.user_can_manage_tenant_storage(p_user_id uuid, p_empresa_id uuid)`, `public.user_empresa_id()`
- **grants** adicionado (2): `public.qa148_backfill_log:dp_mcp_role`, `public.qa148_backfill_log:service_role`
- **indexes** adicionado (4): `public.dctfweb_declaracoes_competencia_uidx`, `public.guias_fgts_digital_competencia_tipo_uidx`, `public.qa148_backfill_log_pkey`, `public.uq_banco_horas_config_empresa`
- **lints** adicionado (1): `rls_no_policies:public.qa148_backfill_log`
- **lints** removido (3): `policy_auth_fn_not_wrapped:public.solicitacoes_ajuste_ponto.solicitacoes_delete_policy`, `policy_auth_fn_not_wrapped:public.solicitacoes_ajuste_ponto.solicitacoes_select_policy`, `policy_auth_fn_not_wrapped:public.solicitacoes_ajuste_ponto.solicitacoes_update_policy`
- **migrations** adicionado (47): `20261124090000_pagar_desligamento_etapa_concluido`, `20261128130000_ponto_compliance_usa_config`, `20261128140000_folha_automatica_parametros`, `20261129140000_fecha_escalada_role_display_lockout`, `20261201143000_ferias_status_ciclo_de_vida_coerente`, `20261203100000_adiantamento_status_cancelado`, `20261203150000_storage_drop_policies_sem_escopo`, `20261203160000_admissao_documento_path_por_empresa`, `20261203170000_storage_ponto_biometria_escopo`, `20261203180000_storage_reconciliar_policies_documentos`, `20261203190000_storage_contratacao_curriculos_escopo`, `20261203200000_storage_higiene_buckets`, `20261203210000_esocial_transmissao_logs_rls_por_empresa`, `20261203210100_fgts_digital_logs_rls_por_empresa`, `20261203210200_recrutamento_agendamentos_rls_por_empresa`, `20261203210300_sst_programas_rls_por_empresa`, `20261203210400_sst_riscos_ambientais_rls_por_empresa`, `20261203210500_whatsapp_templates_rls_por_empresa`, `20261203210600_whatsapp_mensagens_logs_rls_por_empresa`, `20261203210700_treinamento_certificados_rls_por_empresa`, `20261203220000_sst_incidentes_extintores_rls_por_empresa`, `20261203230000_drop_policy_logs_sistema_user_metadata`, `20261203231000_revoke_insert_telemetria_antifraude`, `20261203240000_sou_o_colaborador_e_espelhos_assinados`, `20261203250000_revoke_explicito_tabelas_sem_policy`, `20261203260000_ponto_rep_processar_dias_por_empresa`, `20261203270000_esocial_eventos_check_tipo`, `20261203280000_admissao_tokens_hash_uso_unico`, `20261203290000_whatsapp_config_api_key_cifrada`, `20261203300000_auditoria_logs_mascarar_pii`, `20261203310000_revoke_execute_purge_old_records`, `20261203320000_pin_quiosque_escopo_e_auditoria_nao_silenciosa`, `20261203330000_colaboradores_projecao_pii_por_papel`, `20261203340000_colaboradores_leitura_por_papel`, `20261204090000_admin_remove_user_role`, `20261204100000_cron_desduplicacao`, `20261204101000_empresa_id_backfill`, `20261204102000_guias_unique_competencia`, `20261205090000_pdi_progresso`, `20261205091000_medida_ciencia_ip_do_gateway` … (+7)
- **policies (RLS)** removido (3): `public.solicitacoes_ajuste_ponto.solicitacoes_delete_policy`, `public.solicitacoes_ajuste_ponto.solicitacoes_select_policy`, `public.solicitacoes_ajuste_ponto.solicitacoes_update_policy`
- **tabelas** adicionado (1): `public.qa148_backfill_log`
- **triggers** adicionado (2): `public.ferias.trg_ferias_exigir_vinculo_ativo`, `public.profiles.trg_profiles_congela_colunas_privilegiadas`

## 2026-12-10 05:46 UTC

- **functions** alterado (12): `public.admin_list_user_roles()`, `public.cleanup_ciencia_rate_limits()`, `public.dp_has_role(p_role dp_user_role)`, `public.enfileirar_esocial_medida_disciplinar(p_medida_id uuid)`, `public.get_cron_jobs_health()`, `public.listar_auditoria(p_empresa_id uuid, p_tabela text, p_acao text, p_registro_id text, p_data_inicio timestamp with time zone, p_data_fim timestamp with time zone, p_limite integer)`, `public.medidas_analytics_reincidencia(p_empresa_id uuid, p_data_inicio date, p_data_fim date)`, `public.purgar_ferias_reconciliacao_logs_antigos()`, `public.registrar_auditoria(p_tabela text, p_registro_id text, p_acao text, p_dados_anteriores jsonb, p_dados_novos jsonb, p_empresa_id uuid)`, `public.revogar_espelho_ponto(_espelho_id uuid, _motivo text, _ip inet, _user_agent text)`, `public.user_belongs_to_empresa(_user_id uuid, _empresa_id uuid)`, `public.verificar_espelho_ponto(_espelho_id uuid)`

## 2026-12-09 14:44 UTC

- **functions** alterado (2): `public.alertar_coletores_ponto_parados(p_agora timestamp with time zone)`, `public.processar_ajuste_aprovado(p_solicitacao_id uuid)`
- **indexes** adicionado (1): `public.ux_rubricas_folha_codigo_global`

## 2026-12-09 02:02 UTC

- **functions** alterado (2): `public.eh_dia_util_br(p_data date)`, `public.eh_feriado_fixo_br(p_data date)`

## 2026-12-06 02:25 UTC

- **colunas** adicionado (163): `public.admissao_tokens.consumido_em`, `public.admissao_tokens.token_hash`, `public.audit_log_unified_falhas.dia`, `public.audit_log_unified_falhas.falhas`, `public.audit_log_unified_falhas.source_table`, `public.audit_log_unified_falhas.ultima_falha`, `public.audit_log_unified_falhas.ultimo_erro`, `public.colaboradores_pin_origem.colaborador_id`, `public.colaboradores_pin_origem.failed_attempts`, `public.colaboradores_pin_origem.locked_until`, `public.colaboradores_pin_origem.origem`, `public.colaboradores_pin_origem.updated_at`, `public.pdi_plano_desenvolvimento.progresso`, `public.v_colaboradores_pii_projetada.agencia`, `public.v_colaboradores_pii_projetada.aposentado`, `public.v_colaboradores_pii_projetada.bairro`, `public.v_colaboradores_pii_projetada.banco_codigo`, `public.v_colaboradores_pii_projetada.banco_nome`, `public.v_colaboradores_pii_projetada.bitrix_id`, `public.v_colaboradores_pii_projetada.bitrix_sync_status`, `public.v_colaboradores_pii_projetada.bitrix_ultima_sync`, `public.v_colaboradores_pii_projetada.cargo`, `public.v_colaboradores_pii_projetada.cargo_confianca`, `public.v_colaboradores_pii_projetada.cargo_id`, `public.v_colaboradores_pii_projetada.categoria_trabalhador`, `public.v_colaboradores_pii_projetada.categoria_trabalhador_id`, `public.v_colaboradores_pii_projetada.cbo`, `public.v_colaboradores_pii_projetada.celular`, `public.v_colaboradores_pii_projetada.centro_custo`, `public.v_colaboradores_pii_projetada.centro_custo_id`, `public.v_colaboradores_pii_projetada.cep`, `public.v_colaboradores_pii_projetada.certificado_reservista`, `public.v_colaboradores_pii_projetada.cidade`, `public.v_colaboradores_pii_projetada.cipa`, `public.v_colaboradores_pii_projetada.cnh_categoria`, `public.v_colaboradores_pii_projetada.cnh_data_emissao`, `public.v_colaboradores_pii_projetada.cnh_numero`, `public.v_colaboradores_pii_projetada.cnh_validade`, `public.v_colaboradores_pii_projetada.codigo_firebird`, `public.v_colaboradores_pii_projetada.complemento` … (+123)
- **colunas** alterado (1): `public.ferias.status`
- **constraints** adicionado (5): `public.audit_log_unified_falhas.audit_log_unified_falhas_pkey`, `public.colaboradores_pin_origem.colaboradores_pin_origem_colaborador_id_fkey`, `public.colaboradores_pin_origem.colaboradores_pin_origem_pkey`, `public.esocial_eventos.esocial_eventos_tipo_evento_formato`, `public.pdi_plano_desenvolvimento.pdi_plano_desenvolvimento_progresso_check`
- **constraints** removido (1): `public.ferias.ferias_status_check`
- **constraints** alterado (2): `public.audit_log.audit_log_acao_check`, `public.ferias.chk_ferias_status`
- **functions** adicionado (13): `public._admissao_consumir_token(_token_row_id uuid)`, `public._admissao_token_row(_token text, _exigir_nao_consumido boolean)`, `public._admissao_tokens_set_hash()`, `public.admin_remove_user_role(_target_user_id uuid, _role app_role)`, `public.admissao_anexar_documento_rh(_admissao_id uuid, _tipo text, _nome_arquivo text, _url text, _tamanho_bytes bigint)`, `public.empresas_folha_automatica(p_competencia text)`, `public.mask_sensitive_audit_data()`, `public.ponto_rep_processar_dias(_empresa_id uuid, _limite integer)`, `public.rpc_colaboradores_rh(_empresa_id uuid)`, `public.salvar_whatsapp_config(_empresa_id uuid, _instancia_url text, _instancia_nome text, _api_key text, _habilitado boolean, _notificar_ponto boolean, _notificar_ferias boolean, _notificar_holerite boolean)`, `public.whatsapp_config_chave(_empresa_id uuid)`, `public.whatsapp_config_protege_segredo()`, `public.whatsapp_config_publica()`
- **functions** alterado (21): `public._admissao_token_row(_token text)`, `public.admissao_assinar_contrato(_token text, _assinatura_base64 text, _ip text)`, `public.admissao_marcar_documentos(_token text)`, `public.admissao_registrar_documento(_token text, _tipo text, _nome_arquivo text, _url text, _tamanho_bytes bigint)`, `public.admissao_salvar_dados(_token text, _nome text, _cpf text, _data_nascimento date, _email text, _telefone text)`, `public.decrypt_dados_bancarios(ciphertext text)`, `public.encrypt_dados_bancarios(plaintext text)`, `public.fwd_to_audit_unified()`, `public.get_admissao_por_token(_token text)`, `public.get_user_empresas(_user_id uuid)`, `public.is_admin(_user_id uuid)`, `public.medida_registrar_ciencia_publica(p_token text, p_acao text, p_motivo_recusa text, p_ip text, p_user_agent text, p_geo jsonb)`, `public.pagar_desligamento(_desligamento_id uuid, _comprovante_url text, _actor_id uuid)`, `public.pode_gerir_rh(_empresa_id uuid)`, `public.ponto_rep_processar_dias(_limite integer)`, `public.programacao_ferias_converter(_id uuid)`, `public.sou_o_colaborador(_colaborador_id uuid)`, `public.storage_path_admissao_id(p_name text)`, `public.user_belongs_to_empresa(_user_id uuid, _empresa_id uuid)`, `public.validate_ponto_compliance()`, `public.verificar_pin_quiosque(p_colaborador_id uuid, p_pin text)`
- **grants** adicionado (8): `public.audit_log_unified_falhas:authenticated`, `public.audit_log_unified_falhas:dp_mcp_role`, `public.audit_log_unified_falhas:service_role`, `public.colaboradores_pin_origem:dp_mcp_role`, `public.colaboradores_pin_origem:service_role`, `public.v_colaboradores_pii_projetada:authenticated`, `public.v_colaboradores_pii_projetada:dp_mcp_role`, `public.v_colaboradores_pii_projetada:service_role`
- **grants** removido (9): `public.colaboradores_pin:anon`, `public.colaboradores_pin:authenticated`, `public.dp_audit_log_2026_07:authenticated`, `public.dp_audit_log_2026_08:authenticated`, `public.dp_audit_log_2026_09:authenticated`, `public.dp_audit_log_2026_10:authenticated`, `public.dp_audit_log_2026_11:authenticated`, `public.dp_audit_log_2026_12:authenticated`, `public.dp_audit_log_default:authenticated`
- **grants** alterado (5): `public.login_attempts:anon`, `public.login_attempts:authenticated`, `public.rate_limit_logs:anon`, `public.rate_limit_logs:authenticated`, `public.whatsapp_config:authenticated`
- **indexes** adicionado (4): `public.admissao_tokens_token_hash_uidx`, `public.audit_log_unified_falhas_pkey`, `public.colaboradores_pin_origem_pkey`, `public.idx_ponto_rep_dias_empresa_pendentes`
- **lints** adicionado (28): `policy_auth_fn_not_wrapped:public.audit_log_unified_falhas.Admins leem falhas do encaminhamento de auditoria`, `policy_auth_fn_not_wrapped:public.colaboradores.colaboradores_self_read`, `policy_auth_fn_not_wrapped:public.esocial_transmissao_logs.esocial_transmissao_logs_select`, `policy_auth_fn_not_wrapped:public.fgts_digital_logs.fgts_digital_logs_select`, `policy_auth_fn_not_wrapped:public.logs_sistema.admin_select_logs`, `policy_auth_fn_not_wrapped:public.recrutamento_agendamentos.recrutamento_agendamentos_select`, `policy_auth_fn_not_wrapped:public.sst_extintores.sst_extintores_select`, `policy_auth_fn_not_wrapped:public.sst_extintores_inspecoes.sst_extintores_inspecoes_select`, `policy_auth_fn_not_wrapped:public.sst_incidentes.sst_incidentes_select`, `policy_auth_fn_not_wrapped:public.sst_programas.sst_programas_select`, `policy_auth_fn_not_wrapped:public.sst_riscos_ambientais.sst_riscos_ambientais_select`, `policy_auth_fn_not_wrapped:public.treinamento_certificados.treinamento_certificados_select`, `policy_auth_fn_not_wrapped:public.whatsapp_mensagens_logs.whatsapp_mensagens_logs_select`, `policy_auth_fn_not_wrapped:public.whatsapp_templates.whatsapp_templates_select`, `policy_auth_fn_not_wrapped:storage.objects.assinaturas_delete_gestor`, `policy_auth_fn_not_wrapped:storage.objects.assinaturas_insert_empresa`, `policy_auth_fn_not_wrapped:storage.objects.assinaturas_select_empresa`, `policy_auth_fn_not_wrapped:storage.objects.contratacao_delete_gestor`, `policy_auth_fn_not_wrapped:storage.objects.contratacao_insert_empresa`, `policy_auth_fn_not_wrapped:storage.objects.contratacao_select_empresa`, `policy_auth_fn_not_wrapped:storage.objects.contratacao_update_empresa`, `policy_auth_fn_not_wrapped:storage.objects.curriculos_delete_empresa`, `policy_auth_fn_not_wrapped:storage.objects.curriculos_insert_empresa`, `policy_auth_fn_not_wrapped:storage.objects.curriculos_select_empresa`, `policy_auth_fn_not_wrapped:storage.objects.curriculos_update_empresa`, `policy_auth_fn_not_wrapped:storage.objects.ponto_biometria_insert_empresa`, `policy_auth_fn_not_wrapped:storage.objects.ponto_biometria_select_proprio_ou_empresa`, `rls_no_policies:public.colaboradores_pin_origem`
- **lints** removido (17): `policy_auth_fn_not_wrapped:public.colaboradores.Colaborador vê o próprio cadastro`, `policy_auth_fn_not_wrapped:public.esocial_transmissao_logs.Gestores e RH podem ver logs de transmissão`, `policy_auth_fn_not_wrapped:public.fgts_digital_logs.Gestores veem logs FGTS`, `policy_auth_fn_not_wrapped:public.login_attempts.System can insert login attempts`, `policy_auth_fn_not_wrapped:public.logs_sistema.Admins can see all logs`, `policy_auth_fn_not_wrapped:public.ponto_espelhos_assinados.Colaboradores podem ver seus próprios espelhos`, `policy_auth_fn_not_wrapped:public.rate_limit_logs.System can insert rate limit logs`, `policy_auth_fn_not_wrapped:public.recrutamento_agendamentos.Gestores veem seus agendamentos`, `policy_auth_fn_not_wrapped:public.sst_extintores.Users manage extintores from their empresa`, `policy_auth_fn_not_wrapped:public.sst_extintores_inspecoes.Users manage inspecoes from their empresa`, `policy_auth_fn_not_wrapped:public.sst_incidentes.Gestores e RH gerenciam incidentes`, `policy_auth_fn_not_wrapped:public.sst_programas.Gestores veem programas de SST`, `policy_auth_fn_not_wrapped:public.sst_riscos_ambientais.Acesso aos riscos da empresa`, `policy_auth_fn_not_wrapped:public.treinamento_certificados.Colaboradores veem seus próprios certificados`, `policy_auth_fn_not_wrapped:public.treinamento_certificados.RH e Gestores veem todos os certificados`, `policy_auth_fn_not_wrapped:public.whatsapp_mensagens_logs.Gestores veem logs de mensagens WhatsApp`, `policy_auth_fn_not_wrapped:public.whatsapp_templates.Gestores veem templates WhatsApp`
- **policies (RLS)** adicionado (66): `public.admissao_tokens.anon_select_own_token_via_header`, `public.audit_log_unified_falhas.Admins leem falhas do encaminhamento de auditoria`, `public.colaboradores.colaboradores_self_read`, `public.colaboradores.colaboradores_time_read`, `public.esocial_transmissao_logs.esocial_transmissao_logs_delete`, `public.esocial_transmissao_logs.esocial_transmissao_logs_insert`, `public.esocial_transmissao_logs.esocial_transmissao_logs_select`, `public.esocial_transmissao_logs.esocial_transmissao_logs_update`, `public.fgts_digital_logs.fgts_digital_logs_delete`, `public.fgts_digital_logs.fgts_digital_logs_insert`, `public.fgts_digital_logs.fgts_digital_logs_select`, `public.fgts_digital_logs.fgts_digital_logs_update`, `public.logs_sistema.admin_select_logs`, `public.logs_sistema.authenticated_insert_logs`, `public.ponto_espelhos_assinados.ponto_espelhos_assinados_insert`, `public.ponto_espelhos_assinados.ponto_espelhos_assinados_select`, `public.ponto_espelhos_assinados.ponto_espelhos_assinados_update`, `public.recrutamento_agendamentos.recrutamento_agendamentos_delete`, `public.recrutamento_agendamentos.recrutamento_agendamentos_insert`, `public.recrutamento_agendamentos.recrutamento_agendamentos_select`, `public.recrutamento_agendamentos.recrutamento_agendamentos_update`, `public.sst_extintores.sst_extintores_delete`, `public.sst_extintores.sst_extintores_insert`, `public.sst_extintores.sst_extintores_select`, `public.sst_extintores.sst_extintores_update`, `public.sst_extintores_inspecoes.sst_extintores_inspecoes_delete`, `public.sst_extintores_inspecoes.sst_extintores_inspecoes_insert`, `public.sst_extintores_inspecoes.sst_extintores_inspecoes_select`, `public.sst_extintores_inspecoes.sst_extintores_inspecoes_update`, `public.sst_incidentes.sst_incidentes_delete`, `public.sst_incidentes.sst_incidentes_insert`, `public.sst_incidentes.sst_incidentes_select`, `public.sst_incidentes.sst_incidentes_update`, `public.sst_programas.sst_programas_delete`, `public.sst_programas.sst_programas_insert`, `public.sst_programas.sst_programas_select`, `public.sst_programas.sst_programas_update`, `public.sst_riscos_ambientais.sst_riscos_ambientais_delete`, `public.sst_riscos_ambientais.sst_riscos_ambientais_insert`, `public.sst_riscos_ambientais.sst_riscos_ambientais_select` … (+26)
- **policies (RLS)** removido (18): `public.colaboradores.Colaborador vê o próprio cadastro`, `public.colaboradores.colaboradores_tenant_read`, `public.esocial_transmissao_logs.Gestores e RH podem ver logs de transmissão`, `public.fgts_digital_logs.Gestores veem logs FGTS`, `public.login_attempts.System can insert login attempts`, `public.logs_sistema.Admins can see all logs`, `public.ponto_espelhos_assinados.Colaboradores podem ver seus próprios espelhos`, `public.rate_limit_logs.System can insert rate limit logs`, `public.recrutamento_agendamentos.Gestores veem seus agendamentos`, `public.sst_extintores.Users manage extintores from their empresa`, `public.sst_extintores_inspecoes.Users manage inspecoes from their empresa`, `public.sst_incidentes.Gestores e RH gerenciam incidentes`, `public.sst_programas.Gestores veem programas de SST`, `public.sst_riscos_ambientais.Acesso aos riscos da empresa`, `public.treinamento_certificados.Colaboradores veem seus próprios certificados`, `public.treinamento_certificados.RH e Gestores veem todos os certificados`, `public.whatsapp_mensagens_logs.Gestores veem logs de mensagens WhatsApp`, `public.whatsapp_templates.Gestores veem templates WhatsApp`
- **tabelas** adicionado (2): `public.audit_log_unified_falhas`, `public.colaboradores_pin_origem`
- **triggers** adicionado (4): `public.admissao_tokens.admissao_tokens_set_hash`, `public.audit_log.trg_audit_log_mask_sensitive`, `public.auditoria_logs.trg_auditoria_logs_mask_sensitive`, `public.whatsapp_config.whatsapp_config_protege_segredo`
- **views** adicionado (1): `public.v_colaboradores_pii_projetada`

## 2026-12-05 20:22 UTC

- **functions** alterado (37): `public._admissao_token_row(_token text)`, `public.admin_associar_usuario_empresa(p_user_id uuid, p_empresa_id uuid, p_is_default boolean)`, `public.admin_set_user_role(_target_user_id uuid, _role app_role)`, `public.admissao_assinar_contrato(_token text, _assinatura_base64 text, _ip text)`, `public.bloquear_exclusao_ciclo_com_dependencias()`, `public.check_rate_limit(check_ip text, check_endpoint text, check_user_id uuid)`, `public.cleanup_security_logs()`, `public.contrato_assinar_por_token(p_token text, p_cpf text, p_nome_completo text, p_ip inet, p_user_agent text)`, `public.contrato_estender_expiracao(p_token_id uuid, p_dias integer)`, `public.decrypt_dados_bancarios(ciphertext text)`, `public.encrypt_dados_bancarios(plaintext text)`, `public.fwd_to_audit_unified()`, `public.get_auth_empresa_id()`, `public.get_user_empresas(_user_id uuid)`, `public.get_user_roles(_user_id uuid)`, `public.has_role(_user_id uuid, _role app_role)`, `public.is_admin(_user_id uuid)`, `public.log_audit_change()`, `public.pertence_a_empresa(_empresa_id uuid)`, `public.pode_gerir_avaliacoes()`, `public.pode_gerir_pessoas(_empresa_id uuid)`, `public.pode_gerir_rh(_empresa_id uuid)`, `public.pode_gerir_rh_para(_user_id uuid, _empresa_id uuid)`, `public.ponto_rep_converter_dia(_dia_id uuid)`, `public.ponto_rep_processar_dias(_limite integer)`, `public.process_audit_log()`, `public.purge_expired_idempotency_keys()`, `public.record_failed_login()`, `public.record_failed_login(p_identifier text, p_identifier_type text)`, `public.record_login_attempt(p_email text, p_success boolean, p_ip text)`, `public.sou_o_colaborador(_colaborador_id uuid)`, `public.storage_path_admissao_id(p_name text)`, `public.storage_path_empresa_id(p_name text)`, `public.user_belongs_to_empresa(_user_id uuid, _empresa_id uuid)`, `public.user_can_manage_tenant_storage(p_user_id uuid, p_empresa_id uuid)`, `public.user_empresa_id()`, `public.verificar_pin_quiosque(p_colaborador_id uuid, p_pin text)`

## 2026-12-01 20:19 UTC

- **constraints** alterado (2): `public.ferias.chk_ferias_status`, `public.ferias.ferias_status_check`
- **extensions** alterado (2): `pg_graphql`, `supabase_vault`
- **indexes** alterado (1): `public.idx_ferias_vencendo`
- **views** alterado (7): `public.mv_ferias_balance`, `public.v_ferias_alerta_pagamento_d2`, `public.vw_alertas_compensacao`, `public.vw_ferias_resumo`, `public.vw_kpi_absenteismo`, `public.vw_kpi_ponto_resumo`, `public.vw_metricas_fila`

## 2026-12-01 18:22 UTC

- **functions** alterado (2): `public.has_role(_user_id uuid, _role app_role)`, `public.user_belongs_to_empresa(_user_id uuid, _empresa_id uuid)`
- **realtime** adicionado (1): `supabase_realtime_messages_publication:realtime.messages`
- **realtime** removido (7): `supabase_realtime_messages_publication:realtime.messages_2026_11_28`, `supabase_realtime_messages_publication:realtime.messages_2026_11_29`, `supabase_realtime_messages_publication:realtime.messages_2026_11_30`, `supabase_realtime_messages_publication:realtime.messages_2026_12_01`, `supabase_realtime_messages_publication:realtime.messages_2026_12_02`, `supabase_realtime_messages_publication:realtime.messages_2026_12_03`, `supabase_realtime_messages_publication:realtime.messages_2026_12_04`

## 2026-12-01 12:27 UTC

- **realtime** adicionado (1): `supabase_realtime_messages_publication:realtime.messages_2026_12_04`
- **realtime** removido (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_27`

## 2026-12-01 00:49 UTC

- **colunas** adicionado (10): `public.dp_audit_log_2027_02.actor_role`, `public.dp_audit_log_2027_02.actor_user_id`, `public.dp_audit_log_2027_02.created_at`, `public.dp_audit_log_2027_02.event`, `public.dp_audit_log_2027_02.event_type`, `public.dp_audit_log_2027_02.id`, `public.dp_audit_log_2027_02.ip_address`, `public.dp_audit_log_2027_02.payload`, `public.dp_audit_log_2027_02.request_id`, `public.dp_audit_log_2027_02.session_id`
- **constraints** adicionado (6): `public.dp_audit_log_2027_02.dp_audit_log_2027_02_pkey`, `public.dp_audit_log_2027_02.dp_audit_log_actor_role_valid`, `public.dp_audit_log_2027_02.dp_audit_log_event_length`, `public.dp_audit_log_2027_02.dp_audit_log_event_nonempty`, `public.dp_audit_log_2027_02.dp_audit_log_event_type_valid`, `public.dp_audit_log_2027_02.dp_audit_log_payload_must_be_object`
- **functions** alterado (2): `public.dp_audit_log_immutable()`, `public.dp_audit_log_prevent_future()`
- **grants** adicionado (2): `public.dp_audit_log_2027_02:dp_mcp_role`, `public.dp_audit_log_2027_02:service_role`
- **indexes** adicionado (8): `public.dp_audit_log_2027_02_actor_user_id_idx`, `public.dp_audit_log_2027_02_created_at_idx`, `public.dp_audit_log_2027_02_event_idx`, `public.dp_audit_log_2027_02_event_type_idx`, `public.dp_audit_log_2027_02_ip_address_idx`, `public.dp_audit_log_2027_02_payload_idx`, `public.dp_audit_log_2027_02_pkey`, `public.dp_audit_log_2027_02_request_id_idx`
- **tabelas** adicionado (1): `public.dp_audit_log_2027_02`
- **triggers** adicionado (3): `public.dp_audit_log_2027_02.dp_audit_log_integrity_check`, `public.dp_audit_log_2027_02.dp_audit_log_no_delete`, `public.dp_audit_log_2027_02.dp_audit_log_no_update`

## 2026-11-30 14:16 UTC

- **realtime** removido (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_26`

## 2026-11-30 12:20 UTC

- **realtime** adicionado (1): `supabase_realtime_messages_publication:realtime.messages_2026_12_03`

## 2026-11-29 17:12 UTC

- **functions** alterado (4): `public.check_account_lockout(p_email text)`, `public.check_login_lock(p_identifier text, p_identifier_type text)`, `public.record_failed_login()`, `public.record_failed_login(p_identifier text, p_identifier_type text)`

## 2026-11-29 03:17 UTC

- **realtime** adicionado (1): `supabase_realtime_messages_publication:realtime.messages_2026_12_02`
- **realtime** removido (2): `supabase_realtime_messages_publication:realtime.messages_2026_11_24`, `supabase_realtime_messages_publication:realtime.messages_2026_11_25`

## 2026-11-28 23:16 UTC

- **realtime** adicionado (1): `supabase_realtime_messages_publication:realtime.messages_2026_12_01`

## 2026-11-27 01:16 UTC

- **realtime** adicionado (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_30`
- **realtime** removido (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_23`

## 2026-11-27 00:34 UTC

- **functions** adicionado (1): `public.get_indicadores_pessoal(p_empresa_id uuid, p_dias integer, p_meses integer)`
- **functions** alterado (2): `public.refresh_dashboard_views()`, `public.user_belongs_to_empresa(_user_id uuid, _empresa_id uuid)`
- **migrations** adicionado (1): `20261126163000_indicadores_pessoal_rpc`

## 2026-11-26 18:16 UTC

- **functions** alterado (1): `public.enforce_log_retention()`
- **migrations** adicionado (1): `20261126150000_fix_enforce_log_retention_metricas_processamento`

## 2026-11-26 17:12 UTC

- **functions** alterado (2): `public.alert_stale_backup()`, `public.record_backup_run(p_empresa_id uuid, p_status text, p_duration_ms integer, p_records integer, p_tables integer, p_error text, p_created_by uuid, p_metadata jsonb)`

## 2026-11-26 15:14 UTC

- **colunas** adicionado (1): `public.documentos_admissao.substituido_em`
- **functions** adicionado (2): `public.documentos_admissao_marcar_anteriores()`, `public.storage_path_admissao_id(p_name text)`
- **functions** alterado (2): `public.storage_path_empresa_id(p_name text)`, `public.user_belongs_to_empresa(_user_id uuid, _empresa_id uuid)`
- **indexes** adicionado (1): `public.idx_documentos_admissao_vigentes`
- **lints** adicionado (1): `policy_auth_fn_not_wrapped:storage.objects.documentos_select_admissao_tenant`
- **lints** removido (2): `policy_auth_fn_not_wrapped:storage.objects.pol_admissao_docs_insert_tenant_ou_temp`, `policy_auth_fn_not_wrapped:storage.objects.pol_admissao_docs_select_tenant_ou_temp`
- **migrations** adicionado (3): `20261126120000_storage_documentos_admissao_sem_policy`, `20261126130000_storage_documentos_admissao_rh_read`, `20261126140000_documentos_admissao_substituicao`
- **policies (RLS)** adicionado (1): `storage.objects.documentos_select_admissao_tenant`
- **policies (RLS)** removido (2): `storage.objects.pol_admissao_docs_insert_tenant_ou_temp`, `storage.objects.pol_admissao_docs_select_tenant_ou_temp`
- **triggers** adicionado (1): `public.documentos_admissao.trg_documentos_admissao_marcar_anteriores`

## 2026-11-26 12:20 UTC

- **functions** alterado (2): `public.storage_path_empresa_id(p_name text)`, `public.user_belongs_to_empresa(_user_id uuid, _empresa_id uuid)`
- **lints** adicionado (17): `policy_auth_fn_not_wrapped:storage.objects.pol_admissao_docs_insert_tenant_ou_temp`, `policy_auth_fn_not_wrapped:storage.objects.pol_admissao_docs_select_tenant_ou_temp`, `policy_auth_fn_not_wrapped:storage.objects.pol_avatars_delete_owner`, `policy_auth_fn_not_wrapped:storage.objects.pol_avatars_insert_owner`, `policy_auth_fn_not_wrapped:storage.objects.pol_avatars_select_owner`, `policy_auth_fn_not_wrapped:storage.objects.pol_avatars_update_owner`, `policy_auth_fn_not_wrapped:storage.objects.pol_comunicados_coletivas_insert_tenant`, `policy_auth_fn_not_wrapped:storage.objects.pol_comunicados_coletivas_select_tenant`, `policy_auth_fn_not_wrapped:storage.objects.pol_comunicados_coletivas_update_tenant`, `policy_auth_fn_not_wrapped:storage.objects.pol_contratos_trabalho_select_tenant`, `policy_auth_fn_not_wrapped:storage.objects.pol_ferias_avisos_insert_tenant`, `policy_auth_fn_not_wrapped:storage.objects.pol_ferias_avisos_select_tenant`, `policy_auth_fn_not_wrapped:storage.objects.pol_ferias_avisos_update_tenant`, `policy_auth_fn_not_wrapped:storage.objects.pol_medidas_contestacoes_insert_tenant`, `policy_auth_fn_not_wrapped:storage.objects.pol_medidas_contestacoes_select_tenant`, `policy_auth_fn_not_wrapped:storage.objects.pol_medidas_disciplinares_select_tenant`, `policy_auth_fn_not_wrapped:storage.objects.pol_ponto_biometria_insert_tenant`
- **migrations** adicionado (1141): `001_core_tables`, `002_colaboradores`, `003_folha_ferias_ponto`, `004_beneficios_afastamentos`, `005_esocial_auditoria`, `006_rls_policies`, `007_fixup_missing_columns`, `20240101000000_crud_improvements`, `20241231000000_saved_filters`, `20241231000001_entity_versions`, `20250102000000_dp_production`, `20251216163151_1ee162ed-592a-4876-9937-e7ef9eeb40ab`, `20251216164756_5e9236cb-9e7a-4cfc-b4af-28fd14b33aab`, `20251216164757_fixup_colaboradores_esocial_cols`, `20251216164758_fixup_colaboradores_extra_cols`, `20251216165741_dedf6534-1b03-46eb-83f9-c17869c12ab6`, `20251216170303_ade849cc-a455-493d-8d48-dae7d9f7e5d0`, `20251216170845_18c2435e-fbb6-401a-971a-f97691721229`, `20251216171524_dd34c46d-8a2b-48b3-ad7e-84a858cf4532`, `20251216174532_38e4cf29-773d-45ec-b021-2e5693734797`, `20251216174736_d4e02fb7-340d-4111-b73b-03788b004098`, `20251216185708_a4a94e99-8f20-4d56-96a1-ce4bc3608e95`, `20251216190410_ed7bd324-10ff-4b37-9fd4-8fca261f3420`, `20251220131149_27c48bf7-fcd1-4c91-8dc0-3bb403676255`, `20251220131540_0713df91-caee-4948-87f6-6666132af9a7`, `20251220131541_fixup_notificacoes_user_id`, `20251220132737_c967489d-2302-4f40-b8a0-a872d88aab60`, `20251220133039_47523292-e66b-4fa8-bd73-c34e09b08691`, `20251220135248_07ac8a88-5e83-476f-900f-e6ea9bc68ff2`, `20251220135614_b391397c-d9fc-4e94-a157-0af1e99284a9`, `20251220140409_c447a74a-cabb-4b49-adf8-c26dd6c204fc`, `20251220142910_d555d554-0c37-495a-bb28-8ff042aa592b`, `20251220144559_ea21fcb0-ad15-44f1-8cea-24025d484199`, `20251220145056_d8485765-58d8-464d-ab9c-25e44c7115c2`, `20251220151012_8b801cd7-7ca6-4978-807f-9d741b8ca4ea`, `20251220180636_ce3c033a-f790-4baa-8678-2aa1ed1fc175`, `20251221214653_11071631-813d-4532-80a1-156ef4dfa4c0`, `20251228000000_fixup_empresa_id_timestamp_tables`, `20251228000001_fixup_holerites_missing_cols`, `2025122813133501_create_dependentes` … (+1101)
- **policies (RLS)** adicionado (17): `storage.objects.pol_admissao_docs_insert_tenant_ou_temp`, `storage.objects.pol_admissao_docs_select_tenant_ou_temp`, `storage.objects.pol_avatars_delete_owner`, `storage.objects.pol_avatars_insert_owner`, `storage.objects.pol_avatars_select_owner`, `storage.objects.pol_avatars_update_owner`, `storage.objects.pol_comunicados_coletivas_insert_tenant`, `storage.objects.pol_comunicados_coletivas_select_tenant`, `storage.objects.pol_comunicados_coletivas_update_tenant`, `storage.objects.pol_contratos_trabalho_select_tenant`, `storage.objects.pol_ferias_avisos_insert_tenant`, `storage.objects.pol_ferias_avisos_select_tenant`, `storage.objects.pol_ferias_avisos_update_tenant`, `storage.objects.pol_medidas_contestacoes_insert_tenant`, `storage.objects.pol_medidas_contestacoes_select_tenant`, `storage.objects.pol_medidas_disciplinares_select_tenant`, `storage.objects.pol_ponto_biometria_insert_tenant`

## 2026-11-26 02:19 UTC

- **realtime** adicionado (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_29`
- **realtime** removido (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_22`

## 2026-11-25 23:22 UTC

- **functions** alterado (1): `public.prevent_empty_empresa_id()`

## 2026-11-25 18:19 UTC

- **functions** alterado (5): `public.get_auth_empresa_id()`, `public.has_role(_user_id uuid, _role app_role)`, `public.is_admin(_user_id uuid)`, `public.pertence_a_empresa(_empresa_id uuid)`, `public.record_backup_run(p_empresa_id uuid, p_status text, p_duration_ms integer, p_records integer, p_tables integer, p_error text, p_created_by uuid, p_metadata jsonb)`
- **lints** removido (3): `policy_auth_fn_not_wrapped:public.historico_calculos_folha.Acesso por empresa historico`, `policy_auth_fn_not_wrapped:public.historico_calculos_folha.Inserção por empresa historico`, `rpc_anon_executable:public.record_backup_run(p_empresa_id uuid, p_status text, p_duration_ms integer, p_records integer, p_tables integer, p_error text, p_created_by uuid, p_metadata jsonb)`
- **policies (RLS)** alterado (7): `public.backup_logs.backup_logs_tenant_all`, `public.historico_calculos_folha.Acesso por empresa historico`, `public.historico_calculos_folha.Inserção por empresa historico`, `public.historico_calculos_folha.historico_calculos_delete`, `public.provisoes_folha.provisoes_folha_delete`, `public.provisoes_folha.provisoes_folha_insert`, `public.provisoes_folha.provisoes_folha_update`

## 2026-11-25 12:21 UTC

- **colunas** adicionado (13): `public.backup_logs.acao`, `public.backup_logs.created_by`, `public.backup_logs.duration_ms`, `public.backup_logs.empresa_id`, `public.backup_logs.error_message`, `public.backup_logs.finished_at`, `public.backup_logs.id`, `public.backup_logs.metadata`, `public.backup_logs.records_count`, `public.backup_logs.started_at`, `public.backup_logs.status`, `public.backup_logs.storage_path`, `public.backup_logs.tables_count`
- **constraints** adicionado (2): `public.backup_logs.backup_logs_pkey`, `public.backup_logs.backup_logs_status_check`
- **functions** adicionado (2): `public.alert_stale_backup()`, `public.record_backup_run(p_empresa_id uuid, p_status text, p_duration_ms integer, p_records integer, p_tables integer, p_error text, p_created_by uuid, p_metadata jsonb)`
- **functions** alterado (1): `public.refresh_dashboard_views()`
- **grants** adicionado (2): `public.backup_logs:dp_mcp_role`, `public.backup_logs:service_role`
- **grants** alterado (2): `public.historico_calculos_folha:anon`, `public.historico_calculos_folha:authenticated`
- **indexes** adicionado (26): `public.backup_logs_pkey`, `public.idx_afastamentos_empresa_status_data`, `public.idx_afastamentos_tipo_data`, `public.idx_auditoria_empresa_data`, `public.idx_auditoria_entidade_registro`, `public.idx_backup_logs_empresa`, `public.idx_backup_logs_started`, `public.idx_colaboradores_dep_cargo`, `public.idx_colaboradores_empresa_pk`, `public.idx_colaboradores_empresa_status_admissao`, `public.idx_contratos_empresa_status_vcto`, `public.idx_desligamentos_empresa_data`, `public.idx_desligamentos_motivo_data`, `public.idx_esocial_eventos_empresa_status`, `public.idx_esocial_eventos_tipo_competencia`, `public.idx_ferias_empresa_colab_periodo`, `public.idx_ferias_vencendo`, `public.idx_holerites_colaborador_competencia`, `public.idx_holerites_pendentes`, `public.idx_lancamentos_contabeis_empresa_data`, `public.idx_lancamentos_contabeis_folha`, `public.idx_notificacoes_usuario_status`, `public.idx_provisoes_colaborador_competencia`, `public.idx_registros_ponto_data_aberto`, `public.idx_registros_ponto_empresa_colab_data`, `public.idx_registros_ponto_sem_batida`
- **lints** adicionado (4): `policy_auth_fn_not_wrapped:public.historico_calculos_folha.historico_calculos_delete`, `policy_auth_fn_not_wrapped:public.provisoes_folha.provisoes_folha_delete`, `policy_auth_fn_not_wrapped:public.provisoes_folha.provisoes_folha_update`, `rpc_anon_executable:public.record_backup_run(p_empresa_id uuid, p_status text, p_duration_ms integer, p_records integer, p_tables integer, p_error text, p_created_by uuid, p_metadata jsonb)`
- **lints** removido (1): `rpc_anon_executable:public.refresh_dashboard_views()`
- **policies (RLS)** adicionado (5): `public.backup_logs.backup_logs_tenant_all`, `public.historico_calculos_folha.historico_calculos_delete`, `public.provisoes_folha.provisoes_folha_delete`, `public.provisoes_folha.provisoes_folha_insert`, `public.provisoes_folha.provisoes_folha_update`
- **tabelas** adicionado (1): `public.backup_logs`
- **tabelas** alterado (2): `public.historico_calculos_folha`, `public.provisoes_folha`

## 2026-11-25 11:14 UTC

- **colunas** adicionado (50): `public.mv_afastamento_summary.dias_totais`, `public.mv_afastamento_summary.em_andamento`, `public.mv_afastamento_summary.empresa_id`, `public.mv_afastamento_summary.encerrados`, `public.mv_afastamento_summary.media_dias`, `public.mv_afastamento_summary.mes`, `public.mv_afastamento_summary.tipo_afastamento`, `public.mv_afastamento_summary.total_afastamentos`, `public.mv_ferias_balance.anos_trabalhados`, `public.mv_ferias_balance.colaborador_id`, `public.mv_ferias_balance.colaborador_nome`, `public.mv_ferias_balance.data_admissao`, `public.mv_ferias_balance.departamento`, `public.mv_ferias_balance.empresa_id`, `public.mv_ferias_balance.gozos_12m`, `public.mv_ferias_balance.saldo_dias`, `public.mv_headcount_daily.afastados`, `public.mv_headcount_daily.ativos`, `public.mv_headcount_daily.departamento`, `public.mv_headcount_daily.desligados`, `public.mv_headcount_daily.em_ferias`, `public.mv_headcount_daily.empresa_id`, `public.mv_headcount_daily.headcount`, `public.mv_headcount_daily.snapshot_date`, `public.mv_headcount_daily.status`, `public.mv_turnover_rate.admissoes`, `public.mv_turnover_rate.desligamentos`, `public.mv_turnover_rate.empresa_id`, `public.mv_turnover_rate.headcount_fim`, `public.mv_turnover_rate.headcount_inicio`, `public.mv_turnover_rate.mes`, `public.mv_turnover_rate.total_movimentacao`, `public.mv_turnover_rate.turnover_rate_pct`, `public.v_audit_summary_7d.acao`, `public.v_audit_summary_7d.tabela`, `public.v_audit_summary_7d.total_events`, `public.v_audit_summary_7d.unique_users`, `public.v_dashboard_refresh_status.last_analyze`, `public.v_dashboard_refresh_status.last_autoanalyze`, `public.v_dashboard_refresh_status.last_autovacuum` … (+10)
- **functions** adicionado (3): `public.audit_delete_operation()`, `public.prevent_empty_empresa_id()`, `public.refresh_dashboard_views()`
- **functions** alterado (1): `public.get_auth_empresa_id()`
- **grants** adicionado (8): `public.v_audit_summary_7d:dp_mcp_role`, `public.v_audit_summary_7d:service_role`, `public.v_dashboard_refresh_status:dp_mcp_role`, `public.v_dashboard_refresh_status:service_role`, `public.v_security_brute_force_targets:dp_mcp_role`, `public.v_security_brute_force_targets:service_role`, `public.v_security_dashboard:dp_mcp_role`, `public.v_security_dashboard:service_role`
- **indexes** adicionado (7): `public.idx_audit_log_tabela_acao_created`, `public.idx_login_attempts_email_created`, `public.idx_mv_afastamento_summary_pk`, `public.idx_mv_ferias_balance_dept`, `public.idx_mv_ferias_balance_pk`, `public.idx_mv_headcount_daily_pk`, `public.idx_mv_turnover_rate_pk`
- **lints** adicionado (2): `rpc_anon_executable:public.refresh_dashboard_views()`, `view_security_definer:public.v_dashboard_refresh_status`
- **realtime** adicionado (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_28`
- **realtime** removido (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_21`
- **triggers** adicionado (16): `public.admissoes.trg_prevent_empty_empresa_admissoes`, `public.asos.trg_audit_delete_asos`, `public.batidas_ponto.trg_prevent_empty_empresa_batidas_ponto`, `public.beneficios.trg_audit_delete_beneficios`, `public.colaboradores.trg_audit_delete_colaboradores`, `public.colaboradores.trg_prevent_empty_empresa_colaboradores`, `public.contas_bancarias.trg_audit_delete_contas_bancarias`, `public.dependentes.trg_audit_delete_dependentes`, `public.despesas.trg_audit_delete_despesas`, `public.despesas.trg_prevent_empty_empresa_despesas`, `public.documentos.trg_audit_delete_documentos`, `public.ferias.trg_audit_delete_ferias`, `public.folhas_pagamento.trg_audit_delete_folhas_pagamento`, `public.folhas_pagamento.trg_prevent_empty_empresa_folhas_pagamento`, `public.historico_rescisoes.trg_audit_delete_historico_rescisoes`, `public.registros_ponto.trg_prevent_empty_empresa_registros_ponto`
- **views** adicionado (8): `public.mv_afastamento_summary`, `public.mv_ferias_balance`, `public.mv_headcount_daily`, `public.mv_turnover_rate`, `public.v_audit_summary_7d`, `public.v_dashboard_refresh_status`, `public.v_security_brute_force_targets`, `public.v_security_dashboard`

## 2026-11-24 14:15 UTC

- **functions** alterado (1): `public.agendar_dreno_fila_notificacoes()`

## 2026-11-24 13:15 UTC

- **functions** adicionado (1): `public.agendar_dreno_fila_notificacoes()`

## 2026-11-24 11:13 UTC

- **functions** alterado (2): `public.check_brute_force(check_email text, check_ip text)`, `public.check_rate_limit(check_ip text, check_endpoint text, check_user_id uuid)`
- **lints** removido (2): `rpc_anon_executable:public.check_brute_force(check_email text, check_ip text)`, `rpc_anon_executable:public.check_rate_limit(check_ip text, check_endpoint text, check_user_id uuid)`

## 2026-11-24 10:13 UTC

- **functions** alterado (2): `public._admissao_token_row(_token text)`, `public.admissao_assinar_contrato(_token text, _assinatura_base64 text, _ip text)`

## 2026-11-24 02:19 UTC

- **realtime** removido (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_20`

## 2026-11-24 00:32 UTC

- **functions** alterado (2): `public._admissao_token_row(_token text)`, `public.get_admissao_por_token(_token text)`
- **realtime** adicionado (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_27`

## 2026-11-23 23:14 UTC

- **functions** alterado (7): `public.audit_log_append_only()`, `public.dp_sync_empresa_from_colaborador()`, `public.enqueue_training_image_request()`, `public.get_user_empresas(_user_id uuid)`, `public.is_admin(_user_id uuid)`, `public.prevent_audit_log_modification()`, `public.tg_audit_log_enriquecer_feedback()`
- **grants** removido (13): `public.admissao_tokens:anon`, `public.audit_log_unified:anon`, `public.audit_log_unified_archive:anon`, `public.configuracoes:anon`, `public.contrato_assinatura_tokens:anon`, `public.govbr_auth_state:anon`, `public.govbr_auth_state:authenticated`, `public.personnel_budget:anon`, `public.user_mfa:anon`, `public.user_sessions:anon`, `public.webhooks:anon`, `public.webhooks_config:anon`, `public.whatsapp_config:anon`
- **lints** removido (3): `policy_auth_fn_not_wrapped:public.personnel_budget.Users can manage budgets of their own company`, `policy_auth_fn_not_wrapped:public.personnel_budget.Users can view budgets of their own company`, `rpc_anon_executable:public.get_user_empresas(_user_id uuid)`
- **policies (RLS)** removido (1): `public.personnel_budget.Users can view budgets of their own company`
- **policies (RLS)** alterado (1): `public.personnel_budget.Users can manage budgets of their own company`

## 2026-11-23 22:13 UTC

- **extensions** adicionado (2): `pg_graphql`, `pg_net`
- **functions** alterado (1): `public.pode_aprovar_colaborador(p_colaborador_id uuid)`
- **roles** adicionado (1): `supabase_functions_admin`
- **roles** alterado (1): `postgres`

## 2026-11-23 13:16 UTC

- **realtime** removido (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_19`

## 2026-11-23 12:41 UTC

- **functions** alterado (1): `public.get_empresa_admin_ids(p_empresa_id uuid)`

## 2026-11-23 11:16 UTC

- **realtime** adicionado (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_26`

## 2026-11-22 20:13 UTC

- **colunas** adicionado (31): `public.ponto_rep_feriados.codigo`, `public.ponto_rep_feriados.created_at`, `public.ponto_rep_feriados.data`, `public.ponto_rep_feriados.dispositivo_id`, `public.ponto_rep_feriados.empresa_id`, `public.ponto_rep_feriados.id`, `public.ponto_rep_feriados.nao_computa_banco_horas`, `public.ponto_rep_feriados.nome`, `public.ponto_rep_feriados.updated_at`, `public.ponto_rep_feriados.vinculo_cidade`, `public.ponto_rep_feriados.vinculo_departamento`, `public.ponto_rep_feriados.vinculo_empresa`, `public.ponto_rep_horarios.ajuste`, `public.ponto_rep_horarios.codigo`, `public.ponto_rep_horarios.created_at`, `public.ponto_rep_horarios.dia_semana`, `public.ponto_rep_horarios.dispositivo_id`, `public.ponto_rep_horarios.empresa_id`, `public.ponto_rep_horarios.extra`, `public.ponto_rep_horarios.fecha`, `public.ponto_rep_horarios.folga`, `public.ponto_rep_horarios.id`, `public.ponto_rep_horarios.ident`, `public.ponto_rep_horarios.neutro`, `public.ponto_rep_horarios.pares`, `public.ponto_rep_horarios.tipo_calculo`, `public.ponto_rep_horarios.tolerancia_extra`, `public.ponto_rep_horarios.tolerancia_falta`, `public.ponto_rep_horarios.updated_at`, `public.ponto_rep_lotes.total_feriados`, `public.ponto_rep_lotes.total_horarios`
- **constraints** adicionado (10): `public.ponto_rep_feriados.ponto_rep_feriados_dispositivo_codigo_key`, `public.ponto_rep_feriados.ponto_rep_feriados_dispositivo_id_fkey`, `public.ponto_rep_feriados.ponto_rep_feriados_empresa_id_fkey`, `public.ponto_rep_feriados.ponto_rep_feriados_pkey`, `public.ponto_rep_horarios.ponto_rep_horarios_dia_semana_check`, `public.ponto_rep_horarios.ponto_rep_horarios_dispositivo_codigo_dia_key`, `public.ponto_rep_horarios.ponto_rep_horarios_dispositivo_id_fkey`, `public.ponto_rep_horarios.ponto_rep_horarios_empresa_id_fkey`, `public.ponto_rep_horarios.ponto_rep_horarios_pares_array`, `public.ponto_rep_horarios.ponto_rep_horarios_pkey`
- **functions** adicionado (5): `public.ponto_rep_converter_dia(_dia_id uuid)`, `public.ponto_rep_posicao_para_batida(_pos text)`, `public.ponto_rep_processar_dias(_limite integer)`, `public.ponto_rep_reprocessar_periodo(_inicio date, _fim date)`, `public.reprocessar_ponto_relogio(_inicio date, _fim date, _empresa_id uuid)`
- **functions** alterado (3): `public.has_role(_user_id uuid, _role app_role)`, `public.pertence_a_empresa(_empresa_id uuid)`, `public.pode_gerir_rh(_empresa_id uuid)`
- **grants** adicionado (6): `public.ponto_rep_feriados:authenticated`, `public.ponto_rep_feriados:dp_mcp_role`, `public.ponto_rep_feriados:service_role`, `public.ponto_rep_horarios:authenticated`, `public.ponto_rep_horarios:dp_mcp_role`, `public.ponto_rep_horarios:service_role`
- **indexes** adicionado (6): `public.idx_ponto_rep_feriados_empresa_data`, `public.idx_ponto_rep_horarios_empresa`, `public.ponto_rep_feriados_dispositivo_codigo_key`, `public.ponto_rep_feriados_pkey`, `public.ponto_rep_horarios_dispositivo_codigo_dia_key`, `public.ponto_rep_horarios_pkey`
- **lints** adicionado (2): `policy_auth_fn_not_wrapped:public.ponto_rep_feriados.ponto_rep_feriados_select_rh`, `policy_auth_fn_not_wrapped:public.ponto_rep_horarios.ponto_rep_horarios_select_rh`
- **policies (RLS)** adicionado (2): `public.ponto_rep_feriados.ponto_rep_feriados_select_rh`, `public.ponto_rep_horarios.ponto_rep_horarios_select_rh`
- **tabelas** adicionado (2): `public.ponto_rep_feriados`, `public.ponto_rep_horarios`

## 2026-11-22 15:12 UTC

- **functions** alterado (2): `public.has_role(_user_id uuid, _role app_role)`, `public.pode_gerir_rh(_empresa_id uuid)`

## 2026-11-22 13:13 UTC

- **functions** alterado (2): `public.get_user_empresas(_user_id uuid)`, `public.pode_gerir_rh(_empresa_id uuid)`
- **indexes** adicionado (3): `public.idx_pix_lotes_folha_id`, `public.idx_ponto_rep_dias_lote_id`, `public.idx_ponto_rep_lotes_empresa_id`
- **lints** adicionado (1): `policy_auth_fn_not_wrapped:public.guias_fgts_digital.guias_fgts_digital_select`
- **lints** removido (4): `fk_without_index:public.pix_lotes.pix_lotes_folha_id_fkey`, `fk_without_index:public.ponto_rep_dias.ponto_rep_dias_lote_id_fkey`, `fk_without_index:public.ponto_rep_lotes.ponto_rep_lotes_empresa_id_fkey`, `policy_auth_fn_not_wrapped:public.guias_fgts_digital.Gestores e RH veem guias FGTS`
- **policies (RLS)** adicionado (4): `public.guias_fgts_digital.guias_fgts_digital_delete`, `public.guias_fgts_digital.guias_fgts_digital_insert`, `public.guias_fgts_digital.guias_fgts_digital_select`, `public.guias_fgts_digital.guias_fgts_digital_update`
- **policies (RLS)** removido (1): `public.guias_fgts_digital.Gestores e RH veem guias FGTS`

## 2026-11-22 12:18 UTC

- **colunas** adicionado (1): `public.ponto_rep_funcionarios.cpf_last4`
- **functions** adicionado (1): `public.fn_ponto_rep_funcionario_cpf_last4()`
- **grants** removido (1): `public.ponto_rep_funcionarios:authenticated`
- **indexes** adicionado (1): `public.ux_ponto_rep_funcionarios_colaborador_por_empresa`
- **triggers** adicionado (1): `public.ponto_rep_funcionarios.trg_ponto_rep_funcionario_cpf_last4`

## 2026-11-22 01:14 UTC

- **colunas** adicionado (13): `public.recibos_ferias.ativo`, `public.recibos_ferias.colaborador_id`, `public.recibos_ferias.created_at`, `public.recibos_ferias.created_by`, `public.recibos_ferias.data_fim`, `public.recibos_ferias.data_inicio`, `public.recibos_ferias.descricao`, `public.recibos_ferias.empresa_id`, `public.recibos_ferias.id`, `public.recibos_ferias.observacoes`, `public.recibos_ferias.updated_at`, `public.recibos_ferias.updated_by`, `public.recibos_ferias.valor`
- **constraints** adicionado (5): `public.recibos_ferias.recibos_ferias_colaborador_id_fkey`, `public.recibos_ferias.recibos_ferias_created_by_fkey`, `public.recibos_ferias.recibos_ferias_empresa_id_fkey`, `public.recibos_ferias.recibos_ferias_pkey`, `public.recibos_ferias.recibos_ferias_updated_by_fkey`
- **functions** adicionado (1): `public.recibos_ferias_validar()`
- **functions** alterado (3): `public.get_auth_empresa_id()`, `public.pode_gerir_rh(_empresa_id uuid)`, `public.update_updated_at_column()`
- **grants** adicionado (3): `public.recibos_ferias:authenticated`, `public.recibos_ferias:dp_mcp_role`, `public.recibos_ferias:service_role`
- **indexes** adicionado (3): `public.idx_recibos_ferias_colaborador`, `public.idx_recibos_ferias_empresa_data`, `public.recibos_ferias_pkey`
- **lints** adicionado (2): `fk_without_index:public.recibos_ferias.recibos_ferias_created_by_fkey`, `fk_without_index:public.recibos_ferias.recibos_ferias_updated_by_fkey`
- **policies (RLS)** adicionado (4): `public.recibos_ferias.recibos_ferias_rh_delete`, `public.recibos_ferias.recibos_ferias_rh_insert`, `public.recibos_ferias.recibos_ferias_rh_select`, `public.recibos_ferias.recibos_ferias_rh_update`
- **tabelas** adicionado (1): `public.recibos_ferias`
- **triggers** adicionado (2): `public.recibos_ferias.trg_recibos_ferias_updated_at`, `public.recibos_ferias.trg_recibos_ferias_validar`

## 2026-11-22 00:36 UTC

- **colunas** adicionado (10): `public.ponto_espelhos_papel.arquivo_path`, `public.ponto_espelhos_papel.colaborador_id`, `public.ponto_espelhos_papel.competencia`, `public.ponto_espelhos_papel.created_at`, `public.ponto_espelhos_papel.devolvido_em`, `public.ponto_espelhos_papel.empresa_id`, `public.ponto_espelhos_papel.id`, `public.ponto_espelhos_papel.observacao`, `public.ponto_espelhos_papel.registrado_por`, `public.ponto_espelhos_papel.updated_at`
- **constraints** adicionado (5): `public.ponto_espelhos_papel.ponto_espelhos_papel_colaborador_competencia_key`, `public.ponto_espelhos_papel.ponto_espelhos_papel_colaborador_id_fkey`, `public.ponto_espelhos_papel.ponto_espelhos_papel_competencia_mes_check`, `public.ponto_espelhos_papel.ponto_espelhos_papel_empresa_id_fkey`, `public.ponto_espelhos_papel.ponto_espelhos_papel_pkey`
- **functions** adicionado (12): `public.alertar_coletores_ponto_parados(p_agora timestamp with time zone)`, `public.bloquear_autoatendimento_quem_usa_relogio()`, `public.colaborador_usa_relogio()`, `public.colaborador_usa_relogio_por_id(_colaborador_id uuid)`, `public.definir_tipo_dia_justificativa_relogio(_justificativa_id uuid, _tipo_dia text)`, `public.desvincular_funcionario_relogio(_funcionario_id uuid)`, `public.gerar_token_coletor_ponto(_empresa_id uuid, _unidade text, _nome text)`, `public.ponto_espelhos_papel_validar()`, `public.ponto_rep_colaborador_usa_relogio(_colaborador_id uuid)`, `public.proteger_batida_relogio()`, `public.revogar_coletor_ponto(_dispositivo_id uuid)`, `public.vincular_funcionario_relogio(_funcionario_id uuid, _colaborador_id uuid)`
- **functions** alterado (6): `public.has_role(_user_id uuid, _role app_role)`, `public.pertence_a_empresa(_empresa_id uuid)`, `public.pode_gerir_pessoas(_empresa_id uuid)`, `public.pode_gerir_rh(_empresa_id uuid)`, `public.sou_o_colaborador(_colaborador_id uuid)`, `public.update_updated_at_column()`
- **grants** adicionado (3): `public.ponto_espelhos_papel:authenticated`, `public.ponto_espelhos_papel:dp_mcp_role`, `public.ponto_espelhos_papel:service_role`
- **indexes** adicionado (3): `public.idx_ponto_espelhos_papel_empresa_competencia`, `public.ponto_espelhos_papel_colaborador_competencia_key`, `public.ponto_espelhos_papel_pkey`
- **lints** adicionado (4): `policy_auth_fn_not_wrapped:public.ponto_espelhos_papel.ponto_espelhos_papel_delete_rh`, `policy_auth_fn_not_wrapped:public.ponto_espelhos_papel.ponto_espelhos_papel_insert_rh`, `policy_auth_fn_not_wrapped:public.ponto_espelhos_papel.ponto_espelhos_papel_select_rh`, `policy_auth_fn_not_wrapped:public.ponto_espelhos_papel.ponto_espelhos_papel_update_rh`
- **policies (RLS)** adicionado (4): `public.ponto_espelhos_papel.ponto_espelhos_papel_delete_rh`, `public.ponto_espelhos_papel.ponto_espelhos_papel_insert_rh`, `public.ponto_espelhos_papel.ponto_espelhos_papel_select_rh`, `public.ponto_espelhos_papel.ponto_espelhos_papel_update_rh`
- **realtime** adicionado (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_25`
- **realtime** removido (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_18`
- **tabelas** adicionado (1): `public.ponto_espelhos_papel`
- **triggers** adicionado (4): `public.batidas_ponto.trg_batida_relogio_autoatendimento`, `public.batidas_ponto.trg_batida_relogio_protecao`, `public.ponto_espelhos_papel.trg_ponto_espelhos_papel_updated_at`, `public.ponto_espelhos_papel.trg_ponto_espelhos_papel_validar`

## 2026-11-21 23:12 UTC

- **colunas** adicionado (73): `public.ponto_rep_dias.abono`, `public.ponto_rep_dias.abono_negativo`, `public.ponto_rep_dias.created_at`, `public.ponto_rep_dias.data`, `public.ponto_rep_dias.dispositivo_id`, `public.ponto_rep_dias.empresa_id`, `public.ponto_rep_dias.erro_processamento`, `public.ponto_rep_dias.folga`, `public.ponto_rep_dias.funcionario_codigo`, `public.ponto_rep_dias.hash_conteudo`, `public.ponto_rep_dias.horario_codigo`, `public.ponto_rep_dias.id`, `public.ponto_rep_dias.justificativa_abono`, `public.ponto_rep_dias.lote_id`, `public.ponto_rep_dias.marcacoes`, `public.ponto_rep_dias.neutro`, `public.ponto_rep_dias.processado_em`, `public.ponto_rep_dias.updated_at`, `public.ponto_rep_dispositivos.ativo`, `public.ponto_rep_dispositivos.created_at`, `public.ponto_rep_dispositivos.criado_por`, `public.ponto_rep_dispositivos.empresa_id`, `public.ponto_rep_dispositivos.id`, `public.ponto_rep_dispositivos.nome`, `public.ponto_rep_dispositivos.revogado_em`, `public.ponto_rep_dispositivos.token_hash`, `public.ponto_rep_dispositivos.token_prefixo`, `public.ponto_rep_dispositivos.ultima_marcacao_em`, `public.ponto_rep_dispositivos.ultimo_contato_em`, `public.ponto_rep_dispositivos.unidade`, `public.ponto_rep_dispositivos.updated_at`, `public.ponto_rep_dispositivos.versao_coletor`, `public.ponto_rep_funcionarios.codigo`, `public.ponto_rep_funcionarios.colaborador_id`, `public.ponto_rep_funcionarios.cpf`, `public.ponto_rep_funcionarios.created_at`, `public.ponto_rep_funcionarios.data_admissao`, `public.ponto_rep_funcionarios.data_desligamento`, `public.ponto_rep_funcionarios.dispositivo_id`, `public.ponto_rep_funcionarios.empresa_codigo` … (+33)
- **constraints** adicionado (26): `public.ponto_rep_dias.ponto_rep_dias_dispositivo_func_data_key`, `public.ponto_rep_dias.ponto_rep_dias_dispositivo_id_fkey`, `public.ponto_rep_dias.ponto_rep_dias_empresa_id_fkey`, `public.ponto_rep_dias.ponto_rep_dias_lote_id_fkey`, `public.ponto_rep_dias.ponto_rep_dias_marcacoes_array`, `public.ponto_rep_dias.ponto_rep_dias_pkey`, `public.ponto_rep_dispositivos.ponto_rep_dispositivos_empresa_id_fkey`, `public.ponto_rep_dispositivos.ponto_rep_dispositivos_empresa_unidade_key`, `public.ponto_rep_dispositivos.ponto_rep_dispositivos_pkey`, `public.ponto_rep_dispositivos.ponto_rep_dispositivos_token_hash_fmt`, `public.ponto_rep_dispositivos.ponto_rep_dispositivos_token_hash_key`, `public.ponto_rep_funcionarios.ponto_rep_funcionarios_colaborador_id_fkey`, `public.ponto_rep_funcionarios.ponto_rep_funcionarios_dispositivo_codigo_key`, `public.ponto_rep_funcionarios.ponto_rep_funcionarios_dispositivo_id_fkey`, `public.ponto_rep_funcionarios.ponto_rep_funcionarios_empresa_id_fkey`, `public.ponto_rep_funcionarios.ponto_rep_funcionarios_pkey`, `public.ponto_rep_funcionarios.ponto_rep_funcionarios_vinculo_metodo_check`, `public.ponto_rep_justificativas.ponto_rep_justificativas_dispositivo_codigo_key`, `public.ponto_rep_justificativas.ponto_rep_justificativas_dispositivo_id_fkey`, `public.ponto_rep_justificativas.ponto_rep_justificativas_empresa_id_fkey`, `public.ponto_rep_justificativas.ponto_rep_justificativas_pkey`, `public.ponto_rep_justificativas.ponto_rep_justificativas_tipo_dia_check`, `public.ponto_rep_lotes.ponto_rep_lotes_dispositivo_id_fkey`, `public.ponto_rep_lotes.ponto_rep_lotes_empresa_id_fkey`, `public.ponto_rep_lotes.ponto_rep_lotes_pkey`, `public.ponto_rep_lotes.ponto_rep_lotes_status_check`
- **functions** alterado (8): `public.criar_batida_da_divergencia_afdt(_divergencia_id uuid, _tipo text)`, `public.has_role(_user_id uuid, _role app_role)`, `public.pertence_a_empresa(_empresa_id uuid)`, `public.pode_gerir_pessoas(_empresa_id uuid)`, `public.pode_gerir_rh(_empresa_id uuid)`, `public.processar_ajuste_aprovado(p_solicitacao_id uuid)`, `public.registrar_batida_ponto(p_colaborador_id uuid, p_empresa_id uuid, p_data date, p_hora time without time zone, p_tipo text, p_origem text, p_latitude numeric, p_longitude numeric, p_precisao_metros integer, p_dispositivo_id text, p_dentro_raio boolean, p_timezone text, p_hash_integridade text, p_foto_biometria_url text, p_metadata jsonb)`, `public.sou_o_colaborador(_colaborador_id uuid)`
- **grants** adicionado (14): `public.ponto_rep_dias:authenticated`, `public.ponto_rep_dias:dp_mcp_role`, `public.ponto_rep_dias:service_role`, `public.ponto_rep_dispositivos:dp_mcp_role`, `public.ponto_rep_dispositivos:service_role`, `public.ponto_rep_funcionarios:authenticated`, `public.ponto_rep_funcionarios:dp_mcp_role`, `public.ponto_rep_funcionarios:service_role`, `public.ponto_rep_justificativas:authenticated`, `public.ponto_rep_justificativas:dp_mcp_role`, `public.ponto_rep_justificativas:service_role`, `public.ponto_rep_lotes:authenticated`, `public.ponto_rep_lotes:dp_mcp_role`, `public.ponto_rep_lotes:service_role`
- **indexes** adicionado (16): `public.idx_ponto_rep_dias_empresa_data`, `public.idx_ponto_rep_dias_pendentes`, `public.idx_ponto_rep_funcionarios_colaborador`, `public.idx_ponto_rep_funcionarios_empresa`, `public.idx_ponto_rep_justificativas_empresa`, `public.idx_ponto_rep_lotes_dispositivo_recebido`, `public.ponto_rep_dias_dispositivo_func_data_key`, `public.ponto_rep_dias_pkey`, `public.ponto_rep_dispositivos_empresa_unidade_key`, `public.ponto_rep_dispositivos_pkey`, `public.ponto_rep_dispositivos_token_hash_key`, `public.ponto_rep_funcionarios_dispositivo_codigo_key`, `public.ponto_rep_funcionarios_pkey`, `public.ponto_rep_justificativas_dispositivo_codigo_key`, `public.ponto_rep_justificativas_pkey`, `public.ponto_rep_lotes_pkey`
- **lints** adicionado (7): `fk_without_index:public.ponto_rep_dias.ponto_rep_dias_lote_id_fkey`, `fk_without_index:public.ponto_rep_lotes.ponto_rep_lotes_empresa_id_fkey`, `policy_auth_fn_not_wrapped:public.ponto_rep_dias.ponto_rep_dias_select_rh`, `policy_auth_fn_not_wrapped:public.ponto_rep_dispositivos.ponto_rep_dispositivos_select_rh`, `policy_auth_fn_not_wrapped:public.ponto_rep_funcionarios.ponto_rep_funcionarios_select_rh`, `policy_auth_fn_not_wrapped:public.ponto_rep_justificativas.ponto_rep_justificativas_select_rh`, `policy_auth_fn_not_wrapped:public.ponto_rep_lotes.ponto_rep_lotes_select_rh`
- **policies (RLS)** adicionado (5): `public.ponto_rep_dias.ponto_rep_dias_select_rh`, `public.ponto_rep_dispositivos.ponto_rep_dispositivos_select_rh`, `public.ponto_rep_funcionarios.ponto_rep_funcionarios_select_rh`, `public.ponto_rep_justificativas.ponto_rep_justificativas_select_rh`, `public.ponto_rep_lotes.ponto_rep_lotes_select_rh`
- **tabelas** adicionado (5): `public.ponto_rep_dias`, `public.ponto_rep_dispositivos`, `public.ponto_rep_funcionarios`, `public.ponto_rep_justificativas`, `public.ponto_rep_lotes`

## 2026-11-21 22:12 UTC

- **functions** alterado (1): `public.pode_gerir_pessoas(_empresa_id uuid)`
- **roles** alterado (1): `postgres`

## 2026-11-21 14:12 UTC

- **realtime** removido (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_17`

## 2026-11-21 12:18 UTC

- **realtime** adicionado (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_24`

## 2026-11-20 00:35 UTC

- **realtime** adicionado (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_23`
- **realtime** removido (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_16`

## 2026-11-19 21:12 UTC

- **tabelas** alterado (1): `public.dp_audit_log`

## 2026-11-19 20:15 UTC

- **functions** alterado (3): `public.dp_audit_log_immutable()`, `public.dp_audit_log_prevent_future()`, `public.dp_create_next_partition()`

## 2026-11-19 16:15 UTC

- **functions** alterado (1): `public.pode_gerir_pessoas(_empresa_id uuid)`

## 2026-11-19 15:14 UTC

- **functions** alterado (3): `public.log_audit_change()`, `public.pode_gerir_pessoas(_empresa_id uuid)`, `public.pode_gerir_rh(_empresa_id uuid)`
- **policies (RLS)** adicionado (1): `public.audit_log.audit_log_rh_read_empresa`

## 2026-11-19 13:14 UTC

- **functions** adicionado (1): `public.onboarding_log_audit_change()`
- **triggers** adicionado (2): `public.onboarding_colaborador.audit_onboarding_colaborador`, `public.onboarding_tarefas.audit_onboarding_tarefas`

## 2026-11-19 12:19 UTC

- **functions** adicionado (1): `public.ferias_bloquear_aprovacao_rh_sem_rh()`
- **functions** alterado (3): `public.fn_consignado_valida_margem()`, `public.pode_gerir_pessoas(_empresa_id uuid)`, `public.pode_gerir_rh(_empresa_id uuid)`
- **policies (RLS)** adicionado (1): `public.ferias.ferias_gestor_update`
- **triggers** adicionado (1): `public.ferias.trg_ferias_bloquear_aprovacao_rh_sem_rh`

## 2026-11-19 02:18 UTC

- **functions** adicionado (1): `public.pagar_desligamento(_desligamento_id uuid, _comprovante_url text, _actor_id uuid)`
- **functions** removido (1): `public.pagar_desligamento(_desligamento_id uuid, _comprovante_url text)`
- **functions** alterado (2): `public.is_admin(_user_id uuid)`, `public.pode_gerir_rh_para(_user_id uuid, _empresa_id uuid)`
- **realtime** removido (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_15`

## 2026-11-19 01:14 UTC

- **functions** adicionado (1): `public.fn_consignado_valida_margem()`
- **lints** removido (1): `policy_auth_fn_not_wrapped:public.whatsapp_config.Empresas gerenciam seu próprio WhatsApp`
- **policies (RLS)** adicionado (1): `public.whatsapp_config.whatsapp_config_admin_rh`
- **policies (RLS)** removido (1): `public.whatsapp_config.Empresas gerenciam seu próprio WhatsApp`
- **tabelas** alterado (1): `public.ninebox_permissoes_homologacao`
- **triggers** adicionado (1): `public.emprestimos_consignados.trg_consignado_valida_margem`

## 2026-11-19 00:39 UTC

- **functions** alterado (3): `public.is_admin(_user_id uuid)`, `public.pode_gerir_rh(_empresa_id uuid)`, `public.pode_gerir_rh_para(_user_id uuid, _empresa_id uuid)`
- **realtime** adicionado (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_22`

## 2026-11-18 17:13 UTC

- **colunas** alterado (9): `public.asos.empresa_id`, `public.batidas_ponto.empresa_id`, `public.beneficios.empresa_id`, `public.colaboradores.empresa_id`, `public.contas_bancarias.empresa_id`, `public.desligamentos.empresa_id`, `public.despesas.empresa_id`, `public.ferias.empresa_id`, `public.folhas_pagamento.empresa_id`
- **functions** alterado (3): `public.aplicar_medida_folha_ponto(p_medida_id uuid)`, `public.dp_sync_empresa_from_colaborador()`, `public.trg_medida_aplicada_integrar()`
- **triggers** adicionado (1): `public.desligamentos.trg_sync_empresa_colaborador`

## 2026-11-18 16:15 UTC

- **colunas** alterado (2): `public.faltas.status`, `public.faltas.tipo`

## 2026-11-18 15:13 UTC

- **functions** alterado (1): `public.get_auth_empresa_id()`
- **lints** removido (5): `policy_auth_fn_not_wrapped:public.candidatos.Multi-tenant access`, `policy_auth_fn_not_wrapped:public.candidaturas.Multi-tenant access`, `policy_auth_fn_not_wrapped:public.onboarding_colaborador.Multi-tenant access`, `policy_auth_fn_not_wrapped:public.onboarding_tarefas.Multi-tenant access`, `policy_auth_fn_not_wrapped:public.vagas.Multi-tenant access`
- **policies (RLS)** removido (5): `public.candidatos.Multi-tenant access`, `public.candidaturas.Multi-tenant access`, `public.onboarding_colaborador.Multi-tenant access`, `public.onboarding_tarefas.Multi-tenant access`, `public.vagas.Multi-tenant access`

## 2026-11-18 10:14 UTC

- **colunas** adicionado (1): `public.govbr_auth_state.user_id`
- **constraints** adicionado (1): `public.govbr_auth_state.govbr_auth_state_user_id_fkey`
- **indexes** adicionado (1): `public.idx_govbr_auth_state_user_id`

## 2026-11-18 06:23 UTC

- **functions** alterado (3): `public.get_user_empresas(_user_id uuid)`, `public.is_admin(_user_id uuid)`, `public.user_empresa_id()`

## 2026-11-18 05:15 UTC

- **functions** alterado (1): `public.is_admin(_user_id uuid)`

## 2026-11-18 04:16 UTC

- **colunas** adicionado (7): `public.colaborador_lotacoes.colaborador_id`, `public.colaborador_lotacoes.created_at`, `public.colaborador_lotacoes.empresa_id`, `public.colaborador_lotacoes.id`, `public.colaborador_lotacoes.lotacao_id`, `public.colaborador_lotacoes.principal`, `public.colaborador_lotacoes.updated_at`
- **colunas** alterado (1): `public.lotacoes.colaborador_id`
- **constraints** adicionado (5): `public.colaborador_lotacoes.colaborador_lotacoes_colaborador_id_fkey`, `public.colaborador_lotacoes.colaborador_lotacoes_empresa_id_fkey`, `public.colaborador_lotacoes.colaborador_lotacoes_lotacao_id_fkey`, `public.colaborador_lotacoes.colaborador_lotacoes_pkey`, `public.colaborador_lotacoes.colaborador_lotacoes_vinculo_unico`
- **functions** adicionado (1): `public.colaborador_lotacoes_valida_tenant()`
- **functions** alterado (2): `public.get_auth_empresa_id()`, `public.rls_tenant_or_admin(row_empresa_id uuid)`
- **grants** adicionado (2): `public.colaborador_lotacoes:dp_mcp_role`, `public.colaborador_lotacoes:service_role`
- **indexes** adicionado (6): `public.colaborador_lotacoes_pkey`, `public.colaborador_lotacoes_principal_unica`, `public.colaborador_lotacoes_vinculo_unico`, `public.idx_colaborador_lotacoes_colaborador`, `public.idx_colaborador_lotacoes_empresa`, `public.idx_colaborador_lotacoes_lotacao`
- **policies (RLS)** adicionado (1): `public.colaborador_lotacoes.colaborador_lotacoes_tenant`
- **tabelas** adicionado (1): `public.colaborador_lotacoes`
- **triggers** adicionado (1): `public.colaborador_lotacoes.trg_colaborador_lotacoes_valida_tenant`

## 2026-11-18 01:15 UTC

- **realtime** adicionado (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_21`
- **realtime** removido (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_14`

## 2026-11-18 00:35 UTC

- **functions** alterado (43): `public.assinar_desligamento(_desligamento_id uuid, _parte text)`, `public.assinar_espelho_ponto(_colaborador_id uuid, _competencia text, _ip inet, _user_agent text)`, `public.calculate_lockout_duration(attempts integer)`, `public.contrato_assinar_por_token(p_token text, p_cpf text, p_nome_completo text, p_ip inet, p_user_agent text)`, `public.contrato_consultar_por_token(p_token text)`, `public.contrato_gerar_token_assinatura(p_contrato_id uuid, p_email text, p_cpf text, p_validade_dias integer)`, `public.contrato_preview_url_por_token(p_token text)`, `public.dp_assert_rls(p_table text)`, `public.dp_audit_log_immutable()`, `public.dp_audit_log_prevent_future()`, `public.dp_catalog_pii(p_table text, p_column text, p_sensitivity dp_pii_sensitivity, p_category text, p_basis text, p_retention integer)`, `public.dp_check_log_rotation()`, `public.dp_check_rls_index_coverage()`, `public.dp_connection_health()`, `public.dp_create_next_partition()`, `public.dp_decrypt_pii(p_ciphertext text, p_key text)`, `public.dp_encrypt_pii(p_plaintext text, p_key text)`, `public.dp_has_role(p_role dp_user_role)`, `public.dp_hash_pii(p_value text, p_context text)`, `public.dp_missing_indexes()`, `public.dp_post_migration_check(p_expected_version text)`, `public.dp_pre_deploy_gate()`, `public.dp_require_role(p_role dp_user_role)`, `public.dp_run_retention(p_id uuid)`, `public.dp_set_updated_at()`, `public.dp_soft_delete_trigger()`, `public.dp_table_template(p_name text)`, `public.dp_track_pii_access()`, `public.fill_recrutamento_child_empresa()`, `public.fill_treinamento_certificados_empresa()`, `public.fill_treinamento_instancias_empresa()`, `public.gerar_hash_batida_ponto()`, `public.gerar_hash_ponto()`, `public.gerar_relatorio_conformidade_ponto()`, `public.get_personnel_cost_projection(p_empresa_id uuid, p_months integer)`, `public.medida_gerar_link_ciencia(p_medida_id uuid)`, `public.medida_registrar_ciencia_publica(p_token text, p_acao text, p_motivo_recusa text, p_ip text, p_user_agent text, p_geo jsonb)`, `public.processar_ajuste_aprovado(p_solicitacao_id uuid)`, `public.rls_tenant_or_admin(row_empresa_id uuid)`, `public.sst_regimento_assinar(p_documento_id uuid, p_colaborador_id uuid, p_ip text, p_user_agent text)` … (+3)

## 2026-11-17 21:17 UTC

- **lints** adicionado (8): `policy_auth_fn_not_wrapped:storage.objects.afastamentos_insert_authenticated`, `policy_auth_fn_not_wrapped:storage.objects.afastamentos_select_authenticated`, `policy_auth_fn_not_wrapped:storage.objects.afastamentos_update_authenticated`, `policy_auth_fn_not_wrapped:storage.objects.docs_colab_insert_authenticated`, `policy_auth_fn_not_wrapped:storage.objects.docs_colab_select_authenticated`, `policy_auth_fn_not_wrapped:storage.objects.documentos_insert_authenticated`, `policy_auth_fn_not_wrapped:storage.objects.documentos_select_authenticated`, `policy_auth_fn_not_wrapped:storage.objects.documentos_update_authenticated`
- **policies (RLS)** adicionado (8): `storage.objects.afastamentos_insert_authenticated`, `storage.objects.afastamentos_select_authenticated`, `storage.objects.afastamentos_update_authenticated`, `storage.objects.docs_colab_insert_authenticated`, `storage.objects.docs_colab_select_authenticated`, `storage.objects.documentos_insert_authenticated`, `storage.objects.documentos_select_authenticated`, `storage.objects.documentos_update_authenticated`

## 2026-11-17 20:14 UTC

- **colunas** adicionado (6): `public.documentos.mime_type`, `public.documentos.nome_arquivo`, `public.documentos.storage_path`, `public.documentos.tamanho`, `public.documentos_pessoais_arquivos.mime_type`, `public.documentos_pessoais_arquivos.storage_path`
- **functions** alterado (3): `public.log_audit_change()`, `public.storage_path_empresa_id(p_name text)`, `public.user_belongs_to_empresa(_user_id uuid, _empresa_id uuid)`
- **indexes** adicionado (1): `public.idx_onboarding_kits_empresa_id`
- **policies (RLS)** adicionado (2): `storage.objects.docs_colab_delete_rh_admin`, `storage.objects.documentos_delete_rh_admin`
- **triggers** adicionado (1): `public.tarefas_onboarding.audit_tarefas_onboarding`

## 2026-11-17 18:17 UTC

- **functions** alterado (5): `public.get_auth_empresa_id()`, `public.get_user_empresas(_user_id uuid)`, `public.log_audit_change()`, `public.pode_gerir_rh(_empresa_id uuid)`, `public.storage_path_empresa_id(p_name text)`

## 2026-11-17 02:19 UTC

- **realtime** removido (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_13`

## 2026-11-17 01:15 UTC

- **realtime** adicionado (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_20`

## 2026-11-16 21:13 UTC

- **functions** alterado (7): `public.backfill_training_image_requests(p_limit integer)`, `public.claim_training_image(p_empresa_id uuid, p_content_type text, p_content_id uuid, p_content_hash text, p_prompt_version text, p_max_attempts integer, p_stale_after interval)`, `public.claim_training_image_requests(p_limit integer)`, `public.edge_rate_limit_check(p_key text, p_limit integer, p_window_sec integer, p_now bigint)`, `public.edge_rate_limit_check_dual(p_empresa_key text, p_empresa_limit integer, p_usuario_key text, p_usuario_limit integer, p_window_sec integer, p_now bigint)`, `public.finish_training_image_request(p_id uuid, p_status text, p_error text, p_retry_after_seconds integer)`, `public.set_training_image_autoqueue(p_enabled boolean)`

## 2026-11-16 14:29 UTC

- **colunas** adicionado (10): `public.provisoes_competencia_tributaria.competencia`, `public.provisoes_competencia_tributaria.empresa_id`, `public.provisoes_competencia_tributaria.encargos_aliquota_bps`, `public.provisoes_competencia_tributaria.regime_tributario`, `public.provisoes_competencia_tributaria.registrado_em`, `public.provisoes_competencia_tributaria.registrado_por`, `public.provisoes_competencia_tributaria.simples_anexo`, `public.provisoes_mensais.encargos_aliquota_bps`, `public.provisoes_mensais.regime_tributario`, `public.provisoes_mensais.simples_anexo`
- **constraints** adicionado (4): `public.provisoes_competencia_tributaria.provisoes_competencia_tributaria_bps_faixa`, `public.provisoes_competencia_tributaria.provisoes_competencia_tributaria_empresa_id_fkey`, `public.provisoes_competencia_tributaria.provisoes_competencia_tributaria_pkey`, `public.provisoes_mensais.provisoes_mensais_encargos_aliquota_bps_faixa`
- **functions** alterado (3): `public.get_user_empresas(_user_id uuid)`, `public.is_admin(_user_id uuid)`, `public.replace_monthly_provisions(p_empresa_id uuid, p_competencia text, p_rows jsonb, p_user_id uuid, p_audit_data jsonb)`
- **grants** adicionado (3): `public.provisoes_competencia_tributaria:authenticated`, `public.provisoes_competencia_tributaria:dp_mcp_role`, `public.provisoes_competencia_tributaria:service_role`
- **indexes** adicionado (1): `public.provisoes_competencia_tributaria_pkey`
- **lints** adicionado (1): `policy_auth_fn_not_wrapped:public.provisoes_competencia_tributaria.provisoes_competencia_tributaria_tenant_select`
- **policies (RLS)** adicionado (1): `public.provisoes_competencia_tributaria.provisoes_competencia_tributaria_tenant_select`
- **realtime** removido (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_12`
- **tabelas** adicionado (1): `public.provisoes_competencia_tributaria`

## 2026-11-16 13:34 UTC

- **colunas** alterado (4): `public.feedbacks_360_consolidacoes.desempenho_aprovado`, `public.feedbacks_360_consolidacoes.desempenho_proposto`, `public.feedbacks_360_consolidacoes.potencial_aprovado`, `public.feedbacks_360_consolidacoes.potencial_proposto`
- **functions** alterado (22): `public.bloquear_exclusao_ciclo_com_dependencias()`, `public.colaborador_id_do_usuario(p_empresa_id uuid)`, `public.criar_feedback_seguro(p_empresa_id uuid, p_avaliado_id uuid, p_ciclo_id uuid, p_tipo text, p_nota_geral numeric, p_potencial numeric, p_avaliador_id uuid, p_pontos_fortes text, p_pontos_melhoria text, p_comentarios text, p_idempotencia text)`, `public.decidir_aprovacao_gestor(p_colaborador_id uuid, p_ciclo_id uuid, p_decisao text, p_justificativa text, p_idempotencia text)`, `public.editar_feedback_seguro(p_feedback_id uuid, p_avaliado_id uuid, p_avaliador_id uuid, p_ciclo_id uuid, p_tipo text, p_nota numeric, p_potencial numeric, p_pontos_fortes text, p_pontos_melhoria text, p_comentarios text, p_idempotencia text)`, `public.enviar_avaliacao_ao_gestor(p_colaborador_id uuid, p_ciclo_id uuid, p_idempotencia text)`, `public.finalizar_feedback(p_feedback_id uuid, p_acao text, p_motivo text, p_idempotencia text)`, `public.listar_historico_feedback(p_feedback_id uuid)`, `public.pode_aprovar_colaborador(p_colaborador_id uuid)`, `public.pode_editar_colaborador(p_colaborador_id uuid)`, `public.pode_editar_feedback(p_feedback_id uuid)`, `public.pode_finalizar_feedback(p_feedback_id uuid)`, `public.pode_gerir_avaliacoes()`, `public.pode_validar_potencial()`, `public.sincronizar_consolidacao_avaliacao(p_colaborador_id uuid, p_ciclo_id uuid, p_por uuid)`, `public.situacao_aprovacao(p_colaborador_id uuid, p_ciclo_id uuid)`, `public.tg_audit_log_enriquecer_feedback()`, `public.tg_feedbacks_360_revisao()`, `public.trg_feedbacks_360_consolidacao()`, `public.validar_potencial_avaliacao(p_feedback_id uuid, p_idempotencia text, p_observacao text)`, `public.versao_avaliacao_feedback(p_feedback_id uuid)`, `public.versao_consolidada_avaliacao(p_colaborador_id uuid, p_ciclo_id uuid)`
- **grants** alterado (2): `public.feedbacks_360:anon`, `public.feedbacks_360:authenticated`
- **lints** removido (1): `policy_auth_fn_not_wrapped:public.feedbacks_360.feedbacks_360_insert`
- **policies (RLS)** removido (1): `public.feedbacks_360.feedbacks_360_insert`
- **policies (RLS)** alterado (1): `public.feedbacks_360.feedbacks_360_select`
- **tabelas** alterado (1): `public.feedbacks_360`
- **triggers** alterado (1): `public.feedbacks_360.trg_feedbacks_360_consolidacao`

## 2026-11-16 12:29 UTC

- **functions** alterado (8): `public.edge_rate_limit_check_dual(p_empresa_key text, p_empresa_limit integer, p_usuario_key text, p_usuario_limit integer, p_window_sec integer, p_now bigint)`, `public.enqueue_training_image_request()`, `public.is_admin(_user_id uuid)`, `public.set_training_image_autoqueue(p_enabled boolean)`, `public.training_images_track_outcomes()`, `public.update_updated_at_column()`, `public.user_belongs_to_empresa(_user_id uuid, _empresa_id uuid)`, `public.versao_consolidada_avaliacao(p_colaborador_id uuid, p_ciclo_id uuid)`

## 2026-11-16 11:16 UTC

- **functions** alterado (9): `public.decidir_aprovacao_gestor(p_colaborador_id uuid, p_ciclo_id uuid, p_decisao text, p_justificativa text, p_idempotencia text)`, `public.enviar_avaliacao_ao_gestor(p_colaborador_id uuid, p_ciclo_id uuid, p_idempotencia text)`, `public.finalizar_feedback_base(p_feedback_id uuid, p_acao text, p_motivo text, p_idempotencia text)`, `public.get_user_empresas(_user_id uuid)`, `public.pode_aprovar_colaborador(p_colaborador_id uuid)`, `public.sincronizar_consolidacao_avaliacao(p_colaborador_id uuid, p_ciclo_id uuid, p_por uuid)`, `public.situacao_aprovacao(p_colaborador_id uuid, p_ciclo_id uuid)`, `public.versao_avaliacao_feedback(p_feedback_id uuid)`, `public.versao_consolidada_avaliacao(p_colaborador_id uuid, p_ciclo_id uuid)`
- **realtime** adicionado (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_19`

## 2026-11-15 18:15 UTC

- **functions** alterado (1): `public.eh_feriado_fixo_br(p_data date)`

## 2026-11-15 17:11 UTC

- **functions** alterado (27): `public.bloquear_exclusao_ciclo_com_dependencias()`, `public.colaborador_id_do_usuario(p_empresa_id uuid)`, `public.criar_feedback_seguro(p_empresa_id uuid, p_avaliado_id uuid, p_ciclo_id uuid, p_tipo text, p_nota_geral numeric, p_potencial numeric, p_avaliador_id uuid, p_pontos_fortes text, p_pontos_melhoria text, p_comentarios text, p_idempotencia text)`, `public.decidir_aprovacao_gestor(p_colaborador_id uuid, p_ciclo_id uuid, p_decisao text, p_justificativa text, p_idempotencia text)`, `public.editar_feedback_seguro(p_feedback_id uuid, p_avaliado_id uuid, p_avaliador_id uuid, p_ciclo_id uuid, p_tipo text, p_nota numeric, p_potencial numeric, p_pontos_fortes text, p_pontos_melhoria text, p_comentarios text, p_idempotencia text)`, `public.enviar_avaliacao_ao_gestor(p_colaborador_id uuid, p_ciclo_id uuid, p_idempotencia text)`, `public.finalizar_feedback(p_feedback_id uuid, p_acao text, p_motivo text, p_idempotencia text)`, `public.finalizar_feedback_base(p_feedback_id uuid, p_acao text, p_motivo text, p_idempotencia text)`, `public.get_audit_trail(p_empresa_id uuid, p_limit integer, p_before timestamp with time zone, p_tabela text, p_registro_id text, p_tabelas text[], p_before_id uuid)`, `public.get_user_empresas(_user_id uuid)`, `public.listar_auditoria(p_empresa_id uuid, p_tabela text, p_acao text, p_registro_id text, p_data_inicio timestamp with time zone, p_data_fim timestamp with time zone, p_limite integer)`, `public.listar_historico_feedback(p_feedback_id uuid)`, `public.pode_aprovar_colaborador(p_colaborador_id uuid)`, `public.pode_editar_colaborador(p_colaborador_id uuid)`, `public.pode_editar_feedback(p_feedback_id uuid)`, `public.pode_finalizar_feedback(p_feedback_id uuid)`, `public.pode_gerir_avaliacoes()`, `public.pode_validar_potencial()`, `public.rls_tenant_or_admin(row_empresa_id uuid)`, `public.sincronizar_consolidacao_avaliacao(p_colaborador_id uuid, p_ciclo_id uuid, p_por uuid)`, `public.situacao_aprovacao(p_colaborador_id uuid, p_ciclo_id uuid)`, `public.tg_audit_log_enriquecer_feedback()`, `public.tg_feedbacks_360_revisao()`, `public.trg_feedbacks_360_consolidacao()`, `public.validar_potencial_avaliacao(p_feedback_id uuid, p_idempotencia text, p_observacao text)`, `public.versao_avaliacao_feedback(p_feedback_id uuid)`, `public.versao_consolidada_avaliacao(p_colaborador_id uuid, p_ciclo_id uuid)`

## 2026-11-15 15:12 UTC

- **realtime** removido (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_11`

## 2026-11-15 14:12 UTC

- **realtime** adicionado (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_18`

## 2026-11-14 12:29 UTC

- **functions** alterado (11): `public.bloquear_aprovacao_ponto_sem_rh()`, `public.fn_auto_generate_training_certificate()`, `public.fn_pensoes_set_empresa()`, `public.fn_update_admissao_checklist()`, `public.get_user_empresas(_user_id uuid)`, `public.is_admin(_user_id uuid)`, `public.pertence_a_empresa(_empresa_id uuid)`, `public.pode_gerir_pessoas(_empresa_id uuid)`, `public.pode_gerir_rh(_empresa_id uuid)`, `public.process_ferias_audit()`, `public.update_updated_at_column()`

## 2026-11-14 12:11 UTC

- **colunas** adicionado (16): `public.auth_gov_br_sessions.updated_at`, `public.blocked_ips.updated_at`, `public.controle_acesso.updated_at`, `public.documentos_admissao.updated_at`, `public.documentos_assinatura.updated_at`, `public.documentos_colaborador.updated_at`, `public.escalas_trabalho.updated_at`, `public.ferias_solicitacoes.updated_at`, `public.notificacoes.updated_at`, `public.onboarding_tarefas.updated_at`, `public.onboarding_templates.updated_at`, `public.pensoes.empresa_id`, `public.periodos_ponto.updated_at`, `public.rubricas_folha.updated_at`, `public.seguros_vida.updated_at`, `public.treinamentos.updated_at`
- **constraints** adicionado (1): `public.pensoes.pensoes_empresa_id_fkey`
- **functions** adicionado (2): `public.bloquear_aprovacao_ponto_sem_rh()`, `public.fn_pensoes_set_empresa()`
- **functions** alterado (4): `public.fn_auto_generate_training_certificate()`, `public.fn_update_admissao_checklist()`, `public.pode_gerir_pessoas(_empresa_id uuid)`, `public.process_ferias_audit()`
- **grants** removido (8): `public.dp_audit_log:anon`, `public.dp_audit_log_2026_07:anon`, `public.dp_audit_log_2026_08:anon`, `public.dp_audit_log_2026_09:anon`, `public.dp_audit_log_2026_10:anon`, `public.dp_audit_log_2026_11:anon`, `public.dp_audit_log_2026_12:anon`, `public.dp_audit_log_default:anon`
- **grants** alterado (10): `public.dp_audit_log:authenticated`, `public.dp_audit_log_2026_07:authenticated`, `public.dp_audit_log_2026_08:authenticated`, `public.dp_audit_log_2026_09:authenticated`, `public.dp_audit_log_2026_10:authenticated`, `public.dp_audit_log_2026_11:authenticated`, `public.dp_audit_log_2026_12:authenticated`, `public.dp_audit_log_colaborador:authenticated`, `public.dp_audit_log_default:authenticated`, `public.dp_audit_log_rh:authenticated`
- **indexes** adicionado (2): `public.idx_pensoes_empresa_ativo`, `public.idx_pensoes_empresa_id`
- **lints** adicionado (6): `policy_auth_fn_not_wrapped:public.canal_etica.canal_etica_admin_delete`, `policy_auth_fn_not_wrapped:public.comunicados.comunicados_tenant_select`, `policy_auth_fn_not_wrapped:public.convenios.convenios_tenant_select`, `policy_auth_fn_not_wrapped:public.departamentos.departamentos_tenant_select`, `policy_auth_fn_not_wrapped:public.pensoes.pensoes_tenant_select`, `policy_auth_fn_not_wrapped:public.seguros_vida.seguros_vida_tenant_select`
- **lints** removido (7): `policy_auth_fn_not_wrapped:public.comunicados.empresa_comunicados`, `policy_auth_fn_not_wrapped:public.convenios.tenant_convenios`, `policy_auth_fn_not_wrapped:public.departamentos.tenant_departamentos`, `policy_auth_fn_not_wrapped:public.pensoes.tenant_pensoes`, `policy_auth_fn_not_wrapped:public.premiacoes_campanhas.Users can manage their own company campaigns`, `policy_auth_fn_not_wrapped:public.premiacoes_campanhas.Users can view their own company campaigns`, `policy_auth_fn_not_wrapped:public.seguros_vida.tenant_seguros_vida`
- **policies (RLS)** adicionado (25): `public.canal_etica.canal_etica_admin_delete`, `public.canal_etica.canal_etica_rh_select`, `public.canal_etica.canal_etica_rh_update`, `public.comunicados.comunicados_rh_delete`, `public.comunicados.comunicados_rh_insert`, `public.comunicados.comunicados_rh_update`, `public.comunicados.comunicados_tenant_select`, `public.convenios.convenios_rh_delete`, `public.convenios.convenios_rh_insert`, `public.convenios.convenios_rh_update`, `public.convenios.convenios_tenant_select`, `public.departamentos.departamentos_rh_delete`, `public.departamentos.departamentos_rh_insert`, `public.departamentos.departamentos_rh_update`, `public.departamentos.departamentos_tenant_select`, `public.pensoes.pensoes_rh_delete`, `public.pensoes.pensoes_rh_insert`, `public.pensoes.pensoes_rh_update`, `public.pensoes.pensoes_tenant_select`, `public.premiacoes_campanhas.premiacoes_campanhas_rh_manage`, `public.premiacoes_campanhas.premiacoes_campanhas_tenant_select`, `public.seguros_vida.seguros_vida_rh_delete`, `public.seguros_vida.seguros_vida_rh_insert`, `public.seguros_vida.seguros_vida_rh_update`, `public.seguros_vida.seguros_vida_tenant_select`
- **policies (RLS)** removido (9): `public.canal_etica.canal_etica_rh_manage`, `public.cnab_remessas.cnab_remessas_tenant_read`, `public.comunicados.empresa_comunicados`, `public.convenios.tenant_convenios`, `public.departamentos.tenant_departamentos`, `public.pensoes.tenant_pensoes`, `public.premiacoes_campanhas.Users can manage their own company campaigns`, `public.premiacoes_campanhas.Users can view their own company campaigns`, `public.seguros_vida.tenant_seguros_vida`
- **triggers** adicionado (2): `public.pensoes.trg_pensoes_set_empresa`, `public.registros_ponto.tr_bloquear_aprovacao_ponto_sem_rh`

## 2026-11-14 00:21 UTC

- **realtime** adicionado (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_17`
- **realtime** removido (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_10`

## 2026-11-13 21:00 UTC

- **colunas** adicionado (1): `public.planos_saude.updated_at`
- **functions** alterado (5): `public.decrypt_dados_bancarios_tenant(p_ciphertext text, p_empresa_id uuid)`, `public.is_admin(_user_id uuid)`, `public.notificar_ferias_pagamento_d5()`, `public.pode_gerir_rh(_empresa_id uuid)`, `public.update_updated_at_column()`
- **lints** removido (1): `view_security_definer:public.contas_bancarias_decrypted`
- **views** alterado (1): `public.contas_bancarias_decrypted`

## 2026-11-13 11:01 UTC

- **functions** alterado (7): `public.admin_associar_usuario_empresa(p_user_id uuid, p_empresa_id uuid, p_is_default boolean)`, `public.deadline_legal_pagamento_ferias(p_data_inicio date)`, `public.eh_feriado_fixo_br(p_data date)`, `public.get_my_user_empresas()`, `public.pode_gerir_pessoas_para(_user_id uuid, _empresa_id uuid)`, `public.pode_gerir_rh_para(_user_id uuid, _empresa_id uuid)`, `public.set_own_default_empresa(p_empresa_id uuid)`

## 2026-11-13 02:42 UTC

- **realtime** removido (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_09`

## 2026-11-13 01:13 UTC

- **realtime** adicionado (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_16`

## 2026-11-12 13:21 UTC

- **functions** alterado (7): `public.admin_associar_usuario_empresa(p_user_id uuid, p_empresa_id uuid, p_is_default boolean)`, `public.get_my_user_empresas()`, `public.has_role(_user_id uuid, _role app_role)`, `public.is_admin(_user_id uuid)`, `public.pode_gerir_pessoas_para(_user_id uuid, _empresa_id uuid)`, `public.pode_gerir_rh_para(_user_id uuid, _empresa_id uuid)`, `public.set_own_default_empresa(p_empresa_id uuid)`

## 2026-11-12 04:53 UTC

- **lints** adicionado (1): `rls_no_policies:public.medidas_ciencia_tokens`
- **lints** removido (2): `policy_auth_fn_not_wrapped:public.medidas_ciencia_tokens.RH gera tokens da empresa`, `policy_auth_fn_not_wrapped:public.medidas_ciencia_tokens.RH visualiza tokens da empresa`
- **policies (RLS)** removido (2): `public.medidas_ciencia_tokens.RH gera tokens da empresa`, `public.medidas_ciencia_tokens.RH visualiza tokens da empresa`

## 2026-11-12 04:10 UTC

- **realtime** removido (5): `supabase_realtime_messages_publication:realtime.messages_2026_11_04`, `supabase_realtime_messages_publication:realtime.messages_2026_11_05`, `supabase_realtime_messages_publication:realtime.messages_2026_11_06`, `supabase_realtime_messages_publication:realtime.messages_2026_11_07`, `supabase_realtime_messages_publication:realtime.messages_2026_11_08`

## 2026-11-12 03:27 UTC

- **functions** adicionado (1): `public.pode_gerir_config_ponto(_empresa_id uuid)`
- **functions** alterado (4): `public.has_role(_user_id uuid, _role app_role)`, `public.is_admin(_user_id uuid)`, `public.pertence_a_empresa(_empresa_id uuid)`, `public.rls_tenant_or_admin(row_empresa_id uuid)`
- **lints** adicionado (1): `policy_auth_fn_not_wrapped:public.configuracoes_ponto.Admins podem inserir configurações de ponto`
- **policies (RLS)** adicionado (2): `public.configuracoes_ponto.Supervisor ou coordenador alteram configurações de ponto`, `public.configuracoes_ponto.Supervisor ou coordenador inserem configurações de ponto`
- **policies (RLS)** removido (2): `public.configuracoes_ponto.Apenas admins podem atualizar configurações de ponto`, `public.configuracoes_ponto.configuracoes_ponto_tenant_manage`
- **policies (RLS)** alterado (1): `public.configuracoes_ponto.Admins podem inserir configurações de ponto`
- **types/enums** alterado (1): `public.app_role`

## 2026-11-12 02:14 UTC

- **functions** adicionado (3): `public.deadline_legal_pagamento_ferias(p_data_inicio date)`, `public.eh_dia_util_br(p_data date)`, `public.eh_feriado_fixo_br(p_data date)`
- **functions** removido (1): `public.fn_trigger_whatsapp_on_event()`
- **functions** alterado (3): `public.has_role(_user_id uuid, _role app_role)`, `public.is_admin(_user_id uuid)`, `public.rls_tenant_or_admin(row_empresa_id uuid)`
- **policies (RLS)** adicionado (2): `public.configuracoes_ponto.Admins podem inserir configurações de ponto`, `public.configuracoes_ponto.configuracoes_ponto_tenant_manage`
- **realtime** adicionado (5): `supabase_realtime_messages_publication:realtime.messages_2026_11_11`, `supabase_realtime_messages_publication:realtime.messages_2026_11_12`, `supabase_realtime_messages_publication:realtime.messages_2026_11_13`, `supabase_realtime_messages_publication:realtime.messages_2026_11_14`, `supabase_realtime_messages_publication:realtime.messages_2026_11_15`
- **triggers** removido (1): `public.colaboradores.tr_whatsapp_on_new_hiring`
- **views** alterado (1): `public.v_ferias_alerta_pagamento_d2`

## 2026-11-10 20:57 UTC

- **functions** alterado (2): `public.pertence_a_empresa(_empresa_id uuid)`, `public.rls_tenant_or_admin(row_empresa_id uuid)`

## 2026-11-07 01:27 UTC

- **realtime** adicionado (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_10`
- **realtime** removido (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_03`

## 2026-11-06 02:21 UTC

- **realtime** adicionado (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_09`
- **realtime** removido (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_02`

## 2026-11-05 01:01 UTC

- **realtime** adicionado (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_08`
- **realtime** removido (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_01`

## 2026-11-04 20:28 UTC

- **realtime** removido (1): `supabase_realtime_messages_publication:realtime.messages_2026_10_31`

## 2026-11-04 13:18 UTC

- Snapshot inicial.

