# Catalogo de indices, FKs e duplicatas — projeto frjbfeamybqsejlvmqbl

Levantamento da etapa 231 do plano de QA, executado em **2026-12-07 00:49 (local)**.
Fonte: catalogo do Postgres de producao via Management API (/v1/projects/frjbfeamybqsejlvmqbl/database/query), **somente leitura**.

> Nenhum indice foi criado ou removido. Este arquivo e o insumo das etapas 232 e 233.

## Consulta 1 — FKs sem indice de prefixo (31 linhas)

Ordenado pelo tamanho da tabela (bytes, decrescente). O plano estimava ~24 linhas: o numero real e **31**.

| tabela                               | constraint                                             | colunas                    | bytes  |
| ------------------------------------ | ------------------------------------------------------ | -------------------------- | ------ |
| `ferias`                             | `ferias_pagamento_confirmado_por_fkey`                 | `pagamento_confirmado_por` | 212992 |
| `contrato_templates`                 | `contrato_templates_created_by_fkey`                   | `created_by`               | 81920  |
| `contrato_templates`                 | `contrato_templates_departamento_id_fkey`              | `departamento_id`          | 81920  |
| `medidas_disciplinares`              | `medidas_disciplinares_rejeitado_por_fkey`             | `rejeitado_por`            | 65536  |
| `feedbacks_360_aprovacoes_gestor`    | `feedbacks_360_aprovacoes_gestor_consolidacao_id_fkey` | `consolidacao_id`          | 65536  |
| `feedbacks_360_aprovacoes_gestor`    | `feedbacks_360_aprovacoes_gestor_feedback_id_fkey`     | `feedback_id`              | 65536  |
| `feedbacks_360_operacoes`            | `feedbacks_360_operacoes_feedback_id_fkey`             | `feedback_id`              | 65536  |
| `medidas_disciplinares`              | `medidas_disciplinares_aprovado_gestor_por_fkey`       | `aprovado_gestor_por`      | 65536  |
| `medidas_disciplinares`              | `medidas_disciplinares_aprovado_juridico_por_fkey`     | `aprovado_juridico_por`    | 65536  |
| `medidas_disciplinares`              | `medidas_disciplinares_aprovado_rh_por_fkey`           | `aprovado_rh_por`          | 65536  |
| `medidas_disciplinares`              | `medidas_disciplinares_arquivado_por_fkey`             | `arquivado_por`            | 65536  |
| `contratos_gerados`                  | `contratos_gerados_template_id_fkey`                   | `template_id`              | 57344  |
| `ferias_programacao`                 | `ferias_programacao_periodo_aquisitivo_id_fkey`        | `periodo_aquisitivo_id`    | 57344  |
| `ferias_programacao`                 | `ferias_programacao_rejeitado_por_fkey`                | `rejeitado_por`            | 57344  |
| `contrato_assinatura_tokens`         | `contrato_assinatura_tokens_revogado_por_fkey`         | `revogado_por`             | 57344  |
| `contrato_assinatura_tokens`         | `contrato_assinatura_tokens_empresa_id_fkey`           | `empresa_id`               | 57344  |
| `contrato_assinatura_tokens`         | `contrato_assinatura_tokens_created_by_fkey`           | `created_by`               | 57344  |
| `contratos_gerados`                  | `contratos_gerados_contrato_anterior_id_fkey`          | `contrato_anterior_id`     | 57344  |
| `contratos_gerados`                  | `contratos_gerados_gerado_por_fkey`                    | `gerado_por`               | 57344  |
| `ferias_programacao`                 | `ferias_programacao_aprovado_gestor_por_fkey`          | `aprovado_gestor_por`      | 57344  |
| `ferias_programacao`                 | `ferias_programacao_aprovado_rh_por_fkey`              | `aprovado_rh_por`          | 57344  |
| `ferias_programacao`                 | `ferias_programacao_criado_por_fkey`                   | `criado_por`               | 57344  |
| `contrato_token_eventos`             | `contrato_token_eventos_ator_id_fkey`                  | `ator_id`                  | 40960  |
| `dp_user_roles`                      | `dp_user_roles_granted_by_fkey`                        | `granted_by`               | 40960  |
| `medidas_disciplinares_integracao`   | `medidas_disciplinares_integracao_colaborador_id_fkey` | `colaborador_id`           | 32768  |
| `recibos_ferias`                     | `recibos_ferias_created_by_fkey`                       | `created_by`               | 32768  |
| `recibos_ferias`                     | `recibos_ferias_updated_by_fkey`                       | `updated_by`               | 32768  |
| `ferias_coletivas`                   | `ferias_coletivas_comunicado_gerado_por_fkey`          | `comunicado_gerado_por`    | 24576  |
| `medidas_disciplinares_workflow_log` | `medidas_disciplinares_workflow_log_ator_id_fkey`      | `ator_id`                  | 24576  |
| `auditoria_acesso_bancario`          | `auditoria_acesso_bancario_user_id_fkey`               | `user_id`                  | 16384  |
| `colaboradores_pin`                  | `colaboradores_pin_updated_by_fkey`                    | `updated_by`               | 16384  |

