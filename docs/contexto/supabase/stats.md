# Métricas (voláteis — mudam sem alteração de schema)

Valores aproximados de propósito, para não gerar commits a cada coleta. Fora de `snapshot.json`; o bruto está em `stats.json`.

## Banco

| métrica | valor |
|---|---|
| tamanho | 220.5 MB |
| schema public | 109.8 MB |


## Tabelas (ordenadas por tamanho)

| tabela | linhas (~) | total | heap | índices | linhas mortas (~) | seq scans (~) | idx scans (~) | último autovacuum |
|---|---|---|---|---|---|---|---|---|
| public.audit_log_unified | ~70.5k | 58.8 MB | 38.5 MB | 20.0 MB | 0 | ~50 | ~420 | 2026-12-31 |
| public.query_telemetry | ~18.9k | 8.9 MB | 4.7 MB | 4.1 MB | 0 | ~1.7k | ~202.4k | 2026-12-31 |
| public.pii_access_logs | ~11.4k | 6.6 MB | 3.4 MB | 3.1 MB | 0 | ~20 | ~70 | 2026-12-25 |
| public.login_attempts | ~7.2k | 3.6 MB | 816.0 KB | 2.8 MB | 0 | ~230 | ~50 | 2026-12-17 |
| public.audit_log | ~1.6k | 2.4 MB | 1.4 MB | 776.0 KB | ~190 | ~50 | ~9.2k | 2026-12-17 |
| public.rate_limits | ~360 | 2.0 MB | 672.0 KB | 1.3 MB | 0 | ~1.8k | ~1.8M | 2027-01-02 |
| public.auditoria_logs | ~790 | 1.3 MB | 872.0 KB | 288.0 KB | ~20 | ~60 | ~20 |  |
| public.sec_policy_regressions | ~6k | 1.3 MB | 896.0 KB | 376.0 KB | 0 | ~10 | ~20 |  |
| public.cbo | ~2.7k | 872.0 KB | 672.0 KB | 160.0 KB | 0 | ~30 | ~21.6k | 2026-12-17 |
| public.notificacoes | ~610 | 608.0 KB | 240.0 KB | 336.0 KB | ~150 | ~3.2k | ~31.8k |  |
| public.colaboradores | ~20 | 512.0 KB | 16.0 KB | 464.0 KB | 7 | ~124.1k | ~118.7k |  |
| public.candidaturas | ~20 | 504.0 KB | 80.0 KB | 80.0 KB | ~20 | ~6.4k | ~14.7k | 2027-01-02 |
| public.cnae | ~1.3k | 448.0 KB | 280.0 KB | 128.0 KB | 0 | ~30 | ~10.7k | 2026-12-17 |
| public.ferias | ~20 | 240.0 KB | 8.0 KB | 224.0 KB | ~20 | ~2.8k | ~39.9k |  |
| public.registros_ponto | ~120 | 224.0 KB | 48.0 KB | 144.0 KB | 0 | ~110 | ~4.2k |  |
| public.batidas_ponto | 1 | 216.0 KB | 8.0 KB | 200.0 KB | 0 | ~4.2k | 0 |  |
| public.desligamentos | 2 | 208.0 KB | 8.0 KB | 192.0 KB | 4 | ~5.4k | ~10.6k |  |
| public.folhas_pagamento | 5 | 208.0 KB | 8.0 KB | 160.0 KB | ~20 | ~3k | ~13.7k | 2026-12-27 |
| public.holerites | ~10 | 208.0 KB | 16.0 KB | 152.0 KB | 0 | ~530 | ~380 | 2026-12-18 |
| public.dp_audit_log_2026_07 | ~60 | 200.0 KB | 16.0 KB | 152.0 KB | 2 | ~40 | 0 |  |
| public.asos | 6 | 184.0 KB | 8.0 KB | 168.0 KB | 0 | ~280 | ~1.9k |  |
| public.ferias_audit_log | ~30 | 184.0 KB | 56.0 KB | 96.0 KB | ~40 | ~40 | ~20 |  |
| public.afastamentos | 3 | 176.0 KB | 8.0 KB | 160.0 KB | ~20 | ~4.2k | ~850 |  |
| public.dp_audit_log_2026_08 | ~30 | 168.0 KB | 16.0 KB | 120.0 KB | 0 | ~40 | 0 |  |
| public.dp_audit_log_2026_09 | ~30 | 168.0 KB | 16.0 KB | 120.0 KB | 0 | ~40 | 0 |  |
| public.dp_audit_log_2026_10 | ~30 | 168.0 KB | 16.0 KB | 120.0 KB | 0 | ~40 | 0 |  |
| public.dp_audit_log_2026_11 | ~30 | 168.0 KB | 16.0 KB | 120.0 KB | 0 | ~40 | 0 |  |
| public.dp_audit_log_2026_12 | 1 | 168.0 KB | 16.0 KB | 120.0 KB | 0 | ~50 | 0 |  |
| public.sst_cat | 1 | 160.0 KB | 8.0 KB | 144.0 KB | 0 | ~180 | 0 |  |
| public.sst_extintores | 5 | 160.0 KB | 8.0 KB | 144.0 KB | 0 | ~40 | 0 |  |
| public.contrato_templates | 5 | 144.0 KB | 8.0 KB | 128.0 KB | 0 | ~140 | 0 |  |
| public.medidas_disciplinares | 0 | 144.0 KB | 0 B | 136.0 KB | 0 | ~380 | 0 |  |
| public.empresas | 2 | 136.0 KB | 8.0 KB | 88.0 KB | ~20 | ~72.7k | ~720 | 2026-12-26 |
| public.ferias_programacao | 0 | 136.0 KB | 0 B | 128.0 KB | 0 | ~390 | 0 |  |
| public.dp_audit_log_2027_01 | 0 | 128.0 KB | 8.0 KB | 112.0 KB | 0 | ~40 | 0 |  |
| public.dp_user_roles | 9 | 128.0 KB | 8.0 KB | 96.0 KB | ~20 | ~250 | ~140 | 2026-12-12 |
| public.feedbacks_360_aprovacoes_gestor | 3 | 128.0 KB | 8.0 KB | 112.0 KB | 0 | ~690 | ~5.2k |  |
| public.lancamentos_contabeis | 5 | 128.0 KB | 8.0 KB | 112.0 KB | 0 | ~170 | 0 |  |
| public.onboarding_tarefas | ~30 | 128.0 KB | 16.0 KB | 80.0 KB | ~30 | ~40 | ~80 |  |
| public.premiacoes_auditoria | ~10 | 128.0 KB | 16.0 KB | 80.0 KB | 3 | ~710 | ~10 |  |
| public.admissoes | 8 | 120.0 KB | 16.0 KB | 64.0 KB | 0 | ~4.5k | ~2.5k | 2026-12-13 |
| public.cnab_remessas | 3 | 120.0 KB | 8.0 KB | 104.0 KB | 0 | ~180 | ~110 |  |
| public.workflows_execucoes | 9 | 120.0 KB | 24.0 KB | 64.0 KB | ~50 | ~30 | 4 |  |
| public.beneficios_colaborador | 0 | 112.0 KB | 8.0 KB | 96.0 KB | 1 | ~480 | 0 |  |
| public.escalas_trabalho | ~100 | 112.0 KB | 16.0 KB | 64.0 KB | 0 | ~30 | ~890 |  |
| public.tarefas_onboarding | ~50 | 112.0 KB | 24.0 KB | 48.0 KB | ~60 | ~30 | ~80 |  |
| public.banco_horas | ~20 | 104.0 KB | 8.0 KB | 88.0 KB | 0 | ~2.5k | ~930 |  |
| public.contrato_assinatura_tokens | 0 | 104.0 KB | 0 B | 96.0 KB | 0 | ~170 | 0 |  |
| public.contratos_gerados | 0 | 104.0 KB | 0 B | 96.0 KB | 0 | ~1.6k | 0 |  |
| public.departamentos | ~10 | 104.0 KB | 8.0 KB | 88.0 KB | 9 | ~1.6k | 7 |  |
| public.evento_publicacao_falha | 0 | 104.0 KB | 24.0 KB | 48.0 KB | ~30 | ~40 | 2 |  |
| public.eventos_variaveis | 0 | 104.0 KB | 8.0 KB | 88.0 KB | 1 | ~350 | 0 |  |
| public.solicitacoes_ajuste_ponto | 3 | 104.0 KB | 8.0 KB | 88.0 KB | 0 | ~220 | ~5.4k |  |
| public.sst_ordens_servico | 1 | 104.0 KB | 8.0 KB | 88.0 KB | 0 | ~220 | 0 |  |
| public.adiantamentos_salariais | 4 | 96.0 KB | 8.0 KB | 80.0 KB | 0 | ~220 | 0 |  |
| public.clinicas_partners | 3 | 96.0 KB | 8.0 KB | 80.0 KB | 0 | ~40 | 0 |  |
| public.contabilidade_threads | 3 | 96.0 KB | 8.0 KB | 80.0 KB | 6 | ~40 | 0 |  |
| public.contas_bancarias | ~10 | 96.0 KB | 16.0 KB | 48.0 KB | 5 | ~170 | 2 |  |
| public.despesas | 8 | 96.0 KB | 8.0 KB | 80.0 KB | ~20 | ~300 | 2 |  |
| public.epis_fichas | 1 | 96.0 KB | 8.0 KB | 80.0 KB | 0 | ~170 | 0 |  |
| public.exames_agendamentos | 6 | 96.0 KB | 8.0 KB | 80.0 KB | 0 | ~30 | 2 |  |
| public.feedbacks_360 | 7 | 96.0 KB | 8.0 KB | 80.0 KB | ~20 | ~630 | ~11.7k |  |
| public.feedbacks_360_operacoes | ~20 | 96.0 KB | 16.0 KB | 48.0 KB | 5 | ~50 | 0 |  |
| public.folha_itens | ~10 | 96.0 KB | 8.0 KB | 80.0 KB | 7 | ~730 | ~1.1k |  |
| public.logs_sistema | ~20 | 96.0 KB | 16.0 KB | 40.0 KB | ~40 | ~80 | ~20 | 2026-12-24 |
| public.onboarding_colaborador | 6 | 96.0 KB | 8.0 KB | 80.0 KB | ~40 | ~310 | ~120 |  |
| public.outbox | 0 | 96.0 KB | 16.0 KB | 48.0 KB | 1 | ~170 | ~130 |  |
| public.ponto_rep_dias | 0 | 96.0 KB | 8.0 KB | 80.0 KB | 2 | ~30 | 0 |  |
| public.premiacoes_pagamentos | 0 | 96.0 KB | 8.0 KB | 80.0 KB | 2 | ~1.5k | 0 |  |
| public.provisoes_folha | 0 | 96.0 KB | 8.0 KB | 80.0 KB | ~40 | ~160 | ~50 |  |
| public.rubricas_folha | ~30 | 96.0 KB | 8.0 KB | 48.0 KB | ~50 | ~250 | ~250 | 2026-12-17 |
| public.sst_ltcat_laudos | 1 | 96.0 KB | 8.0 KB | 80.0 KB | 0 | ~30 | 0 |  |
| public.times | 2 | 96.0 KB | 8.0 KB | 80.0 KB | 0 | ~320 | 0 |  |
| public.treinamento_certificados | 1 | 96.0 KB | 8.0 KB | 80.0 KB | 0 | ~180 | 0 |  |
| public.whatsapp_mensagens_logs | ~30 | 96.0 KB | 16.0 KB | 48.0 KB | ~20 | ~210 | 0 |  |
| public.dp_mcp_config | ~40 | 88.0 KB | 24.0 KB | 32.0 KB | ~40 | ~130 | ~150 |  |
| public.historico_alertas | ~80 | 88.0 KB | 24.0 KB | 32.0 KB | 0 | ~10 | 0 |  |
| public.onboarding_template_tarefas | ~20 | 88.0 KB | 16.0 KB | 32.0 KB | 0 | ~40 | 0 | 2026-12-13 |
| public.ponto_rep_funcionarios | 0 | 88.0 KB | 8.0 KB | 72.0 KB | ~10 | ~180 | 0 |  |
| public.user_empresas | ~20 | 88.0 KB | 8.0 KB | 80.0 KB | ~50 | ~480.7k | ~930 |  |
| public.admissao_tokens | 1 | 80.0 KB | 8.0 KB | 64.0 KB | 3 | ~120 | 4 |  |
| public.cargos | ~20 | 80.0 KB | 8.0 KB | 64.0 KB | 3 | ~2.2k | ~230 |  |
| public.ciencia_rate_limits | 0 | 80.0 KB | 8.0 KB | 64.0 KB | ~10 | ~50 | 0 |  |
| public.contabilidade_mensagens | 5 | 80.0 KB | 8.0 KB | 64.0 KB | 1 | ~30 | 0 |  |
| public.dependentes | 1 | 80.0 KB | 8.0 KB | 64.0 KB | 0 | ~160 | 0 |  |
| public.dp_audit_log_2027_02 | 0 | 80.0 KB | 0 B | 72.0 KB | 0 | ~40 | 0 |  |
| public.dp_audit_log_2027_03 | 0 | 80.0 KB | 0 B | 72.0 KB | 0 | 8 | 0 |  |
| public.dp_audit_log_default | 0 | 80.0 KB | 0 B | 72.0 KB | 0 | ~40 | 0 |  |
| public.dp_data_catalog | ~10 | 80.0 KB | 8.0 KB | 64.0 KB | 5 | ~50 | 0 |  |
| public.epis_entregas | 8 | 80.0 KB | 8.0 KB | 64.0 KB | 0 | ~180 | 0 |  |
| public.faixas_inss | 8 | 80.0 KB | 8.0 KB | 32.0 KB | 0 | ~2.5k | 8 | 2026-12-17 |
| public.inscricoes_cursos | 2 | 80.0 KB | 8.0 KB | 64.0 KB | 4 | ~170 | 0 |  |
| public.login_lockouts | 8 | 80.0 KB | 8.0 KB | 32.0 KB | ~30 | ~5.4k | ~2.4k | 2026-12-31 |
| public.metas_okrs | 0 | 80.0 KB | 8.0 KB | 64.0 KB | ~10 | ~6k | 0 |  |
| public.sst_extintores_inspecoes | 2 | 80.0 KB | 8.0 KB | 64.0 KB | 0 | ~30 | 0 |  |
| public.sst_regimento_assinaturas | 1 | 80.0 KB | 8.0 KB | 64.0 KB | 0 | ~160 | 0 |  |
| public.colaborador_cargos_historico | 0 | 72.0 KB | 8.0 KB | 56.0 KB | 0 | 4 | ~400 |  |
| public.esocial_eventos | 0 | 72.0 KB | 0 B | 64.0 KB | 0 | ~63.4k | 0 |  |
| public.outbox_entregas | ~20 | 72.0 KB | 8.0 KB | 56.0 KB | ~40 | ~18.4k | ~50 |  |
| public.pix_lotes | 2 | 72.0 KB | 8.0 KB | 56.0 KB | 0 | ~160 | ~110 |  |
| public.backup_logs | 1 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~1.1k | 0 |  |
| public.beneficios | 8 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~170 | 2 |  |
| public.clinicas_partners_servicos | 9 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~30 | 0 |  |
| public.contabilidade_contatos | 3 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~20 | 0 |  |
| public.dados_estrangeiro | 0 | 64.0 KB | 0 B | 56.0 KB | 0 | ~160 | 0 |  |
| public.dp_audit_config | 3 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~50 | 0 |  |
| public.emprestimos_consignados | 7 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~160 | 0 |  |
| public.faixas_irrf | 0 | 64.0 KB | 8.0 KB | 32.0 KB | ~10 | ~2.3k | ~10 | 2026-12-17 |
| public.feedbacks_360_consolidacoes | 4 | 64.0 KB | 8.0 KB | 48.0 KB | 5 | ~670 | ~5.1k |  |
| public.fila_notificacoes | 1 | 64.0 KB | 8.0 KB | 48.0 KB | ~10 | ~1.6k | 0 |  |
| public.onboarding_templates | 4 | 64.0 KB | 8.0 KB | 48.0 KB | ~30 | ~70 | 0 |  |
| public.parametros_fiscais | 3 | 64.0 KB | 8.0 KB | 48.0 KB | 8 | ~60 | 0 |  |
| public.pdi_plano_desenvolvimento | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 1 | ~6k | 0 |  |
| public.periodos_aquisitivos | ~10 | 64.0 KB | 8.0 KB | 48.0 KB | ~50 | ~280 | ~5.4k |  |
| public.permissions | ~40 | 64.0 KB | 8.0 KB | 32.0 KB | ~60 | ~20.8k | 0 |  |
| public.ponto_rep_dispositivos | 0 | 64.0 KB | 8.0 KB | 48.0 KB | ~30 | ~1.7k | 0 |  |
| public.ponto_rep_justificativas | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 2 | ~20 | 0 |  |
| public.ponto_rep_lotes | 0 | 64.0 KB | 0 B | 40.0 KB | 0 | ~20 | 0 |  |
| public.premiacoes_regras | 2 | 64.0 KB | 8.0 KB | 48.0 KB | 1 | ~20 | 0 |  |
| public.profiles | 2 | 64.0 KB | 8.0 KB | 48.0 KB | 7 | ~1.5k | ~20 |  |
| public.recibos_ferias | 0 | 64.0 KB | 0 B | 56.0 KB | 0 | ~230 | 0 |  |
| public.recrutamento_anotacoes | 2 | 64.0 KB | 8.0 KB | 48.0 KB | 2 | ~690 | 8 |  |
| public.recrutamento_entrevistas | 2 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~690 | 8 |  |
| public.registros_excluidos | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | 9 | 0 |  |
| public.solicitacoes_hora_extra | ~20 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~170 | 2 |  |
| public.sst_programas | 4 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~40 | 0 |  |
| public.sst_regimento_documentos | 1 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~20 | 0 |  |
| public.treinamento_instancias | 1 | 64.0 KB | 8.0 KB | 48.0 KB | 1 | ~160 | 0 |  |
| public.workflows_historico | 1 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~20 | 0 |  |
| public.auditoria | 0 | 56.0 KB | 0 B | 48.0 KB | 0 | ~50 | 2 |  |
| public.beneficios_colaboradores | ~70 | 56.0 KB | 8.0 KB | 48.0 KB | 0 | ~160 | 0 |  |
| public.clinicas_partners_horarios | 5 | 56.0 KB | 8.0 KB | 48.0 KB | 0 | ~20 | 0 |  |
| public.cnab_itens | 0 | 56.0 KB | 0 B | 48.0 KB | 0 | ~150 | 0 |  |
| public.contrato_token_eventos | 0 | 56.0 KB | 0 B | 48.0 KB | 0 | ~60 | 0 |  |
| public.dp_retention_policy | 2 | 56.0 KB | 8.0 KB | 40.0 KB | 0 | ~140 | 0 |  |
| public.faltas | 0 | 56.0 KB | 0 B | 48.0 KB | 0 | ~2.9k | 0 |  |
| public.security_alerts | 0 | 56.0 KB | 0 B | 48.0 KB | 0 | ~31.7k | 0 |  |
| public.times_brindes | 1 | 56.0 KB | 8.0 KB | 48.0 KB | 0 | ~20 | 0 |  |
| public.training_images | 0 | 56.0 KB | 0 B | 48.0 KB | 0 | ~20 | 0 |  |
| public.trilhas_cursos | 2 | 56.0 KB | 8.0 KB | 48.0 KB | 2 | ~10 | 0 |  |
| public.afdt_divergencias | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~340 | 0 |  |
| public.candidatos | ~20 | 48.0 KB | 8.0 KB | 32.0 KB | 5 | ~146k | 0 |  |
| public.catalogo_cursos | 3 | 48.0 KB | 8.0 KB | 32.0 KB | 3 | ~40 | 0 |  |
| public.ciclos_avaliacao | 5 | 48.0 KB | 8.0 KB | 32.0 KB | ~40 | ~5.9k | 0 |  |
| public.cid10 | 6 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~20 | 0 |  |
| public.cnab_configuracoes | 1 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~130 | 0 |  |
| public.colaborador_lotacoes | 0 | 48.0 KB | 0 B | 48.0 KB | 0 | ~290 | 0 |  |
| public.config_afastamentos | 6 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~20 | 0 |  |
| public.config_retencao | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 5 | ~40 | ~60 |  |
| public.despesas_aprovacoes_log | 9 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~30 | 0 |  |
| public.documentos_assinatura | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~180 | 0 |  |
| public.dp_backup_runbook | ~20 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~30 | 0 |  |
| public.dp_environments | 4 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~30 | 0 |  |
| public.epis | 8 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~40 | ~20 |  |
| public.feedbacks_360_validacoes_potencial | 2 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~5.8k | 0 |  |
| public.fila_processamento | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~820 | 0 |  |
| public.folha_auditoria | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~320 | 2 |  |
| public.idempotency_keys | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~2.3k | 0 |  |
| public.jornadas | 1 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~30 | 0 |  |
| public.lgpd_retencao_logs | ~20 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~20 | 0 |  |
| public.locais_trabalho | 5 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~1.5k | 0 |  |
| public.medidas_ciencia_tokens | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~30 | 0 |  |
| public.medidas_disciplinares_integracao | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~320 | 0 |  |
| public.metricas_processamento | 5 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~58.1k | ~26.2k |  |
| public.notificacoes_admissao | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 2 | ~20 | 4 |  |
| public.parametros_sistema | 0 | 48.0 KB | 8.0 KB | 32.0 KB | ~30 | ~2.4k | ~10 |  |
| public.password_reset_requests | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~40 | 0 |  |
| public.pesquisas | 1 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~40 | 0 |  |
| public.pii_access_alerts | 7 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~50 | 0 |  |
| public.plano_contas | ~20 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~20 | ~10 |  |
| public.premiacoes_campanhas | 3 | 48.0 KB | 8.0 KB | 32.0 KB | ~10 | ~30 | ~670 |  |
| public.promo_brindes | 2 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~20 | 0 |  |
| public.recrutamento_testes | 2 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~670 | 8 |  |
| public.role_permissions | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~40 | 0 |  |
| public.sst_exposicao_riscos | 1 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~150 | 0 |  |
| public.sst_incidentes | 2 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~160 | 0 |  |
| public.sst_riscos_ambientais | 4 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~20 | 0 |  |
| public.tipos_desligamento | 5 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~20 | 0 |  |
| public.tipos_pagamento | 4 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~20 | 0 |  |
| public.tipos_salario | 3 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~20 | 0 |  |
| public.treinamentos | 2 | 48.0 KB | 8.0 KB | 32.0 KB | 4 | ~30 | 0 |  |
| public.trilhas_aprendizado | 2 | 48.0 KB | 8.0 KB | 32.0 KB | 2 | ~30 | 0 |  |
| public.turnos | 7 | 48.0 KB | 8.0 KB | 32.0 KB | 9 | ~20 | 0 |  |
| public.vagas | 4 | 48.0 KB | 8.0 KB | 32.0 KB | 3 | ~52.9k | ~1.8k |  |
| public.vinculos | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~620 | ~220 |  |
| public.webhooks | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~30 | 1 |  |
| public.workflows_definicoes | 2 | 48.0 KB | 8.0 KB | 32.0 KB | ~10 | ~60 | 4 |  |
| public.workflows_etapas | 1 | 48.0 KB | 8.0 KB | 32.0 KB | 1 | ~20 | 0 |  |
| public.aej_geracoes | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~30 | 0 |  |
| public.afdt_registros_raw | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~20 | 0 |  |
| public.audit_logs | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~40 | 1 |  |
| public.beneficio_movimentacoes | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~170 | 0 |  |
| public.beneficio_regras_elegibilidade | 0 | 40.0 KB | 0 B | 40.0 KB | 0 | ~80 | 0 |  |
| public.blocked_ips | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~250 | 0 |  |
| public.cargos_substitutos | 0 | 40.0 KB | 0 B | 40.0 KB | 0 | 6 | ~20 |  |
| public.colaboradores_conferencia | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | 7 | 1 |  |
| public.configuracoes_ponto | 1 | 40.0 KB | 8.0 KB | 32.0 KB | 0 | ~1.8k | 0 |  |
| public.contratos | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~160 | 0 |  |
| public.dados_estagiario | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~290 | 0 |  |
| public.documentos_colaborador | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~480 | 0 |  |
| public.epis_fichas_itens | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~20 | 0 |  |
| public.feriados | ~30 | 40.0 KB | 8.0 KB | 32.0 KB | ~30 | ~190 | 6 |  |
| public.ferias_coletivas | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~60 | 0 |  |
| public.grrf | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~20 | 0 |  |
| public.historico_calculos_folha | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~170 | 0 |  |
| public.historico_cargo | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~170 | 0 |  |
| public.historico_salarial | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~160 | 0 |  |
| public.holerite_distribuicoes | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~370 | 0 |  |
| public.homologacoes_rescisao | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~40 | 0 |  |
| public.jornadas_horarios | 7 | 40.0 KB | 8.0 KB | 32.0 KB | 0 | ~10 | 0 |  |
| public.legado_people_hub | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | 6 | 0 |  |
| public.medidas_disciplinares_workflow_log | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~60 | 0 |  |
| public.pcs_avaliacoes_cargo | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~70 | 0 |  |
| public.pcs_planos | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~20 | 0 |  |
| public.pensoes | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~160 | 0 |  |
| public.pesquisas_respostas | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~160 | 0 |  |
| public.ponto_espelhos_assinados | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~160 | 0 |  |
| public.promocoes | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~260 | 0 |  |
| public.provisoes_mensais | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~280 | 0 |  |
| public.relatorios_agendados | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~1.6k | 0 |  |
| public.saved_filters | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~920 | 0 |  |
| public.sst_regimento_papel | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | 4 | 0 |  |
| public.training_image_requests | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~20 | 0 |  |
| public.transferencias | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~160 | 0 |  |
| public.trct | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~20 | 0 |  |
| public.user_roles | ~10 | 40.0 KB | 8.0 KB | 32.0 KB | ~10 | ~4.3M | ~1.1k |  |
| public.vaga_entrevistas | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~20 | 0 |  |
| public.webhook_logs | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~20 | 0 |  |
| public.ajustes_ponto | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~150 | 0 |  |
| public.auditoria_acesso_bancario | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~50 | 0 |  |
| public.auditoria_contratual | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~160 | 0 |  |
| public.beneficiarios_plano | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~150 | 0 |  |
| public.beneficiarios_seguro | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~150 | 0 |  |
| public.beneficio_arquivos | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~30 | 0 |  |
| public.catalogo_infracoes | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~20 | 0 |  |
| public.cnab_sequencias | 1 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | ~20 | 0 |  |
| public.colaborador_beneficios | 0 | 32.0 KB | 0 B | 32.0 KB | 0 | ~150 | 0 |  |
| public.colaboradores_pin | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~190 | 1 |  |
| public.comissao_regras | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~80 | ~400 |  |
| public.configuracoes_esocial | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~2.2k | 0 |  |
| public.conformidade_ponto_logs | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~30 | 0 |  |
| public.contatos_emergencia | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~160 | 0 |  |
| public.controle_acesso | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~160 | 0 |  |
| public.convenios_colaboradores | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~140 | 0 |  |
| public.curriculos_arquivos | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~20 | 0 |  |
| public.dctfweb_declaracoes | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~50 | 0 |  |
| public.departamentos_de_para | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | 4 | 0 |  |
| public.documento_templates | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~40 | 0 |  |
| public.documentos | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~160 | 0 |  |
| public.documentos_admissao | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~70 | 0 |  |
| public.documentos_afastamento | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~40 | 0 |  |
| public.documentos_historico | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~30 | 0 |  |
| public.evento_destinos | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 6 | ~210 | ~110 |  |
| public.ferias_aprovacoes_log | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~30 | 0 |  |
| public.ferias_reconciliacao_logs | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~2.2k | 0 |  |
| public.ferias_solicitacoes | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~160 | 0 |  |
| public.folha_assinaturas | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~160 | 0 |  |
| public.folha_eventos_auditoria | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~160 | 0 |  |
| public.govbr_auth_state | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~60 | 0 |  |
| public.historico_contratos | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~160 | 0 |  |
| public.ip_whitelist | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~30 | 0 |  |
| public.itens_folha | 0 | 32.0 KB | 0 B | 32.0 KB | 0 | ~350 | 0 |  |
| public.lancamentos_folha | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~40 | 0 |  |
| public.lgpd_consentimentos | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~160 | 0 |  |
| public.lgpd_politicas_retencao | 3 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | ~30 | 0 |  |
| public.lgpd_solicitacoes | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~150 | 0 |  |
| public.login_rate_limits | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~60 | 0 |  |
| public.lotacoes | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~160 | 0 |  |
| public.medidas_disciplinares_anexos | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~30 | 0 |  |
| public.medidas_disciplinares_contestacao_anexos | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~20 | 0 |  |
| public.onboarding_documentos_obrigatorios | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~20 | 0 |  |
| public.pcs_fatores | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~20 | 0 |  |
| public.pcs_pesquisa_salarial | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~70 | 0 |  |
| public.pdis | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~160 | 0 |  |
| public.permissao_recursos | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~20 | 0 |  |
| public.pix_itens | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~150 | 0 |  |
| public.planos_saude | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~160 | 0 |  |
| public.ponto_auditoria | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~40 | 2 |  |
| public.ponto_espelhos_papel | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~150 | 0 |  |
| public.ponto_rep_feriados | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~20 | 0 |  |
| public.ponto_rep_horarios | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~20 | 0 |  |
| public.ponto_seguranca_blacklist | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~150 | 0 |  |
| public.premiacoes_cenarios_simulacao | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~40 | 0 |  |
| public.qa148_backfill_log | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | ~20 | 0 |  |
| public.rate_limit_logs | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~30 | 0 |  |
| public.recargas_vale | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~150 | 0 |  |
| public.recrutamento_agendamentos | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~30 | 0 |  |
| public.report_dispatch_attempts | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~20 | 0 |  |
| public.seguros_colaboradores | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~150 | 0 |  |
| public.seguros_vida | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~150 | 0 |  |
| public.simulacoes_fiscais | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~30 | 0 |  |
| public.sinistros_seguro | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~150 | 0 |  |
| public.sst_cat_anexos | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~30 | 0 |  |
| public.sst_regimento_interno | 3 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | ~20 | 0 |  |
| public.triagem_notas | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~20 | 0 |  |
| public.trilha_auditoria_ponto | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~30 | 0 |  |
| public.user_sessions | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~170 | 0 |  |
| public.vaga_etapas | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~20 | 0 |  |
| public.vales_alimentacao | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~160 | 0 |  |
| public.valores_campos_customizados | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~150 | 0 |  |
| public.verbas_rescisorias | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~50 | 0 |  |
| public.verification_tokens | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~20 | 1 |  |
| public.versao_banco | 1 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | ~105.6k | 0 |  |
| public.webauthn_challenges | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~30 | 0 |  |
| public.webauthn_credentials | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~40 | 0 |  |
| public.afd_geracoes | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.afdt_importacoes | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.anotacoes_colaborador | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~150 | 0 |  |
| public.audit_log_unified_archive | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.auth_gov_br_sessions | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~30 | 0 |  |
| public.banco_horas_config | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~70 | 0 |  |
| public.beneficio_utilizacao | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.campos_customizados | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.canal_etica | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.cargo_faixas_salariais | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~80 | 0 |  |
| public.categorias_trabalhador | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.centros_custo | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~150 | 0 |  |
| public.certificados_digitais | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~2.1k | 0 |  |
| public.comissao_destinos | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | 4 | 0 |  |
| public.comissao_percentual_autorizados | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | ~260 |  |
| public.comissao_percentual_historico | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | ~760 |  |
| public.competencias_config | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~5.9k | 0 |  |
| public.competencias_matriz | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.comunicados | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~30 | 0 |  |
| public.condicoes_ingresso | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.config_alertas_indicadores | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.configuracoes | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.configuracoes_intervalo | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.convenios | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.deficiencias | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~150 | 0 |  |
| public.dependentes_beneficios | 0 | 24.0 KB | 0 B | 24.0 KB | 0 | ~10 | 0 |  |
| public.descricoes_logradouro | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.documentos_pessoais_arquivos | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~290 | 0 |  |
| public.epis_fichas_assinaturas | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.escalas | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.esocial_lotes | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.esocial_transmissao_logs | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~1.9k | 0 |  |
| public.etnias | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.evento_inbox | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~70 | 2 |  |
| public.evento_inbox_erros | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | 5 | 2 |  |
| public.exames | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~1.3k | 0 |  |
| public.ferias_aprovacoes | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~10 | 0 |  |
| public.ferias_arquivos | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~10 | 0 |  |
| public.fgts_digital_logs | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.folha_liquido_negativo | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | 2 | 0 |  |
| public.folha_lock_conflicts | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~790 | 0 |  |
| public.formacoes_academicas | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~150 | 0 |  |
| public.generos_documento | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.geo_allowed_countries | 0 | 24.0 KB | 0 B | 24.0 KB | 0 | ~20 | 0 |  |
| public.guias_fgts | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.guias_fgts_digital | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~40 | 0 |  |
| public.guias_inss | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.historico_ferias | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~10 | 0 |  |
| public.historico_rescisoes | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~350 | 0 |  |
| public.ia_provisoes_alertas | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.identidades_genero | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.lgpd_purge_log | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.linhas_transporte | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~10 | 0 |  |
| public.log_envio_relatorios | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~30 | 0 |  |
| public.logs_integracoes | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.logs_sincronizacao | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.motivos_afastamento | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.nacionalidades | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.ninebox_permissoes_homologacao | 1 | 24.0 KB | 8.0 KB | 16.0 KB | 1 | ~40 | 1 |  |
| public.onboarding_kits | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.paises | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.password_history | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 1 |  |
| public.pcs_grades | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.pendencias | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~1k | 0 |  |
| public.periodos_experiencia | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~290 | 0 |  |
| public.periodos_ponto | 3 | 24.0 KB | 8.0 KB | 16.0 KB | 0 | ~20 | 0 |  |
| public.permissao_perfis | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.personnel_budget | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~30 | 0 |  |
| public.pesquisas_perguntas | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.ponto_ajustes | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~30 | 0 |  |
| public.ponto_auditoria_fraude | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.ponto_espelhos_revogacoes | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.premiacoes_alertas | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~30 | 0 |  |
| public.premiacoes_roi_cenarios | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~30 | 0 |  |
| public.prorrogacoes_afastamento | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.provisao_auditoria | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~30 | 0 |  |
| public.provisao_logs | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~30 | 0 |  |
| public.push_subscriptions | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~30 | 0 |  |
| public.rate_limit_config | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.relacionamentos_contato_emergencia | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.relacionamentos_dependentes | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.sec_seal_events | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.sefip_arquivos | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.sst_cat_testemunhas | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.tempos_residencia | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.tipos_admissao | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.tipos_aviso_previo | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.tipos_beneficio | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.tipos_deficiencia | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.tipos_estabilidade | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.tipos_visto | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.training_image_settings | 1 | 24.0 KB | 8.0 KB | 16.0 KB | 0 | ~10 | 0 |  |
| public.treinamento_feedback | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.treinamento_feedbacks | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.treinamento_participantes | 0 | 24.0 KB | 0 B | 24.0 KB | 0 | ~150 | 1 |  |
| public.user_empresas_arquivo | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | 3 | 9 |  |
| public.user_mfa | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~30 | 0 |  |
| public.vales_transporte | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~140 | 0 |  |
| public.webhooks_config | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~40 | 0 |  |
| public.webhooks_logs | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.whatsapp_config | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~100 | 0 |  |
| public.workflows_config | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~30 | 0 |  |
| public.audit_log_unified_falhas | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~10 | 1 |  |
| public.automacao_logs | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~20 | 0 |  |
| public.bitrix24_config | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~30 | 0 |  |
| public.bitrix24_sync_logs | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~30 | 0 |  |
| public.colaboradores_pin_origem | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~20 | 0 |  |
| public.comunicados_leituras | 0 | 16.0 KB | 0 B | 16.0 KB | 0 | ~10 | 0 |  |
| public.configuracoes_alertas | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~10 | 0 |  |
| public.contratos_produzidos | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | 3 | 0 |  |
| public.geo_blocked_attempts | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~240 | 0 |  |
| public.geo_blocking_config | 0 | 16.0 KB | 0 B | 16.0 KB | 0 | ~20 | 1 |  |
| public.health_checks | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~3k | 0 |  |
| public.integracao_logs | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~20 | 0 |  |
| public.integracoes | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~20 | 0 |  |
| public.lgpd_fila_limpeza | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~50 | 0 |  |
| public.password_reset_config | 0 | 16.0 KB | 0 B | 16.0 KB | 0 | ~20 | 1 |  |
| public.ponto_regras_aprovacao | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~20 | 0 |  |
| public.portal_notificacoes_settings | 0 | 16.0 KB | 0 B | 16.0 KB | 0 | ~20 | 1 |  |
| public.provisoes_competencia_tributaria | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~20 | 0 |  |
| public.sindicatos | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~20 | 0 |  |
| public.taxas_cambio | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~20 | 0 |  |
| public.whatsapp_templates | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~20 | 0 |  |
| public.password_policies | 0 | 8.0 KB | 0 B | 8.0 KB | 0 | 9 | 0 |  |
| public.dp_audit_log | ~180 | 0 B | 0 B | 0 B | 0 | 0 | 0 |  |


