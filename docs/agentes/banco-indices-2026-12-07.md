# Insumo do banco canônico — índices, FKs e duplicatas (etapas 231, 232, 233)

Medido em 2026-12-07 no projeto canônico `frjbfeamybqsejlvmqbl` por SQL read-only na
Management API, com as três consultas prescritas em `docs/qa/04-PLANO.md` (etapa 231).
Nenhum objeto foi alterado. As consultas contra o catálogo (`pg_constraint`, `pg_index`,
`pg_stat_user_indexes`) são a fonte da verdade — as migrations não são.

## Totais medidos

| Medida | Valor |
| --- | --- |
| FKs de `public` sem índice de prefixo na primeira coluna | **31** |
| Grupos de índices equivalentes (mesma tabela, mesmas colunas) | **59** |
| Índices de usuário existentes | 1.563 |
| Índices de usuário nunca usados desde o último reset de estatísticas | 1.453 |

O plano estimava 184 índices fora das migrations; o que existe de fato são **59 grupos
de índices redundantes** — cada grupo tem dois ou mais índices com a mesma chave, o que custa
espaço e escrita em cada INSERT/UPDATE sem devolver leitura.

## 1. FKs sem índice de prefixo, ordenadas por tamanho da tabela

| Tabela | Constraint | Colunas | Bytes |
| --- | --- | --- | --- |
| `ferias` | `ferias_pagamento_confirmado_por_fkey` | `pagamento_confirmado_por` | 212992 |
| `contrato_templates` | `contrato_templates_created_by_fkey` | `created_by` | 81920 |
| `contrato_templates` | `contrato_templates_departamento_id_fkey` | `departamento_id` | 81920 |
| `medidas_disciplinares` | `medidas_disciplinares_rejeitado_por_fkey` | `rejeitado_por` | 65536 |
| `feedbacks_360_aprovacoes_gestor` | `feedbacks_360_aprovacoes_gestor_consolidacao_id_fkey` | `consolidacao_id` | 65536 |
| `feedbacks_360_aprovacoes_gestor` | `feedbacks_360_aprovacoes_gestor_feedback_id_fkey` | `feedback_id` | 65536 |
| `feedbacks_360_operacoes` | `feedbacks_360_operacoes_feedback_id_fkey` | `feedback_id` | 65536 |
| `medidas_disciplinares` | `medidas_disciplinares_aprovado_gestor_por_fkey` | `aprovado_gestor_por` | 65536 |
| `medidas_disciplinares` | `medidas_disciplinares_aprovado_juridico_por_fkey` | `aprovado_juridico_por` | 65536 |
| `medidas_disciplinares` | `medidas_disciplinares_aprovado_rh_por_fkey` | `aprovado_rh_por` | 65536 |
| `medidas_disciplinares` | `medidas_disciplinares_arquivado_por_fkey` | `arquivado_por` | 65536 |
| `contratos_gerados` | `contratos_gerados_template_id_fkey` | `template_id` | 57344 |
| `ferias_programacao` | `ferias_programacao_periodo_aquisitivo_id_fkey` | `periodo_aquisitivo_id` | 57344 |
| `ferias_programacao` | `ferias_programacao_rejeitado_por_fkey` | `rejeitado_por` | 57344 |
| `contrato_assinatura_tokens` | `contrato_assinatura_tokens_revogado_por_fkey` | `revogado_por` | 57344 |
| `contrato_assinatura_tokens` | `contrato_assinatura_tokens_empresa_id_fkey` | `empresa_id` | 57344 |
| `contrato_assinatura_tokens` | `contrato_assinatura_tokens_created_by_fkey` | `created_by` | 57344 |
| `contratos_gerados` | `contratos_gerados_contrato_anterior_id_fkey` | `contrato_anterior_id` | 57344 |
| `contratos_gerados` | `contratos_gerados_gerado_por_fkey` | `gerado_por` | 57344 |
| `ferias_programacao` | `ferias_programacao_aprovado_gestor_por_fkey` | `aprovado_gestor_por` | 57344 |
| `ferias_programacao` | `ferias_programacao_aprovado_rh_por_fkey` | `aprovado_rh_por` | 57344 |
| `ferias_programacao` | `ferias_programacao_criado_por_fkey` | `criado_por` | 57344 |
| `contrato_token_eventos` | `contrato_token_eventos_ator_id_fkey` | `ator_id` | 40960 |
| `dp_user_roles` | `dp_user_roles_granted_by_fkey` | `granted_by` | 40960 |
| `medidas_disciplinares_integracao` | `medidas_disciplinares_integracao_colaborador_id_fkey` | `colaborador_id` | 32768 |
| `recibos_ferias` | `recibos_ferias_created_by_fkey` | `created_by` | 32768 |
| `recibos_ferias` | `recibos_ferias_updated_by_fkey` | `updated_by` | 32768 |
| `ferias_coletivas` | `ferias_coletivas_comunicado_gerado_por_fkey` | `comunicado_gerado_por` | 24576 |
| `medidas_disciplinares_workflow_log` | `medidas_disciplinares_workflow_log_ator_id_fkey` | `ator_id` | 24576 |
| `auditoria_acesso_bancario` | `auditoria_acesso_bancario_user_id_fkey` | `user_id` | 16384 |
| `colaboradores_pin` | `colaboradores_pin_updated_by_fkey` | `updated_by` | 16384 |