## Consulta 2 — Indices equivalentes (26 grupos)

Mesma tabela, mesmas chaves, mesmo predicado e mesmos indices de expressao. Cada grupo e candidato a consolidacao na etapa 233.

| tabela                      | indices                                                                                  | bytes  |
| --------------------------- | ---------------------------------------------------------------------------------------- | ------ |
| `login_attempts`            | idx_login_attempts_email_created, idx_login_attempts_email_hour                          | 704512 |
| `auditoria_logs`            | idx_auditoria_logs_created, idx_auditoria_logs_created_at                                | 81920  |
| `batidas_ponto`             | idx_batidas_colab_data, idx_batidas_ponto_colab_data, idx_batidas_ponto_colaborador_data | 49152  |
| `desligamentos`             | idx_desligamentos_data, idx_desligamentos_empresa_data                                   | 32768  |
| `premiacoes_auditoria`      | idx_premiacoes_aud_entidade, idx_premiacoes_auditoria_entidade                           | 32768  |
| `registros_ponto`           | idx_registros_ponto_colab_data, idx_registros_ponto_colaborador_data                     | 32768  |
| `registros_ponto`           | registros_ponto_colaborador_data_uq, registros_ponto_colaborador_id_data_key             | 32768  |
| `registros_ponto`           | idx_registros_ponto_empresa_data, idx_registros_ponto_sem_batida                         | 32768  |
| `despesas`                  | idx_despesas_colaborador, idx_despesas_colaborador_id                                    | 32768  |
| `folhas_pagamento`          | idx_folhas_empresa_competencia, idx_folhas_pagamento_empresa_competencia                 | 32768  |
| `folhas_pagamento`          | idx_folhas_empresa_status, idx_folhas_pagamento_empresa_status                           | 32768  |
| `batidas_ponto`             | idx_batidas_empresa_data, idx_batidas_ponto_empresa_data                                 | 32768  |
| `beneficios_colaborador`    | idx_beneficios_colaborador_colaborador, idx_beneficios_colaborador_colaborador_id        | 32768  |
| `asos`                      | idx_asos_col, idx_asos_colaborador_id                                                    | 32768  |
| `notificacoes`              | idx_notif_user_unread, idx_notificacoes_user_unread                                      | 32768  |
| `metricas_processamento`    | idx_metricas_processamento_timestamp, idx_metricas_processamento_timestamp_desc          | 32768  |
| `notificacoes`              | idx_notificacoes_empresa_created, idx_notificacoes_empresa_created_desc                  | 32768  |
| `onboarding_colaborador`    | idx_onboarding_colab, idx_onboarding_colaborador_colaborador_id                          | 32768  |
| `historico_salarial`        | idx_historico_salarial_col, idx_historico_salarial_colaborador_id                        | 16384  |
| `contatos_emergencia`       | idx_contatos_emergencia_col, idx_contatos_emergencia_colaborador_id                      | 16384  |
| `ferias_reconciliacao_logs` | idx_ferias_reconc_logs_empresa, idx_ferias_reconciliacao_logs_empresa_executado          | 16384  |
| `formacoes_academicas`      | idx_formacoes_academicas_colaborador_id, idx_formacoes_col                               | 16384  |
| `anotacoes_colaborador`     | idx_anotacoes_col, idx_anotacoes_colaborador_colaborador_id                              | 16384  |
| `holerites`                 | idx_holerites_folha, idx_holerites_folha_id                                              | 16384  |
| `idempotency_keys`          | idx_idempotency_expires, idx_idempotency_keys_expires                                    | 16384  |
| `periodos_experiencia`      | idx_periodos_experiencia_col, idx_periodos_experiencia_colaborador_id                    | 16384  |