## Índices nunca usados (candidatos a remoção; ignore PK/UNIQUE)

| índice | tabela | tamanho |
|---|---|---|
| idx_audit_log_registro_created | public.audit_log | 104.0 KB |
| idx_audit_log_registro_id | public.audit_log | 72.0 KB |
| idx_audit_log_user_created | public.audit_log | 120.0 KB |
| idx_audit_unified_user_occurred | public.audit_log_unified | 4.9 MB |
| idx_login_attempts_email_ip | public.login_attempts | 696.0 KB |


## Storage

_indisponível nesta coleta (ver errors.md)_


## Auth (agregados)

| métrica | valor |
|---|---|
| usuários (~) |  |
| confirmados (~) |  |
| criados últimos 30d (~) |  |

_nenhum_


## Consultas mais custosas (pg_stat_statements, desde o último reset)
| role | chamadas (~) | total ms (~) | média ms | query |
|---|---|---|---|---|
| ci_auditor | ~2.8k | ~9.4M | 3304.62 | `WITH ext AS ( SELECT e.extname, n.nspname AS sch FROM pg_extension e JOIN pg_namespace n ON n.oid = e.extnamespace WHERE n.nspname <> $1 ), ext_fn AS ( SELECT DISTINCT e.extname, e.sch, p.proname, p.oid AS ext_fn_oid FRO` |
| ci_auditor | ~500 | ~273.6k | 545.02 | `SELECT jobid, runid, status, start_time, end_time, EXTRACT($2 FROM (end_time - start_time))::numeric(10,2) AS seconds, left(return_message, $3) AS return_message FROM (SELECT *, row_number() OVER (PARTITION BY jobid ORDE` |
| ci_auditor | ~2.8k | ~207.3k | 73.99 | `WITH pii_tables AS ( -- Codex review (P1, PR #238): information_schema.columns só lista colunas -- de tabelas em que o role atual tem ALGUM privilégio concedido (regra do -- padrão SQL, aplicada pelo Postgres). ci_audito` |
| ci_auditor | ~2.6k | ~197.8k | 77.40 | `SELECT p.tablename, p.policyname, p.cmd, array_to_string(p.roles, $1), replace(coalesce(p.qual, $2) \|\| $3 \|\| coalesce(p.with_check, $4), $5, $6) FROM pg_policies p WHERE p.schemaname = $7 ORDER BY p.tablename, p.policyna` |
| ci_auditor | ~2.6k | ~143.7k | 55.95 | `WITH RECURSIVE alcanca_tenant(oid, profundidade) AS ( -- base: a tabela carrega o próprio tenant SELECT c.oid, $1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace JOIN pg_attribute a ON a.attrelid = c.oid AN` |
| ci_auditor | ~500 | ~76.8k | 152.91 | `SELECT e.extname AS name, e.extversion AS version, n.nspname AS schema, (SELECT default_version FROM pg_available_extensions a WHERE a.name = e.extname) AS available_version FROM pg_extension e JOIN pg_namespace n ON n.o` |
| ci_auditor | ~500 | ~72.8k | 145.06 | `SELECT n.nspname AS schema, c.relname AS name, GREATEST(c.reltuples::bigint, $1) AS est_rows, pg_total_relation_size(c.oid) AS total_bytes, pg_relation_size(c.oid) AS heap_bytes, pg_indexes_size(c.oid) AS index_bytes, s.` |
| ci_auditor | ~500 | ~69.6k | 138.74 | `SELECT n.nspname AS schema, c.relname AS "table", a.attnum AS position, a.attname AS name, format_type(a.atttypid, a.atttypmod) AS type, NOT a.attnotnull AS nullable, pg_get_expr(d.adbin, d.adrelid) AS "default", NULLIF(` |
| ci_auditor | ~500 | ~59.7k | 118.89 | `SELECT n.nspname AS schema, c.relname AS name, CASE c.relkind WHEN $1 THEN $2 ELSE $3 END AS kind, pg_get_viewdef(c.oid, $4) AS definition, c.reloptions AS options, pg_get_userbyid(c.relowner) AS owner, obj_description(c` |
| ci_auditor | ~500 | ~52.7k | 105.06 | `SELECT n.nspname AS schema, t.relname AS "table", ic.relname AS name, pg_get_indexdef(ix.indexrelid) AS definition, ix.indisunique AS is_unique, ix.indisprimary AS is_primary, ix.indisvalid AS is_valid, am.amname AS meth` |
| ci_auditor | ~500 | ~37k | 73.65 | `SELECT n.nspname AS schema, c.relname AS "table", con.conname AS name, CASE con.contype WHEN $1 THEN $2 WHEN $3 THEN $4 WHEN $5 THEN $6 WHEN $7 THEN $8 WHEN $9 THEN $10 ELSE con.contype::text END AS type, pg_get_constrai` |
| ci_auditor | ~5.4k | ~33.8k | 6.26 | `SELECT p.proname, replace(p.prosrc, $1, $2) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = $3 AND p.prokind = $4` |
| ci_auditor | ~500 | ~29.4k | 58.50 | `SELECT schemaname AS schema, tablename AS "table", policyname AS name, permissive, roles, cmd, qual AS "using", with_check FROM pg_policies WHERE schemaname NOT IN ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13,` |
| ci_auditor | ~500 | ~28.3k | 56.29 | `SELECT version, name, statements FROM supabase_migrations.schema_migrations ORDER BY version` |
| ci_auditor | ~500 | ~28.3k | 56.29 | `SELECT n.nspname AS schema, p.proname AS name, pg_get_function_identity_arguments(p.oid) AS args, pg_get_function_result(p.oid) AS returns, l.lanname AS language, CASE p.prokind WHEN $1 THEN $2 WHEN $3 THEN $4 WHEN $5 TH` |


## Conexões
| usuário | estado | n |
|---|---|---|
| authenticator |  | 1 |
| ci_auditor | active | 1 |
| ci_auditor | idle | 1 |
| pgbouncer |  | 3 |
| postgres |  | 2 |
| supabase_admin |  | 3 |