## 2. Grupos de índices equivalentes (duplicados de fato)

| Tabela | Bytes no grupo | Índices |
| --- | --- | --- |
| `login_attempts` | 688128 | `idx_login_attempts_email_created`, `idx_login_attempts_email_hour` |
| `audit_log_unified` | 540672 | `idx_audit_unified_source`, `uq_audit_unified_source` |
| `registros_ponto` | 81920 | `idx_registros_ponto_colab_aprovado`, `idx_registros_ponto_colab_data`, `idx_registros_ponto_colaborador_data`, `registros_ponto_colaborador_data_uq`, `registros_ponto_colaborador_id_data_key` |
| `auditoria_logs` | 81920 | `idx_auditoria_logs_created`, `idx_auditoria_logs_created_at` |
| `batidas_ponto` | 57344 | `idx_batidas_colab_data`, `idx_batidas_ponto_anomalia`, `idx_batidas_ponto_colab_data`, `idx_batidas_ponto_colaborador_data` |
| `batidas_ponto` | 40960 | `idx_batidas_anomalia_partial`, `idx_batidas_empresa_data`, `idx_batidas_ponto_empresa_data` |
| `afastamentos` | 32768 | `idx_afastamentos_ativo`, `idx_afastamentos_empresa_inicio` |
| `storage.objects` | 32768 | `storage.idx_objects_bucket_id_name`, `storage.idx_objects_current_version`, `storage.idx_objects_delete_markers`, `storage.idx_objects_null_version` |
| `dp_audit_config` | 32768 | `dp_audit_config_enabled_idx`, `dp_audit_config_table_name_key` |
| `auth.users` | 32768 | `auth.idx_users_email`, `auth.users_email_partial_key` |
| `asos` | 32768 | `idx_asos_col`, `idx_asos_colaborador_id` |
| `auditoria_logs` | 32768 | `idx_auditoria_logs_user`, `idx_auditoria_logs_user_id` |
| `beneficios_colaborador` | 32768 | `idx_beneficios_colaborador_colaborador`, `idx_beneficios_colaborador_colaborador_id` |
| `colaboradores` | 32768 | `colaboradores_cpf_key`, `idx_colaboradores_cpf` |
| `colaboradores` | 32768 | `idx_colaboradores_empresa_ativos`, `idx_colaboradores_empresa_created` |
| `desligamentos` | 32768 | `idx_desligamentos_data`, `idx_desligamentos_empresa_data` |
| `despesas` | 32768 | `idx_despesas_colaborador`, `idx_despesas_colaborador_id` |
| `ferias` | 32768 | `idx_ferias_empresa_inicio`, `idx_ferias_pagamento_pend` |
| `ferias_audit_log` | 32768 | `idx_ferias_audit_log_usuario_id`, `idx_ferias_audit_usuario_id` |
| `folhas_pagamento` | 32768 | `idx_folhas_empresa_competencia`, `idx_folhas_pagamento_empresa_competencia` |
| `folhas_pagamento` | 32768 | `idx_folhas_empresa_status`, `idx_folhas_pagamento_empresa_status` |
| `lancamentos_contabeis` | 32768 | `idx_lancamentos_contabeis_folha`, `idx_lancamentos_contabeis_folha_id` |
| `metricas_processamento` | 32768 | `idx_metricas_processamento_timestamp`, `idx_metricas_processamento_timestamp_desc` |
| `notificacoes` | 32768 | `idx_notif_user_unread`, `idx_notificacoes_user_unread` |
| `notificacoes` | 32768 | `idx_notificacoes_empresa_created`, `idx_notificacoes_empresa_created_desc` |
| `onboarding_colaborador` | 32768 | `idx_onboarding_colab`, `idx_onboarding_colaborador_colaborador_id` |
| `premiacoes_auditoria` | 32768 | `idx_premiacoes_aud_entidade`, `idx_premiacoes_auditoria_entidade` |
| `registros_ponto` | 32768 | `idx_registros_ponto_empresa_data`, `idx_registros_ponto_sem_batida` |
| `sst_ltcat_laudos` | 32768 | `idx_ltcat_ativo_unico`, `idx_ltcat_empresa` |
| `user_empresas` | 32768 | `idx_user_empresas_user`, `user_empresas_one_default_per_user` |
| `holerites` | 24576 | `idx_holerites_assinado_partial`, `idx_holerites_folha`, `idx_holerites_folha_id` |
| `ferias_reconciliacao_logs` | 24576 | `idx_ferias_reconc_logs_empresa`, `idx_ferias_reconciliacao_logs_empresa_executado`, `idx_ferias_reconciliacao_logs_pendencias` |
| `ponto_rep_dias` | 24576 | `idx_ponto_rep_dias_empresa_data`, `idx_ponto_rep_dias_empresa_pendentes` |
| `premiacoes_auditoria` | 24576 | `idx_premiacoes_aud_usuario_id`, `idx_premiacoes_auditoria_usuario_id` |
| `auth.custom_oauth_providers` | 16384 | `auth.custom_oauth_providers_identifier_idx`, `auth.custom_oauth_providers_identifier_key` |
| `login_rate_limits` | 16384 | `idx_login_rate_limits_identifier`, `login_rate_limits_identifier_identifier_type_key` |
| `medidas_ciencia_tokens` | 16384 | `idx_medidas_ciencia_tokens_token`, `medidas_ciencia_tokens_token_key` |
| `user_mfa` | 16384 | `idx_user_mfa_user`, `user_mfa_user_id_key` |
| `user_sessions` | 16384 | `idx_user_sessions_token`, `user_sessions_session_token_key` |
| `anotacoes_colaborador` | 16384 | `idx_anotacoes_col`, `idx_anotacoes_colaborador_colaborador_id` |
| `dp_user_roles` | 16384 | `dp_user_roles_active_idx`, `dp_user_roles_user_id_role_key` |
| `pgsodium.key` | 16384 | `pgsodium.key_status_idx`, `pgsodium.key_status_idx1` |
| `verification_tokens` | 16384 | `idx_verification_tokens_token`, `verification_tokens_token_key` |
| `blocked_ips` | 16384 | `blocked_ips_ip_address_key`, `idx_blocked_ips_ip` |
| `webauthn_credentials` | 16384 | `idx_webauthn_credentials_credential_id`, `webauthn_credentials_credential_id_key` |
| `pensoes` | 16384 | `idx_pensoes_empresa_ativo`, `idx_pensoes_empresa_id` |
| `contatos_emergencia` | 16384 | `idx_contatos_emergencia_col`, `idx_contatos_emergencia_colaborador_id` |
| `contrato_assinatura_tokens` | 16384 | `idx_contrato_tokens_ativo`, `idx_contrato_tokens_contrato` |
| `dados_estrangeiro` | 16384 | `dados_estrangeiro_colaborador_id_key`, `idx_dados_estrangeiro_colaborador_id` |
| `deficiencias` | 16384 | `deficiencias_colaborador_id_key`, `idx_deficiencias_colaborador_id` |
| `periodos_experiencia` | 16384 | `idx_periodos_experiencia_col`, `idx_periodos_experiencia_colaborador_id` |
| `pcs_fatores` | 16384 | `idx_pcs_fatores_plano`, `pcs_fatores_plano_id_ordem_key` |
| `auth.oauth_consents` | 16384 | `auth.oauth_consents_active_user_client_idx`, `auth.oauth_consents_user_client_unique` |
| `pcs_grades` | 16384 | `idx_pcs_grades_plano`, `pcs_grades_plano_id_ordem_key` |
| `formacoes_academicas` | 16384 | `idx_formacoes_academicas_colaborador_id`, `idx_formacoes_col` |
| `colaborador_lotacoes` | 16384 | `colaborador_lotacoes_principal_unica`, `idx_colaborador_lotacoes_colaborador` |
| `historico_salarial` | 16384 | `idx_historico_salarial_col`, `idx_historico_salarial_colaborador_id` |
| `idempotency_keys` | 16384 | `idx_idempotency_expires`, `idx_idempotency_keys_expires` |
| `ip_whitelist` | 16384 | `idx_ip_whitelist_ip`, `ip_whitelist_ip_address_key` |

## Como usar este insumo

- **Etapa 232** decide, item a item da tabela 1, se a FK ganha índice (a maioria só serve para
  validar o `ON DELETE`; índice em coluna de baixa seletividade piora o plano).
- **Etapa 233** decide, item a item da tabela 2, qual índice do grupo fica e quais saem — nunca
  remova um índice que é alvo de `ON CONFLICT` (`*_key`/`uq_*`) sem confirmar a constraint.
- Antes de cada `DROP INDEX`, confirme no catálogo que o índice ainda existe e que nenhum
  outro objeto depende dele; `CREATE INDEX` e `DROP INDEX` fazem parte do fluxo
  `canonical-migrations.yml` (regra 8 — o dono aprova).