## Consulta 3 — Uso real (200 indices com menos `idx_scan`)

**Aviso de leitura:** os 200 retornados tem `idx_scan = 0`, mas isso **nao** significa que sejam inuteis. O cluster do projeto iniciou em **2026-12-01 19:55 UTC** — as estatisticas cobrem poucos dias e nao registram reset (`pg_stat_database.stats_reset` vazio). Uso consolidado hoje: **94 de 1389 indices** com pelo menos uma leitura; **664588 seq_scans** nas 410 tabelas do schema; ultima atualizacao de estatistica em 2026-12-07 03:30 UTC.

Consequencia para a etapa 233: **nao remover indice por `idx_scan = 0`**. A decisao de remocao tem de se apoiar nos grupos duplicados da consulta 2 (onde um dos dois e redundante por definicao, nao por estatistica).

| tabela                       | indice                                                        | idx_scan | tamanho |
| ---------------------------- | ------------------------------------------------------------- | -------- | ------- |
| `audit_log_unified`          | `idx_audit_unified_user_occurred`                             | 0        | 1808 kB |
| `audit_log_unified`          | `audit_log_unified_pkey`                                      | 0        | 1144 kB |
| `login_attempts`             | `idx_login_attempts_email_ip`                                 | 0        | 464 kB  |
| `pii_access_logs`            | `idx_pii_access_logs_user_ts`                                 | 0        | 424 kB  |
| `login_attempts`             | `idx_login_attempts_email_hour`                               | 0        | 416 kB  |
| `login_attempts`             | `idx_login_attempts_ip_hour`                                  | 0        | 280 kB  |
| `rate_limits`                | `rate_limits_pkey`                                            | 0        | 232 kB  |
| `sec_policy_regressions`     | `sec_policy_regressions_pkey`                                 | 0        | 192 kB  |
| `login_attempts`             | `login_attempts_pkey`                                         | 0        | 176 kB  |
| `audit_log_unified`          | `uq_audit_unified_source`                                     | 0        | 136 kB  |
| `audit_log`                  | `idx_audit_log_registro_created`                              | 0        | 96 kB   |
| `audit_log`                  | `idx_audit_log_user_created`                                  | 0        | 96 kB   |
| `audit_log`                  | `idx_audit_log_tabela_acao_created`                           | 0        | 96 kB   |
| `audit_log`                  | `audit_log_pkey`                                              | 0        | 80 kB   |
| `audit_log`                  | `idx_audit_log_registro_id`                                   | 0        | 56 kB   |
| `auditoria_logs`             | `idx_auditoria_logs_empresa_created`                          | 0        | 48 kB   |
| `query_telemetry`            | `idx_query_telemetry_severity_created`                        | 0        | 40 kB   |
| `auditoria_logs`             | `auditoria_logs_pkey`                                         | 0        | 40 kB   |
| `query_telemetry`            | `query_telemetry_pkey`                                        | 0        | 40 kB   |
| `auditoria_logs`             | `idx_auditoria_logs_created`                                  | 0        | 40 kB   |
| `dp_audit_log_2026_10`       | `dp_audit_log_2026_10_payload_idx`                            | 0        | 32 kB   |
| `dp_audit_log_2026_11`       | `dp_audit_log_2026_11_payload_idx`                            | 0        | 32 kB   |
| `audit_log`                  | `idx_audit_log_tabela`                                        | 0        | 32 kB   |
| `dp_audit_log_2026_09`       | `dp_audit_log_2026_09_payload_idx`                            | 0        | 32 kB   |
| `dp_audit_log_2026_08`       | `dp_audit_log_2026_08_payload_idx`                            | 0        | 32 kB   |
| `dp_audit_log_2026_07`       | `dp_audit_log_2026_07_payload_idx`                            | 0        | 24 kB   |
| `dp_audit_log_2026_12`       | `dp_audit_log_2026_12_payload_idx`                            | 0        | 24 kB   |
| `dp_data_catalog`            | `dp_data_catalog_pkey`                                        | 0        | 16 kB   |
| `dp_audit_log_2026_11`       | `dp_audit_log_2026_11_event_idx`                              | 0        | 16 kB   |
| `dp_data_catalog`            | `dp_data_catalog_table_name_column_name_key`                  | 0        | 16 kB   |
| `dp_audit_log_2026_07`       | `dp_audit_log_2026_07_created_at_idx`                         | 0        | 16 kB   |
| `dp_audit_config`            | `dp_audit_config_table_name_key`                              | 0        | 16 kB   |
| `dp_audit_log_2026_07`       | `dp_audit_log_2026_07_event_idx`                              | 0        | 16 kB   |
| `dp_data_catalog`            | `dp_data_catalog_sensitivity_idx`                             | 0        | 16 kB   |
| `dependentes`                | `idx_dependentes_colaborador_id`                              | 0        | 16 kB   |
| `departamentos`              | `departamentos_empresa_nome_key`                              | 0        | 16 kB   |
| `dependentes`                | `idx_dependentes_genero_documento_id`                         | 0        | 16 kB   |
| `contas_bancarias`           | `contas_bancarias_pkey`                                       | 0        | 16 kB   |
| `contabilidade_threads`      | `idx_contab_threads_contato_id`                               | 0        | 16 kB   |
| `contas_bancarias`           | `idx_contas_bancarias_colaborador_id`                         | 0        | 16 kB   |
| `dependentes`                | `idx_dependentes_relacionamento_id`                           | 0        | 16 kB   |
| `dp_data_catalog`            | `dp_data_catalog_table_idx`                                   | 0        | 16 kB   |
| `config_afastamentos`        | `config_afastamentos_tipo_key`                                | 0        | 16 kB   |
| `colaboradores`              | `idx_colaboradores_tipo_salario_id`                           | 0        | 16 kB   |
| `configuracoes_ponto`        | `configuracoes_ponto_empresa_id_key`                          | 0        | 16 kB   |
| `colaboradores`              | `idx_colaboradores_empresa_created`                           | 0        | 16 kB   |
| `contabilidade_mensagens`    | `contabilidade_mensagens_pkey`                                | 0        | 16 kB   |
| `contabilidade_threads`      | `idx_contab_threads_aberto_por`                               | 0        | 16 kB   |
| `contabilidade_threads`      | `idx_contab_threads_empresa_ativ`                             | 0        | 16 kB   |
| `contabilidade_threads`      | `idx_contab_threads_status`                                   | 0        | 16 kB   |
| `admissao_tokens`            | `admissao_tokens_token_hash_uidx`                             | 0        | 16 kB   |
| `contas_bancarias`           | `idx_contas_bancarias_empresa_id`                             | 0        | 16 kB   |
| `departamentos`              | `idx_departamentos_departamento_pai_id`                       | 0        | 16 kB   |
| `dependentes`                | `dependentes_pkey`                                            | 0        | 16 kB   |
| `despesas_aprovacoes_log`    | `despesas_aprovacoes_log_pkey`                                | 0        | 16 kB   |
| `dp_audit_config`            | `dp_audit_config_pkey`                                        | 0        | 16 kB   |
| `dp_audit_config`            | `dp_audit_config_enabled_idx`                                 | 0        | 16 kB   |
| `dp_audit_log_2026_07`       | `dp_audit_log_2026_07_actor_user_id_idx`                      | 0        | 16 kB   |
| `desligamentos`              | `idx_desligamentos_colaborador_id`                            | 0        | 16 kB   |
| `dp_audit_log_2026_11`       | `dp_audit_log_2026_11_created_at_idx`                         | 0        | 16 kB   |
| `desligamentos`              | `idx_desligamentos_created_by`                                | 0        | 16 kB   |
| `dp_backup_runbook`          | `dp_backup_runbook_step_number_key`                           | 0        | 16 kB   |
| `colaboradores`              | `idx_colaboradores_centro_custo_id`                           | 0        | 16 kB   |
| `colaboradores`              | `idx_colaboradores_empresa_pk`                                | 0        | 16 kB   |
| `configuracoes_ponto`        | `configuracoes_ponto_pkey`                                    | 0        | 16 kB   |
| `colaboradores`              | `colaboradores_empresa_matricula_key`                         | 0        | 16 kB   |
| `cnab_remessas`              | `cnab_remessas_sequencial_uk`                                 | 0        | 16 kB   |
| `colaboradores`              | `idx_colaboradores_empresa_status`                            | 0        | 16 kB   |
| `clinicas_partners_servicos` | `clinicas_servicos_unique`                                    | 0        | 16 kB   |
| `clinicas_partners`          | `idx_clinicas_partners_geo`                                   | 0        | 16 kB   |
| `clinicas_partners_servicos` | `idx_clinicas_servicos_clinica`                               | 0        | 16 kB   |
| `colaboradores`              | `idx_colab_supervisor`                                        | 0        | 16 kB   |
| `contabilidade_contatos`     | `contabilidade_contatos_empresa_id_email_key`                 | 0        | 16 kB   |
| `desligamentos`              | `idx_desligamentos_tipo_desligamento_id`                      | 0        | 16 kB   |
| `ciencia_rate_limits`        | `idx_ciencia_rate_limits_verif_contrato`                      | 0        | 16 kB   |
| `ciencia_rate_limits`        | `idx_ciencia_rl_created`                                      | 0        | 16 kB   |
| `cid10`                      | `cid10_codigo_key`                                            | 0        | 16 kB   |
| `desligamentos`              | `idx_desligamentos_tipo_aviso_previo_id`                      | 0        | 16 kB   |
| `beneficios_colaborador`     | `beneficios_colaborador_pkey`                                 | 0        | 16 kB   |
| `clinicas_partners`          | `idx_clinicas_partners_empresa_status`                        | 0        | 16 kB   |
| `clinicas_partners_horarios` | `clinicas_partners_horarios_pkey`                             | 0        | 16 kB   |
| `clinicas_partners_servicos` | `clinicas_partners_servicos_pkey`                             | 0        | 16 kB   |
| `cnab_configuracoes`         | `cnab_configuracoes_pkey`                                     | 0        | 16 kB   |
| `cnab_remessas`              | `cnab_remessas_pkey`                                          | 0        | 16 kB   |
| `cnab_remessas`              | `idx_cnab_status`                                             | 0        | 16 kB   |
| `colaboradores`              | `colaboradores_matricula_key`                                 | 0        | 16 kB   |
| `despesas`                   | `idx_despesas_empresa_status`                                 | 0        | 16 kB   |
| `colaboradores`              | `idx_colaboradores_categoria_trabalhador_id`                  | 0        | 16 kB   |
| `colaboradores`              | `idx_colaboradores_created_by`                                | 0        | 16 kB   |
| `colaboradores`              | `idx_colaboradores_empresa_ativos`                            | 0        | 16 kB   |
| `colaboradores`              | `idx_colaboradores_local_trabalho_id`                         | 0        | 16 kB   |
| `colaboradores`              | `idx_colaboradores_tipo_pagamento_id`                         | 0        | 16 kB   |
| `training_image_settings`    | `training_image_settings_pkey`                                | 0        | 16 kB   |
| `config_afastamentos`        | `config_afastamentos_pkey`                                    | 0        | 16 kB   |
| `despesas`                   | `idx_despesas_folha`                                          | 0        | 16 kB   |
| `contabilidade_contatos`     | `idx_contab_contatos_empresa`                                 | 0        | 16 kB   |
| `contabilidade_mensagens`    | `idx_contab_msg_empresa_id`                                   | 0        | 16 kB   |
| `contabilidade_threads`      | `contabilidade_threads_pkey`                                  | 0        | 16 kB   |
| `admissao_tokens`            | `admissao_tokens_pkey`                                        | 0        | 16 kB   |
| `afastamentos`               | `idx_afastamentos_cid`                                        | 0        | 16 kB   |
| `afastamentos`               | `idx_afastamentos_cid_id`                                     | 0        | 16 kB   |
| `afastamentos`               | `idx_afastamentos_colab_status`                               | 0        | 16 kB   |
| `afastamentos`               | `idx_afastamentos_colaborador_id`                             | 0        | 16 kB   |
| `afastamentos`               | `idx_afastamentos_empresa_id`                                 | 0        | 16 kB   |
| `afastamentos`               | `idx_afastamentos_empresa_inicio`                             | 0        | 16 kB   |
| `afastamentos`               | `idx_afastamentos_empresa_status_data`                        | 0        | 16 kB   |
| `afastamentos`               | `idx_afastamentos_tipo_data`                                  | 0        | 16 kB   |
| `departamentos`              | `idx_departamentos_responsavel_id`                            | 0        | 16 kB   |
| `ferias`                     | `idx_ferias_empresa_id`                                       | 0        | 16 kB   |
| `departamentos`              | `idx_departamentos_empresa_id`                                | 0        | 16 kB   |
| `desligamentos`              | `desligamentos_pkey`                                          | 0        | 16 kB   |
| `beneficios`                 | `idx_beneficios_empresa_id`                                   | 0        | 16 kB   |
| `despesas`                   | `despesas_pkey`                                               | 0        | 16 kB   |
| `despesas_aprovacoes_log`    | `idx_despesas_log_despesa`                                    | 0        | 16 kB   |
| `ferias`                     | `idx_ferias_pagamento_pend`                                   | 0        | 16 kB   |
| `desligamentos`              | `idx_desligamentos_colab_status`                              | 0        | 16 kB   |
| `ferias`                     | `idx_ferias_periodo_aquisitivo_id`                            | 0        | 16 kB   |
| `dp_audit_log_2026_07`       | `dp_audit_log_2026_07_pkey`                                   | 0        | 16 kB   |
| `cid10`                      | `cid10_pkey`                                                  | 0        | 16 kB   |
| `dp_audit_log_2026_07`       | `dp_audit_log_2026_07_event_type_idx`                         | 0        | 16 kB   |
| `dp_audit_log_2026_07`       | `dp_audit_log_2026_07_request_id_idx`                         | 0        | 16 kB   |
| `dp_audit_log_2026_11`       | `dp_audit_log_2026_11_pkey`                                   | 0        | 16 kB   |
| `ciencia_rate_limits`        | `idx_ciencia_rl_ip_time`                                      | 0        | 16 kB   |
| `dp_audit_log_2026_11`       | `dp_audit_log_2026_11_event_type_idx`                         | 0        | 16 kB   |
| `dp_audit_log_default`       | `dp_audit_log_default_payload_idx`                            | 0        | 16 kB   |
| `dp_backup_runbook`          | `dp_backup_runbook_pkey`                                      | 0        | 16 kB   |
| `despesas`                   | `idx_despesas_colaborador_id`                                 | 0        | 16 kB   |
| `batidas_ponto`              | `batidas_ponto_pkey`                                          | 0        | 16 kB   |
| `catalogo_cursos`            | `idx_catalogo_cursos_empresa_id`                              | 0        | 16 kB   |
| `desligamentos`              | `idx_desligamentos_motivo_data`                               | 0        | 16 kB   |
| `batidas_ponto`              | `batidas_ponto_colaborador_id_data_ordem_key`                 | 0        | 16 kB   |
| `catalogo_cursos`            | `catalogo_cursos_pkey`                                        | 0        | 16 kB   |
| `ciclos_avaliacao`           | `ciclos_avaliacao_pkey`                                       | 0        | 16 kB   |
| `clinicas_partners`          | `clinicas_partners_cnpj_empresa_unique`                       | 0        | 16 kB   |
| `candidatos`                 | `idx_candidatos_empresa_id`                                   | 0        | 16 kB   |
| `admissao_tokens`            | `admissao_tokens_token_key`                                   | 0        | 16 kB   |
| `beneficios_colaboradores`   | `idx_beneficios_colaboradores_beneficio_id`                   | 0        | 16 kB   |
| `candidaturas`               | `candidaturas_vaga_id_candidato_id_key`                       | 0        | 16 kB   |
| `asos`                       | `idx_asos_validado_por`                                       | 0        | 16 kB   |
| `asos`                       | `idx_asos_validade`                                           | 0        | 16 kB   |
| `beneficios_colaboradores`   | `idx_beneficios_colaboradores_colaborador_id`                 | 0        | 16 kB   |
| `candidatos`                 | `candidatos_pkey`                                             | 0        | 16 kB   |
| `beneficios_colaborador`     | `idx_beneficios_colaborador_tipo`                             | 0        | 16 kB   |
| `asos`                       | `idx_asos_status`                                             | 0        | 16 kB   |
| `audit_log`                  | `idx_audit_log_status_change`                                 | 0        | 16 kB   |
| `batidas_ponto`              | `batidas_ponto_no_duplicate_batida`                           | 0        | 16 kB   |
| `asos`                       | `idx_asos_recebido_rh_por`                                    | 0        | 16 kB   |
| `desligamentos`              | `idx_desligamentos_empresa_data`                              | 0        | 16 kB   |
| `beneficios_colaboradores`   | `beneficios_colaboradores_pkey`                               | 0        | 16 kB   |
| `desligamentos`              | `idx_desligamentos_status`                                    | 0        | 16 kB   |
| `cargos`                     | `idx_cargos_departamento_id`                                  | 0        | 16 kB   |
| `batidas_ponto`              | `idx_batidas_colab_data`                                      | 0        | 16 kB   |
| `batidas_ponto`              | `idx_batidas_colab_data_desc`                                 | 0        | 16 kB   |
| `ciclos_avaliacao`           | `idx_ciclos_avaliacao_empresa_id`                             | 0        | 16 kB   |
| `batidas_ponto`              | `idx_batidas_empresa_data`                                    | 0        | 16 kB   |
| `ciencia_rate_limits`        | `ciencia_rate_limits_pkey`                                    | 0        | 16 kB   |
| `asos`                       | `idx_asos_empresa_tipo`                                       | 0        | 16 kB   |
| `asos`                       | `idx_asos_empresa_id`                                         | 0        | 16 kB   |
| `batidas_ponto`              | `idx_batidas_ponto_colab_data`                                | 0        | 16 kB   |
| `despesas`                   | `idx_despesas_empresa_id`                                     | 0        | 16 kB   |
| `batidas_ponto`              | `idx_batidas_ponto_colaborador_data`                          | 0        | 16 kB   |
| `clinicas_partners`          | `idx_clinicas_partners_cidade_uf`                             | 0        | 16 kB   |
| `batidas_ponto`              | `idx_batidas_ponto_colaborador_id`                            | 0        | 16 kB   |
| `clinicas_partners_horarios` | `clinicas_horarios_unique`                                    | 0        | 16 kB   |
| `batidas_ponto`              | `idx_batidas_ponto_data`                                      | 0        | 16 kB   |
| `clinicas_partners_horarios` | `idx_clinicas_horarios_clinica_dia`                           | 0        | 16 kB   |
| `batidas_ponto`              | `idx_batidas_ponto_empresa_data`                              | 0        | 16 kB   |
| `admissao_tokens`            | `idx_admissao_tokens_admissao_id`                             | 0        | 16 kB   |
| `batidas_ponto`              | `idx_batidas_ponto_empresa_id`                                | 0        | 16 kB   |
| `cnab_configuracoes`         | `idx_cnab_configuracoes_empresa_id`                           | 0        | 16 kB   |
| `cnab_remessas`              | `idx_cnab_data`                                               | 0        | 16 kB   |
| `cnab_remessas`              | `idx_cnab_remessas_folha`                                     | 0        | 16 kB   |
| `cnab_sequencias`            | `cnab_sequencias_pkey`                                        | 0        | 16 kB   |
| `colaboradores`              | `colaboradores_cpf_key`                                       | 0        | 16 kB   |
| `beneficios_colaborador`     | `idx_beneficios_colaborador_colaborador`                      | 0        | 16 kB   |
| `asos`                       | `idx_asos_emitido_por_partner_user`                           | 0        | 16 kB   |
| `beneficios`                 | `idx_beneficios_colaborador_id`                               | 0        | 16 kB   |
| `asos`                       | `idx_asos_colaborador_id`                                     | 0        | 16 kB   |
| `colaboradores`              | `idx_colaboradores_cpf`                                       | 0        | 16 kB   |
| `colaboradores`              | `idx_colaboradores_cpf_last4`                                 | 0        | 16 kB   |
| `colaboradores`              | `idx_colaboradores_empresa`                                   | 0        | 16 kB   |
| `auditoria_logs`             | `idx_auditoria_logs_user_id`                                  | 0        | 16 kB   |
| `colaboradores`              | `idx_colaboradores_genero_documento_id`                       | 0        | 16 kB   |
| `colaboradores`              | `idx_colaboradores_gestor_ferias_id`                          | 0        | 16 kB   |
| `colaboradores`              | `idx_colaboradores_nacionalidade_id`                          | 0        | 16 kB   |
| `backup_logs`                | `backup_logs_pkey`                                            | 0        | 16 kB   |
| `backup_logs`                | `idx_backup_logs_empresa`                                     | 0        | 16 kB   |
| `backup_logs`                | `idx_backup_logs_started`                                     | 0        | 16 kB   |
| `banco_horas`                | `banco_horas_pkey`                                            | 0        | 16 kB   |
| `colaboradores`              | `ux_colaboradores_cpf_hash`                                   | 0        | 16 kB   |
| `banco_horas`                | `idx_banco_horas_colaborador_id`                              | 0        | 16 kB   |
| `banco_horas`                | `idx_banco_horas_empresa_id`                                  | 0        | 16 kB   |
| `banco_horas`                | `idx_banco_horas_registro_ponto_id`                           | 0        | 16 kB   |
| `beneficios_colaborador`     | `beneficios_colaborador_colaborador_id_tipo_beneficio_id_key` | 0        | 16 kB   |
| `ferias`                     | `ferias_pkey`                                                 | 0        | 16 kB   |
| `contabilidade_mensagens`    | `idx_contab_msg_autor_id`                                     | 0        | 16 kB   |
| `afastamentos`               | `afastamentos_pkey`                                           | 0        | 16 kB   |
| `contabilidade_mensagens`    | `idx_contab_msgs_thread`                                      | 0        | 16 kB   |
| `afastamentos`               | `idx_afastamentos_ativo`                                      | 0        | 16 kB   |
| `desligamentos`              | `idx_desligamentos_empresa_created`                           | 0        | 16 kB   |
