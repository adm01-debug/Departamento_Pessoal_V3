# 07 · REGRAS DE NEGÓCIO

> Gerado automaticamente por AI Context Sync v1.3.2 · commit `1e71232132` · branch `main` · 2027-01-02 01:38 UTC
> Não edite à mão — regras humanas vão em `manual/`.

## A. Regras escritas por humanos (`manual/` — prioridade máxima, nunca sobrescrito)

_Nenhum arquivo em `manual/`. Copie `manual/TEMPLATE-regras-de-negocio.md` para `manual/regras.md` e preencha._

## B. Quem pode ver/alterar o quê (RLS — conforme migrations do repo; schema real em `06`)

| Tabela | Política | Comando | Roles | Modo | USING | WITH CHECK |
|---|---|---|---|---|---|---|
| `ponto_auditoria` | Users can view their own point audit | SELECT | authenticated | permissive | `(("usuario_id" = "auth"."uid"()) OR (EXISTS ( SELECT 1 FROM "public"."registros_ponto" "rp" WHERE (("rp"."id" = "ponto_auditoria"."registro_id") AND ("rp"."colaborador_id" IN ( SELECT "colaboradores"."id" FROM "public"."colaboradores" WHERE ("colaboradores"."empresa_id" IN ( SELECT "public"."get_use …` |  |
| `user_empresas` | Usuários podem ver suas associações | SELECT | public | permissive | `("user_id" = "auth"."uid"())` |  |
| `fila_notificacoes` | Usuários podem ver suas próprias notificações | SELECT | public | permissive | `("auth"."uid"() = "user_id")` |  |
| `dp_user_roles` | admin_full | ALL | authenticated | permissive | `(("auth"."jwt"() ->> 'role'::"text") = ANY (ARRAY['admin'::"text", 'rh'::"text"]))` |  |
| `curriculos_arquivos` | empresa_isolation_curriculos_arquivos | ALL | authenticated | permissive | `("empresa_id" = "public"."get_auth_empresa_id"())` | `("empresa_id" = "public"."get_auth_empresa_id"())` |
| `onboarding_documentos_obrigatorios` | empresa_isolation_onboarding_documentos_obrigatorios | ALL | authenticated | permissive | `("empresa_id" = "public"."get_auth_empresa_id"())` | `("empresa_id" = "public"."get_auth_empresa_id"())` |
| `onboarding_kits` | empresa_isolation_onboarding_kits | ALL | authenticated | permissive | `("empresa_id" = "public"."get_auth_empresa_id"())` | `("empresa_id" = "public"."get_auth_empresa_id"())` |
| `triagem_notas` | empresa_isolation_triagem_notas | ALL | authenticated | permissive | `("empresa_id" = "public"."get_auth_empresa_id"())` | `("empresa_id" = "public"."get_auth_empresa_id"())` |
| `vaga_entrevistas` | empresa_isolation_vaga_entrevistas | ALL | authenticated | permissive | `("empresa_id" = "public"."get_auth_empresa_id"())` | `("empresa_id" = "public"."get_auth_empresa_id"())` |
| `vaga_etapas` | empresa_isolation_vaga_etapas | ALL | authenticated | permissive | `("empresa_id" = "public"."get_auth_empresa_id"())` | `("empresa_id" = "public"."get_auth_empresa_id"())` |
| `dp_user_roles` | own_roles | SELECT | authenticated | permissive | `("user_id" = "auth"."uid"())` |  |
| `dp_data_catalog` | rh_readonly | SELECT | authenticated | permissive | `(("auth"."jwt"() ->> 'role'::"text") = ANY (ARRAY['rh'::"text", 'admin'::"text", 'auditoria'::"text"]))` |  |
| `dp_user_roles` | service_full | ALL | service_role | permissive | `true` | `true` |
| `dp_environments` | service_role_env | ALL | service_role | permissive | `true` | `true` |
| `dp_data_catalog` | service_role_full | ALL | service_role | permissive | `true` | `true` |
| `dp_audit_config` | service_role_full_audit_config | ALL | service_role | permissive | `true` | `true` |
| `dp_backup_runbook` | service_role_full_runbook | ALL | service_role | permissive | `true` | `true` |
| `dp_mcp_config` | service_role_mcp_config | ALL | service_role | permissive | `true` | `true` |
| `dp_retention_policy` | service_role_only_retention | ALL | service_role | permissive | `true` | `true` |
| `medidas_disciplinares_integracao` | tenant_medidas_integracao_admin | ALL | authenticated | permissive | `(("empresa_id" IN ( SELECT "public"."get_user_empresas"("auth"."uid"()) AS "get_user_empresas")) AND ("public"."has_role"("auth"."uid"(), 'admin'::"public"."app_role") OR "public"."has_role"("auth"."uid"(), 'rh'::"public"."app_role")))` | `("empresa_id" IN ( SELECT "public"."get_user_empresas"("auth"."uid"()) AS "get_user_empresas"))` |
| `medidas_disciplinares_integracao` | tenant_medidas_integracao_select | SELECT | authenticated | permissive | `("empresa_id" IN ( SELECT "public"."get_user_empresas"("auth"."uid"()) AS "get_user_empresas"))` |  |
| `storage.objects` | tenant_delete_comprovantes_despesas | DELETE | authenticated | permissive | `(("bucket_id" = 'comprovantes-despesas'::"text") AND "public"."user_belongs_to_empresa"("auth"."uid"(), "public"."storage_path_empresa_id"("name")) AND (("owner" = "auth"."uid"()) OR "public"."user_can_manage_tenant_storage"("auth"."uid"(), "public"."storage_path_empresa_id"("name"))))` |  |
| `storage.objects` | tenant_delete_contabilidade_anexos | DELETE | authenticated | permissive | `(("bucket_id" = 'contabilidade-anexos'::"text") AND "public"."user_belongs_to_empresa"("auth"."uid"(), "public"."storage_path_empresa_id"("name")) AND (("owner" = "auth"."uid"()) OR "public"."user_can_manage_tenant_storage"("auth"."uid"(), "public"."storage_path_empresa_id"("name"))))` |  |
| `storage.objects` | tenant_insert_comprovantes_despesas | INSERT | authenticated | permissive |  | `(("bucket_id" = 'comprovantes-despesas'::"text") AND ("owner" = "auth"."uid"()) AND "public"."user_belongs_to_empresa"("auth"."uid"(), "public"."storage_path_empresa_id"("name")))` |
| `storage.objects` | tenant_insert_contabilidade_anexos | INSERT | authenticated | permissive |  | `(("bucket_id" = 'contabilidade-anexos'::"text") AND ("owner" = "auth"."uid"()) AND "public"."user_belongs_to_empresa"("auth"."uid"(), "public"."storage_path_empresa_id"("name")))` |
| `storage.objects` | tenant_select_comprovantes_despesas | SELECT | authenticated | permissive | `(("bucket_id" = 'comprovantes-despesas'::"text") AND "public"."user_belongs_to_empresa"("auth"."uid"(), "public"."storage_path_empresa_id"("name")))` |  |
| `storage.objects` | tenant_select_contabilidade_anexos | SELECT | authenticated | permissive | `(("bucket_id" = 'contabilidade-anexos'::"text") AND "public"."user_belongs_to_empresa"("auth"."uid"(), "public"."storage_path_empresa_id"("name")))` |  |
| `storage.objects` | tenant_select_relatorios_privados | SELECT | authenticated | permissive | `(("bucket_id" = 'relatorios-privados'::"text") AND "public"."user_belongs_to_empresa"("auth"."uid"(), "public"."storage_path_empresa_id"("name")))` |  |
| `storage.objects` | tenant_select_sst_programas | SELECT | authenticated | permissive | `(("bucket_id" = 'sst-programas'::"text") AND "public"."user_belongs_to_empresa"("auth"."uid"(), "public"."storage_path_empresa_id"("name")))` |  |
| `storage.objects` | tenant_update_comprovantes_despesas | UPDATE | authenticated | permissive | `(("bucket_id" = 'comprovantes-despesas'::"text") AND "public"."user_belongs_to_empresa"("auth"."uid"(), "public"."storage_path_empresa_id"("name")) AND (("owner" = "auth"."uid"()) OR "public"."user_can_manage_tenant_storage"("auth"."uid"(), "public"."storage_path_empresa_id"("name"))))` | `(("bucket_id" = 'comprovantes-despesas'::"text") AND "public"."user_belongs_to_empresa"("auth"."uid"(), "public"."storage_path_empresa_id"("name")) AND (("owner" = "auth"."uid"()) OR "public"."user_can_manage_tenant_storage"("auth"."uid"(), "public"."storage_path_empresa_id"("name"))))` |
| `storage.objects` | tenant_update_contabilidade_anexos | UPDATE | authenticated | permissive | `(("bucket_id" = 'contabilidade-anexos'::"text") AND "public"."user_belongs_to_empresa"("auth"."uid"(), "public"."storage_path_empresa_id"("name")) AND (("owner" = "auth"."uid"()) OR "public"."user_can_manage_tenant_storage"("auth"."uid"(), "public"."storage_path_empresa_id"("name"))))` | `(("bucket_id" = 'contabilidade-anexos'::"text") AND "public"."user_belongs_to_empresa"("auth"."uid"(), "public"."storage_path_empresa_id"("name")) AND (("owner" = "auth"."uid"()) OR "public"."user_can_manage_tenant_storage"("auth"."uid"(), "public"."storage_path_empresa_id"("name"))))` |
| `colaboradores` | colab_select | SELECT | public | permissive | `empresa_id = public.user_empresa_id()` |  |
| `departamentos` | depto_select | SELECT | public | permissive | `empresa_id = public.user_empresa_id()` |  |
| `departamentos` | depto_all | ALL | public | permissive | `empresa_id = public.user_empresa_id() AND auth.jwt() ->> 'role' IN ('admin', 'rh')` |  |
| `folha_pagamento` | folha_select | SELECT | public | permissive | `empresa_id = public.user_empresa_id()` |  |
| `folha_pagamento` | folha_all | ALL | public | permissive | `empresa_id = public.user_empresa_id() AND auth.jwt() ->> 'role' IN ('admin', 'rh', 'financeiro')` |  |
| `ponto_registros` | ponto_select | SELECT | public | permissive | `colaborador_id IN (SELECT id FROM colaboradores WHERE empresa_id = public.user_empresa_id())` |  |
| `ponto_registros` | ponto_all | ALL | public | permissive | `colaborador_id IN (SELECT id FROM colaboradores WHERE empresa_id = public.user_empresa_id()) AND auth.jwt() ->> 'role' IN ('admin', 'rh')` |  |
| `auditoria` | audit_select | SELECT | public | permissive | `empresa_id = public.user_empresa_id() AND auth.jwt() ->> 'role' = 'admin'` |  |
| `notificacoes` | notif_select | SELECT | public | permissive | `usuario_id = auth.uid() OR empresa_id = public.user_empresa_id()` |  |
| `notificacoes` | notif_update | UPDATE | public | permissive | `usuario_id = auth.uid()` |  |
| `saved_filters` | Users can manage own filters | ALL | public | permissive | `auth.uid() = user_id` |  |
| `saved_filters` | Users can view own filters | SELECT | public | permissive | `auth.uid() = user_id` |  |
| `saved_filters` | Users can insert own filters | INSERT | public | permissive |  | `auth.uid() = user_id` |
| `saved_filters` | Users can update own filters | UPDATE | public | permissive | `auth.uid() = user_id` | `auth.uid() = user_id` |
| `saved_filters` | Users can delete own filters | DELETE | public | permissive | `auth.uid() = user_id` |  |
| `entity_versions` | Users can insert versions | INSERT | public | permissive |  | `auth.uid() = changed_by OR changed_by IS NULL` |
| `storage.objects` | Public can upload signatures via token | INSERT | public | permissive |  | `bucket_id = 'assinaturas'` |
| `storage.objects` | Public can view signatures via token | SELECT | public | permissive | `bucket_id = 'assinaturas'` |  |
| `jornadas` | jornadas_select | SELECT | public | permissive | `auth.uid() IS NOT NULL` |  |
| `jornadas` | jornadas_update | UPDATE | public | permissive | `auth.uid() IS NOT NULL` |  |
| `jornadas` | jornadas_delete | DELETE | public | permissive | `auth.uid() IS NOT NULL` |  |
| `turnos` | turnos_select | SELECT | public | permissive | `auth.uid() IS NOT NULL` |  |
| `turnos` | turnos_update | UPDATE | public | permissive | `auth.uid() IS NOT NULL` |  |
| `turnos` | turnos_delete | DELETE | public | permissive | `auth.uid() IS NOT NULL` |  |
| `atrasos` | atrasos_select | SELECT | public | permissive | `auth.uid() IS NOT NULL` |  |
| `atrasos` | atrasos_insert | INSERT | public | permissive |  | `auth.uid() IS NOT NULL` |
| `atrasos` | atrasos_update | UPDATE | public | permissive | `auth.uid() IS NOT NULL` |  |
| `atrasos` | atrasos_delete | DELETE | public | permissive | `auth.uid() IS NOT NULL` |  |
| `adicionais` | adicionais_select | SELECT | public | permissive | `auth.uid() IS NOT NULL` |  |
| `adicionais` | adicionais_insert | INSERT | public | permissive |  | `auth.uid() IS NOT NULL` |
| `adicionais` | adicionais_update | UPDATE | public | permissive | `auth.uid() IS NOT NULL` |  |
| `adicionais` | adicionais_delete | DELETE | public | permissive | `auth.uid() IS NOT NULL` |  |
| `gratificacoes` | gratificacoes_select | SELECT | public | permissive | `auth.uid() IS NOT NULL` |  |
| `gratificacoes` | gratificacoes_insert | INSERT | public | permissive |  | `auth.uid() IS NOT NULL` |
| `gratificacoes` | gratificacoes_update | UPDATE | public | permissive | `auth.uid() IS NOT NULL` |  |
| `gratificacoes` | gratificacoes_delete | DELETE | public | permissive | `auth.uid() IS NOT NULL` |  |
| `colaboradores_historico` | colaboradores_historico_select | SELECT | public | permissive | `auth.role() = 'authenticated'` |  |
| `colaboradores_historico` | colaboradores_historico_insert | INSERT | public | permissive |  | `auth.role() = 'authenticated'` |
| `colaboradores_historico` | colaboradores_historico_update | UPDATE | public | permissive | `auth.role() = 'authenticated'` |  |
| `folha_competencias` | folha_competencias_select | SELECT | public | permissive | `auth.role() = 'authenticated'` |  |
| `folha_competencias` | folha_competencias_insert | INSERT | public | permissive |  | `auth.role() = 'authenticated'` |
| `folha_competencias` | folha_competencias_update | UPDATE | public | permissive | `auth.role() = 'authenticated'` |  |
| `folha_rubricas` | folha_rubricas_select | SELECT | public | permissive | `auth.role() = 'authenticated'` |  |
| `folha_rubricas` | folha_rubricas_insert | INSERT | public | permissive |  | `auth.role() = 'authenticated'` |
| `folha_rubricas` | folha_rubricas_update | UPDATE | public | permissive | `auth.role() = 'authenticated'` |  |
| `folha_calculos` | folha_calculos_select | SELECT | public | permissive | `auth.role() = 'authenticated'` |  |
| `folha_calculos` | folha_calculos_insert | INSERT | public | permissive |  | `auth.role() = 'authenticated'` |
| `folha_calculos` | folha_calculos_update | UPDATE | public | permissive | `auth.role() = 'authenticated'` |  |
| `ponto_banco_horas` | ponto_banco_horas_select | SELECT | public | permissive | `auth.role() = 'authenticated'` |  |
| `ponto_banco_horas` | ponto_banco_horas_insert | INSERT | public | permissive |  | `auth.role() = 'authenticated'` |
| `ponto_banco_horas` | ponto_banco_horas_update | UPDATE | public | permissive | `auth.role() = 'authenticated'` |  |
| `ponto_escalas` | ponto_escalas_select | SELECT | public | permissive | `auth.role() = 'authenticated'` |  |
| `ponto_escalas` | ponto_escalas_insert | INSERT | public | permissive |  | `auth.role() = 'authenticated'` |
| `ponto_escalas` | ponto_escalas_update | UPDATE | public | permissive | `auth.role() = 'authenticated'` |  |
| `ponto_compensacoes` | ponto_compensacoes_select | SELECT | public | permissive | `auth.role() = 'authenticated'` |  |
| `ponto_compensacoes` | ponto_compensacoes_insert | INSERT | public | permissive |  | `auth.role() = 'authenticated'` |
| `ponto_compensacoes` | ponto_compensacoes_update | UPDATE | public | permissive | `auth.role() = 'authenticated'` |  |
| `ferias_programacao` | ferias_programacao_select | SELECT | public | permissive | `auth.role() = 'authenticated'` |  |
| `ferias_programacao` | ferias_programacao_insert | INSERT | public | permissive |  | `auth.role() = 'authenticated'` |
| `ferias_programacao` | ferias_programacao_update | UPDATE | public | permissive | `auth.role() = 'authenticated'` |  |
| `ferias_abono` | ferias_abono_select | SELECT | public | permissive | `auth.role() = 'authenticated'` |  |
| `ferias_abono` | ferias_abono_insert | INSERT | public | permissive |  | `auth.role() = 'authenticated'` |
| `ferias_abono` | ferias_abono_update | UPDATE | public | permissive | `auth.role() = 'authenticated'` |  |
| `rescisao_simulacoes` | rescisao_simulacoes_select | SELECT | public | permissive | `auth.role() = 'authenticated'` |  |
| `rescisao_simulacoes` | rescisao_simulacoes_insert | INSERT | public | permissive |  | `auth.role() = 'authenticated'` |
| `rescisao_simulacoes` | rescisao_simulacoes_update | UPDATE | public | permissive | `auth.role() = 'authenticated'` |  |
| `rescisao_homologacoes` | rescisao_homologacoes_select | SELECT | public | permissive | `auth.role() = 'authenticated'` |  |
| `rescisao_homologacoes` | rescisao_homologacoes_insert | INSERT | public | permissive |  | `auth.role() = 'authenticated'` |
| `rescisao_homologacoes` | rescisao_homologacoes_update | UPDATE | public | permissive | `auth.role() = 'authenticated'` |  |
| `beneficios_elegibilidade` | beneficios_elegibilidade_select | SELECT | public | permissive | `auth.role() = 'authenticated'` |  |
| `beneficios_elegibilidade` | beneficios_elegibilidade_insert | INSERT | public | permissive |  | `auth.role() = 'authenticated'` |
| `beneficios_elegibilidade` | beneficios_elegibilidade_update | UPDATE | public | permissive | `auth.role() = 'authenticated'` |  |
| `beneficios_movimentacoes` | beneficios_movimentacoes_select | SELECT | public | permissive | `auth.role() = 'authenticated'` |  |
| `beneficios_movimentacoes` | beneficios_movimentacoes_insert | INSERT | public | permissive |  | `auth.role() = 'authenticated'` |
| `beneficios_movimentacoes` | beneficios_movimentacoes_update | UPDATE | public | permissive | `auth.role() = 'authenticated'` |  |
| `esocial_retornos` | esocial_retornos_select | SELECT | public | permissive | `auth.role() = 'authenticated'` |  |
| `esocial_retornos` | esocial_retornos_insert | INSERT | public | permissive |  | `auth.role() = 'authenticated'` |
| `esocial_retornos` | esocial_retornos_update | UPDATE | public | permissive | `auth.role() = 'authenticated'` |  |
| `documentos_assinaturas` | documentos_assinaturas_select | SELECT | public | permissive | `auth.role() = 'authenticated'` |  |
| `documentos_assinaturas` | documentos_assinaturas_insert | INSERT | public | permissive |  | `auth.role() = 'authenticated'` |
| `documentos_assinaturas` | documentos_assinaturas_update | UPDATE | public | permissive | `auth.role() = 'authenticated'` |  |
| `documentos_versoes` | documentos_versoes_select | SELECT | public | permissive | `auth.role() = 'authenticated'` |  |
| `documentos_versoes` | documentos_versoes_insert | INSERT | public | permissive |  | `auth.role() = 'authenticated'` |
| `documentos_versoes` | documentos_versoes_update | UPDATE | public | permissive | `auth.role() = 'authenticated'` |  |
| `treinamentos_certificados` | treinamentos_certificados_select | SELECT | public | permissive | `auth.role() = 'authenticated'` |  |
| `treinamentos_certificados` | treinamentos_certificados_insert | INSERT | public | permissive |  | `auth.role() = 'authenticated'` |
| `treinamentos_certificados` | treinamentos_certificados_update | UPDATE | public | permissive | `auth.role() = 'authenticated'` |  |
| `treinamentos_avaliacoes` | treinamentos_avaliacoes_select | SELECT | public | permissive | `auth.role() = 'authenticated'` |  |
| `treinamentos_avaliacoes` | treinamentos_avaliacoes_insert | INSERT | public | permissive |  | `auth.role() = 'authenticated'` |
| `treinamentos_avaliacoes` | treinamentos_avaliacoes_update | UPDATE | public | permissive | `auth.role() = 'authenticated'` |  |
| `sst_exames` | sst_exames_select | SELECT | public | permissive | `auth.role() = 'authenticated'` |  |
| `sst_exames` | sst_exames_insert | INSERT | public | permissive |  | `auth.role() = 'authenticated'` |
| `sst_exames` | sst_exames_update | UPDATE | public | permissive | `auth.role() = 'authenticated'` |  |
| `sst_epis` | sst_epis_select | SELECT | public | permissive | `auth.role() = 'authenticated'` |  |
| `sst_epis` | sst_epis_insert | INSERT | public | permissive |  | `auth.role() = 'authenticated'` |
| `sst_epis` | sst_epis_update | UPDATE | public | permissive | `auth.role() = 'authenticated'` |  |
| `notificacoes_templates` | notificacoes_templates_select | SELECT | public | permissive | `auth.role() = 'authenticated'` |  |
| `notificacoes_templates` | notificacoes_templates_insert | INSERT | public | permissive |  | `auth.role() = 'authenticated'` |
| `notificacoes_templates` | notificacoes_templates_update | UPDATE | public | permissive | `auth.role() = 'authenticated'` |  |
| `integracao_logs` | integracao_logs_select | SELECT | public | permissive | `auth.role() = 'authenticated'` |  |
| `integracao_logs` | integracao_logs_insert | INSERT | public | permissive |  | `auth.role() = 'authenticated'` |
| `integracao_logs` | integracao_logs_update | UPDATE | public | permissive | `auth.role() = 'authenticated'` |  |
| `cache_tabelas` | cache_tabelas_select | SELECT | public | permissive | `auth.role() = 'authenticated'` |  |
| `cache_tabelas` | cache_tabelas_insert | INSERT | public | permissive |  | `auth.role() = 'authenticated'` |
| `cache_tabelas` | cache_tabelas_update | UPDATE | public | permissive | `auth.role() = 'authenticated'` |  |
| `user_sessions` | Users can view own sessions | SELECT | authenticated | permissive | `user_id = auth.uid() OR public.is_admin(auth.uid())` |  |
| `password_history` | Users can view own password history | SELECT | authenticated | permissive | `user_id = auth.uid()` |  |
| `webauthn_credentials` | Users can view their own credentials | SELECT | public | permissive | `auth.uid() = user_id` |  |
| `webauthn_credentials` | Users can update their own credentials | UPDATE | public | permissive | `auth.uid() = user_id` |  |
| `webauthn_challenges` | Allow all operations on challenges | ALL | public | permissive | `true` | `true` |
| `role_permissions` | Usuários autenticados podem visualizar role_permissions | SELECT | public | permissive | `auth.role() = 'authenticated'` |  |
| `password_reset_requests` | Users can view their own requests | SELECT | authenticated | permissive | `user_id = auth.uid()` |  |
| `saved_filters` | Users manage own filters | ALL | authenticated | permissive | `auth.uid() = user_id` | `auth.uid() = user_id` |
| `storage.objects` | Auth users upload contratacao | ALL | authenticated | permissive | `bucket_id = 'contratacao'` | `bucket_id = 'contratacao'` |
| `tipos_desligamento` | tipos_desligamento_read | SELECT | authenticated | permissive | `true` |  |
| `tipos_aviso_previo` | tipos_aviso_previo_read | SELECT | authenticated | permissive | `true` |  |
| `tipos_deficiencia` | tipos_deficiencia_read | SELECT | authenticated | permissive | `true` |  |
| `tipos_pagamento` | tipos_pagamento_read | SELECT | authenticated | permissive | `true` |  |
| `tipos_salario` | tipos_salario_read | SELECT | authenticated | permissive | `true` |  |
| `relacionamentos_dependentes` | relacionamentos_dependentes_read | SELECT | authenticated | permissive | `true` |  |
| `generos_documento` | generos_documento_read | SELECT | authenticated | permissive | `true` |  |
| `tipos_visto` | tipos_visto_read | SELECT | authenticated | permissive | `true` |  |
| `condicoes_ingresso` | condicoes_ingresso_read | SELECT | authenticated | permissive | `true` |  |
| `tempos_residencia` | tempos_residencia_read | SELECT | authenticated | permissive | `true` |  |
| `descricoes_logradouro` | descricoes_logradouro_read | SELECT | authenticated | permissive | `true` |  |
| `categorias_trabalhador` | categorias_trabalhador_read | SELECT | authenticated | permissive | `true` |  |
| `relacionamentos_contato_emergencia` | relacionamentos_contato_emergencia_read | SELECT | authenticated | permissive | `true` |  |
| `motivos_afastamento` | motivos_afastamento_read | SELECT | authenticated | permissive | `true` |  |
| `banco_horas` | empresa_banco_horas | ALL | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |
| `pesquisas` | empresa_pesquisas | ALL | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |
| `turnos` | empresa_turnos | ALL | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |
| `escalas_trabalho` | empresa_escalas_trabalho | ALL | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |
| `workflows_definicoes` | empresa_workflows_def | ALL | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |
| `workflows_execucoes` | empresa_workflows_exec | ALL | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |
| `despesas` | empresa_despesas | ALL | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |
| `controle_acesso` | empresa_controle_acesso | ALL | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |
| `lgpd_consentimentos` | empresa_lgpd_consentimentos | ALL | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |
| `ciclos_avaliacao` | ciclos_avaliacao_select | SELECT | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |  |
| `ciclos_avaliacao` | ciclos_avaliacao_update | UPDATE | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |  |
| `metas_okrs` | metas_okrs_select | SELECT | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |  |
| `metas_okrs` | metas_okrs_update | UPDATE | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |  |
| `metas_okrs` | metas_okrs_delete | DELETE | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |  |
| `pdis` | pdis_select | SELECT | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |  |
| `pdis` | pdis_update | UPDATE | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |  |
| `pdis` | pdis_delete | DELETE | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |  |
| `competencias_matriz` | competencias_select | SELECT | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |  |
| `competencias_matriz` | competencias_update | UPDATE | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |  |
| `competencias_matriz` | competencias_delete | DELETE | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |  |
| `catalogo_cursos` | catalogo_cursos_select | SELECT | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |  |
| `catalogo_cursos` | catalogo_cursos_insert | INSERT | authenticated | permissive |  | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |
| `catalogo_cursos` | catalogo_cursos_update | UPDATE | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |  |
| `catalogo_cursos` | catalogo_cursos_delete | DELETE | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |  |
| `trilhas_aprendizado` | trilhas_select | SELECT | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |  |
| `trilhas_aprendizado` | trilhas_insert | INSERT | authenticated | permissive |  | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |
| `trilhas_aprendizado` | trilhas_update | UPDATE | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |  |
| `trilhas_aprendizado` | trilhas_delete | DELETE | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |  |
| `inscricoes_cursos` | inscricoes_select | SELECT | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |  |
| `inscricoes_cursos` | inscricoes_insert | INSERT | authenticated | permissive |  | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |
| `inscricoes_cursos` | inscricoes_update | UPDATE | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |  |
| `inscricoes_cursos` | inscricoes_delete | DELETE | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |  |
| `trilhas_cursos` | trilhas_cursos_select | SELECT | authenticated | permissive | `trilha_id IN (SELECT id FROM public.trilhas_aprendizado WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))` |  |
| `trilhas_cursos` | trilhas_cursos_insert | INSERT | authenticated | permissive |  | `trilha_id IN (SELECT id FROM public.trilhas_aprendizado WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))` |
| `trilhas_cursos` | trilhas_cursos_delete | DELETE | authenticated | permissive | `trilha_id IN (SELECT id FROM public.trilhas_aprendizado WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))` |  |
| `metas_okrs` | metas_okrs_insert | INSERT | authenticated | permissive |  | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |
| `pdis` | pdis_insert | INSERT | authenticated | permissive |  | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |
| `competencias_matriz` | competencias_insert | INSERT | authenticated | permissive |  | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |
| `escalas` | escalas_select | SELECT | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |  |
| `escalas` | escalas_insert | INSERT | authenticated | permissive |  | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |
| `escalas` | escalas_update | UPDATE | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |  |
| `escalas` | escalas_delete | DELETE | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |  |
| `comunicados_leituras` | comunicados_leituras_select | SELECT | authenticated | permissive | `usuario_id = auth.uid() AND EXISTS ( SELECT 1 FROM public.comunicados c WHERE c.id = comunicado_id AND c.empresa_id IN (SELECT public.get_user_empresas(auth.uid())) )` |  |
| `comunicados_leituras` | comunicados_leituras_insert | INSERT | authenticated | permissive |  | `usuario_id = auth.uid() AND EXISTS ( SELECT 1 FROM public.comunicados c WHERE c.id = comunicado_id AND c.empresa_id IN (SELECT public.get_user_empresas(auth.uid())) )` |
| `comunicados_leituras` | comunicados_leituras_update | UPDATE | authenticated | permissive | `usuario_id = auth.uid() AND EXISTS ( SELECT 1 FROM public.comunicados c WHERE c.id = comunicado_id AND c.empresa_id IN (SELECT public.get_user_empresas(auth.uid())) )` | `usuario_id = auth.uid() AND EXISTS ( SELECT 1 FROM public.comunicados c WHERE c.id = comunicado_id AND c.empresa_id IN (SELECT public.get_user_empresas(auth.uid())) )` |
| `comunicados_leituras` | comunicados_leituras_delete | DELETE | authenticated | permissive | `usuario_id = auth.uid() AND EXISTS ( SELECT 1 FROM public.comunicados c WHERE c.id = comunicado_id AND c.empresa_id IN (SELECT public.get_user_empresas(auth.uid())) )` |  |
| `pesquisas_perguntas` | pesquisas_perguntas_select | SELECT | authenticated | permissive | `EXISTS ( SELECT 1 FROM public.pesquisas p WHERE p.id = pesquisa_id AND p.empresa_id IN (SELECT public.get_user_empresas(auth.uid())) )` |  |
| `pesquisas_perguntas` | pesquisas_perguntas_insert | INSERT | authenticated | permissive |  | `EXISTS ( SELECT 1 FROM public.pesquisas p WHERE p.id = pesquisa_id AND p.empresa_id IN (SELECT public.get_user_empresas(auth.uid())) )` |
| `pesquisas_perguntas` | pesquisas_perguntas_update | UPDATE | authenticated | permissive | `EXISTS ( SELECT 1 FROM public.pesquisas p WHERE p.id = pesquisa_id AND p.empresa_id IN (SELECT public.get_user_empresas(auth.uid())) )` | `EXISTS ( SELECT 1 FROM public.pesquisas p WHERE p.id = pesquisa_id AND p.empresa_id IN (SELECT public.get_user_empresas(auth.uid())) )` |
| `pesquisas_perguntas` | pesquisas_perguntas_delete | DELETE | authenticated | permissive | `EXISTS ( SELECT 1 FROM public.pesquisas p WHERE p.id = pesquisa_id AND p.empresa_id IN (SELECT public.get_user_empresas(auth.uid())) )` |  |
| `pesquisas_respostas` | pesquisas_respostas_select | SELECT | authenticated | permissive | `EXISTS ( SELECT 1 FROM public.pesquisas p WHERE p.id = pesquisa_id AND p.empresa_id IN (SELECT public.get_user_empresas(auth.uid())) )` |  |
| `pesquisas_respostas` | pesquisas_respostas_insert | INSERT | authenticated | permissive |  | `EXISTS ( SELECT 1 FROM public.pesquisas p WHERE p.id = pesquisa_id AND p.empresa_id IN (SELECT public.get_user_empresas(auth.uid())) )` |
| `pesquisas_respostas` | pesquisas_respostas_update | UPDATE | authenticated | permissive | `EXISTS ( SELECT 1 FROM public.pesquisas p WHERE p.id = pesquisa_id AND p.empresa_id IN (SELECT public.get_user_empresas(auth.uid())) )` | `EXISTS ( SELECT 1 FROM public.pesquisas p WHERE p.id = pesquisa_id AND p.empresa_id IN (SELECT public.get_user_empresas(auth.uid())) )` |
| `pesquisas_respostas` | pesquisas_respostas_delete | DELETE | authenticated | permissive | `EXISTS ( SELECT 1 FROM public.pesquisas p WHERE p.id = pesquisa_id AND p.empresa_id IN (SELECT public.get_user_empresas(auth.uid())) )` |  |
| `workflows_etapas` | workflows_etapas_select | SELECT | authenticated | permissive | `EXISTS ( SELECT 1 FROM public.workflows_definicoes w WHERE w.id = workflow_id AND w.empresa_id IN (SELECT public.get_user_empresas(auth.uid())) )` |  |
| `workflows_etapas` | workflows_etapas_insert | INSERT | authenticated | permissive |  | `EXISTS ( SELECT 1 FROM public.workflows_definicoes w WHERE w.id = workflow_id AND w.empresa_id IN (SELECT public.get_user_empresas(auth.uid())) )` |
| `workflows_etapas` | workflows_etapas_update | UPDATE | authenticated | permissive | `EXISTS ( SELECT 1 FROM public.workflows_definicoes w WHERE w.id = workflow_id AND w.empresa_id IN (SELECT public.get_user_empresas(auth.uid())) )` | `EXISTS ( SELECT 1 FROM public.workflows_definicoes w WHERE w.id = workflow_id AND w.empresa_id IN (SELECT public.get_user_empresas(auth.uid())) )` |
| `workflows_etapas` | workflows_etapas_delete | DELETE | authenticated | permissive | `EXISTS ( SELECT 1 FROM public.workflows_definicoes w WHERE w.id = workflow_id AND w.empresa_id IN (SELECT public.get_user_empresas(auth.uid())) )` |  |
| `workflows_historico` | workflows_historico_select | SELECT | authenticated | permissive | `EXISTS ( SELECT 1 FROM public.workflows_execucoes e WHERE e.id = execucao_id AND e.empresa_id IN (SELECT public.get_user_empresas(auth.uid())) )` |  |
| `workflows_historico` | workflows_historico_insert | INSERT | authenticated | permissive |  | `EXISTS ( SELECT 1 FROM public.workflows_execucoes e WHERE e.id = execucao_id AND e.empresa_id IN (SELECT public.get_user_empresas(auth.uid())) )` |
| `workflows_historico` | workflows_historico_update | UPDATE | authenticated | permissive | `EXISTS ( SELECT 1 FROM public.workflows_execucoes e WHERE e.id = execucao_id AND e.empresa_id IN (SELECT public.get_user_empresas(auth.uid())) )` | `EXISTS ( SELECT 1 FROM public.workflows_execucoes e WHERE e.id = execucao_id AND e.empresa_id IN (SELECT public.get_user_empresas(auth.uid())) )` |
| `workflows_historico` | workflows_historico_delete | DELETE | authenticated | permissive | `EXISTS ( SELECT 1 FROM public.workflows_execucoes e WHERE e.id = execucao_id AND e.empresa_id IN (SELECT public.get_user_empresas(auth.uid())) )` |  |
| `beneficios` | tenant_beneficios | ALL | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |
| `campos_customizados` | tenant_campos_customizados | ALL | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |
| `cargos` | tenant_cargos | ALL | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |
| `centros_custo` | tenant_centros_custo | ALL | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |
| `configuracoes_intervalo` | tenant_configuracoes_intervalo | ALL | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |
| `contratos` | tenant_contratos | ALL | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |
| `dados_estagiario` | tenant_dados_estagiario | ALL | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |
| `dctfweb_declaracoes` | tenant_dctfweb_declaracoes | ALL | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |
| `esocial_eventos` | tenant_esocial_eventos | ALL | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |
| `esocial_lotes` | tenant_esocial_lotes | ALL | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |
| `feriados` | tenant_feriados | ALL | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |
| `ferias_coletivas` | tenant_ferias_coletivas | ALL | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |
| `ferias_solicitacoes` | tenant_ferias_solicitacoes | ALL | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |
| `guias_fgts` | tenant_guias_fgts | ALL | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |
| `guias_inss` | tenant_guias_inss | ALL | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |
| `historico_contratos` | tenant_historico_contratos | ALL | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |
| `jornadas` | tenant_jornadas | ALL | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |
| `locais_trabalho` | tenant_locais_trabalho | ALL | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |
| `lotacoes` | tenant_lotacoes | ALL | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |
| `planos_saude` | tenant_planos_saude | ALL | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |
| `sefip_arquivos` | tenant_sefip_arquivos | ALL | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |
| `solicitacoes_hora_extra` | tenant_solicitacoes_hora_extra | ALL | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |
| `times` | tenant_times | ALL | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |
| `treinamentos` | tenant_treinamentos | ALL | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |
| `vales_alimentacao` | tenant_vales_alimentacao | ALL | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |
| `webhooks` | tenant_webhooks | ALL | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |
| `webhooks_config` | tenant_webhooks_config | ALL | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |
| `ajustes_ponto` | tenant_ajustes_ponto | ALL | authenticated | permissive | `colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))` | `colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))` |
| `beneficiarios_seguro` | tenant_beneficiarios_seguro | ALL | authenticated | permissive | `colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))` | `colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))` |
| `colaborador_beneficios` | tenant_colaborador_beneficios | ALL | authenticated | permissive | `colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))` | `colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))` |
| `convenios_colaboradores` | tenant_convenios_colaboradores | ALL | authenticated | permissive | `colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))` | `colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))` |
| `dados_estrangeiro` | tenant_dados_estrangeiro | ALL | authenticated | permissive | `colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))` | `colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))` |
| `deficiencias` | tenant_deficiencias | ALL | authenticated | permissive | `colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))` | `colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))` |
| `documentos` | tenant_documentos | ALL | authenticated | permissive | `colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))` | `colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))` |
| `eventos_variaveis` | tenant_eventos_variaveis | ALL | authenticated | permissive | `colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))` | `colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))` |
| `historico_cargo` | tenant_historico_cargo | ALL | authenticated | permissive | `colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))` | `colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))` |
| `periodos_experiencia` | tenant_periodos_experiencia | ALL | authenticated | permissive | `colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))` | `colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))` |
| `promocoes` | tenant_promocoes | ALL | authenticated | permissive | `colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))` | `colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))` |
| `recargas_vale` | tenant_recargas_vale | ALL | authenticated | permissive | `colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))` | `colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))` |
| `seguros_colaboradores` | tenant_seguros_colaboradores | ALL | authenticated | permissive | `colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))` | `colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))` |
| `sinistros_seguro` | tenant_sinistros_seguro | ALL | authenticated | permissive | `colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))` | `colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))` |
| `transferencias` | tenant_transferencias | ALL | authenticated | permissive | `colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))` | `colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))` |
| `treinamento_participantes` | tenant_treinamento_participantes | ALL | authenticated | permissive | `colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))` | `colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))` |
| `vales_transporte` | tenant_vales_transporte | ALL | authenticated | permissive | `colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))` | `colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))` |
| `valores_campos_customizados` | tenant_valores_campos_customizados | ALL | authenticated | permissive | `colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))` | `colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))` |
| `vinculos` | tenant_vinculos | ALL | authenticated | permissive | `colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))` | `colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))` |
| `ferias_aprovacoes` | tenant_ferias_aprovacoes | ALL | authenticated | permissive | `ferias_id IN (SELECT id FROM public.ferias WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))` | `ferias_id IN (SELECT id FROM public.ferias WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))` |
| `ferias_arquivos` | tenant_ferias_arquivos | ALL | authenticated | permissive | `ferias_id IN (SELECT id FROM public.ferias WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))` | `ferias_id IN (SELECT id FROM public.ferias WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))` |
| `historico_ferias` | tenant_historico_ferias | ALL | authenticated | permissive | `ferias_id IN (SELECT id FROM public.ferias WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))` | `ferias_id IN (SELECT id FROM public.ferias WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))` |
| `dependentes_beneficios` | tenant_dependentes_beneficios | ALL | authenticated | permissive | `dependente_id IN (SELECT id FROM public.dependentes WHERE colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid()))))` | `dependente_id IN (SELECT id FROM public.dependentes WHERE colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid()))))` |
| `linhas_transporte` | tenant_linhas_transporte | ALL | authenticated | permissive | `vale_transporte_id IN (SELECT id FROM public.vales_transporte WHERE colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid()))))` | `vale_transporte_id IN (SELECT id FROM public.vales_transporte WHERE colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid()))))` |
| `webhook_logs` | tenant_webhook_logs | ALL | authenticated | permissive | `webhook_id IN (SELECT id FROM public.webhooks WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))` | `webhook_id IN (SELECT id FROM public.webhooks WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))` |
| `webhooks_logs` | tenant_webhooks_logs | ALL | authenticated | permissive | `webhook_id IN (SELECT id FROM public.webhooks_config WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))` | `webhook_id IN (SELECT id FROM public.webhooks_config WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))` |
| `epis_entregas` | epis_entregas_select | SELECT | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |  |
| `epis_entregas` | epis_entregas_insert | INSERT | authenticated | permissive |  | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |
| `epis_entregas` | epis_entregas_update | UPDATE | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |  |
| `epis_entregas` | epis_entregas_delete | DELETE | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |  |
| `banco_horas_config` | banco_horas_config_select | SELECT | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |  |
| `banco_horas_config` | banco_horas_config_modify | ALL | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |  |
| `batidas_ponto` | bp_sel | SELECT | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |  |
| `batidas_ponto` | bp_ins | INSERT | authenticated | permissive |  | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |
| `batidas_ponto` | bp_upd | UPDATE | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |  |
| `batidas_ponto` | bp_del | DELETE | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |  |
| `admissoes` | tenant_admissoes_select | SELECT | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |  |
| `admissoes` | tenant_admissoes_insert | INSERT | authenticated | permissive |  | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |
| `admissoes` | tenant_admissoes_update | UPDATE | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |  |
| `admissoes` | tenant_admissoes_delete | DELETE | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |  |
| `documento_templates` | tenant_documento_templates | ALL | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |
| `documentos_assinatura` | tenant_documentos_assinatura | ALL | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |
| `onboarding_templates` | tenant_onboarding_templates | ALL | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |
| `relatorios_agendados` | tenant_relatorios_agendados | ALL | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |
| `auditoria` | tenant_auditoria_select | SELECT | authenticated | permissive | `empresa_id::uuid IN (SELECT public.get_user_empresas(auth.uid()))` |  |
| `auditoria` | tenant_auditoria_insert | INSERT | authenticated | permissive |  | `empresa_id::uuid IN (SELECT public.get_user_empresas(auth.uid()))` |
| `bitrix24_sync_logs` | bitrix24_sync_logs_insert | INSERT | authenticated | permissive |  | `auth.uid() IS NOT NULL` |
| `auditoria_logs` | Usuários autenticados podem ver auditoria_logs | SELECT | authenticated | permissive | `user_id = auth.uid() OR public.is_admin(auth.uid())` |  |
| `vagas` | Users can manage vagas of their empresa | ALL | authenticated | permissive | `empresa_id IN (SELECT public.get_user_empresas(auth.uid()))` |  |
| `provisoes_mensais` | Usuários podem ver provisões da sua empresa | SELECT | authenticated | permissive | `empresa_id IN (SELECT get_user_empresas(auth.uid()))` |  |
| `provisoes_mensais` | Usuários podem inserir provisões na sua empresa | INSERT | authenticated | permissive |  | `empresa_id IN (SELECT get_user_empresas(auth.uid()))` |
| `provisoes_mensais` | Usuários podem atualizar provisões da sua empresa | UPDATE | authenticated | permissive | `empresa_id IN (SELECT get_user_empresas(auth.uid()))` |  |
| … +1045 linhas — lista completa em `context.json` | | | | | | |

## C. Restrições de dados (obrigatório / único / default / CHECK / FK / calculada)

| Tabela | Coluna | Regra |
|---|---|---|
| `audit_log` | `id` | default "gen_random_uuid"() |
| `audit_log` | `tabela` | obrigatório |
| `audit_log` | `registro_id` | obrigatório |
| `audit_log` | `acao` | obrigatório |
| `audit_log` | `user_id` | FK → users.id ON DELETE SET NULL |
| `audit_log` | `created_at` | default "now"() |
| `audit_log` | `(tabela)` | CONSTRAINT "audit_log_acao_check" CHECK (("acao" = ANY (ARRAY['INSERT'::"text", 'UPDATE'::"text", 'DELETE'::"text", 'PAYROLL_CALC'::"text", 'PAYROLL_CALC_BLOCKED'::"text", 'PAYROLL_CLOSE'::"text", 'PAYROLL_REOPEN'::"text", 'FERIAS_CALC'::"text", 'FERIAS_CANCEL'::"text", 'RESCISAO_CALC'::"text", 'PRO … |
| `audit_log` | `(tabela)` | constraint audit_log_pkey PRIMARY KEY ("id") |
| `audit_log` | `(tabela)` | constraint audit_log_user_id_fkey FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE SET NULL |
| `auth.audit_log_entries` | `id` | obrigatório |
| `auth.audit_log_entries` | `ip_address` | default ''::character |
| `auth.audit_log_entries` | `(tabela)` | constraint audit_log_entries_pkey PRIMARY KEY ("id") |
| `auth.custom_oauth_providers` | `id` | default "gen_random_uuid"() |
| `auth.custom_oauth_providers` | `provider_type` | obrigatório |
| `auth.custom_oauth_providers` | `identifier` | obrigatório |
| `auth.custom_oauth_providers` | `name` | obrigatório |
| `auth.custom_oauth_providers` | `client_id` | obrigatório |
| `auth.custom_oauth_providers` | `client_secret` | obrigatório |
| `auth.custom_oauth_providers` | `acceptable_client_ids` | default '{}'::"text"[] |
| `auth.custom_oauth_providers` | `scopes` | default '{}'::"text"[] |
| `auth.custom_oauth_providers` | `pkce_enabled` | default true |
| `auth.custom_oauth_providers` | `attribute_mapping` | default '{}'::"jsonb" |
| `auth.custom_oauth_providers` | `authorization_params` | default '{}'::"jsonb" |
| `auth.custom_oauth_providers` | `enabled` | default true |
| `auth.custom_oauth_providers` | `email_optional` | default false |
| `auth.custom_oauth_providers` | `skip_nonce_check` | default false |
| `auth.custom_oauth_providers` | `created_at` | default "now"() |
| `auth.custom_oauth_providers` | `updated_at` | default "now"() |
| `auth.custom_oauth_providers` | `custom_claims_allowlist` | default '{}'::"text"[] |
| `auth.custom_oauth_providers` | `(tabela)` | CONSTRAINT "custom_oauth_providers_authorization_url_https" CHECK ((("authorization_url" IS NULL) OR ("authorization_url" ~~ 'https://%'::"text"))) |
| `auth.custom_oauth_providers` | `(tabela)` | CONSTRAINT "custom_oauth_providers_authorization_url_length" CHECK ((("authorization_url" IS NULL) OR ("char_length"("authorization_url") <= 2048))) |
| `auth.custom_oauth_providers` | `(tabela)` | CONSTRAINT "custom_oauth_providers_client_id_length" CHECK ((("char_length"("client_id") >= 1) AND ("char_length"("client_id") <= 512))) |
| `auth.custom_oauth_providers` | `(tabela)` | CONSTRAINT "custom_oauth_providers_discovery_url_length" CHECK ((("discovery_url" IS NULL) OR ("char_length"("discovery_url") <= 2048))) |
| `auth.custom_oauth_providers` | `(tabela)` | CONSTRAINT "custom_oauth_providers_identifier_format" CHECK (("identifier" ~ '^[a-z0-9][a-z0-9:-]{0,48}[a-z0-9]$'::"text")) |
| `auth.custom_oauth_providers` | `(tabela)` | CONSTRAINT "custom_oauth_providers_issuer_length" CHECK ((("issuer" IS NULL) OR (("char_length"("issuer") >= 1) AND ("char_length"("issuer") <= 2048)))) |
| `auth.custom_oauth_providers` | `(tabela)` | CONSTRAINT "custom_oauth_providers_jwks_uri_https" CHECK ((("jwks_uri" IS NULL) OR ("jwks_uri" ~~ 'https://%'::"text"))) |
| `auth.custom_oauth_providers` | `(tabela)` | CONSTRAINT "custom_oauth_providers_jwks_uri_length" CHECK ((("jwks_uri" IS NULL) OR ("char_length"("jwks_uri") <= 2048))) |
| `auth.custom_oauth_providers` | `(tabela)` | CONSTRAINT "custom_oauth_providers_name_length" CHECK ((("char_length"("name") >= 1) AND ("char_length"("name") <= 100))) |
| `auth.custom_oauth_providers` | `(tabela)` | CONSTRAINT "custom_oauth_providers_oauth2_requires_endpoints" CHECK ((("provider_type" <> 'oauth2'::"text") OR (("authorization_url" IS NOT NULL) AND ("token_url" IS NOT NULL) AND ("userinfo_url" IS NOT NULL)))) |
| `auth.custom_oauth_providers` | `(tabela)` | CONSTRAINT "custom_oauth_providers_oidc_discovery_url_https" CHECK ((("provider_type" <> 'oidc'::"text") OR ("discovery_url" IS NULL) OR ("discovery_url" ~~ 'https://%'::"text"))) |
| `auth.custom_oauth_providers` | `(tabela)` | CONSTRAINT "custom_oauth_providers_oidc_issuer_https" CHECK ((("provider_type" <> 'oidc'::"text") OR ("issuer" IS NULL) OR ("issuer" ~~ 'https://%'::"text"))) |
| `auth.custom_oauth_providers` | `(tabela)` | CONSTRAINT "custom_oauth_providers_oidc_requires_issuer" CHECK ((("provider_type" <> 'oidc'::"text") OR ("issuer" IS NOT NULL))) |
| `auth.custom_oauth_providers` | `(tabela)` | CONSTRAINT "custom_oauth_providers_provider_type_check" CHECK (("provider_type" = ANY (ARRAY['oauth2'::"text", 'oidc'::"text"]))) |
| `auth.custom_oauth_providers` | `(tabela)` | CONSTRAINT "custom_oauth_providers_token_url_https" CHECK ((("token_url" IS NULL) OR ("token_url" ~~ 'https://%'::"text"))) |
| `auth.custom_oauth_providers` | `(tabela)` | CONSTRAINT "custom_oauth_providers_token_url_length" CHECK ((("token_url" IS NULL) OR ("char_length"("token_url") <= 2048))) |
| `auth.custom_oauth_providers` | `(tabela)` | CONSTRAINT "custom_oauth_providers_userinfo_url_https" CHECK ((("userinfo_url" IS NULL) OR ("userinfo_url" ~~ 'https://%'::"text"))) |
| `auth.custom_oauth_providers` | `(tabela)` | CONSTRAINT "custom_oauth_providers_userinfo_url_length" CHECK ((("userinfo_url" IS NULL) OR ("char_length"("userinfo_url") <= 2048))) |
| `auth.custom_oauth_providers` | `(tabela)` | constraint custom_oauth_providers_identifier_key UNIQUE ("identifier") |
| `auth.custom_oauth_providers` | `(tabela)` | constraint custom_oauth_providers_pkey PRIMARY KEY ("id") |
| `auth.flow_state` | `id` | obrigatório |
| `auth.flow_state` | `provider_type` | obrigatório |
| `auth.flow_state` | `authentication_method` | obrigatório |
| `auth.flow_state` | `email_optional` | default false |
| `auth.flow_state` | `(tabela)` | constraint flow_state_pkey PRIMARY KEY ("id") |
| `auth.identities` | `provider_id` | obrigatório |
| `auth.identities` | `user_id` | obrigatório; FK → users.id ON DELETE CASCADE |
| `auth.identities` | `identity_data` | obrigatório |
| `auth.identities` | `provider` | obrigatório |
| `auth.identities` | `id` | default "gen_random_uuid"() |
| `auth.identities` | `(tabela)` | constraint identities_pkey PRIMARY KEY ("id") |
| `auth.identities` | `(tabela)` | constraint identities_provider_id_provider_unique UNIQUE ("provider_id", "provider") |
| `auth.identities` | `(tabela)` | constraint identities_user_id_fkey FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE |
| `auth.instances` | `id` | obrigatório |
| `auth.instances` | `(tabela)` | constraint instances_pkey PRIMARY KEY ("id") |
| `auth.mfa_amr_claims` | `session_id` | obrigatório; FK → sessions.id ON DELETE CASCADE |
| `auth.mfa_amr_claims` | `created_at` | obrigatório |
| `auth.mfa_amr_claims` | `updated_at` | obrigatório |
| `auth.mfa_amr_claims` | `authentication_method` | obrigatório |
| `auth.mfa_amr_claims` | `id` | obrigatório |
| `auth.mfa_amr_claims` | `(tabela)` | constraint amr_id_pk PRIMARY KEY ("id") |
| `auth.mfa_amr_claims` | `(tabela)` | constraint mfa_amr_claims_session_id_authentication_method_pkey UNIQUE ("session_id", "authentication_method") |
| `auth.mfa_amr_claims` | `(tabela)` | constraint mfa_amr_claims_session_id_fkey FOREIGN KEY ("session_id") REFERENCES "auth"."sessions"("id") ON DELETE CASCADE |
| `auth.mfa_challenges` | `id` | obrigatório |
| `auth.mfa_challenges` | `factor_id` | obrigatório; FK → mfa_factors.id ON DELETE CASCADE |
| `auth.mfa_challenges` | `created_at` | obrigatório |
| `auth.mfa_challenges` | `ip_address` | obrigatório |
| `auth.mfa_challenges` | `(tabela)` | constraint mfa_challenges_pkey PRIMARY KEY ("id") |
| `auth.mfa_challenges` | `(tabela)` | constraint mfa_challenges_auth_factor_id_fkey FOREIGN KEY ("factor_id") REFERENCES "auth"."mfa_factors"("id") ON DELETE CASCADE |
| `auth.mfa_factors` | `id` | obrigatório |
| `auth.mfa_factors` | `user_id` | obrigatório; FK → users.id ON DELETE CASCADE |
| `auth.mfa_factors` | `factor_type` | obrigatório |
| `auth.mfa_factors` | `status` | obrigatório |
| `auth.mfa_factors` | `created_at` | obrigatório |
| `auth.mfa_factors` | `updated_at` | obrigatório |
| `auth.mfa_factors` | `(tabela)` | constraint mfa_factors_last_challenged_at_key UNIQUE ("last_challenged_at") |
| `auth.mfa_factors` | `(tabela)` | constraint mfa_factors_pkey PRIMARY KEY ("id") |
| `auth.mfa_factors` | `(tabela)` | constraint mfa_factors_user_id_fkey FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE |
| `auth.oauth_authorizations` | `id` | obrigatório |
| `auth.oauth_authorizations` | `authorization_id` | obrigatório |
| `auth.oauth_authorizations` | `client_id` | obrigatório; FK → oauth_clients.id ON DELETE CASCADE |
| `auth.oauth_authorizations` | `user_id` | FK → users.id ON DELETE CASCADE |
| `auth.oauth_authorizations` | `redirect_uri` | obrigatório |
| `auth.oauth_authorizations` | `scope` | obrigatório |
| `auth.oauth_authorizations` | `response_type` | default 'code'::"auth"."oauth_response_type" |
| `auth.oauth_authorizations` | `status` | default 'pending'::"auth"."oauth_authorization_status" |
| `auth.oauth_authorizations` | `created_at` | default "now"() |
| `auth.oauth_authorizations` | `expires_at` | default ("now"() |
| `auth.oauth_authorizations` | `(tabela)` | CONSTRAINT "oauth_authorizations_authorization_code_length" CHECK (("char_length"("authorization_code") <= 255)) |
| `auth.oauth_authorizations` | `(tabela)` | CONSTRAINT "oauth_authorizations_code_challenge_length" CHECK (("char_length"("code_challenge") <= 128)) |
| `auth.oauth_authorizations` | `(tabela)` | CONSTRAINT "oauth_authorizations_expires_at_future" CHECK (("expires_at" > "created_at")) |
| `auth.oauth_authorizations` | `(tabela)` | CONSTRAINT "oauth_authorizations_nonce_length" CHECK (("char_length"("nonce") <= 255)) |
| `auth.oauth_authorizations` | `(tabela)` | CONSTRAINT "oauth_authorizations_redirect_uri_length" CHECK (("char_length"("redirect_uri") <= 2048)) |
| `auth.oauth_authorizations` | `(tabela)` | CONSTRAINT "oauth_authorizations_resource_length" CHECK (("char_length"("resource") <= 2048)) |
| `auth.oauth_authorizations` | `(tabela)` | CONSTRAINT "oauth_authorizations_scope_length" CHECK (("char_length"("scope") <= 4096)) |
| `auth.oauth_authorizations` | `(tabela)` | CONSTRAINT "oauth_authorizations_state_length" CHECK (("char_length"("state") <= 4096)) |
| `auth.oauth_authorizations` | `(tabela)` | constraint oauth_authorizations_authorization_code_key UNIQUE ("authorization_code") |
| `auth.oauth_authorizations` | `(tabela)` | constraint oauth_authorizations_authorization_id_key UNIQUE ("authorization_id") |
| `auth.oauth_authorizations` | `(tabela)` | constraint oauth_authorizations_pkey PRIMARY KEY ("id") |
| `auth.oauth_authorizations` | `(tabela)` | constraint oauth_authorizations_client_id_fkey FOREIGN KEY ("client_id") REFERENCES "auth"."oauth_clients"("id") ON DELETE CASCADE |
| `auth.oauth_authorizations` | `(tabela)` | constraint oauth_authorizations_user_id_fkey FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE |
| `auth.oauth_client_states` | `id` | obrigatório |
| `auth.oauth_client_states` | `provider_type` | obrigatório |
| `auth.oauth_client_states` | `created_at` | obrigatório |
| `auth.oauth_client_states` | `(tabela)` | constraint oauth_client_states_pkey PRIMARY KEY ("id") |
| `auth.oauth_clients` | `id` | obrigatório |
| `auth.oauth_clients` | `registration_type` | obrigatório |
| `auth.oauth_clients` | `redirect_uris` | obrigatório |
| `auth.oauth_clients` | `grant_types` | obrigatório |
| `auth.oauth_clients` | `created_at` | default "now"() |
| `auth.oauth_clients` | `updated_at` | default "now"() |
| `auth.oauth_clients` | `client_type` | default 'confidential'::"auth"."oauth_client_type" |
| `auth.oauth_clients` | `token_endpoint_auth_method` | obrigatório |
| `auth.oauth_clients` | `(tabela)` | CONSTRAINT "oauth_clients_client_name_length" CHECK (("char_length"("client_name") <= 1024)) |
| `auth.oauth_clients` | `(tabela)` | CONSTRAINT "oauth_clients_client_uri_length" CHECK (("char_length"("client_uri") <= 2048)) |
| `auth.oauth_clients` | `(tabela)` | CONSTRAINT "oauth_clients_logo_uri_length" CHECK (("char_length"("logo_uri") <= 2048)) |
| `auth.oauth_clients` | `(tabela)` | CONSTRAINT "oauth_clients_token_endpoint_auth_method_check" CHECK (("token_endpoint_auth_method" = ANY (ARRAY['client_secret_basic'::"text", 'client_secret_post'::"text", 'none'::"text"]))) |
| `auth.oauth_clients` | `(tabela)` | constraint oauth_clients_pkey PRIMARY KEY ("id") |
| `auth.oauth_consents` | `id` | obrigatório |
| `auth.oauth_consents` | `user_id` | obrigatório; FK → users.id ON DELETE CASCADE |
| `auth.oauth_consents` | `client_id` | obrigatório; FK → oauth_clients.id ON DELETE CASCADE |
| `auth.oauth_consents` | `scopes` | obrigatório |
| `auth.oauth_consents` | `granted_at` | default "now"() |
| `auth.oauth_consents` | `(tabela)` | CONSTRAINT "oauth_consents_revoked_after_granted" CHECK ((("revoked_at" IS NULL) OR ("revoked_at" >= "granted_at"))) |
| `auth.oauth_consents` | `(tabela)` | CONSTRAINT "oauth_consents_scopes_length" CHECK (("char_length"("scopes") <= 2048)) |
| `auth.oauth_consents` | `(tabela)` | CONSTRAINT "oauth_consents_scopes_not_empty" CHECK (("char_length"(TRIM(BOTH FROM "scopes")) > 0)) |
| `auth.oauth_consents` | `(tabela)` | constraint oauth_consents_pkey PRIMARY KEY ("id") |
| `auth.oauth_consents` | `(tabela)` | constraint oauth_consents_user_client_unique UNIQUE ("user_id", "client_id") |
| `auth.oauth_consents` | `(tabela)` | constraint oauth_consents_client_id_fkey FOREIGN KEY ("client_id") REFERENCES "auth"."oauth_clients"("id") ON DELETE CASCADE |
| `auth.oauth_consents` | `(tabela)` | constraint oauth_consents_user_id_fkey FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE |
| `auth.one_time_tokens` | `id` | obrigatório |
| `auth.one_time_tokens` | `user_id` | obrigatório; FK → users.id ON DELETE CASCADE |
| `auth.one_time_tokens` | `token_type` | obrigatório |
| `auth.one_time_tokens` | `token_hash` | obrigatório |
| `auth.one_time_tokens` | `relates_to` | obrigatório |
| `auth.one_time_tokens` | `created_at` | default "now"() |
| `auth.one_time_tokens` | `updated_at` | default "now"() |
| `auth.one_time_tokens` | `(tabela)` | CONSTRAINT "one_time_tokens_token_hash_check" CHECK (("char_length"("token_hash") > 0)) |
| `auth.one_time_tokens` | `(tabela)` | constraint one_time_tokens_pkey PRIMARY KEY ("id") |
| `auth.one_time_tokens` | `(tabela)` | constraint one_time_tokens_user_id_fkey FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE |
| `auth.refresh_tokens` | `id` | default "nextval"('"auth"."refresh_tokens_id_seq"'::"regclass") |
| `auth.refresh_tokens` | `session_id` | FK → sessions.id ON DELETE CASCADE |
| `auth.refresh_tokens` | `(tabela)` | constraint refresh_tokens_pkey PRIMARY KEY ("id") |
| `auth.refresh_tokens` | `(tabela)` | constraint refresh_tokens_token_unique UNIQUE ("token") |
| `auth.refresh_tokens` | `(tabela)` | constraint refresh_tokens_session_id_fkey FOREIGN KEY ("session_id") REFERENCES "auth"."sessions"("id") ON DELETE CASCADE |
| `auth.saml_providers` | `id` | obrigatório |
| `auth.saml_providers` | `sso_provider_id` | obrigatório; FK → sso_providers.id ON DELETE CASCADE |
| `auth.saml_providers` | `entity_id` | obrigatório |
| `auth.saml_providers` | `metadata_xml` | obrigatório |
| `auth.saml_providers` | `(tabela)` | CONSTRAINT "entity_id not empty" CHECK (("char_length"("entity_id") > 0)) |
| `auth.saml_providers` | `(tabela)` | CONSTRAINT "metadata_url not empty" CHECK ((("metadata_url" = NULL::"text") OR ("char_length"("metadata_url") > 0))) |
| `auth.saml_providers` | `(tabela)` | CONSTRAINT "metadata_xml not empty" CHECK (("char_length"("metadata_xml") > 0)) |
| `auth.saml_providers` | `(tabela)` | constraint saml_providers_entity_id_key UNIQUE ("entity_id") |
| `auth.saml_providers` | `(tabela)` | constraint saml_providers_pkey PRIMARY KEY ("id") |
| `auth.saml_providers` | `(tabela)` | constraint saml_providers_sso_provider_id_fkey FOREIGN KEY ("sso_provider_id") REFERENCES "auth"."sso_providers"("id") ON DELETE CASCADE |
| `auth.saml_relay_states` | `id` | obrigatório |
| `auth.saml_relay_states` | `sso_provider_id` | obrigatório; FK → sso_providers.id ON DELETE CASCADE |
| `auth.saml_relay_states` | `request_id` | obrigatório |
| `auth.saml_relay_states` | `flow_state_id` | FK → flow_state.id ON DELETE CASCADE |
| `auth.saml_relay_states` | `(tabela)` | CONSTRAINT "request_id not empty" CHECK (("char_length"("request_id") > 0)) |
| `auth.saml_relay_states` | `(tabela)` | constraint saml_relay_states_pkey PRIMARY KEY ("id") |
| `auth.saml_relay_states` | `(tabela)` | constraint saml_relay_states_flow_state_id_fkey FOREIGN KEY ("flow_state_id") REFERENCES "auth"."flow_state"("id") ON DELETE CASCADE |
| `auth.saml_relay_states` | `(tabela)` | constraint saml_relay_states_sso_provider_id_fkey FOREIGN KEY ("sso_provider_id") REFERENCES "auth"."sso_providers"("id") ON DELETE CASCADE |
| `auth.schema_migrations` | `version` | obrigatório |
| `auth.schema_migrations` | `(tabela)` | constraint schema_migrations_pkey PRIMARY KEY ("version") |
| `auth.sessions` | `id` | obrigatório |
| `auth.sessions` | `user_id` | obrigatório; FK → users.id ON DELETE CASCADE |
| `auth.sessions` | `oauth_client_id` | FK → oauth_clients.id ON DELETE CASCADE |
| `auth.sessions` | `(tabela)` | CONSTRAINT "sessions_scopes_length" CHECK (("char_length"("scopes") <= 4096)) |
| `auth.sessions` | `(tabela)` | constraint sessions_pkey PRIMARY KEY ("id") |
| `auth.sessions` | `(tabela)` | constraint sessions_oauth_client_id_fkey FOREIGN KEY ("oauth_client_id") REFERENCES "auth"."oauth_clients"("id") ON DELETE CASCADE |
| `auth.sessions` | `(tabela)` | constraint sessions_user_id_fkey FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE |
| `auth.sso_domains` | `id` | obrigatório |
| `auth.sso_domains` | `sso_provider_id` | obrigatório; FK → sso_providers.id ON DELETE CASCADE |
| `auth.sso_domains` | `domain` | obrigatório |
| `auth.sso_domains` | `(tabela)` | CONSTRAINT "domain not empty" CHECK (("char_length"("domain") > 0)) |
| `auth.sso_domains` | `(tabela)` | constraint sso_domains_pkey PRIMARY KEY ("id") |
| `auth.sso_domains` | `(tabela)` | constraint sso_domains_sso_provider_id_fkey FOREIGN KEY ("sso_provider_id") REFERENCES "auth"."sso_providers"("id") ON DELETE CASCADE |
| `auth.sso_providers` | `id` | obrigatório |
| `auth.sso_providers` | `(tabela)` | CONSTRAINT "resource_id not empty" CHECK ((("resource_id" = NULL::"text") OR ("char_length"("resource_id") > 0))) |
| `auth.sso_providers` | `(tabela)` | constraint sso_providers_pkey PRIMARY KEY ("id") |
| `auth.users` | `id` | obrigatório |
| `auth.users` | `phone` | default NULL::character |
| `auth.users` | `phone_change` | default ''::character |
| `auth.users` | `phone_change_token` | default ''::character |
| `auth.users` | `confirmed_at` | CALCULADA = LEAST("email_confirmed_at", "phone_confirmed_at") |
| `auth.users` | `email_change_token_current` | default ''::character |
| `auth.users` | `email_change_confirm_status` | default 0 |
| `auth.users` | `reauthentication_token` | default ''::character |
| `auth.users` | `is_sso_user` | default false |
| `auth.users` | `is_anonymous` | default false |
| `auth.users` | `(tabela)` | CONSTRAINT "users_email_change_confirm_status_check" CHECK ((("email_change_confirm_status" >= 0) AND ("email_change_confirm_status" <= 2))) |
| `auth.users` | `(tabela)` | constraint users_phone_key UNIQUE ("phone") |
| `auth.users` | `(tabela)` | constraint users_pkey PRIMARY KEY ("id") |
| `auth.webauthn_challenges` | `id` | default "gen_random_uuid"() |
| `auth.webauthn_challenges` | `user_id` | FK → users.id ON DELETE CASCADE |
| `auth.webauthn_challenges` | `challenge_type` | obrigatório |
| `auth.webauthn_challenges` | `session_data` | obrigatório |
| `auth.webauthn_challenges` | `created_at` | default "now"() |
| `auth.webauthn_challenges` | `expires_at` | obrigatório |
| `auth.webauthn_challenges` | `(tabela)` | CONSTRAINT "webauthn_challenges_challenge_type_check" CHECK (("challenge_type" = ANY (ARRAY['signup'::"text", 'registration'::"text", 'authentication'::"text"]))) |
| `auth.webauthn_challenges` | `(tabela)` | constraint webauthn_challenges_pkey PRIMARY KEY ("id") |
| `auth.webauthn_challenges` | `(tabela)` | constraint webauthn_challenges_user_id_fkey FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE |
| `auth.webauthn_credentials` | `id` | default "gen_random_uuid"() |
| `auth.webauthn_credentials` | `user_id` | obrigatório; FK → users.id ON DELETE CASCADE |
| `auth.webauthn_credentials` | `credential_id` | obrigatório |
| `auth.webauthn_credentials` | `public_key` | obrigatório |
| `auth.webauthn_credentials` | `attestation_type` | default ''::"text" |
| `auth.webauthn_credentials` | `sign_count` | default 0 |
| `auth.webauthn_credentials` | `transports` | default '[]'::"jsonb" |
| `auth.webauthn_credentials` | `backup_eligible` | default false |
| `auth.webauthn_credentials` | `backed_up` | default false |
| `auth.webauthn_credentials` | `friendly_name` | default ''::"text" |
| `auth.webauthn_credentials` | `created_at` | default "now"() |
| `auth.webauthn_credentials` | `updated_at` | default "now"() |
| `auth.webauthn_credentials` | `(tabela)` | constraint webauthn_credentials_pkey PRIMARY KEY ("id") |
| `auth.webauthn_credentials` | `(tabela)` | constraint webauthn_credentials_user_id_fkey FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE |
| `despesas` | `id` | default "gen_random_uuid"() |
| `despesas` | `colaborador_id` | obrigatório; FK → colaboradores.id |
| `despesas` | `categoria` | obrigatório |
| `despesas` | `descricao` | obrigatório |
| `despesas` | `valor` | obrigatório |
| `despesas` | `data_despesa` | obrigatório |
| `despesas` | `status` | default 'pendente'::"text" |
| `despesas` | `empresa_id` | FK → empresas.id |
| `despesas` | `created_at` | default "now"() |
| `despesas` | `updated_at` | default "now"() |
| `despesas` | `tipo` | default 'reembolso'::"text" |
| `despesas` | `folha_id` | FK → folhas_pagamento.id ON DELETE SET NULL |
| `despesas` | `(tabela)` | CONSTRAINT "despesas_status_check" CHECK (("status" = ANY (ARRAY['rascunho'::"text", 'pendente'::"text", 'aprovado'::"text", 'rejeitado'::"text", 'integrado_folha'::"text", 'pago'::"text", 'cancelado'::"text"]))) |
| `despesas` | `(tabela)` | CONSTRAINT "despesas_tipo_check" CHECK (("tipo" = ANY (ARRAY['reembolso'::"text", 'adiantamento'::"text", 'despesa_viagem'::"text", 'material'::"text", 'alimentacao'::"text", 'transporte'::"text", 'outro'::"text"]))) |
| `despesas` | `(tabela)` | CONSTRAINT "despesas_valor_positivo" CHECK (("valor" > (0)::numeric)) |
| `despesas` | `(tabela)` | constraint despesas_pkey PRIMARY KEY ("id") |
| `despesas` | `(tabela)` | constraint despesas_colaborador_id_fkey FOREIGN KEY ("colaborador_id") REFERENCES "public"."colaboradores"("id") |
| `despesas` | `(tabela)` | constraint despesas_empresa_id_fkey FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") |
| `despesas` | `(tabela)` | constraint despesas_folha_id_fkey FOREIGN KEY ("folha_id") REFERENCES "public"."folhas_pagamento"("id") ON DELETE SET NULL |
| `admissao_tokens` | `id` | default "gen_random_uuid"() |
| `admissao_tokens` | `admissao_id` | obrigatório; FK → admissoes.id ON DELETE CASCADE |
| `admissao_tokens` | `token` | default "encode"("extensions"."gen_random_bytes"(32) |
| `admissao_tokens` | `data_expiracao` | default ("now"() |
| `admissao_tokens` | `dados_preenchidos` | default false |
| `admissao_tokens` | `documentos_enviados` | default false |
| `admissao_tokens` | `contrato_gerado` | default false |
| `admissao_tokens` | `contrato_assinado` | default false |
| `admissao_tokens` | `created_at` | default "now"() |
| `admissao_tokens` | `updated_at` | default "now"() |
| `admissao_tokens` | `(tabela)` | constraint admissao_tokens_pkey PRIMARY KEY ("id") |
| `admissao_tokens` | `(tabela)` | constraint admissao_tokens_token_key UNIQUE ("token") |
| `admissao_tokens` | `(tabela)` | constraint admissao_tokens_admissao_id_fkey FOREIGN KEY ("admissao_id") REFERENCES "public"."admissoes"("id") ON DELETE CASCADE |
| `medidas_disciplinares` | `id` | default "gen_random_uuid"() |
| `medidas_disciplinares` | `colaborador_id` | obrigatório; FK → colaboradores.id ON DELETE RESTRICT |
| `medidas_disciplinares` | `empresa_id` | FK → empresas.id |
| `medidas_disciplinares` | `tipo` | obrigatório |
| `medidas_disciplinares` | `data_ocorrencia` | obrigatório |
| `medidas_disciplinares` | `descricao` | obrigatório |
| `medidas_disciplinares` | `dias_suspensao` | default 0 |
| `medidas_disciplinares` | `status` | default 'pendente'::"text" |
| `medidas_disciplinares` | `created_at` | default "now"() |
| `medidas_disciplinares` | `updated_at` | default "now"() |
| `medidas_disciplinares` | `colaborador_ciente` | default false |
| `medidas_disciplinares` | `recusa_assinatura` | default false |
| `medidas_disciplinares` | `evidenciado_por` | default '[]'::"jsonb" |
| `medidas_disciplinares` | `recorrencia_infrafacao` | default false |
| `medidas_disciplinares` | `prazo_ciencia_dias` | default 3 |
| `medidas_disciplinares` | `status_workflow` | default 'aplicada'::"text" |
| `medidas_disciplinares` | `aprovador_id` | FK → users.id |
| `medidas_disciplinares` | `aprovado_gestor_por` | FK → users.id |
| `medidas_disciplinares` | `aprovado_rh_por` | FK → users.id |
| `medidas_disciplinares` | `aprovado_juridico_por` | FK → users.id |
| `medidas_disciplinares` | `rejeitado_por` | FK → users.id |
| `medidas_disciplinares` | `arquivado_por` | FK → users.id |
| `medidas_disciplinares` | `contestacao_prazo_horas` | default 48 |
| `medidas_disciplinares` | `(tabela)` | CONSTRAINT "medidas_disciplinares_gravidade_check" CHECK ((("gravidade" IS NULL) OR ("gravidade" = ANY (ARRAY['leve'::"text", 'media'::"text", 'grave'::"text", 'gravissima'::"text"])))) |
| `medidas_disciplinares` | `(tabela)` | CONSTRAINT "medidas_disciplinares_status_workflow_check" CHECK (("status_workflow" = ANY (ARRAY['rascunho'::"text", 'aguardando_gestor'::"text", 'aguardando_rh'::"text", 'aguardando_juridico'::"text", 'aplicada'::"text", 'rejeitada'::"text", 'arquivada'::"text", 'contestada'::"text"]))) |
| `medidas_disciplinares` | `(tabela)` | constraint medidas_disciplinares_pkey PRIMARY KEY ("id") |
| `medidas_disciplinares` | `(tabela)` | constraint medidas_disciplinares_aprovado_gestor_por_fkey FOREIGN KEY ("aprovado_gestor_por") REFERENCES "auth"."users"("id") |
| `medidas_disciplinares` | `(tabela)` | constraint medidas_disciplinares_aprovado_juridico_por_fkey FOREIGN KEY ("aprovado_juridico_por") REFERENCES "auth"."users"("id") |
| `medidas_disciplinares` | `(tabela)` | constraint medidas_disciplinares_aprovado_rh_por_fkey FOREIGN KEY ("aprovado_rh_por") REFERENCES "auth"."users"("id") |
| `medidas_disciplinares` | `(tabela)` | constraint medidas_disciplinares_aprovador_id_fkey FOREIGN KEY ("aprovador_id") REFERENCES "auth"."users"("id") |
| `medidas_disciplinares` | `(tabela)` | constraint medidas_disciplinares_arquivado_por_fkey FOREIGN KEY ("arquivado_por") REFERENCES "auth"."users"("id") |
| `medidas_disciplinares` | `(tabela)` | constraint medidas_disciplinares_colaborador_id_fkey FOREIGN KEY ("colaborador_id") REFERENCES "public"."colaboradores"("id") ON DELETE RESTRICT |
| `medidas_disciplinares` | `(tabela)` | constraint medidas_disciplinares_empresa_id_fkey FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") |
| `medidas_disciplinares` | `(tabela)` | constraint medidas_disciplinares_rejeitado_por_fkey FOREIGN KEY ("rejeitado_por") REFERENCES "auth"."users"("id") |
| `desligamentos` | `id` | default "gen_random_uuid"() |
| `desligamentos` | `colaborador_id` | obrigatório; FK → colaboradores.id ON DELETE CASCADE |
| `desligamentos` | `tipo` | obrigatório |
| `desligamentos` | `data_desligamento` | obrigatório |
| `desligamentos` | `status` | default 'em_andamento'::"text" |
| `desligamentos` | `salario_base` | default 0 |
| `desligamentos` | `saldo_salario` | default 0 |
| `desligamentos` | `aviso_previo` | default 0 |
| … +4879 linhas — lista completa em `context.json` | | |

## D. Automações no banco (triggers e funções — regras que rodam sozinhas)

| Trigger | Quando | Tabela | Executa | Condição |
|---|---|---|---|---|
| enforce_bucket_name_length_trigger | BEFORE INSERT OR UPDATE OF "NAME" | `storage.buckets` | `enforce_bucket_name_length` |  |
| protect_buckets_delete | BEFORE DELETE | `storage.buckets` | `protect_delete` |  |
| protect_objects_delete | BEFORE DELETE | `storage.objects` | `protect_delete` |  |
| update_objects_updated_at | BEFORE UPDATE | `storage.objects` | `update_updated_at_column` |  |
| saved_filters_updated_at | BEFORE UPDATE | `saved_filters` | `update_saved_filters_timestamp` |  |
| colaboradores_updated_at | BEFORE UPDATE | `colaboradores` | `update_colaborador_updated_at` |  |
| on_auth_user_created | AFTER INSERT | `auth.users` | `handle_new_user` |  |
| update_dependentes_updated_at | BEFORE UPDATE | `dependentes` | `update_updated_at_column` |  |
| update_faltas_updated_at | BEFORE UPDATE | `faltas` | `update_updated_at_column` |  |
| update_atrasos_updated_at | BEFORE UPDATE | `atrasos` | `update_updated_at_column` |  |
| update_adicionais_updated_at | BEFORE UPDATE | `adicionais` | `update_updated_at_column` |  |
| update_gratificacoes_updated_at | BEFORE UPDATE | `gratificacoes` | `update_updated_at_column` |  |
| update_comissoes_updated_at | BEFORE UPDATE | `comissoes` | `update_updated_at_column` |  |
| update_pensoes_updated_at | BEFORE UPDATE | `pensoes` | `update_updated_at_column` |  |
| update_emprestimos_consignados_updated_at | BEFORE UPDATE | `emprestimos_consignados` | `update_updated_at_column` |  |
| update_holerites_updated_at | BEFORE UPDATE | `holerites` | `update_updated_at_column` |  |
| update_recibos_ferias_updated_at | BEFORE UPDATE | `recibos_ferias` | `update_updated_at_column` |  |
| trigger_dependentes_updated_at | BEFORE UPDATE | `dependentes` | `update_dependentes_updated_at` |  |
| trigger_jornadas_updated_at | BEFORE UPDATE | `jornadas` | `update_jornadas_updated_at` |  |
| trigger_escalas_updated_at | BEFORE UPDATE | `escalas` | `update_escalas_updated_at` |  |
| trigger_turnos_updated_at | BEFORE UPDATE | `turnos` | `update_turnos_updated_at` |  |
| trigger_faltas_updated_at | BEFORE UPDATE | `faltas` | `update_faltas_updated_at` |  |
| trigger_atrasos_updated_at | BEFORE UPDATE | `atrasos` | `update_atrasos_updated_at` |  |
| trigger_adicionais_updated_at | BEFORE UPDATE | `adicionais` | `update_adicionais_updated_at` |  |
| trigger_gratificacoes_updated_at | BEFORE UPDATE | `gratificacoes` | `update_gratificacoes_updated_at` |  |
| trigger_comissoes_updated_at | BEFORE UPDATE | `comissoes` | `update_comissoes_updated_at` |  |
| trigger_pensoes_updated_at | BEFORE UPDATE | `pensoes` | `update_pensoes_updated_at` |  |
| trigger_emprestimos_consignados_updated_at | BEFORE UPDATE | `emprestimos_consignados` | `update_emprestimos_consignados_updated_at` |  |
| trigger_holerites_updated_at | BEFORE UPDATE | `holerites` | `update_holerites_updated_at` |  |
| trigger_recibos_ferias_updated_at | BEFORE UPDATE | `recibos_ferias` | `update_recibos_ferias_updated_at` |  |
| trigger_colaboradores_historico_updated_at | BEFORE UPDATE | `colaboradores_historico` | `update_colaboradores_historico_updated_at` |  |
| trigger_folha_competencias_updated_at | BEFORE UPDATE | `folha_competencias` | `update_folha_competencias_updated_at` |  |
| trigger_folha_rubricas_updated_at | BEFORE UPDATE | `folha_rubricas` | `update_folha_rubricas_updated_at` |  |
| trigger_folha_calculos_updated_at | BEFORE UPDATE | `folha_calculos` | `update_folha_calculos_updated_at` |  |
| trigger_ponto_banco_horas_updated_at | BEFORE UPDATE | `ponto_banco_horas` | `update_ponto_banco_horas_updated_at` |  |
| trigger_ponto_escalas_updated_at | BEFORE UPDATE | `ponto_escalas` | `update_ponto_escalas_updated_at` |  |
| trigger_ponto_compensacoes_updated_at | BEFORE UPDATE | `ponto_compensacoes` | `update_ponto_compensacoes_updated_at` |  |
| trigger_ferias_programacao_updated_at | BEFORE UPDATE | `ferias_programacao` | `update_ferias_programacao_updated_at` |  |
| trigger_ferias_abono_updated_at | BEFORE UPDATE | `ferias_abono` | `update_ferias_abono_updated_at` |  |
| trigger_rescisao_simulacoes_updated_at | BEFORE UPDATE | `rescisao_simulacoes` | `update_rescisao_simulacoes_updated_at` |  |
| trigger_rescisao_homologacoes_updated_at | BEFORE UPDATE | `rescisao_homologacoes` | `update_rescisao_homologacoes_updated_at` |  |
| trigger_beneficios_elegibilidade_updated_at | BEFORE UPDATE | `beneficios_elegibilidade` | `update_beneficios_elegibilidade_updated_at` |  |
| trigger_beneficios_movimentacoes_updated_at | BEFORE UPDATE | `beneficios_movimentacoes` | `update_beneficios_movimentacoes_updated_at` |  |
| trigger_esocial_lotes_updated_at | BEFORE UPDATE | `esocial_lotes` | `update_esocial_lotes_updated_at` |  |
| trigger_esocial_retornos_updated_at | BEFORE UPDATE | `esocial_retornos` | `update_esocial_retornos_updated_at` |  |
| trigger_documentos_assinaturas_updated_at | BEFORE UPDATE | `documentos_assinaturas` | `update_documentos_assinaturas_updated_at` |  |
| trigger_documentos_versoes_updated_at | BEFORE UPDATE | `documentos_versoes` | `update_documentos_versoes_updated_at` |  |
| trigger_treinamentos_certificados_updated_at | BEFORE UPDATE | `treinamentos_certificados` | `update_treinamentos_certificados_updated_at` |  |
| trigger_treinamentos_avaliacoes_updated_at | BEFORE UPDATE | `treinamentos_avaliacoes` | `update_treinamentos_avaliacoes_updated_at` |  |
| trigger_sst_exames_updated_at | BEFORE UPDATE | `sst_exames` | `update_sst_exames_updated_at` |  |
| trigger_sst_epis_updated_at | BEFORE UPDATE | `sst_epis` | `update_sst_epis_updated_at` |  |
| trigger_auditoria_logs_updated_at | BEFORE UPDATE | `auditoria_logs` | `update_auditoria_logs_updated_at` |  |
| trigger_notificacoes_templates_updated_at | BEFORE UPDATE | `notificacoes_templates` | `update_notificacoes_templates_updated_at` |  |
| trigger_integracao_logs_updated_at | BEFORE UPDATE | `integracao_logs` | `update_integracao_logs_updated_at` |  |
| trigger_cache_tabelas_updated_at | BEFORE UPDATE | `cache_tabelas` | `update_cache_tabelas_updated_at` |  |
| on_auth_user_created_role | AFTER INSERT | `auth.users` | `handle_new_user_role` |  |
| trg_audit_log_mask_sensitive | BEFORE INSERT | `audit_log` | `mask_sensitive_audit_data` |  |
| trg_audit_default_source | BEFORE INSERT | `audit_log_unified` | `audit_log_unified_default_source` |  |
| trg_colaborador_sync_cargo_texto | BEFORE INSERT OR UPDATE OF CARGO_ID | `colaboradores` | `fn_colaborador_sync_cargo_texto` |  |
| tr_set_provisoes_folha_total | BEFORE INSERT OR UPDATE OF VALOR_13_SALARIO, VALOR_FERIAS, ENCARGOS_PROVISAO, VALOR_TOTAL | `provisoes_folha` | `set_provisoes_folha_total` |  |
| tr_enforce_report_schedule_authorship | BEFORE INSERT OR UPDATE | `relatorios_agendados` | `enforce_report_schedule_authorship` |  |
| trg_pcs_planos_audit | BEFORE INSERT OR UPDATE | `pcs_planos` | `pcs_set_audit_fields` |  |
| trg_pcs_validate_factor | BEFORE INSERT OR UPDATE | `pcs_fatores` | `pcs_validate_factor` |  |
| trg_pcs_recalc_pontos | BEFORE INSERT OR UPDATE | `pcs_avaliacoes_cargo` | `pcs_recalc_pontos` |  |
| tr_protect_esocial_transport_fields | BEFORE UPDATE | `esocial_eventos` | `protect_esocial_transport_fields` |  |
| trg_colaborador_lotacoes_valida_tenant | BEFORE INSERT OR UPDATE | `colaborador_lotacoes` | `colaborador_lotacoes_valida_tenant` |  |
| trg_sync_holerite_folha_item | AFTER INSERT OR DELETE OR UPDATE OF SALARIO_BASE, TOTAL_PROVENTOS, TOTAL_DESCONTOS, TOTAL_LIQUIDO, INSS_MES, IRRF_MES, FGTS_MES | `folha_itens` | `fn_sync_holerite_from_folha_item` |  |
| trg_provisao_auditoria_empresa | BEFORE INSERT | `provisao_auditoria` | `provisao_auditoria_set_empresa` |  |
| trg_documentos_sync_empresa_id | BEFORE INSERT OR UPDATE OF COLABORADOR_ID | `documentos` | `documentos_sync_empresa_id` |  |
| trg_lgpd_retencao_logs_updated_at | BEFORE UPDATE | `lgpd_retencao_logs` | `update_updated_at_column` |  |
| trg_contas_bancarias_encrypt | BEFORE INSERT OR UPDATE | `contas_bancarias` | `encrypt_contas_bancarias_fields` |  |
| trg_pix_itens_encrypt | BEFORE INSERT OR UPDATE | `pix_itens` | `encrypt_pix_itens_fields` |  |
| trg_feedbacks_360_revisao | BEFORE UPDATE | `feedbacks_360` | `tg_feedbacks_360_revisao` |  |
| update_training_images_updated_at | BEFORE UPDATE | `training_images` | `update_updated_at_column` |  |
| track_training_images_outcomes | BEFORE UPDATE | `training_images` | `training_images_track_outcomes` |  |
| update_training_image_settings_updated_at | BEFORE UPDATE | `training_image_settings` | `update_updated_at_column` |  |
| enqueue_training_image_course | AFTER INSERT | `catalogo_cursos` | `enqueue_training_image_request` |  |
| enqueue_training_image_learning_path | AFTER INSERT | `trilhas_aprendizado` | `enqueue_training_image_request` |  |
| trg_faltas_sync_faltas_periodo | AFTER INSERT OR UPDATE OR DELETE | `faltas` | `fn_faltas_sync_faltas_periodo` |  |
| trg_pensoes_set_empresa | BEFORE INSERT OR UPDATE OF COLABORADOR_ID, EMPRESA_ID | `pensoes` | `fn_pensoes_set_empresa` |  |
| tr_bloquear_aprovacao_ponto_sem_rh | BEFORE INSERT OR UPDATE | `registros_ponto` | `bloquear_aprovacao_ponto_sem_rh` |  |
| trg_consignado_valida_margem | BEFORE INSERT OR UPDATE | `emprestimos_consignados` | `fn_consignado_valida_margem` |  |
| trg_ferias_bloquear_aprovacao_rh_sem_rh | BEFORE UPDATE | `ferias` | `ferias_bloquear_aprovacao_rh_sem_rh` |  |
| audit_onboarding_colaborador | AFTER INSERT OR UPDATE OR DELETE | `onboarding_colaborador` | `onboarding_log_audit_change` |  |
| audit_onboarding_tarefas | AFTER INSERT OR UPDATE OR DELETE | `onboarding_tarefas` | `onboarding_log_audit_change` |  |
| trg_batida_relogio_protecao | BEFORE INSERT OR UPDATE OR DELETE | `batidas_ponto` | `proteger_batida_relogio` |  |
| trg_batida_relogio_autoatendimento | BEFORE INSERT | `batidas_ponto` | `bloquear_autoatendimento_quem_usa_relogio` |  |
| trg_ponto_espelhos_papel_validar | BEFORE INSERT OR UPDATE | `ponto_espelhos_papel` | `ponto_espelhos_papel_validar` |  |
| trg_ponto_espelhos_papel_updated_at | BEFORE UPDATE | `ponto_espelhos_papel` | `update_updated_at_column` |  |
| trg_recibos_ferias_validar | BEFORE INSERT OR UPDATE | `recibos_ferias` | `recibos_ferias_validar` |  |
| trg_recibos_ferias_updated_at | BEFORE UPDATE | `recibos_ferias` | `update_updated_at_column` |  |
| trg_ponto_rep_funcionario_cpf_last4 | BEFORE INSERT OR UPDATE OF CPF | `ponto_rep_funcionarios` | `fn_ponto_rep_funcionario_cpf_last4` |  |
| trg_documentos_admissao_marcar_anteriores | BEFORE INSERT | `documentos_admissao` | `documentos_admissao_marcar_anteriores` |  |
| admissao_tokens_set_hash | BEFORE INSERT OR UPDATE OF TOKEN | `admissao_tokens` | `_admissao_tokens_set_hash` |  |
| whatsapp_config_protege_segredo | BEFORE INSERT OR UPDATE | `whatsapp_config` | `whatsapp_config_protege_segredo` |  |
| trg_auditoria_logs_mask_sensitive | BEFORE INSERT | `auditoria_logs` | `mask_sensitive_audit_data` |  |
| trg_feriados_publicar_evento | AFTER INSERT OR UPDATE OR DELETE | `feriados` | `feriados_publicar_evento` |  |
| trg_folha_itens_bloquear_pos_pagamento | BEFORE INSERT OR UPDATE OR DELETE | `folha_itens` | `fn_folha_itens_bloquear_pos_pagamento` |  |
| trg_documentos_afastamento_validacao | BEFORE UPDATE OF VALIDADO | `documentos_afastamento` | `fn_documentos_afastamento_validacao` |  |
| trigger_detectar_fraude_ponto | AFTER INSERT | `batidas_ponto` | `trg_detectar_fraude_ponto` |  |
| trg_ferias_exigir_vinculo_ativo | BEFORE INSERT OR UPDATE | `ferias` | `ferias_exigir_vinculo_ativo` |  |
| trg_trct_validar | BEFORE INSERT OR UPDATE | `trct` | `trct_grrf_validar` |  |
| trg_trct_updated_at | BEFORE UPDATE | `trct` | `update_updated_at_column` |  |
| trg_grrf_validar | BEFORE INSERT OR UPDATE | `grrf` | `trct_grrf_validar` |  |
| trg_grrf_updated_at | BEFORE UPDATE | `grrf` | `update_updated_at_column` |  |
| trigger_saved_filters_updated_at | BEFORE UPDATE | `saved_filters` | `update_updated_at_column` |  |
| trigger_single_default_filter | BEFORE INSERT OR UPDATE OF IS_DEFAULT, ENTITY_TYPE | `saved_filters` | `ensure_single_default_filter` | `NEW.is_default IS TRUE` |
| tr_auditoria_premiacoes_regras | AFTER INSERT OR UPDATE | `premiacoes_regras` | `processar_auditoria_premiacao` |  |
| trg_folhas_pagamento_status_transition | BEFORE UPDATE OF STATUS | `folhas_pagamento` | `trg_folhas_pagamento_status_transition` | `OLD.status IS DISTINCT FROM NEW.status` |
| trg_revogar_espelho_ao_alterar_batida | AFTER INSERT OR UPDATE OR DELETE | `batidas_ponto` | `fn_revogar_espelho_ao_alterar_batida` |  |
| tr_comissao_percentual_hist_append_only | BEFORE UPDATE OR DELETE | `comissao_percentual_historico` | `audit_log_append_only` |  |
| trg_colaboradores_publicar_evento | AFTER INSERT OR UPDATE OR DELETE | `colaboradores` | `colaboradores_publicar_evento` |  |
| trg_ferias_publicar_evento | AFTER INSERT OR UPDATE OR DELETE | `ferias` | `ferias_publicar_evento` |  |
| trigger_provisao_holerite | AFTER INSERT OR UPDATE OF TOTAL_PROVENTOS | `holerites` | `calcular_provisao_do_holerite` |  |
| tr_comissao_regras_protege | BEFORE UPDATE OR DELETE | `comissao_regras` | `comissao_regras_protege` |  |
| tr_comissao_regras_protege_truncate | BEFORE TRUNCATE | `comissao_regras` | `comissao_regras_protege` |  |
| trg_colaborador_conclui_cadastro | BEFORE UPDATE | `colaboradores` | `fn_colaborador_conclui_cadastro` |  |
| trg_legado_people_hub_protege | BEFORE UPDATE OR DELETE | `legado_people_hub` | `fn_legado_people_hub_protege` |  |
| trg_legado_people_hub_protege_truncate | BEFORE TRUNCATE | `legado_people_hub` | `fn_legado_people_hub_protege` |  |
| trg_colaboradores_conferencia_protege | BEFORE UPDATE OR DELETE | `colaboradores_conferencia` | `fn_colaboradores_conferencia_protege` |  |
| trg_colaboradores_conferencia_protege_truncate | BEFORE TRUNCATE | `colaboradores_conferencia` | `fn_colaboradores_conferencia_protege` |  |
| trg_despesa_propria_so_comprovante | BEFORE UPDATE | `despesas` | `fn_despesa_propria_so_comprovante` |  |
| trg_user_empresas_arquivo_protege | BEFORE UPDATE OR DELETE | `user_empresas_arquivo` | `fn_user_empresas_arquivo_protege` |  |
| trg_user_empresas_arquivo_protege_truncate | BEFORE TRUNCATE | `user_empresas_arquivo` | `fn_user_empresas_arquivo_protege` |  |
| trg_empresa_reativada_devolve_vinculos | AFTER UPDATE | `empresas` | `fn_empresa_reativada_devolve_vinculos` | `OLD.encerrada_em IS NOT NULL AND NEW.encerrada_em IS NULL` |
| trg_vinculo_criado_baixa_arquivo | AFTER INSERT | `user_empresas` | `fn_vinculo_criado_baixa_arquivo` |  |
| trg_departamento_mesma_empresa | BEFORE INSERT OR UPDATE OF RESPONSAVEL_ID, GESTOR_ID, DEPARTAMENTO_PAI_ID, EMPRESA_ID | `departamentos` | `fn_departamento_mesma_empresa` |  |
| trg_colaborador_cargos_historico_protege | BEFORE UPDATE OR DELETE | `colaborador_cargos_historico` | `fn_colaborador_cargos_historico_protege` |  |
| trg_colaborador_cargos_historico_protege_truncate | BEFORE TRUNCATE | `colaborador_cargos_historico` | `fn_colaborador_cargos_historico_protege` |  |
| trg_colaborador_cargo_historico | AFTER INSERT OR UPDATE | `colaboradores` | `fn_colaborador_cargo_historico` |  |
| trg_promocao_corrige_historico | AFTER UPDATE OF COLABORADOR_ID, CARGO_NOVO_ID, DATA_VIGENCIA | `promocoes` | `fn_promocao_corrige_historico` |  |
| audit_blocked_ips | AFTER INSERT OR UPDATE OR DELETE | `blocked_ips` | `log_audit_change` |  |
| trg_colaborador_liga_cargo | BEFORE INSERT OR UPDATE | `colaboradores` | `fn_colaborador_liga_cargo` |  |
| trg_impedir_insert_batida_periodo_fechado | BEFORE INSERT | `batidas_ponto` | `impedir_alteracao_batida_em_periodo_fechado` |  |
| trg_ajuste_ponto_decisao | BEFORE UPDATE | `solicitacoes_ajuste_ponto` | `fn_ajuste_ponto_decisao` |  |
| trg_ajuste_aprovado_vira_batida | AFTER UPDATE OF STATUS | `solicitacoes_ajuste_ponto` | `fn_ajuste_aprovado_vira_batida` | `NEW.status IN ('aprovada', 'estornada') AND NEW.status IS DISTINCT FROM OLD.status` |
| audit_cargos_substitutos | AFTER INSERT OR UPDATE OR DELETE | `cargos_substitutos` | `log_audit_change` |  |
| audit_comissao_destinos | AFTER INSERT OR UPDATE OR DELETE | `comissao_destinos` | `log_audit_change` |  |
| trg_regimento_papel_registra | BEFORE INSERT | `sst_regimento_papel` | `fn_regimento_papel_registra` |  |
| trg_evento_inbox_processar | AFTER INSERT | `evento_inbox` | `evento_inbox_ao_receber` |  |
| tarefas_antes_de_gravar | BEFORE INSERT OR UPDATE | `tarefas` | `tarefas_antes_de_gravar` |  |
| tarefas_registrar_evento | AFTER INSERT OR UPDATE | `tarefas` | `tarefas_registrar_evento` |  |
| tarefas_conferir_checklist | BEFORE UPDATE | `tarefas` | `tarefas_conferir_checklist` |  |
| tarefas_conferir_fechamento | BEFORE INSERT OR UPDATE | `tarefas` | `tarefas_conferir_fechamento` |  |
| tarefas_conferir_coluna | BEFORE INSERT OR UPDATE | `tarefas` | `tarefas_conferir_coluna` |  |
| tarefas_robo_antes_de_gravar | BEFORE INSERT OR UPDATE | `tarefa_robos` | `tarefas_robo_antes_de_gravar` |  |
| tarefas_robo_guardar_versao | AFTER INSERT OR UPDATE | `tarefa_robos` | `tarefas_robo_guardar_versao` |  |
| tarefas_robos_disparar | AFTER INSERT OR UPDATE | `tarefas` | `tarefas_robos_disparar` |  |
| tarefas_robos_disparar_comentario | AFTER INSERT | `tarefa_comentarios` | `tarefas_robos_disparar_comentario` |  |
| ajuste_ponto_status_transition | BEFORE UPDATE OF "STATUS" | `solicitacoes_ajuste_ponto` | `trg_ajuste_ponto_status_transition` |  |
| audit_admissoes | AFTER INSERT OR DELETE OR UPDATE | `admissoes` | `log_audit_change` |  |
| audit_afastamentos | AFTER INSERT OR DELETE OR UPDATE | `afastamentos` | `log_audit_change` |  |
| audit_beneficios | AFTER INSERT OR DELETE OR UPDATE | `beneficios` | `log_audit_change` |  |
| audit_beneficios_colaborador | AFTER INSERT OR DELETE OR UPDATE | `beneficios_colaborador` | `log_audit_change` |  |
| audit_cargos | AFTER INSERT OR DELETE OR UPDATE | `cargos` | `log_audit_change` |  |
| audit_colaboradores | AFTER INSERT OR DELETE OR UPDATE | `colaboradores` | `log_audit_change` |  |
| audit_departamentos | AFTER INSERT OR DELETE OR UPDATE | `departamentos` | `log_audit_change` |  |
| audit_desligamentos | AFTER INSERT OR DELETE OR UPDATE | `desligamentos` | `log_audit_change` |  |
| audit_ferias | AFTER INSERT OR DELETE OR UPDATE | `ferias` | `log_audit_change` |  |
| audit_folhas_pagamento | AFTER INSERT OR DELETE OR UPDATE | `folhas_pagamento` | `log_audit_change` |  |
| audit_holerites | AFTER INSERT OR DELETE OR UPDATE | `holerites` | `log_audit_change` |  |
| audit_registros_ponto | AFTER INSERT OR DELETE OR UPDATE | `registros_ponto` | `log_audit_change` |  |
| audit_status_change | AFTER UPDATE OF "STATUS" | `ciclos_avaliacao` | `trg_audit_status_change` |  |
| audit_status_change | AFTER UPDATE OF "STATUS" | `desligamentos` | `trg_audit_status_change` |  |
| audit_status_change | AFTER UPDATE OF "STATUS" | `faltas` | `trg_audit_status_change` |  |
| audit_status_change | AFTER UPDATE OF "STATUS" | `ferias` | `trg_audit_status_change` |  |
| audit_status_change | AFTER UPDATE OF "STATUS" | `pdis` | `trg_audit_status_change` |  |
| audit_status_change | AFTER UPDATE OF "STATUS" | `pesquisas` | `trg_audit_status_change` |  |
| audit_status_change | AFTER UPDATE OF "STATUS" | `solicitacoes_ajuste_ponto` | `trg_audit_status_change` |  |
| audit_status_change | AFTER UPDATE OF "STATUS" | `vagas` | `trg_audit_status_change` |  |
| ciclos_status_transition | BEFORE UPDATE OF "STATUS" | `ciclos_avaliacao` | `trg_ciclos_status_transition` |  |
| desligamentos_status_transition | BEFORE UPDATE OF "STATUS" | `desligamentos` | `trg_desligamentos_status_transition` |  |
| detect_status_anomaly | AFTER INSERT | `audit_log` | `trg_detect_status_anomaly` |  |
| dp_audit_log_integrity_check | BEFORE INSERT | `dp_audit_log` | `dp_audit_log_prevent_future` |  |
| dp_audit_log_no_delete | BEFORE DELETE | `dp_audit_log` | `dp_audit_log_immutable` |  |
| dp_audit_log_no_update | BEFORE UPDATE | `dp_audit_log` | `dp_audit_log_immutable` |  |
| dp_data_catalog_audit | AFTER INSERT OR DELETE OR UPDATE | `dp_data_catalog` | `dp_track_pii_access` |  |
| dp_data_catalog_updated_at | BEFORE UPDATE | `dp_data_catalog` | `dp_set_updated_at` |  |
| dp_retention_updated_at | BEFORE UPDATE | `dp_retention_policy` | `dp_set_updated_at` |  |
| faltas_status_transition | BEFORE UPDATE OF "STATUS" | `faltas` | `trg_faltas_status_transition` |  |
| ferias_bloquear_gozo_sem_pagamento | BEFORE UPDATE OF "STATUS" | `ferias` | `trg_ferias_bloquear_gozo_sem_pagamento` |  |
| ferias_status_transition | BEFORE UPDATE OF "STATUS" | `ferias` | `trg_ferias_status_transition` |  |
| pdis_status_transition | BEFORE UPDATE OF "STATUS" | `pdis` | `trg_pdis_status_transition` |  |
| pesquisas_status_transition | BEFORE UPDATE OF "STATUS" | `pesquisas` | `trg_pesquisas_status_transition` |  |
| set_candidatos_updated_at | BEFORE UPDATE | `candidatos` | `update_updated_at_column` |  |
| set_candidaturas_updated_at | BEFORE UPDATE | `candidaturas` | `update_updated_at_column` |  |
| set_timestamp_beneficio_regras | BEFORE UPDATE | `beneficio_regras_elegibilidade` | `update_updated_at_column` |  |
| set_timestamp_cargo_faixas | BEFORE UPDATE | `cargo_faixas_salariais` | `update_updated_at_column` |  |
| set_timestamp_documento_templates | BEFORE UPDATE | `documento_templates` | `update_updated_at_column` |  |
| set_timestamp_documentos_assinatura | BEFORE UPDATE | `documentos_assinatura` | `update_updated_at_column` |  |
| set_timestamp_instancias | BEFORE UPDATE | `treinamento_instancias` | `update_updated_at_column` |  |
| set_timestamp_metas_okrs | BEFORE UPDATE | `metas_okrs` | `update_updated_at_column` |  |
| set_timestamp_pdi_plano | BEFORE UPDATE | `pdi_plano_desenvolvimento` | `update_updated_at_column` |  |
| set_timestamp_recrutamento_entrevistas | BEFORE UPDATE | `recrutamento_entrevistas` | `update_updated_at_column` |  |
| set_timestamp_recrutamento_testes | BEFORE UPDATE | `recrutamento_testes` | `update_updated_at_column` |  |
| set_timestamp_trilhas | BEFORE UPDATE | `trilhas_aprendizado` | `update_updated_at_column` |  |
| set_vagas_updated_at | BEFORE UPDATE | `vagas` | `update_updated_at_column` |  |
| tr_admissao_tokens_updated_at | BEFORE UPDATE | `admissao_tokens` | `update_updated_at_column` |  |
| tr_admissoes_updated_at | BEFORE UPDATE | `admissoes` | `update_updated_at_column` |  |
| tr_alert_severe_measure | AFTER INSERT | `medidas_disciplinares` | `fn_alert_severe_disciplinary_measure` |  |
| tr_asos_auto_marcar_agendamento | AFTER UPDATE OF "STATUS" | `asos` | `asos_auto_marcar_agendamento_realizado` |  |
| tr_asos_validar_restricoes | BEFORE INSERT OR UPDATE | `asos` | `asos_validar_restricoes` |  |
| tr_asos_validar_transicao | BEFORE UPDATE | `asos` | `asos_validar_transicao_status` |  |
| tr_audit_biometric_failure | AFTER INSERT OR UPDATE | `batidas_ponto` | `fn_audit_biometric_failure` |  |
| tr_audit_colaboradores | AFTER INSERT OR DELETE OR UPDATE | `colaboradores` | `process_audit_log` |  |
| tr_audit_esocial_transmission | AFTER UPDATE | `esocial_eventos` | `log_esocial_transmission` |  |
| tr_audit_ferias_solicitacoes | AFTER INSERT OR DELETE OR UPDATE | `ferias_solicitacoes` | `process_ferias_audit` |  |
| tr_audit_periodos_aquisitivos | AFTER INSERT OR DELETE OR UPDATE | `periodos_aquisitivos` | `process_ferias_audit` |  |
| tr_auditoria_premiacoes_campanhas | AFTER INSERT OR UPDATE | `premiacoes_campanhas` | `processar_auditoria_premiacao` |  |
| tr_auditoria_premiacoes_pagamentos | AFTER INSERT OR UPDATE | `premiacoes_pagamentos` | `processar_auditoria_premiacao` |  |
| tr_auditoria_registros_ponto | AFTER DELETE OR UPDATE | `registros_ponto` | `registrar_auditoria_ponto` |  |
| tr_auto_generate_certificate | AFTER UPDATE | `inscricoes_cursos` | `fn_auto_generate_training_certificate` |  |
| tr_auto_start_workflow_on_hiring | AFTER INSERT | `colaboradores` | `fn_start_workflow_on_colaborador_create` |  |
| tr_calcular_prazo_cat | BEFORE INSERT | `sst_cat` | `calcular_prazo_cat` |  |
| tr_calcular_total_provisao | BEFORE INSERT OR UPDATE | `provisoes_mensais` | `calcular_total_provisao` |  |
| tr_create_onboarding_tasks | AFTER INSERT | `admissoes` | `fn_create_default_onboarding_tasks` |  |
| tr_enforce_afastamento_hash | BEFORE INSERT OR UPDATE | `afastamentos` | `enforce_afastamento_hash` |  |
| tr_enforce_aso_hash | BEFORE INSERT OR UPDATE | `asos` | `enforce_aso_hash` |  |
| tr_enforce_cat_hash | BEFORE INSERT OR UPDATE | `sst_cat` | `enforce_cat_hash` |  |
| tr_enforce_documento_assinatura_hash | BEFORE INSERT OR UPDATE | `documentos_assinatura` | `enforce_documento_assinatura_hash` |  |
| tr_enforce_epi_entrega_hash | BEFORE INSERT OR UPDATE | `epis_entregas` | `enforce_epi_entrega_hash` |  |
| tr_enforce_medida_disciplinar_hash | BEFORE INSERT OR UPDATE | `medidas_disciplinares` | `enforce_medida_disciplinar_hash` |  |
| tr_folhas_updated_at | BEFORE UPDATE | `folhas_pagamento` | `update_folha_updated_at` |  |
| tr_gerar_conformidade_ponto | BEFORE UPDATE | `solicitacoes_ajuste_ponto` | `gerar_relatorio_conformidade_ponto` |  |
| tr_gerar_hash_batida_ponto | BEFORE INSERT | `batidas_ponto` | `gerar_hash_batida_ponto` |  |
| tr_gerar_hash_ponto | BEFORE INSERT | `registros_ponto` | `gerar_hash_ponto` |  |
| tr_impedir_alteracao_afastamento_encerrado | BEFORE UPDATE | `afastamentos` | `impedir_alteracao_afastamento_encerrado` |  |
| tr_impedir_alteracao_aso_emitido | BEFORE UPDATE | `asos` | `impedir_alteracao_aso_emitido` |  |
| tr_impedir_alteracao_cat_transmitida | BEFORE UPDATE | `sst_cat` | `impedir_alteracao_cat_transmitida` |  |
| tr_impedir_alteracao_documento_assinado | BEFORE UPDATE | `documentos_assinatura` | `impedir_alteracao_documento_assinado` |  |
| tr_impedir_alteracao_epi_entrega_assinada | BEFORE UPDATE | `epis_entregas` | `impedir_alteracao_epi_entrega_assinada` |  |
| tr_impedir_alteracao_medida_aplicada | BEFORE UPDATE | `medidas_disciplinares` | `impedir_alteracao_medida_aplicada` |  |
| tr_increment_version_cargos | BEFORE UPDATE | `cargos` | `increment_version` |  |
| tr_increment_version_colab | BEFORE UPDATE | `colaboradores` | `increment_version` |  |
| tr_increment_version_folhas | BEFORE UPDATE | `folhas_pagamento` | `increment_version` |  |
| tr_increment_version_ponto | BEFORE UPDATE | `registros_ponto` | `increment_version` |  |
| tr_monitor_timeout | AFTER UPDATE OF "STATUS" | `fila_processamento` | `check_processamento_timeout` | `("new"."status" = 'failed'::"text")` |
| tr_notify_new_holerite | AFTER INSERT | `holerites` | `fn_enqueue_notification` |  |
| tr_proibir_delete_afastamento_encerrado | BEFORE DELETE | `afastamentos` | `proibir_delete_afastamento_encerrado` |  |
| tr_proibir_delete_aso_emitido | BEFORE DELETE | `asos` | `proibir_delete_aso_emitido` |  |
| tr_proibir_delete_cat_transmitida | BEFORE DELETE | `sst_cat` | `proibir_delete_cat_transmitida` |  |
| tr_proibir_delete_documento_assinado | BEFORE DELETE | `documentos_assinatura` | `proibir_delete_documento_assinado` |  |
| tr_proibir_delete_epi_entrega_assinada | BEFORE DELETE | `epis_entregas` | `proibir_delete_epi_entrega_assinada` |  |
| tr_proibir_delete_medida_aplicada | BEFORE DELETE | `medidas_disciplinares` | `proibir_delete_medida_aplicada` |  |
| tr_update_admissao_checklist | AFTER UPDATE | `documentos_admissao` | `fn_update_admissao_checklist` |  |
| tr_update_candidatura_history | BEFORE UPDATE | `candidaturas` | `fn_update_candidatura_history` |  |
| tr_update_ferias_status | BEFORE INSERT OR UPDATE | `ferias` | `fn_update_ferias_status_by_date` |  |
| tr_update_fila_processamento_updated_at | BEFORE UPDATE | `fila_processamento` | `update_fila_processamento_updated_at` |  |
| tr_updated_at_auth_gov_br | BEFORE UPDATE | `auth_gov_br_sessions` | `update_updated_at_column` |  |
| tr_updated_at_beneficios | BEFORE UPDATE | `beneficios` | `update_updated_at_column` |  |
| tr_updated_at_blocked_ips | BEFORE UPDATE | `blocked_ips` | `update_updated_at_column` |  |
| tr_updated_at_candidatos | BEFORE UPDATE | `candidatos` | `update_updated_at_column` |  |
| tr_updated_at_candidaturas | BEFORE UPDATE | `candidaturas` | `update_updated_at_column` |  |
| tr_updated_at_config_esocial | BEFORE UPDATE | `configuracoes_esocial` | `update_updated_at_column` |  |
| tr_updated_at_config_intervalo | BEFORE UPDATE | `configuracoes_intervalo` | `update_updated_at_column` |  |
| tr_updated_at_config_ponto | BEFORE UPDATE | `configuracoes_ponto` | `update_updated_at_column` |  |
| tr_updated_at_configuracoes | BEFORE UPDATE | `configuracoes` | `update_updated_at_column` |  |
| tr_updated_at_controle_acesso | BEFORE UPDATE | `controle_acesso` | `update_updated_at_column` |  |
| tr_updated_at_folhas | BEFORE UPDATE | `folhas_pagamento` | `update_updated_at_column` |  |
| tr_updated_at_onboarding_colaborador | BEFORE UPDATE | `onboarding_colaborador` | `update_updated_at_column` |  |
| tr_updated_at_onboarding_documentos_obrigatorios | BEFORE UPDATE | `onboarding_documentos_obrigatorios` | `update_updated_at_column` |  |
| tr_updated_at_onboarding_tarefas | BEFORE UPDATE | `onboarding_tarefas` | `update_updated_at_column` |  |
| tr_updated_at_parametros_sistema | BEFORE UPDATE | `parametros_sistema` | `update_updated_at_column` |  |
| tr_updated_at_permissao_perfis | BEFORE UPDATE | `permissao_perfis` | `update_updated_at_column` |  |
| tr_updated_at_rubricas | BEFORE UPDATE | `rubricas_folha` | `update_updated_at_column` |  |
| tr_updated_at_sst_cat | BEFORE UPDATE | `sst_cat` | `set_updated_at_sst_cat` |  |
| tr_updated_at_vaga_entrevistas | BEFORE UPDATE | `vaga_entrevistas` | `update_updated_at_column` |  |
| tr_updated_at_vaga_etapas | BEFORE UPDATE | `vaga_etapas` | `update_updated_at_column` |  |
| tr_updated_at_vagas | BEFORE UPDATE | `vagas` | `update_updated_at_column` |  |
| tr_validate_ponto | AFTER INSERT | `batidas_ponto` | `validate_ponto_compliance` |  |
| tr_whatsapp_on_new_hiring | AFTER INSERT | `colaboradores` | `fn_trigger_whatsapp_on_event` |  |
| tr_workflows_automation_start | BEFORE INSERT | `workflows_execucoes` | `trigger_workflow_automation` |  |
| trg_admissao_auto_workflow | AFTER INSERT | `admissoes` | `fn_workflow_admissao_auto` |  |
| trg_afdt_imp_updated | BEFORE UPDATE | `afdt_importacoes` | `update_updated_at_column` |  |
| trg_audit_archive_append_only | BEFORE DELETE OR UPDATE | `audit_log_unified_archive` | `audit_log_append_only` |  |
| trg_audit_colaboradores | AFTER INSERT OR DELETE OR UPDATE | `colaboradores` | `process_audit_log` |  |
| trg_audit_folha | AFTER INSERT OR DELETE OR UPDATE | `folhas_pagamento` | `process_audit_log` |  |
| trg_audit_log_append_only | BEFORE DELETE OR UPDATE | `audit_log` | `audit_log_append_only` |  |
| trg_audit_log_no_delete | BEFORE DELETE | `audit_log` | `audit_log_append_only` |  |
| trg_audit_log_no_update | BEFORE UPDATE | `audit_log` | `audit_log_append_only` |  |
| trg_audit_logs_append_only | BEFORE DELETE OR UPDATE | `audit_logs` | `audit_log_append_only` |  |
| trg_audit_logs_no_delete | BEFORE DELETE | `audit_logs` | `audit_log_append_only` |  |
| trg_audit_logs_no_update | BEFORE UPDATE | `audit_logs` | `audit_log_append_only` |  |
| trg_auditoria_append_only | BEFORE DELETE OR UPDATE | `auditoria` | `audit_log_append_only` |  |
| trg_auditoria_contratual_append_only | BEFORE DELETE OR UPDATE | `auditoria_contratual` | `audit_log_append_only` |  |
| trg_auditoria_contratual_no_delete | BEFORE DELETE | `auditoria_contratual` | `audit_log_append_only` |  |
| trg_auditoria_contratual_no_update | BEFORE UPDATE | `auditoria_contratual` | `audit_log_append_only` |  |
| trg_auditoria_logs_append_only | BEFORE DELETE OR UPDATE | `auditoria_logs` | `audit_log_append_only` |  |
| trg_auditoria_logs_no_delete | BEFORE DELETE | `auditoria_logs` | `audit_log_append_only` |  |
| trg_auditoria_logs_no_update | BEFORE UPDATE | `auditoria_logs` | `audit_log_append_only` |  |
| trg_auditoria_no_delete | BEFORE DELETE | `auditoria` | `audit_log_append_only` |  |
| trg_auditoria_no_update | BEFORE UPDATE | `auditoria` | `audit_log_append_only` |  |
| trg_auto_vincular_admins | AFTER INSERT | `empresas` | `auto_vincular_admins_empresa` |  |
| trg_automacao_logs_no_delete | BEFORE DELETE | `automacao_logs` | `audit_log_append_only` |  |
| trg_automacao_logs_no_update | BEFORE UPDATE | `automacao_logs` | `audit_log_append_only` |  |
| trg_bitrix24_sync_logs_no_delete | BEFORE DELETE | `bitrix24_sync_logs` | `audit_log_append_only` |  |
| trg_bitrix24_sync_logs_no_update | BEFORE UPDATE | `bitrix24_sync_logs` | `audit_log_append_only` |  |
| trg_bump_contab_thread | AFTER INSERT | `contabilidade_mensagens` | `trg_contab_msg_bump_thread` |  |
| trg_candidatura_set_empresa | BEFORE INSERT OR UPDATE OF "VAGA_ID", "EMPRESA_ID" | `candidaturas` | `fn_candidatura_set_empresa` |  |
| trg_catalogo_infracoes_updated_at | BEFORE UPDATE | `catalogo_infracoes` | `tg_catalogo_infracoes_updated_at` |  |
| … +227 linhas — lista completa em `context.json` | | | | |

Erros lançados por funções SQL (`RAISE EXCEPTION` = regra de negócio no banco):

| Função | Mensagem | Origem |
|---|---|---|
| `enforce_bucket_name_length` | bucket name "%" is too long (% characters). Max is 100. | `supabase/baseline/20260831_canonical/canonical_storage_schema.sql` |
| `protect_delete` | Direct deletion from storage tables is not allowed. Use the Storage API instead. | `supabase/baseline/20260831_canonical/canonical_storage_schema.sql` |
| `decrypt_pii` | Este campo foi armazenado como hash irreversível | `supabase/migrations/20260726100000_p1_025_encryption_pgcrypto.NAO_APLICADA.sql` |
| `decrypt_pii` | Chave de descriptografia não configurada | `supabase/migrations/20260726100000_p1_025_encryption_pgcrypto.NAO_APLICADA.sql` |
| `documento_registrar` | empresa_id não identificado para o contexto informado | `supabase/migrations/20260726110000_p2_037_consolidate_duplicates.sql` |
| `documento_registrar` | Acesso negado para a empresa informada | `supabase/migrations/20260726110000_p2_037_consolidate_duplicates.sql` |
| `documento_listar` | Acesso negado para a empresa informada | `supabase/migrations/20260726110000_p2_037_consolidate_duplicates.sql` |
| `dp_mig_set_search_path` | requires routine % | `supabase/migrations/20260912150000_p0_secdef_search_path.sql` |
| `claim_due_report_schedules` | invalid report schedule claim arguments | `supabase/migrations/20260912192000_p0_report_schedule_claims.sql` |
| `enforce_report_schedule_authorship` | report dispatch lease is service-owned | `supabase/migrations/20260912194000_p1_report_schedule_authorship.sql` |
| `enforce_report_schedule_authorship` | report schedule requires RH authorization | `supabase/migrations/20260912194000_p1_report_schedule_authorship.sql` |
| `enforce_report_schedule_authorship` | report destination is outside the company | `supabase/migrations/20260912194000_p1_report_schedule_authorship.sql` |
| `enforce_report_schedule_authorship` | service-created report schedule requires an explicit author | `supabase/migrations/20260912194000_p1_report_schedule_authorship.sql` |
| `get_audit_trail` | invalid audit trail arguments | `supabase/migrations/20260912195000_p1_scoped_audit_trail.sql` |
| `get_audit_trail` | authentication required | `supabase/migrations/20260912195000_p1_scoped_audit_trail.sql` |
| `get_audit_trail` | audit trail restricted to RH or administrator | `supabase/migrations/20260912195000_p1_scoped_audit_trail.sql` |
| `get_company_rh_recipient_emails` | invalid notification recipient arguments | `supabase/migrations/20260912201000_p1_internal_notification_recipients.sql` |
| `pcs_validate_factor` | graus must be a non-empty JSON array | `supabase/migrations/20260912202000_p1_pcs_contract.sql` |
| `pcs_validate_factor` | each PCS grade must contain numeric grau/pontos and a rotulo | `supabase/migrations/20260912202000_p1_pcs_contract.sql` |
| `pcs_validate_factor` | PCS factor grade identifiers must be unique | `supabase/migrations/20260912202000_p1_pcs_contract.sql` |
| `pcs_recalc_pontos` | pontuacoes must be a JSON object | `supabase/migrations/20260912202000_p1_pcs_contract.sql` |
| `pcs_recalc_pontos` | cargo does not belong to the PCS tenant | `supabase/migrations/20260912202000_p1_pcs_contract.sql` |
| `pcs_recalc_pontos` | pontuacoes must contain exactly one value per PCS factor | `supabase/migrations/20260912202000_p1_pcs_contract.sql` |
| `pcs_recalc_pontos` | pontuacoes contains an unknown factor or value | `supabase/migrations/20260912202000_p1_pcs_contract.sql` |
| `pcs_recalc_pontos` | avaliado_por is required | `supabase/migrations/20260912202000_p1_pcs_contract.sql` |
| `pcs_set_audit_fields` | created_by is required | `supabase/migrations/20260912202000_p1_pcs_contract.sql` |
| `pcs_set_audit_fields` | created_by is immutable | `supabase/migrations/20260912202000_p1_pcs_contract.sql` |
| `pcs_gerar_grades` | not authorized to manage this PCS plan | `supabase/migrations/20260912202000_p1_pcs_contract.sql` |
| `pcs_gerar_grades` | p_num_grades must be between 2 and 30 | `supabase/migrations/20260912202000_p1_pcs_contract.sql` |
| `pcs_gerar_grades` | p_salario_base_menor must be positive | `supabase/migrations/20260912202000_p1_pcs_contract.sql` |
| `pcs_gerar_grades` | at least two distinct evaluated scores are required | `supabase/migrations/20260912202000_p1_pcs_contract.sql` |
| `pcs_gerar_grades` | a positive salary base is required | `supabase/migrations/20260912202000_p1_pcs_contract.sql` |
| `pcs_simular_impacto` | not authorized to read this PCS plan | `supabase/migrations/20260912202000_p1_pcs_contract.sql` |
| `pcs_simular_impacto` | p_encargos_pct must be between 0 and 200 | `supabase/migrations/20260912202000_p1_pcs_contract.sql` |
| `protect_esocial_transport_fields` | eSocial transport fields are service-owned | `supabase/migrations/20260912204000_p1_admission_esocial_claim.sql` |
| `claim_admission_esocial_event` | not authorized to claim admission eSocial event | `supabase/migrations/20260912204000_p1_admission_esocial_claim.sql` |
| `claim_admission_esocial_event` | admission not found in company | `supabase/migrations/20260912204000_p1_admission_esocial_claim.sql` |
| `claim_admission_esocial_event` | admission CPF is required | `supabase/migrations/20260912204000_p1_admission_esocial_claim.sql` |
| `claim_admission_esocial_event` | inconsistent admission eSocial completion state | `supabase/migrations/20260912204000_p1_admission_esocial_claim.sql` |
| `claim_admission_esocial_event` | admission eSocial transmission already in progress | `supabase/migrations/20260912204000_p1_admission_esocial_claim.sql` |
| `complete_admission_esocial_event` | not authorized to complete admission eSocial event | `supabase/migrations/20260912204000_p1_admission_esocial_claim.sql` |
| `complete_admission_esocial_event` | admission not found in company | `supabase/migrations/20260912204000_p1_admission_esocial_claim.sql` |
| `complete_admission_esocial_event` | invalid admission eSocial completion | `supabase/migrations/20260912204000_p1_admission_esocial_claim.sql` |
| `complete_admission_esocial_event` | eSocial completion requires matching persisted transport receipt | `supabase/migrations/20260912204000_p1_admission_esocial_claim.sql` |
| `complete_admission_esocial_event` | invalid admission eSocial completion | `supabase/migrations/20260912204000_p1_admission_esocial_claim.sql` |
| `fail_admission_esocial_event` | not authorized to fail admission eSocial event | `supabase/migrations/20260912204000_p1_admission_esocial_claim.sql` |
| `admin_definir_pin_quiosque` | colaborador não encontrado | `supabase/migrations/20260924190000_p0_fix_search_path_pin_quiosque.sql` |
| `admin_definir_pin_quiosque` | sem permissão para definir PIN deste colaborador | `supabase/migrations/20260924190000_p0_fix_search_path_pin_quiosque.sql` |
| `admin_definir_pin_quiosque` | PIN deve ter de 4 a 6 dígitos numéricos | `supabase/migrations/20260924190000_p0_fix_search_path_pin_quiosque.sql` |
| `colaborador_lotacoes_valida_tenant` | colaborador_lotacoes: colaborador_id pertence a outra empresa (colaborador.empresa_id=%, linha.empresa_id=%) | `supabase/migrations/20260929120000_colaborador_lotacoes.sql` |
| `colaborador_lotacoes_valida_tenant` | colaborador_lotacoes: lotacao_id pertence a outra empresa (lotacao.empresa_id=%, linha.empresa_id=%) | `supabase/migrations/20260929120000_colaborador_lotacoes.sql` |
| `admin_list_profiles` | Apenas administradores podem listar usuários | `supabase/migrations/20261005140000_admin_list_profiles_rpc.sql` |
| `drenar_fila_limpeza_lgpd` | tabela nao suportada para anonimizacao: % | `supabase/migrations/20261013152000_onda4b_vinculo_documentos_lgpd_crypto.sql` |
| `prevent_audit_log_modification` | audit_log records are immutable — UPDATE and DELETE are prohibited | `supabase/migrations/20261014120000_fix_cron_jobs_onda3b.sql` |
| `encrypt_dados_bancarios` | Encryption key not configured or too weak (>=32 chars). Configure vault secret "dados_bancarios_key". | `supabase/migrations/20261014160000_onda4c_review_fixes_empresa_id.sql` |
| `decrypt_dados_bancarios` | Encryption key not configured. Configure vault secret "dados_bancarios_key". | `supabase/migrations/20261014160000_onda4c_review_fixes_empresa_id.sql` |
| `criar_feedback_seguro` | nao_autenticado | `supabase/migrations/20261015090000_ninebox_finalizacao_e_potencial.sql` |
| `criar_feedback_seguro` | perfil_nao_autorizado | `supabase/migrations/20261015090000_ninebox_finalizacao_e_potencial.sql` |
| `criar_feedback_seguro` | nao_autorizado | `supabase/migrations/20261015090000_ninebox_finalizacao_e_potencial.sql` |
| `criar_feedback_seguro` | avaliado_obrigatorio | `supabase/migrations/20261015090000_ninebox_finalizacao_e_potencial.sql` |
| `criar_feedback_seguro` | ciclo_obrigatorio | `supabase/migrations/20261015090000_ninebox_finalizacao_e_potencial.sql` |
| `criar_feedback_seguro` | categoria_invalida | `supabase/migrations/20261015090000_ninebox_finalizacao_e_potencial.sql` |
| `criar_feedback_seguro` | nota_desempenho_invalida | `supabase/migrations/20261015090000_ninebox_finalizacao_e_potencial.sql` |
| `criar_feedback_seguro` | potencial_invalido | `supabase/migrations/20261015090000_ninebox_finalizacao_e_potencial.sql` |
| `criar_feedback_seguro` | idempotencia_ausente | `supabase/migrations/20261015090000_ninebox_finalizacao_e_potencial.sql` |
| `criar_feedback_seguro` | avaliado_fora_da_empresa | `supabase/migrations/20261015090000_ninebox_finalizacao_e_potencial.sql` |
| `criar_feedback_seguro` | avaliador_fora_da_empresa | `supabase/migrations/20261015090000_ninebox_finalizacao_e_potencial.sql` |
| `criar_feedback_seguro` | ciclo_fora_da_empresa | `supabase/migrations/20261015090000_ninebox_finalizacao_e_potencial.sql` |
| `criar_feedback_seguro` | idempotencia_conflito | `supabase/migrations/20261015090000_ninebox_finalizacao_e_potencial.sql` |
| `decrypt_dados_bancarios_tenant` | Acesso negado. | `supabase/migrations/20261019000000_qa3_db_fixes.sql` |
| `decrypt_dados_bancarios_tenant` | Acesso negado. | `supabase/migrations/20261019000000_qa3_db_fixes.sql` |
| `ponto_espelhos_assinados_guard_update` | Trilha de auditoria é append-only. UPDATE/DELETE não são permitidos em %. | `supabase/migrations/20261023000000_qa_r3_fixes.sql` |
| `claim_training_image` | identificadores_obrigatorios | `supabase/migrations/20261023120000_training_images_infrastructure.sql` |
| `claim_training_image` | tipo_de_conteudo_invalido | `supabase/migrations/20261023120000_training_images_infrastructure.sql` |
| `claim_training_image` | content_hash_invalido | `supabase/migrations/20261023120000_training_images_infrastructure.sql` |
| `claim_training_image` | conteudo_nao_pertence_a_empresa | `supabase/migrations/20261023120000_training_images_infrastructure.sql` |
| `reconcile_training_image` | decisao_invalida | `supabase/migrations/20261023120000_training_images_infrastructure.sql` |
| `reconcile_training_image` | operador_obrigatorio | `supabase/migrations/20261023120000_training_images_infrastructure.sql` |
| `reconcile_training_image` | notas_obrigatorias | `supabase/migrations/20261023120000_training_images_infrastructure.sql` |
| `reconcile_training_image` | registro_inexistente | `supabase/migrations/20261023120000_training_images_infrastructure.sql` |
| `reconcile_training_image` | registro_nao_esta_em_estado_desconhecido | `supabase/migrations/20261023120000_training_images_infrastructure.sql` |
| `finish_training_image_request` | status_invalido | `supabase/migrations/20261023130000_training_image_autoqueue.sql` |
| `finish_training_image_request` | requisicao_inexistente | `supabase/migrations/20261023130000_training_image_autoqueue.sql` |
| `edge_rate_limit_check_dual` | chave_empresa_obrigatoria | `supabase/migrations/20261023140000_edge_rate_limit_dual.sql` |
| `edge_rate_limit_check_dual` | limite_empresa_invalido | `supabase/migrations/20261023140000_edge_rate_limit_dual.sql` |
| `edge_rate_limit_check_dual` | janela_invalida | `supabase/migrations/20261023140000_edge_rate_limit_dual.sql` |
| `edge_rate_limit_check_dual` | limite_usuario_invalido | `supabase/migrations/20261023140000_edge_rate_limit_dual.sql` |
| `editar_feedback_seguro` | nao_autenticado | `supabase/migrations/20261027090000_ninebox_reconciliacao_incremental.sql` |
| `editar_feedback_seguro` | idempotencia_ausente | `supabase/migrations/20261027090000_ninebox_reconciliacao_incremental.sql` |
| `editar_feedback_seguro` | perfil_nao_autorizado | `supabase/migrations/20261027090000_ninebox_reconciliacao_incremental.sql` |
| `editar_feedback_seguro` | registro_inexistente | `supabase/migrations/20261027090000_ninebox_reconciliacao_incremental.sql` |
| `editar_feedback_seguro` | nao_autorizado | `supabase/migrations/20261027090000_ninebox_reconciliacao_incremental.sql` |
| `editar_feedback_seguro` | tipo_invalido | `supabase/migrations/20261027090000_ninebox_reconciliacao_incremental.sql` |
| `editar_feedback_seguro` | nota_invalida | `supabase/migrations/20261027090000_ninebox_reconciliacao_incremental.sql` |
| `editar_feedback_seguro` | potencial_invalido | `supabase/migrations/20261027090000_ninebox_reconciliacao_incremental.sql` |
| `editar_feedback_seguro` | avaliado_invalido | `supabase/migrations/20261027090000_ninebox_reconciliacao_incremental.sql` |
| `editar_feedback_seguro` | avaliador_invalido | `supabase/migrations/20261027090000_ninebox_reconciliacao_incremental.sql` |
| `editar_feedback_seguro` | ciclo_invalido | `supabase/migrations/20261027090000_ninebox_reconciliacao_incremental.sql` |
| `editar_feedback_seguro` | avaliado_fora_da_responsabilidade | `supabase/migrations/20261027090000_ninebox_reconciliacao_incremental.sql` |
| `editar_feedback_seguro` | idempotencia_conflito | `supabase/migrations/20261027090000_ninebox_reconciliacao_incremental.sql` |
| `editar_feedback_seguro` | feedback_cancelado_nao_editavel | `supabase/migrations/20261027090000_ninebox_reconciliacao_incremental.sql` |
| `editar_feedback_seguro` | status_desconhecido | `supabase/migrations/20261027090000_ninebox_reconciliacao_incremental.sql` |
| `bloquear_exclusao_ciclo_com_dependencias` | ciclo_com_dependencias | `supabase/migrations/20261027090000_ninebox_reconciliacao_incremental.sql` |
| `ponto_espelhos_assinados_guard_delete` | Espelhos de ponto assinados são append-only (Portaria MTP 671/21). DELETE não é permitido. | `supabase/migrations/20261027120000_qa_r5_fixes.sql` |
| `listar_historico_feedback` | nao_autenticado | `supabase/migrations/20261028090000_ninebox_justificativa_historico.sql` |
| `listar_historico_feedback` | registro_inexistente | `supabase/migrations/20261028090000_ninebox_justificativa_historico.sql` |
| `listar_historico_feedback` | nao_autorizado | `supabase/migrations/20261028090000_ninebox_justificativa_historico.sql` |
| `listar_historico_feedback` | perfil_nao_autorizado | `supabase/migrations/20261028090000_ninebox_justificativa_historico.sql` |
| `set_own_default_empresa` | Autenticação obrigatória | `supabase/migrations/20261113000000_remediate_rv04_missing_rpcs.sql` |
| `set_own_default_empresa` | Empresa não vinculada ao usuário autenticado | `supabase/migrations/20261113000000_remediate_rv04_missing_rpcs.sql` |
| `admin_associar_usuario_empresa` | Apenas administradores podem associar usuários a empresas | `supabase/migrations/20261113000000_remediate_rv04_missing_rpcs.sql` |
| `enviar_avaliacao_ao_gestor` | nao_autenticado | `supabase/migrations/20261115140000_ninebox_enviar_ao_gestor_do_canonico.sql` |
| `enviar_avaliacao_ao_gestor` | idempotencia_ausente | `supabase/migrations/20261115140000_ninebox_enviar_ao_gestor_do_canonico.sql` |
| `enviar_avaliacao_ao_gestor` | perfil_nao_autorizado | `supabase/migrations/20261115140000_ninebox_enviar_ao_gestor_do_canonico.sql` |
| `enviar_avaliacao_ao_gestor` | colaborador_inexistente | `supabase/migrations/20261115140000_ninebox_enviar_ao_gestor_do_canonico.sql` |
| `enviar_avaliacao_ao_gestor` | nao_autorizado | `supabase/migrations/20261115140000_ninebox_enviar_ao_gestor_do_canonico.sql` |
| `enviar_avaliacao_ao_gestor` | gestor_nao_atribuido | `supabase/migrations/20261115140000_ninebox_enviar_ao_gestor_do_canonico.sql` |
| `enviar_avaliacao_ao_gestor` | gestor_sem_conta_ou_papel | `supabase/migrations/20261115140000_ninebox_enviar_ao_gestor_do_canonico.sql` |
| `enviar_avaliacao_ao_gestor` | avaliacao_do_gestor_ausente_ou_pendente | `supabase/migrations/20261115140000_ninebox_enviar_ao_gestor_do_canonico.sql` |
| `enviar_avaliacao_ao_gestor` | aprovacao_ja_registrada | `supabase/migrations/20261115140000_ninebox_enviar_ao_gestor_do_canonico.sql` |
| `situacao_aprovacao` | nao_autorizado | `supabase/migrations/20261115150000_ninebox_canoniza_funcoes_do_canonico.sql` |
| `replace_monthly_provisions` | invalid monthly provision replacement arguments | `supabase/migrations/20261116120000_provisoes_registra_aliquota_aplicada.sql` |
| `replace_monthly_provisions` | invalid monthly provision row | `supabase/migrations/20261116120000_provisoes_registra_aliquota_aplicada.sql` |
| `replace_monthly_provisions` | invalid monthly provision tax contract | `supabase/migrations/20261116120000_provisoes_registra_aliquota_aplicada.sql` |
| `replace_monthly_provisions` | monthly provision batch carries % distinct tax rates | `supabase/migrations/20261116120000_provisoes_registra_aliquota_aplicada.sql` |
| `replace_monthly_provisions` | monthly provision collaborator is outside the company | `supabase/migrations/20261116120000_provisoes_registra_aliquota_aplicada.sql` |
| `replace_monthly_provisions` | monthly provision tax rate changed under lock: stored % bps, received % bps | `supabase/migrations/20261116120000_provisoes_registra_aliquota_aplicada.sql` |
| `replace_monthly_provisions` | monthly provision replacement row count mismatch | `supabase/migrations/20261116120000_provisoes_registra_aliquota_aplicada.sql` |
| `fn_consignado_valida_margem` | Salário base do colaborador não permite calcular a margem consignável | `supabase/migrations/20261119110000_consignado_teto_30_pct_lei_10820.sql` |
| `fn_consignado_valida_margem` | Parcela excede a margem de empréstimo consignável de 30%% do salário: já comprometido R$ %, limite R$ % | `supabase/migrations/20261119110000_consignado_teto_30_pct_lei_10820.sql` |
| `ferias_bloquear_aprovacao_rh_sem_rh` | Somente RH ou admin pode registrar a aprovacao do RH nas ferias | `supabase/migrations/20261119140000_ferias_gestor_nao_forja_aprovacao_rh.sql` |
| `ferias_bloquear_aprovacao_rh_sem_rh` | Assinatura do aviso de ferias so pode ser gravada pelo fluxo de assinatura | `supabase/migrations/20261119140000_ferias_gestor_nao_forja_aprovacao_rh.sql` |
| `gerar_token_coletor_ponto` | Apenas administradores da empresa podem gerenciar coletores do relógio de ponto | `supabase/migrations/20261121220000_ponto_rep_coletores_admin.sql` |
| `gerar_token_coletor_ponto` | Unidade obrigatória (até 60 caracteres) | `supabase/migrations/20261121220000_ponto_rep_coletores_admin.sql` |
| `gerar_token_coletor_ponto` | Nome obrigatório (até 60 caracteres) | `supabase/migrations/20261121220000_ponto_rep_coletores_admin.sql` |
| `revogar_coletor_ponto` | Apenas administradores da empresa podem gerenciar coletores do relógio de ponto | `supabase/migrations/20261121220000_ponto_rep_coletores_admin.sql` |
| `desvincular_funcionario_relogio` | Sessao obrigatoria | `supabase/migrations/20261121221000_ponto_rep_vinculos.sql` |
| `desvincular_funcionario_relogio` | Sem permissao para desvincular este funcionario do relogio | `supabase/migrations/20261121221000_ponto_rep_vinculos.sql` |
| `definir_tipo_dia_justificativa_relogio` | Sessao obrigatoria | `supabase/migrations/20261121221000_ponto_rep_vinculos.sql` |
| `definir_tipo_dia_justificativa_relogio` | Sem permissao para alterar esta justificativa do relogio | `supabase/migrations/20261121221000_ponto_rep_vinculos.sql` |
| `proteger_batida_relogio` | Batida de origem relógio só pode ser gravada pela integração do relógio. | `supabase/migrations/20261121222000_batidas_relogio_protecao.sql` |
| `proteger_batida_relogio` | Batida do relógio não pode ser %: corrija no Ponto AtecSoft. | `supabase/migrations/20261121222000_batidas_relogio_protecao.sql` |
| `proteger_batida_relogio` | A origem relógio só pode ser atribuída pela integração do relógio. | `supabase/migrations/20261121222000_batidas_relogio_protecao.sql` |
| `bloquear_autoatendimento_quem_usa_relogio` | Este colaborador registra o ponto no relógio da unidade. | `supabase/migrations/20261121222000_batidas_relogio_protecao.sql` |
| `ponto_espelhos_papel_validar` | colaborador % não pertence à empresa % | `supabase/migrations/20261121224000_ponto_espelhos_papel.sql` |
| `recibos_ferias_validar` | colaborador % não pertence à empresa % | `supabase/migrations/20261122090000_recibos_ferias_criar_tabela_ausente.sql` |
| `ponto_rep_reprocessar_periodo` | periodo invalido: % a % | `supabase/migrations/20261123090000_ponto_rep_converter_batidas.sql` |
| `reprocessar_ponto_relogio` | Sessao obrigatoria | `supabase/migrations/20261123090000_ponto_rep_converter_batidas.sql` |
| `reprocessar_ponto_relogio` | Sem permissao para reprocessar o ponto desta empresa | `supabase/migrations/20261123090000_ponto_rep_converter_batidas.sql` |
| `agendar_dreno_fila_notificacoes` | pg_net sem http_post(text,jsonb,jsonb,jsonb,integer): sem pg_net nao ha como o cron chamar a funcao. | `supabase/migrations/20261123180000_dreno_fila_notificacoes_cron.sql` |
| `prevent_empty_empresa_id` | empresa_id cannot be an empty string | `supabase/migrations/20261125200000_fix_prevent_empty_empresa_id_uuid_cast.sql` |
| `admissao_salvar_dados` | token invalido ou expirado | `supabase/migrations/20261203280000_admissao_tokens_hash_uso_unico.sql` |
| `admissao_marcar_documentos` | token invalido ou expirado | `supabase/migrations/20261203280000_admissao_tokens_hash_uso_unico.sql` |
| `admissao_assinar_contrato` | token invalido ou expirado | `supabase/migrations/20261203280000_admissao_tokens_hash_uso_unico.sql` |
| `admissao_assinar_contrato` | contrato ja assinado com este token | `supabase/migrations/20261203280000_admissao_tokens_hash_uso_unico.sql` |
| `admissao_assinar_contrato` | assinatura ausente ou invalida | `supabase/migrations/20261203280000_admissao_tokens_hash_uso_unico.sql` |
| `admissao_registrar_documento` | token invalido ou expirado | `supabase/migrations/20261203280000_admissao_tokens_hash_uso_unico.sql` |
| `admissao_registrar_documento` | admissao sem empresa vinculada | `supabase/migrations/20261203280000_admissao_tokens_hash_uso_unico.sql` |
| `admissao_registrar_documento` | path de documento fora do escopo da admissao | `supabase/migrations/20261203280000_admissao_tokens_hash_uso_unico.sql` |
| `whatsapp_config_protege_segredo` | api_key de whatsapp_config so e gravavel por salvar_whatsapp_config() | `supabase/migrations/20261203290000_whatsapp_config_api_key_cifrada.sql` |
| `whatsapp_config_protege_segredo` | api_key de whatsapp_config so e gravavel por salvar_whatsapp_config() | `supabase/migrations/20261203290000_whatsapp_config_api_key_cifrada.sql` |
| `admin_remove_user_role` | Apenas administradores podem gerenciar papéis de usuário | `supabase/migrations/20261204090000_admin_remove_user_role.sql` |
| `admin_remove_user_role` | Um administrador não pode remover o próprio perfil de administrador | `supabase/migrations/20261204090000_admin_remove_user_role.sql` |
| `admin_remove_user_role` | O sistema precisa de pelo menos um administrador; conceda o perfil a outra pessoa antes de remover | `supabase/migrations/20261204090000_admin_remove_user_role.sql` |
| `admin_remove_user_role` | O usuário não possui o perfil % | `supabase/migrations/20261204090000_admin_remove_user_role.sql` |
| `admin_list_pii_access` | AUTH_REQUIRED | `supabase/migrations/20261206050000_admin_list_pii_access.sql` |
| `admin_list_pii_access` | TENANT_REQUIRED | `supabase/migrations/20261206050000_admin_list_pii_access.sql` |
| `admin_list_pii_access` | TENANT_FORBIDDEN | `supabase/migrations/20261206050000_admin_list_pii_access.sql` |
| `admin_list_pii_access` | INVALID_ACTION | `supabase/migrations/20261206050000_admin_list_pii_access.sql` |
| `admin_list_pii_access` | INVALID_TABLE | `supabase/migrations/20261206050000_admin_list_pii_access.sql` |
| `fn_folha_itens_bloquear_pos_pagamento` | Item de folha ja pago nao pode ser excluido (folha_id=%, item_id=%) | `supabase/migrations/20261209080000_folha_itens_bloquear_escrita_paga.sql` |
| `fn_folha_itens_bloquear_pos_pagamento` | Item de folha ja pago e imutavel; reabra o pagamento antes de alterar valores (item_id=%) | `supabase/migrations/20261209080000_folha_itens_bloquear_escrita_paga.sql` |
| `fn_folha_itens_bloquear_pos_pagamento` | Folha % e imutavel: nao se altera item de folha fechada ou paga. Reabra a folha antes (folha_id=%). | `supabase/migrations/20261209080000_folha_itens_bloquear_escrita_paga.sql` |
| `dp_mcp_config_recusa_segredo_claro` | dp_mcp_config.% recusada: valor de % chars parece segredo em texto claro. | `supabase/migrations/20261209230000_dp_mcp_config_segredo_no_vault.sql` |
| `dp_mcp_config_recusa_segredo_claro` | dp_mcp_config.% recusada: o valor embute uma sequencia alfanumerica de 32+ | `supabase/migrations/20261209230000_dp_mcp_config_segredo_no_vault.sql` |
| `dp_telemetria_listar` | telemetria: somente admin | `supabase/migrations/20261210040000_telemetria_rpc_admin.sql` |
| `dp_telemetria_listar` | telemetria: intervalo invalido | `supabase/migrations/20261210040000_telemetria_rpc_admin.sql` |
| `ferias_exigir_vinculo_ativo` | Colaborador desligado nao pode ter ferias criadas, aprovadas, agendadas ou calculadas | `supabase/migrations/20261211080000_ferias_exigir_vinculo_ativo.sql` |
| `rpc_colaboradores_rh` | SEM_SESSAO | `supabase/migrations/20261211160000_fix_rpc_colaboradores_rh_volatile.sql` |
| `rpc_colaboradores_rh` | SEM_ACESSO_AO_RH | `supabase/migrations/20261211160000_fix_rpc_colaboradores_rh_volatile.sql` |
| `edge_rate_limit_check` | p_key must contain between 1 and 512 characters | `supabase/migrations/20261211190000_replay_atomic_rate_limit_rpc.sql` |
| `edge_rate_limit_check` | p_limit must be between 1 and 10000 | `supabase/migrations/20261211190000_replay_atomic_rate_limit_rpc.sql` |
| `edge_rate_limit_check` | p_window_sec must be between 1 and 86400 seconds | `supabase/migrations/20261211190000_replay_atomic_rate_limit_rpc.sql` |
| `admissao_anexar_documento_rh` | sessao obrigatoria | `supabase/migrations/20261211190500_replay_admissao_documento_upload_rh.sql` |
| `admissao_anexar_documento_rh` | tipo de documento invalido | `supabase/migrations/20261211190500_replay_admissao_documento_upload_rh.sql` |
| `admissao_anexar_documento_rh` | admissao inexistente | `supabase/migrations/20261211190500_replay_admissao_documento_upload_rh.sql` |
| `admissao_anexar_documento_rh` | sem acesso a admissao | `supabase/migrations/20261211190500_replay_admissao_documento_upload_rh.sql` |
| `admissao_anexar_documento_rh` | path de documento fora do escopo da admissao | `supabase/migrations/20261211190500_replay_admissao_documento_upload_rh.sql` |
| `trct_grrf_validar` | colaborador % não pertence à empresa % | `supabase/migrations/20261211210000_trct_grrf_criar_tabelas.sql` |
| `trct_grrf_validar` | desligamento % não corresponde ao colaborador/empresa informados | `supabase/migrations/20261211210000_trct_grrf_criar_tabelas.sql` |
| `trg_folhas_pagamento_status_transition` | Folha paga com item ja pago nao pode voltar para aberta (estorne o pagamento antes) | `supabase/migrations/20261212040000_folhas_pagamento_transicao_status.sql` |
| `salvar_whatsapp_config` | empresa obrigatoria | `supabase/migrations/20261215131000_canal_mensagem_rpc.sql` |
| `salvar_whatsapp_config` | sem permissao para gerir a configuracao de WhatsApp desta empresa | `supabase/migrations/20261215131000_canal_mensagem_rpc.sql` |
| `salvar_whatsapp_config` | canal de mensagem invalido: % | `supabase/migrations/20261215131000_canal_mensagem_rpc.sql` |
| `salvar_comissao_percentual` | empresa obrigatoria | `supabase/migrations/20261215140000_comissao_percentual_parametro.sql` |
| `salvar_comissao_percentual` | papel invalido: % | `supabase/migrations/20261215140000_comissao_percentual_parametro.sql` |
| `salvar_comissao_percentual` | percentual deve estar entre 0 e 100 | `supabase/migrations/20261215140000_comissao_percentual_parametro.sql` |
| `salvar_comissao_percentual` | somente a Diretora Financeira ajusta o percentual de comissao | `supabase/migrations/20261215140000_comissao_percentual_parametro.sql` |
| `autorizar_comissao_percentual` | empresa e email obrigatorios | `supabase/migrations/20261215140000_comissao_percentual_parametro.sql` |
| `autorizar_comissao_percentual` | somente admin concede a permissao de ajuste de comissao | `supabase/migrations/20261215140000_comissao_percentual_parametro.sql` |
| `autorizar_comissao_percentual` | usuario nao encontrado: % | `supabase/migrations/20261215140000_comissao_percentual_parametro.sql` |
| `refresh_passivo_trabalhista` | refresh_passivo_trabalhista: apenas administradores | `supabase/migrations/20261215160000_refresh_passivo_revoke_api.sql` |
| `admin_list_pii_alerts` | AUTH_REQUIRED | `supabase/migrations/20261217040000_admin_list_pii_alerts.sql` |
| `admin_list_pii_alerts` | TENANT_REQUIRED | `supabase/migrations/20261217040000_admin_list_pii_alerts.sql` |
| `admin_list_pii_alerts` | TENANT_FORBIDDEN | `supabase/migrations/20261217040000_admin_list_pii_alerts.sql` |
| `qa145_criar_consignado_com_margem` | QA-145: percentual de margem invalido (%) | `supabase/migrations/20261219140100_consignado_margem_rpc.sql` |
| `qa145_criar_consignado_com_margem` | QA-145: valor de parcela invalido (%) | `supabase/migrations/20261219140100_consignado_margem_rpc.sql` |
| `qa198_folha_cabecalho` | qa198: argumentos invalidos para o cabecalho da folha | `supabase/migrations/20261219150000_rpc_substituir_folha_transacional.sql` |
| `qa198_folha_cabecalho` | qa198_version_conflict | `supabase/migrations/20261219150000_rpc_substituir_folha_transacional.sql` |
| `qa198_folha_cabecalho` | qa198_version_conflict | `supabase/migrations/20261219150000_rpc_substituir_folha_transacional.sql` |
| `qa198_folha_itens` | qa198: lote de itens invalido | `supabase/migrations/20261219150000_rpc_substituir_folha_transacional.sql` |
| `qa198_folha_consolidar` | qa198: argumentos invalidos na consolidacao | `supabase/migrations/20261219150000_rpc_substituir_folha_transacional.sql` |
| `qa198_folha_consolidar` | qa198: folha % nao encontrada na consolidacao | `supabase/migrations/20261219150000_rpc_substituir_folha_transacional.sql` |
| `comissao_regras_protege` | regras de comissao nao se apagam: encerre ou arquive | `supabase/migrations/20261225110000_comissao_regras_cargo_pessoa.sql` |
| `comissao_regras_protege` | regra de comissao e imutavel: crie uma nova | `supabase/migrations/20261225110000_comissao_regras_cargo_pessoa.sql` |
| `comissao_regras_protege` | regra arquivada nao muda | `supabase/migrations/20261225110000_comissao_regras_cargo_pessoa.sql` |
| `comissao_regras_protege` | vigencia encerrada nao muda | `supabase/migrations/20261225110000_comissao_regras_cargo_pessoa.sql` |
| `comissao_percentual_efetivo` | sem permissao para ler esta comissao | `supabase/migrations/20261225110000_comissao_regras_cargo_pessoa.sql` |
| `comissao_por_colaborador` | sem permissao para ler a comissao | `supabase/migrations/20261225110000_comissao_regras_cargo_pessoa.sql` |
| `comissao_regras_listar` | sem permissao para ler a comissao | `supabase/migrations/20261225110000_comissao_regras_cargo_pessoa.sql` |
| `registros_excluidos_imutavel` | A trilha de exclusões não pode ser alterada nem apagada | `supabase/migrations/20261226230000_exclusao_logica_com_trilha.sql` |
| `barrar_exclusao_em_massa` | Exclusão em massa não é permitida: exclua um registro por vez | `supabase/migrations/20261226230000_exclusao_logica_com_trilha.sql` |
| `barrar_truncate` | TRUNCATE não é permitido em %: nada é apagado sem trilha | `supabase/migrations/20261226230000_exclusao_logica_com_trilha.sql` |
| `barrar_exclusao_cadastro_principal` | Este cadastro não pode ser excluído: use o desligamento ou o encerramento | `supabase/migrations/20261226230000_exclusao_logica_com_trilha.sql` |
| `listar_registros_excluidos` | Sem permissão para ver registros excluídos desta empresa | `supabase/migrations/20261226230000_exclusao_logica_com_trilha.sql` |
| `restaurar_registro_excluido` | Registro não encontrado ou sem permissão para restaurar | `supabase/migrations/20261226230000_exclusao_logica_com_trilha.sql` |
| `restaurar_registro_excluido` | Credencial excluída não volta: cadastre uma nova | `supabase/migrations/20261226230000_exclusao_logica_com_trilha.sql` |
| `restaurar_registro_excluido` | Este registro já foi restaurado | `supabase/migrations/20261226230000_exclusao_logica_com_trilha.sql` |
| `restaurar_registro_excluido` | % | `supabase/migrations/20261226230000_exclusao_logica_com_trilha.sql` |
| `fn_legado_people_hub_protege` | o arquivo do banco antigo nao se apaga | `supabase/migrations/20261227090000_base_carga_unica_pessoas.sql` |
| `fn_legado_people_hub_protege` | a linha original do banco antigo nao muda | `supabase/migrations/20261227090000_base_carga_unica_pessoas.sql` |
| `fn_colaboradores_conferencia_protege` | conferencia registrada nao muda nem se apaga: abra outra | `supabase/migrations/20261227090000_base_carga_unica_pessoas.sql` |
| `colaborador_conferencia_resolver` | so o RH confere cadastro | `supabase/migrations/20261227090000_base_carga_unica_pessoas.sql` |
| `colaborador_conferencia_resolver` | esta conferencia ja foi resolvida | `supabase/migrations/20261227090000_base_carga_unica_pessoas.sql` |
| `colaborador_conferencia_resolver` | informe o valor escolhido | `supabase/migrations/20261227090000_base_carga_unica_pessoas.sql` |
| `colaborador_conferencia_resolver` | esta origem nao tem valor: escolha outra | `supabase/migrations/20261227090000_base_carga_unica_pessoas.sql` |
| `colaborador_conferencia_resolver` | origem desconhecida nesta conferencia | `supabase/migrations/20261227090000_base_carga_unica_pessoas.sql` |
| `colaborador_conferencia_resolver` | resolva antes a situacao desta pessoa | `supabase/migrations/20261227090000_base_carga_unica_pessoas.sql` |
| `colaborador_conferencia_resolver` | pessoa desligada: use a recontratacao | `supabase/migrations/20261227090000_base_carga_unica_pessoas.sql` |
| `colaborador_conferencia_resolver` | sem data de desligamento: desligue pela tela de desligamentos | `supabase/migrations/20261227090000_base_carga_unica_pessoas.sql` |
| `colaborador_conferencia_resolver` | valor invalido para este campo | `supabase/migrations/20261227090000_base_carga_unica_pessoas.sql` |
| `colaborador_conferencia_resolver` | gestor invalido | `supabase/migrations/20261227090000_base_carga_unica_pessoas.sql` |
| `colaborador_conferencia_resolver` | valor invalido para este campo | `supabase/migrations/20261227090000_base_carga_unica_pessoas.sql` |
| `fn_importar_pessoas_carga_unica` | empresa inexistente | `supabase/migrations/20261227090000_base_carga_unica_pessoas.sql` |
| `fn_importar_pessoas_carga_unica` | p_pessoas deve ser uma lista | `supabase/migrations/20261227090000_base_carga_unica_pessoas.sql` |
| `ponto_rep_converter_dia` | ponto_rep_dias % nao existe | `supabase/migrations/20261227093000_relogio_pessoa_em_duas_sedes.sql` |
| `ponto_rep_processar_dias` | empresa obrigatoria | `supabase/migrations/20261227093000_relogio_pessoa_em_duas_sedes.sql` |
| `vincular_funcionario_relogio` | Sessao obrigatoria | `supabase/migrations/20261227093000_relogio_pessoa_em_duas_sedes.sql` |
| `vincular_funcionario_relogio` | Funcionario e colaborador sao obrigatorios | `supabase/migrations/20261227093000_relogio_pessoa_em_duas_sedes.sql` |
| `vincular_funcionario_relogio` | Sem permissao para vincular este funcionario do relogio | `supabase/migrations/20261227093000_relogio_pessoa_em_duas_sedes.sql` |
| `vincular_funcionario_relogio` | Colaborador nao pertence a empresa deste relogio | `supabase/migrations/20261227093000_relogio_pessoa_em_duas_sedes.sql` |
| `vincular_funcionario_relogio` | Colaborador ja vinculado a outro funcionario deste relogio | `supabase/migrations/20261227093000_relogio_pessoa_em_duas_sedes.sql` |
| `run_lgpd_purge` | Expurgo desligado: os registros do sistema são guardados para sempre. | `supabase/migrations/20261227130000_guardar_tudo_expurgos_recusam.sql` |
| `purge_old_records` | Expurgo desligado: os registros do sistema são guardados para sempre. | `supabase/migrations/20261227130000_guardar_tudo_expurgos_recusam.sql` |
| `dp_telemetria_purgar` | Expurgo desligado: os registros do sistema são guardados para sempre. | `supabase/migrations/20261227130000_guardar_tudo_expurgos_recusam.sql` |
| `dp_telemetria_purgar` | telemetria: somente admin | `supabase/migrations/20261227130000_guardar_tudo_expurgos_recusam.sql` |
| `dp_telemetria_purgar` | telemetria: o corte da purga precisa ser anterior a 24h | `supabase/migrations/20261227130000_guardar_tudo_expurgos_recusam.sql` |
| `qa154_encerrar_empresa` | QA-154: apenas administradores podem encerrar empresas | `supabase/migrations/20261227130000_guardar_tudo_expurgos_recusam.sql` |
| `qa154_encerrar_empresa` | QA-154: empresa % nao encontrada | `supabase/migrations/20261227130000_guardar_tudo_expurgos_recusam.sql` |
| `qa154_encerrar_empresa` | QA-154: empresa % ja encerrada em % | `supabase/migrations/20261227130000_guardar_tudo_expurgos_recusam.sql` |
| `qa154_encerrar_empresa` | QA-154: % e a unica empresa ativa — encerrar deixaria o sistema sem empresa utilizavel | `supabase/migrations/20261227130000_guardar_tudo_expurgos_recusam.sql` |
| `fn_user_empresas_arquivo_protege` | o arquivo de vinculos nao se altera nem se apaga | `supabase/migrations/20261227135000_vinculos_voltam_e_arquivo_nao_se_apaga.sql` |
| `qa154_reativar_empresa` | QA-154: apenas administradores podem reativar empresas | `supabase/migrations/20261227135000_vinculos_voltam_e_arquivo_nao_se_apaga.sql` |
| `qa154_reativar_empresa` | QA-154: empresa % nao encontrada | `supabase/migrations/20261227135000_vinculos_voltam_e_arquivo_nao_se_apaga.sql` |
| `qa154_reativar_empresa` | QA-154: empresa % nao esta encerrada | `supabase/migrations/20261227135000_vinculos_voltam_e_arquivo_nao_se_apaga.sql` |
| `fn_departamento_mesma_empresa` | responsavel ou gestor nao e desta empresa | `supabase/migrations/20261227135000_vinculos_voltam_e_arquivo_nao_se_apaga.sql` |
| `fn_departamento_mesma_empresa` | departamento pai nao e desta empresa | `supabase/migrations/20261227135000_vinculos_voltam_e_arquivo_nao_se_apaga.sql` |
| `fn_colaborador_cargos_historico_protege` | historico de cargo nao muda nem se apaga | `supabase/migrations/20261227140000_comissao_cargo_na_data.sql` |
| `salvar_comissao_regra` | sem permissao para ajustar comissao | `supabase/migrations/20261227140000_comissao_cargo_na_data.sql` |
| `salvar_comissao_regra` | percentual deve estar entre 0 e 100 | `supabase/migrations/20261227140000_comissao_cargo_na_data.sql` |
| `salvar_comissao_regra` | alvo e inicio da vigencia sao obrigatorios | `supabase/migrations/20261227140000_comissao_cargo_na_data.sql` |
| `salvar_comissao_regra` | a regra nao pode comecar antes do primeiro dia deste mes | `supabase/migrations/20261227140000_comissao_cargo_na_data.sql` |
| `salvar_comissao_regra` | cargo ou colaborador nao encontrado nesta empresa | `supabase/migrations/20261227140000_comissao_cargo_na_data.sql` |
| `salvar_comissao_regra` | ja existe regra para este periodo: escolha um inicio posterior ou cancele a regra | `supabase/migrations/20261227140000_comissao_cargo_na_data.sql` |
| `encerrar_comissao_regra` | sem permissao para ajustar comissao | `supabase/migrations/20261227140000_comissao_cargo_na_data.sql` |
| `encerrar_comissao_regra` | regra ja encerrada ou cancelada | `supabase/migrations/20261227140000_comissao_cargo_na_data.sql` |
| `encerrar_comissao_regra` | o fim nao pode ser anterior ao inicio da regra | `supabase/migrations/20261227140000_comissao_cargo_na_data.sql` |
| `encerrar_comissao_regra` | o fim nao pode ser anterior ao ultimo dia do mes passado | `supabase/migrations/20261227140000_comissao_cargo_na_data.sql` |
| `arquivar_comissao_regra` | sem permissao para ajustar comissao | `supabase/migrations/20261227140000_comissao_cargo_na_data.sql` |
| `arquivar_comissao_regra` | regra ja cancelada | `supabase/migrations/20261227140000_comissao_cargo_na_data.sql` |
| `arquivar_comissao_regra` | regra que ja valeu nao pode ser cancelada: encerre | `supabase/migrations/20261227140000_comissao_cargo_na_data.sql` |
| `arquivar_comissao_regra` | cancele antes a regra mais nova | `supabase/migrations/20261227140000_comissao_cargo_na_data.sql` |
| `comissao_percentual_vigente` | empresa fora do escopo do solicitante | `supabase/migrations/20261227140000_comissao_cargo_na_data.sql` |
| `fn_colaborador_liga_cargo` | cargo nao e desta empresa | `supabase/migrations/20261227150000_avisos_exame_backup_ip_e_cargos.sql` |
| `bloquear_aprovacao_ponto_sem_rh` | Somente RH/admin pode aprovar registro de ponto | `supabase/migrations/20261227160000_gravacoes_que_falhavam.sql` |
| `bloquear_aprovacao_ponto_sem_rh` | registro aprovado: só RH/gestor altera | `supabase/migrations/20261227160000_gravacoes_que_falhavam.sql` |
| `bloquear_aprovacao_ponto_sem_rh` | Somente RH/admin pode aprovar registro de ponto | `supabase/migrations/20261227160000_gravacoes_que_falhavam.sql` |
| `fn_batida_desconsiderar` | Esta batida já foi corrigida. | `supabase/migrations/20261227160000_gravacoes_que_falhavam.sql` |
| `fn_ajuste_ponto_decisao` | O pedido de ajuste nao muda de pessoa nem de empresa | `supabase/migrations/20261227160000_gravacoes_que_falhavam.sql` |
| `fn_ajuste_ponto_decisao` | So a pessoa muda o proprio pedido, e enquanto ele esta pendente | `supabase/migrations/20261227160000_gravacoes_que_falhavam.sql` |
| `fn_despesa_decisao_protegida` | A despesa não troca de pessoa nem de empresa. Cancele esta e lance outra. | `supabase/migrations/20261227182000_decisao_exige_login_ligado.sql` |
| `fn_despesa_decisao_protegida` | Despesa paga ou já na folha não volta atrás. Para corrigir, lance outra. | `supabase/migrations/20261227182000_decisao_exige_login_ligado.sql` |
| `fn_despesa_decisao_protegida` | Quem lançou a despesa não aprova. Decide outra pessoa do RH ou o administrador. | `supabase/migrations/20261227182000_decisao_exige_login_ligado.sql` |
| `fn_despesa_decisao_protegida` | A despesa começa pendente e sem aprovação. | `supabase/migrations/20261227182000_decisao_exige_login_ligado.sql` |
| `fn_despesa_decisao_protegida` | A despesa só é aprovada ou rejeitada pelos botões Aprovar e Rejeitar. | `supabase/migrations/20261227182000_decisao_exige_login_ligado.sql` |
| `fn_despesa_decisao_protegida` | O valor e a data de uma despesa cancelada, paga ou já na folha não mudam. | `supabase/migrations/20261227182000_decisao_exige_login_ligado.sql` |
| `fn_despesa_decisao_protegida` | Só o RH integra despesa à folha, e só depois de aprovada. | `supabase/migrations/20261227182000_decisao_exige_login_ligado.sql` |
| `fn_despesa_decisao_protegida` | Só despesa aprovada pode ser marcada como paga. | `supabase/migrations/20261227182000_decisao_exige_login_ligado.sql` |
| `fn_hora_extra_decisao_protegida` | A hora extra não troca de pessoa nem de empresa. Exclua esta e faça outra. | `supabase/migrations/20261227182000_decisao_exige_login_ligado.sql` |
| `fn_hora_extra_decisao_protegida` | Quem lançou a hora extra não aprova. Decide outra pessoa do RH ou o administrador. | `supabase/migrations/20261227182000_decisao_exige_login_ligado.sql` |
| … +460 linhas — lista completa em `context.json` | | |

## E. Estados, máquinas de estado e transições

### E.1 Colunas de status no banco

| Tabela | Coluna | Valores permitidos (enum/CHECK) | Default |
|---|---|---|---|
| `audit_log` | `status_anterior` | **livre (sem enum/CHECK)** |  |
| `audit_log` | `status_posterior` | **livre (sem enum/CHECK)** |  |
| `auth.mfa_factors` | `status` | `unverified`, `verified` |  |
| `auth.oauth_authorizations` | `state` | **livre (sem enum/CHECK)** |  |
| `auth.oauth_authorizations` | `status` | `pending`, `approved`, `denied`, `expired` | `pending` |
| `auth.users` | `email_change_confirm_status` | **livre (sem enum/CHECK)** | `0` |
| `despesas` | `status` | `aprovado`, `cancelado`, `integrado_folha`, `pago`, `pendente`, `rascunho`, `rejeitado` | `pendente` |
| `medidas_disciplinares` | `status` | **livre (sem enum/CHECK)** | `pendente` |
| `medidas_disciplinares` | `status_workflow` | `aguardando_gestor`, `aguardando_juridico`, `aguardando_rh`, `aplicada`, `arquivada`, `contestada`, `rascunho`, `rejeitada` | `aplicada` |
| `desligamentos` | `status` | `aguardando_aprovacao`, `aprovado`, `calculado`, `em_andamento`, `em_homologacao`, `homologado`, `pendente`, `rascunho`, `rejeitado` | `em_andamento` |
| `desligamentos` | `etapa` | `calculo_rescisao`, `comunicacao`, `devolucao_equipamentos`, `documentacao`, `esocial`, `homologacao`, `iniciado`, `pagamento`, `revogacao_acessos` | `iniciado` |
| `ferias` | `status` | `aprovada`, `cancelada`, `concluida`, `em_analise`, `em_gozo`, `programada`, `rejeitada`, `solicitada` | `programada` |
| `ferias` | `status_aprovacao_gestor` | **livre (sem enum/CHECK)** | `pendente` |
| `ferias` | `status_aprovacao_rh` | **livre (sem enum/CHECK)** | `pendente` |
| `ferias` | `status_aprovacao_contabilidade` | **livre (sem enum/CHECK)** | `pendente` |
| `batidas_ponto` | `biometria_status` | **livre (sem enum/CHECK)** | `nao_validada` |
| `ferias_coletivas` | `status` | **livre (sem enum/CHECK)** | `pendente` |
| `adiantamentos_salariais` | `status` | `aprovado`, `pago`, `pendente`, `rejeitado` | `pendente` |
| `admissoes` | `etapa` | `solicitacao`, `documentos`, `validacao`, `pendente`, `exame`, `contrato`, `assinatura`, `esocial` | `solicitacao` |
| `admissoes` | `estado_civil` | **livre (sem enum/CHECK)** | `solteiro` |
| `admissoes` | `status_esocial` | **livre (sem enum/CHECK)** | `pendente` |
| `aej_geracoes` | `status` | `erro`, `gerado`, `gerando` | `gerado` |
| `afastamentos` | `status` | `ativo`, `encerrado`, `cancelado`, `prorrogado` | `ativo` |
| `afdt_importacoes` | `status` | `concluido`, `erro`, `parcial`, `processando` | `processando` |
| `ajustes_ponto` | `status` | `aprovado`, `pendente`, `rejeitado` | `pendente` |
| `asos` | `status` | `arquivado`, `cancelado`, `emitido_clinica`, `rascunho`, `recebido_rh`, `validado` | `rascunho` |
| `automacao_logs` | `status` | **livre (sem enum/CHECK)** | `pendente` |
| `beneficiarios_plano` | `status` | **livre (sem enum/CHECK)** | `ativo` |
| `beneficiarios_seguro` | `status` | **livre (sem enum/CHECK)** | `ativo` |
| `beneficios` | `status` | **livre (sem enum/CHECK)** | `ativo` |
| `beneficios_colaborador` | `status_vinculo` | **livre (sem enum/CHECK)** | `ativo` |
| `canal_etica` | `status` | **livre (sem enum/CHECK)** | `aberto` |
| `candidaturas` | `etapa` | **livre (sem enum/CHECK)** | `triagem` |
| `candidaturas` | `status` | **livre (sem enum/CHECK)** | `em_andamento` |
| `candidaturas` | `data_proxima_etapa` | **livre (sem enum/CHECK)** |  |
| `ciclos_avaliacao` | `status` | `arquivado`, `ativo`, `cancelado`, `concluido`, `em_andamento`, `rascunho` | `rascunho` |
| `clinicas_partners` | `status` | `ativo`, `inativo`, `suspenso` | `ativo` |
| `cnab_itens` | `status` | **livre (sem enum/CHECK)** | `pendente` |
| `cnab_remessas` | `status` | **livre (sem enum/CHECK)** | `gerado` |
| `colaboradores` | `estado_civil` | `solteiro`, `casado`, `divorciado`, `viuvo`, `separado`, `uniao_estavel` | `solteiro` |
| `colaboradores` | `status` | `ativo`, `ferias`, `afastado`, `desligado`, `pendente` | `ativo` |
| `colaboradores` | `bitrix_sync_status` | **livre (sem enum/CHECK)** |  |
| `colaboradores` | `timeman_ultimo_status` | **livre (sem enum/CHECK)** |  |
| `contabilidade_threads` | `status` | `aberto`, `arquivado`, `resolvido`, `respondido` | `aberto` |
| `contratos` | `status` | **livre (sem enum/CHECK)** | `ativo` |
| `contratos_gerados` | `status` | `assinado`, `cancelado`, `enviado`, `gerado`, `rascunho` | `gerado` |
| `dctfweb_declaracoes` | `status` | **livre (sem enum/CHECK)** | `pendente` |
| `despesas_aprovacoes_log` | `status_anterior` | **livre (sem enum/CHECK)** |  |
| `despesas_aprovacoes_log` | `status_novo` | **livre (sem enum/CHECK)** |  |
| `documentos_assinatura` | `status` | `assinado`, `cancelado`, `pendente` | `pendente` |
| `dp_backup_runbook` | `step_number` | **livre (sem enum/CHECK)** |  |
| `dp_backup_runbook` | `step_title` | **livre (sem enum/CHECK)** |  |
| `dp_backup_runbook` | `step_command` | **livre (sem enum/CHECK)** |  |
| `dp_backup_runbook` | `step_notes` | **livre (sem enum/CHECK)** |  |
| `emprestimos_consignados` | `status` | `ativo`, `cancelado`, `quitado`, `suspenso` | `ativo` |
| `epis_fichas` | `status` | `assinada`, `cancelada`, `pendente`, `recusada` | `pendente` |
| `epis_fichas_itens` | `status_item` | `descartado`, `devolvido`, `em_uso`, `substituido` | `em_uso` |
| `escalas_trabalho` | `status` | **livre (sem enum/CHECK)** | `agendado` |
| `esocial_eventos` | `status` | **livre (sem enum/CHECK)** | `rascunho` |
| `esocial_lotes` | `status` | **livre (sem enum/CHECK)** | `rascunho` |
| `esocial_transmissao_logs` | `status` | **livre (sem enum/CHECK)** |  |
| `exames_agendamentos` | `status` | `agendado`, `cancelado`, `confirmado`, `faltou`, `reagendado`, `realizado` | `agendado` |
| `faltas` | `status` | `abonada`, `em_analise`, `injustificada`, `justificada`, `pendente`, `rejeitada` | `registrada` |
| `feedbacks_360` | `status` | **livre (sem enum/CHECK)** | `pendente` |
| `ferias_aprovacoes` | `status` | **livre (sem enum/CHECK)** | `pendente` |
| `ferias_aprovacoes_log` | `status` | **livre (sem enum/CHECK)** |  |
| `ferias_solicitacoes` | `status` | **livre (sem enum/CHECK)** | `pendente` |
| `fila_notificacoes` | `status` | **livre (sem enum/CHECK)** | `pendente` |
| `fila_processamento` | `status` | **livre (sem enum/CHECK)** | `pendente` |
| `folha_assinaturas` | `status` | **livre (sem enum/CHECK)** | `valido` |
| `folha_itens` | `status_pagamento` | **livre (sem enum/CHECK)** | `pendente` |
| `folhas_pagamento` | `status` | `aberta`, `calculada`, `fechada`, `paga` | `aberta` |
| `folhas_pagamento` | `esocial_status` | **livre (sem enum/CHECK)** | `nao_enviado` |
| `formacoes_academicas` | `situacao` | **livre (sem enum/CHECK)** | `concluido` |
| `govbr_auth_state` | `state` | **livre (sem enum/CHECK)** |  |
| `guias_fgts` | `status` | **livre (sem enum/CHECK)** | `pendente` |
| `guias_fgts_digital` | `status` | **livre (sem enum/CHECK)** | `pendente` |
| `guias_inss` | `status` | **livre (sem enum/CHECK)** | `pendente` |
| `historico_ferias` | `status_anterior` | **livre (sem enum/CHECK)** |  |
| `historico_ferias` | `status_novo` | **livre (sem enum/CHECK)** |  |
| `holerite_distribuicoes` | `status` | `enfileirado`, `enviado`, `falhou` | `enfileirado` |
| `homologacoes_rescisao` | `etapa` | **livre (sem enum/CHECK)** |  |
| `homologacoes_rescisao` | `status` | **livre (sem enum/CHECK)** | `pendente` |
| `idempotency_keys` | `status` | `completed`, `failed`, `in_progress` | `in_progress` |
| `idempotency_keys` | `response_status` | **livre (sem enum/CHECK)** |  |
| `inscricoes_cursos` | `status` | **livre (sem enum/CHECK)** | `inscrito` |
| `integracoes` | `status` | **livre (sem enum/CHECK)** | `desconectada` |
| `lancamentos_contabeis` | `status` | **livre (sem enum/CHECK)** | `pendente` |
| `lgpd_solicitacoes` | `status` | **livre (sem enum/CHECK)** | `pendente` |
| `log_envio_relatorios` | `status` | `erro`, `pendente`, `sucesso` |  |
| `logs_integracoes` | `status` | **livre (sem enum/CHECK)** | `info` |
| `logs_sincronizacao` | `status` | **livre (sem enum/CHECK)** |  |
| `medidas_disciplinares_integracao` | `status` | `aplicado`, `cancelado`, `erro`, `pendente` | `pendente` |
| `medidas_disciplinares_workflow_log` | `de_status` | **livre (sem enum/CHECK)** |  |
| `medidas_disciplinares_workflow_log` | `para_status` | **livre (sem enum/CHECK)** |  |
| `metas_okrs` | `status` | **livre (sem enum/CHECK)** | `em_andamento` |
| `metricas_processamento` | `status` | **livre (sem enum/CHECK)** |  |
| `notificacoes_admissao` | `status` | **livre (sem enum/CHECK)** | `enviado` |
| `onboarding_colaborador` | `status` | **livre (sem enum/CHECK)** | `em_andamento` |
| `password_reset_requests` | `status` | `approved`, `completed`, `expired`, `pending`, `rejected` | `pending` |
| `pdi_plano_desenvolvimento` | `status` | `cancelado`, `concluido`, `em_andamento`, `pendente` | `em_andamento` |
| `pdis` | `status` | `ativo`, `cancelado`, `concluido`, `em_andamento`, `pausado`, `rascunho`, `vencido` | `pendente` |
| `pendencias` | `status` | **livre (sem enum/CHECK)** | `pendente` |
| `periodos_aquisitivos` | `status` | `adquirido`, `em_aquisicao`, `gozado`, `pago`, `vencido` | `em_aquisicao` |
| `periodos_experiencia` | `primeira_etapa_fim` | **livre (sem enum/CHECK)** |  |
| `periodos_experiencia` | `segunda_etapa_fim` | **livre (sem enum/CHECK)** |  |
| `periodos_experiencia` | `status` | **livre (sem enum/CHECK)** | `em_andamento` |
| `periodos_ponto` | `status` | `aberto`, `fechado`, `processado` | `aberto` |
| `pesquisas` | `status` | `arquivada`, `ativa`, `cancelada`, `encerrada`, `rascunho` | `rascunho` |
| `pix_itens` | `status` | **livre (sem enum/CHECK)** | `pendente` |
| `pix_lotes` | `status` | **livre (sem enum/CHECK)** | `aberto` |
| `ponto_ajustes` | `status` | **livre (sem enum/CHECK)** | `PENDENTE` |
| `ponto_espelhos_assinados` | `status_assinatura` | **livre (sem enum/CHECK)** | `pendente` |
| `premiacoes_campanhas` | `status` | **livre (sem enum/CHECK)** | `rascunho` |
| `premiacoes_campanhas` | `status_aprovacao` | `aprovado`, `rascunho`, `rejeitado`, `revisando` | `rascunho` |
| `premiacoes_pagamentos` | `status` | **livre (sem enum/CHECK)** | `calculado` |
| `premiacoes_pagamentos` | `status_conciliacao` | `conciliado`, `divergente`, `pendente` | `pendente` |
| `provisao_logs` | `status` | **livre (sem enum/CHECK)** |  |
| `recargas_vale` | `status` | **livre (sem enum/CHECK)** | `pendente` |
| `recrutamento_agendamentos` | `status` | **livre (sem enum/CHECK)** | `agendado` |
| `recrutamento_entrevistas` | `status` | `agendada`, `cancelada`, `reagendada`, `realizada` | `agendada` |
| `recrutamento_testes` | `status` | `avaliado`, `em_progresso`, `entregue`, `enviado` | `enviado` |
| `sefip_arquivos` | `status` | **livre (sem enum/CHECK)** | `rascunho` |
| `seguros_colaboradores` | `status` | **livre (sem enum/CHECK)** | `ativo` |
| `sinistros_seguro` | `status` | **livre (sem enum/CHECK)** | `aberto` |
| `solicitacoes_ajuste_ponto` | `status` | `aprovada`, `cancelada`, `em_analise`, `estornada`, `pendente`, `rejeitada` | `pendente` |
| `solicitacoes_hora_extra` | `status` | **livre (sem enum/CHECK)** | `pendente` |
| `sst_cat` | `status_esocial` | **livre (sem enum/CHECK)** | `pendente` |
| `sst_cat` | `situacao_geradora` | **livre (sem enum/CHECK)** |  |
| `sst_exposicao_riscos` | `status_esocial` | **livre (sem enum/CHECK)** | `pendente` |
| `sst_extintores` | `status` | `ATIVO`, `DESATIVADO`, `EXTRAVIADO`, `MANUTENCAO`, `VENCIDO` | `ATIVO` |
| `sst_incidentes` | `status` | **livre (sem enum/CHECK)** | `investigacao` |
| `sst_ltcat_laudos` | `status` | `arquivado`, `ativo`, `rascunho`, `revisao` | `ativo` |
| `sst_ordens_servico` | `status` | `arquivada`, `ativa`, `rascunho` | `ativa` |
| `sst_programas` | `status` | **livre (sem enum/CHECK)** | `ativo` |
| `sst_regimento_documentos` | `status` | `ARQUIVADO`, `PUBLICADO`, `RASCUNHO` | `RASCUNHO` |
| `treinamento_instancias` | `status` | `cancelado`, `concluido`, `em_curso`, `planejado` | `planejado` |
| `vagas` | `status` | `aberta`, `arquivada`, `cancelada`, `encerrada`, `pausada`, `preenchida`, `rascunho` | `aberta` |
| `vinculos` | `status` | **livre (sem enum/CHECK)** | `ativo` |
| `webhook_logs` | `status` | **livre (sem enum/CHECK)** |  |
| `webhooks` | `ultimo_status` | **livre (sem enum/CHECK)** |  |
| `webhooks_config` | `ultimo_status` | **livre (sem enum/CHECK)** |  |
| `whatsapp_config` | `status` | **livre (sem enum/CHECK)** | `desconectado` |
| `whatsapp_mensagens_logs` | `status` | **livre (sem enum/CHECK)** | `sent` |
| `whatsapp_templates` | `status` | **livre (sem enum/CHECK)** | `pendente` |
| `workflows_execucoes` | `status` | **livre (sem enum/CHECK)** | `pendente` |
| `folha_pagamento` | `status` | **livre (sem enum/CHECK)** | `aberta` |
| `backup_logs` | `status` | `error`, `partial`, `skipped`, `success` | `success` |
| `pontos` | `status` | `atraso`, `falta`, `hora_extra`, `justificado`, `normal` | `normal` |
| `folhas` | `status` | `aprovada`, `calculada`, `paga`, `rascunho` | `rascunho` |
| `recibos_rescisao` | `status` | **livre (sem enum/CHECK)** | `pendente` |
| `darfs` | `status` | **livre (sem enum/CHECK)** | `pendente` |
| `grrf` | `status` | `cancelado`, `pendente`, `recolhido` | `pendente` |
| `trct` | `status` | `cancelado`, `emitido`, `retificado` | `emitido` |
| `homologacoes` | `status` | **livre (sem enum/CHECK)** | `pendente` |
| `exames_medicos` | `status` | **livre (sem enum/CHECK)** | `pendente` |
| `cas` | `status` | **livre (sem enum/CHECK)** | `pendente` |
| `avaliacoes` | `status` | **livre (sem enum/CHECK)** | `pendente` |
| `ferias_programacao` | `status` | `rascunho`, `sugerido_gestor`, `aprovado_gestor`, `aprovado_rh`, `convertido`, `rejeitado`, `cancelado` | `sugerido_gestor` |
| `lgpd_purge_log` | `status` | `error`, `partial`, `success` | `success` |
| `pcs_planos` | `status` | `arquivado`, `ativo`, `em_avaliacao`, `rascunho` | `rascunho` |
| `mv_refresh_log` | `status` | **livre (sem enum/CHECK)** | `success` |
| `report_dispatch_attempts` | `status` | `accepted`, `prepared` | `prepared` |
| `health_checks` | `status` | **livre (sem enum/CHECK)** |  |
| `training_images` | `status` | `disabled`, `failed`, `pending`, `processing`, `succeeded` | `disabled` |
| `training_image_requests` | `status` | `done`, `failed`, `processing`, `queued`, `skipped` | `queued` |
| `afd_geracoes` | `status` | **livre (sem enum/CHECK)** | `gerado` |
| `ponto_rep_lotes` | `status` | `erro`, `parcial`, `processado`, `recebido` | `recebido` |
| `ponto_rep_funcionarios` | `situacao` | **livre (sem enum/CHECK)** |  |
| `outbox_entregas` | `status` | `entregue`, `enviando`, `erro`, `morto`, `pendente` | `pendente` |
| `colaboradores_conferencia` | `situacao` | `pendente`, `resolvida` | `pendente` |
| `acesso_usuario` | `situacao` | **livre (sem enum/CHECK)** |  |
| `tarefa_colunas` | `status` | `backlog`, `cancelled`, `doing`, `done`, `todo`, `waiting` |  |
| `tarefas` | `status` | `backlog`, `cancelled`, `doing`, `done`, `todo`, `waiting` | `todo` |
| `tarefas` | `status_mudou_em` | **livre (sem enum/CHECK)** | `now` |
| `tarefa_robo_execucoes` | `status` | `erro`, `ignorada`, `morta`, `ok`, `pendente` | `pendente` |
| `tarefa_robo_passos` | `status` | `desfeito`, `erro`, `ok`, `pulado`, `sem_destino` |  |
| `feedbacks_360_consolidacoes` | `status` | **livre (sem enum/CHECK)** |  |

### E.2 Mapas de transição declarados no código

- **transition** (`src/components/layout/PageTransition.tsx`):
  ```ts
  type: 'tween', ease: resolved.ease, duration: resolved.duration,
  ```
- **NEXT_STATUS** (`src/pages/AdminAsoWorkflowPage.tsx`):
  ```ts
  rascunho: ['emitido_clinica', 'cancelado'], emitido_clinica: ['recebido_rh', 'cancelado'], recebido_rh: ['validado', 'cancelado'], validado: ['arquivado'], arquivado: [], cancelado: [],
  ```
- **workflowService** (`src/services/workflowService.ts`):
  ```ts
  // ── CRUD (já existente) ──────────────────────────────────────────────── async listarDefinicoes(empresaId: string): Promise<Tables['workflows_definicoes']['Row'][]> { if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant'); const { data, error } = await supabase .from('workflows_definicoes') .select('*') .eq('empresa_id', empresaId) .order('created_at', { ascending: false }); if (error) throw error; return data ?? []; }, async criarDefinicao(d: Record<string, unknown>): Promise<unknown> { validateInput(workflowDefinicaoSchema, d, 'workflows.criarDefinicao'); const { data, error } = await supabase .from('workflows_definicoes') .insert( validateTablePayload( 'work …
  ```

### E.3 Valores de status usados no código (escreve / compara / filtra)

| Campo | Valor | Uso | Onde |
|---|---|---|---|
| `type` | `ADD_TOAST` | compara, escreve | `src/hooks/useToast.ts` |
| `type` | `DISMISS_TOAST` | compara, escreve | `src/hooks/useToast.ts` |
| `type` | `REMOVE_TOAST` | compara, escreve | `src/hooks/useToast.ts` |
| `type` | `S-1200` | escreve | `src/components/folha/FolhaESocialSync.tsx` |
| `type` | `S-1210` | escreve | `src/components/folha/FolhaESocialSync.tsx` |
| `type` | `S-1299` | escreve | `src/components/folha/FolhaESocialSync.tsx` |
| `type` | `UPDATE_TOAST` | compara, escreve | `src/hooks/useToast.ts` |
| `type` | `admissao` | escreve | `src/components/dashboard/EventTimeline.tsx` |
| `type` | `afastamento` | escreve | `src/hooks/useHistoricoColaborador.ts`<br>`src/mocks/colaboradoresMock.ts` |
| `type` | `all` | compara | `src/components/dashboard/analytics/PendenciasDetailDialog.tsx` |
| `type` | `anotacao` | compara, escreve | `src/components/recrutamento/CandidatoTimeline.tsx` |
| `type` | `aprovador` | compara, escreve | `src/components/workflows/NodeInspector.tsx`<br>`src/components/workflows/WorkflowDesigner.tsx`<br>`src/pages/WorkflowsPage.tsx` |
| `type` | `area` | compara, escreve | `src/components/metabase/MetabaseEmbed.tsx` |
| `type` | `auditoria` | escreve | `src/hooks/useHistoricoColaborador.ts`<br>`src/mocks/colaboradoresMock.ts` |
| `type` | `avaliacao` | escreve | `src/hooks/useHistoricoColaborador.ts`<br>`src/mocks/colaboradoresMock.ts` |
| `type` | `bar` | compara, escreve | `src/components/metabase/MetabaseEmbed.tsx` |
| `type` | `cardinal` | escreve | `src/hooks/useTranslation.ts` |
| `type` | `cargo` | escreve | `src/hooks/useHistoricoColaborador.ts` |
| `type` | `cbo` | escreve | `supabase/functions/_shared/contratos/registro.ts` |
| `type` | `chore` | escreve | `release.config.js` |
| `type` | `ci` | escreve | `release.config.js` |
| `type` | `contrato` | escreve | `src/hooks/useHistoricoColaborador.ts`<br>`src/mocks/colaboradoresMock.ts` |
| `type` | `cpf` | escreve | `src/pages/ContratacaoPage.tsx` |
| `type` | `creation` | compara, escreve | `src/components/esocial/ESocialTimeline.tsx` |
| `type` | `critical` | compara, escreve | `src/components/esocial/ESocialAuditDialog.tsx`<br>`src/components/ferias/FeriasInsights.tsx`<br>`src/components/folha/FolhaValidationAlerts.tsx` |
| `type` | `ctps` | escreve | `src/pages/ContratacaoPage.tsx` |
| `type` | `date` | compara, escreve | `src/components/ui/input.tsx` |
| `type` | `day` | compara | `src/components/colaborador-detalhes/historico/HistoryEventRow.tsx`<br>`supabase/functions/processar-agendamentos/folhaAutomatica.ts` |
| `type` | `delay` | compara, escreve | `src/components/workflows/NodeInspector.tsx`<br>`src/components/workflows/WorkflowDesigner.tsx` |
| `type` | `desligamento` | escreve | `src/hooks/useHistoricoColaborador.ts` |
| `type` | `disabled` | escreve | `supabase/functions/_shared/aiProvider.ts` |
| `type` | `docs` | escreve | `release.config.js` |
| `type` | `email` | compara, escreve | `src/components/workflows/NodeInspector.tsx`<br>`src/components/workflows/WorkflowDesigner.tsx` |
| `type` | `end` | compara, escreve | `src/components/workflows/WorkflowDesigner.tsx` |
| `type` | `entrevista` | compara, escreve | `src/components/recrutamento/CandidatoTimeline.tsx` |
| `type` | `event` | escreve | `supabase/functions/_shared/sentry.ts` |
| `type` | `feat` | escreve | `release.config.js` |
| `type` | `ferias` | escreve | `src/hooks/useHistoricoColaborador.ts`<br>`src/mocks/colaboradoresMock.ts` |
| `type` | `fix` | escreve | `release.config.js` |
| `type` | `foto` | escreve | `src/pages/ContratacaoPage.tsx` |
| `type` | `gateway_and` | compara, escreve | `src/components/workflows/WorkflowDesigner.tsx` |
| `type` | `gateway_xor` | compara, escreve | `src/components/workflows/NodeInspector.tsx`<br>`src/components/workflows/WorkflowDesigner.tsx` |
| `type` | `hour` | compara | `supabase/functions/parse-afdt/offsetHorario.ts` |
| `type` | `image_url` | escreve | `supabase/functions/OCR/index.ts`<br>`supabase/functions/_shared/ocr.ts` |
| `type` | `info` | compara, escreve | `src/components/esocial/ESocialAuditDialog.tsx`<br>`src/components/esocial/ESocialPendenciasCard.tsx`<br>`src/components/ferias/FeriasInsights.tsx`<br>`src/components/folha/FolhaValidationAlerts.tsx` |
| `type` | `inss` | escreve | `supabase/functions/_shared/contratos/registro.ts` |
| `type` | `json_object` | escreve | `supabase/functions/_shared/ocr.ts` |
| `type` | `line` | compara, escreve | `src/components/metabase/MetabaseEmbed.tsx` |
| `type` | `literal` | compara | `supabase/functions/processar-agendamentos/scheduleContract.ts` |
| `type` | `magiclink` | escreve | `src/pages/AuthCallbackPage.tsx`<br>`supabase/functions/auth-gov-br/index.ts` |
| `type` | `medida_disciplinar` | escreve | `src/hooks/useHistoricoColaborador.ts`<br>`src/mocks/colaboradoresMock.ts` |
| `type` | `minute` | compara | `supabase/functions/parse-afdt/offsetHorario.ts` |
| `type` | `module` | escreve | `vite.config.pwa.ts` |
| `type` | `month` | compara | `src/components/colaborador-detalhes/historico/HistoryEventRow.tsx`<br>`supabase/functions/processar-agendamentos/folhaAutomatica.ts` |
| `type` | `object` | compara | `src/components/animate-ui/primitives/animate/slot.tsx` |
| `type` | `onboarding` | escreve | `src/hooks/useHistoricoColaborador.ts` |
| `type` | `oxc` | escreve | `vite.config.ts` |
| `type` | `perf` | escreve | `release.config.js` |
| `type` | `pie` | compara | `src/components/metabase/MetabaseEmbed.tsx` |
| `type` | `promocao` | escreve | `src/hooks/useHistoricoColaborador.ts` |
| `type` | `refactor` | escreve | `release.config.js` |
| `type` | `residencia` | escreve | `src/pages/ContratacaoPage.tsx` |
| `type` | `resource` | escreve | `src/lib/detectorReactDuplicado.ts` |
| `type` | `rg` | escreve | `src/pages/ContratacaoPage.tsx` |
| `type` | `salario` | escreve | `src/hooks/useHistoricoColaborador.ts`<br>`src/mocks/colaboradoresMock.ts` |
| `type` | `server` | escreve | `src/hooks/useServerValidation.ts` |
| `type` | `spring` | escreve | `src/components/animate-ui/primitives/animate/tabs.tsx`<br>`src/components/animate-ui/primitives/effects/highlight.tsx`<br>`src/components/colaboradores/ColaboradorViewSwitcher.tsx`<br>`src/components/dashboard/WorkforceHealthScore.tsx`<br>`src/components/desligamentos/DesligamentoKPIs.tsx`<br>… +9 |
| `type` | `start` | compara, escreve | `src/components/workflows/WorkflowDesigner.tsx`<br>`src/components/workflows/ordenarEtapas.ts`<br>`src/pages/WorkflowsPage.tsx` |
| `type` | `style` | escreve | `release.config.js` |
| `type` | `success` | compara, escreve | `src/components/ferias/FeriasInsights.tsx`<br>`src/components/folha/FolhaValidationAlerts.tsx` |
| `type` | `test` | escreve | `release.config.js` |
| `type` | `teste` | compara, escreve | `src/components/recrutamento/CandidatoTimeline.tsx` |
| `type` | `text` | escreve | `supabase/functions/OCR/index.ts`<br>`supabase/functions/_shared/ocr.ts` |
| `type` | `transferencia` | escreve | `src/hooks/useHistoricoColaborador.ts` |
| `type` | `transmission` | escreve | `src/components/esocial/ESocialTimeline.tsx` |
| `type` | `treinamento` | escreve | `src/hooks/useHistoricoColaborador.ts`<br>`src/mocks/colaboradoresMock.ts` |
| `type` | `tween` | escreve | `src/components/layout/PageTransition.tsx` |
| `type` | `vinculo` | escreve | `src/hooks/useHistoricoColaborador.ts` |
| `type` | `warning` | compara, escreve | `src/components/esocial/ESocialAuditDialog.tsx`<br>`src/components/esocial/ESocialPendenciasCard.tsx`<br>`src/components/ferias/FeriasInsights.tsx`<br>`src/components/folha/FolhaValidationAlerts.tsx` |
| `type` | `webhook` | compara, escreve | `src/components/workflows/NodeInspector.tsx`<br>`src/components/workflows/WorkflowDesigner.tsx` |
| `type` | `window` | escreve | `public/sw-custom.js` |
| `type` | `year` | compara | `supabase/functions/processar-agendamentos/folhaAutomatica.ts` |
| `status` | `ARQUIVADO` | escreve | `src/pages/AdminRegimentoInternoPage.tsx` |
| `status` | `ATIVO` | escreve | `src/pages/AdminExtintoresPage.tsx` |
| `status` | `CHANNEL_ERROR` | compara | `src/hooks/useRealTimeSubscription.ts` |
| `status` | `CONCLUIDO` | compara, escreve, filtra | `src/pages/ProvisoesPage.tsx`<br>`supabase/functions/calcular-provisoes/index.ts` |
| `status` | `ERRO` | compara, escreve | `src/pages/ProvisoesPage.tsx`<br>`supabase/functions/calcular-provisoes/fecharLog.ts` |
| `status` | `ERROR` | compara | `supabase/functions/consultarCNPJ/index.ts` |
| `status` | `Enviados` | escreve | `src/pages/DashboardPage.tsx` |
| `status` | `PROCESSANDO` | compara, escreve | `src/pages/ProvisoesPage.tsx`<br>`supabase/functions/calcular-provisoes/index.ts` |
| `status` | `PUBLICADO` | compara, filtra | `src/components/portal/PortalRegimentoCard.tsx`<br>`src/pages/AdminRegimentoInternoPage.tsx` |
| `status` | `Pendentes` | escreve | `src/pages/DashboardPage.tsx` |
| `status` | `RASCUNHO` | compara, escreve, filtra | `src/pages/AdminRegimentoInternoPage.tsx` |
| `status` | `Rejeitados` | escreve | `src/pages/DashboardPage.tsx` |
| `status` | `SUBSCRIBED` | compara | `src/hooks/useRealTimeSubscription.ts` |
| `status` | `Situação` | escreve | `src/components/conferencia-cadastro/camposCadastro.ts` |
| `status` | `Status` | escreve | `src/components/desligamentos/trilhaDerivacoes.ts` |
| `status` | `aberta` | compara, escreve, filtra | `src/components/recrutamento/AnalyticsVagas.tsx`<br>`src/components/recrutamento/analyticsComum.ts`<br>`src/components/recrutamento/vagasComum.ts`<br>`src/hooks/useCalculoFolha.ts`<br>`src/pages/ObrigacoesFiscaisPage.tsx`<br>… +7 |
| `status` | `aberto` | compara, escreve | `src/components/ferias/GerenciamentoPeriodos.tsx`<br>`src/pages/CanalEticaPage.tsx`<br>`src/pages/ComunicacaoInternaPage.tsx`<br>`src/pages/SegurosVidaPage.tsx`<br>`src/services/cnabService.ts` |
| `status` | `accepted` | compara, escreve | `src/components/folha/FolhaESocialSync.tsx`<br>`supabase/functions/alertas-dp/deliveryStatus.ts`<br>`supabase/functions/enviar-relatorio/index.ts` |
| `status` | `adquirido` | compara, filtra | `src/components/ferias/FeriasForm.tsx`<br>`src/hooks/useNotificacoes.ts` |
| `status` | `afastado` | compara, escreve, filtra | `src/mocks/colaboradoresMock.ts`<br>`supabase/functions/enviar-relatorio/index.ts`<br>`supabase/functions/metricas/index.ts` |
| `status` | `agendada` | compara, escreve | `src/components/recrutamento/CandidatoTimeline.tsx`<br>`src/components/recrutamento/RegistrarEventoHistorico.tsx` |
| `status` | `agendado` | compara, escreve | `src/components/ponto/EditarEscalaDialog.tsx`<br>`src/components/turnos/DialogoNovaEscala.tsx`<br>`src/pages/AdminAgendamentoExamesPage.tsx` |
| `status` | `aguardando_gestor` | compara | `src/components/avaliacao/aprovacaoGestor.ts` |
| `status` | `aguardando_inicio` | escreve | `src/mocks/treinamentosMock.ts` |
| `status` | `aguardando_inss` | compara, escreve | `src/pages/AfastamentosPage.tsx`<br>`src/services/afastamentoService.ts` |
| `status` | `all` | compara, filtra | `src/hooks/ferias/useProgramacaoFerias.ts`<br>`src/integrations/supabase/client.ts`<br>`src/pages/ColaboradoresPage.tsx`<br>`src/services/colaboradorService.ts`<br>`src/services/feriasService.ts` |
| `status` | `aplicado` | compara | `src/components/medidas-disciplinares/MedidaIntegracoesCard.tsx`<br>`src/schemas/medidasIntegracao.ts` |
| `status` | `aprovada` | compara, escreve, filtra | `src/components/colaborador-detalhes/FeriasResumoTab.tsx`<br>`src/components/dashboard/useMorningBriefing.ts`<br>`src/components/ferias/CalendarioFerias.tsx`<br>`src/components/ferias/FeriasDashboard.tsx`<br>`src/components/horas-extras/horasExtrasComum.ts`<br>… +10 |
| `status` | `aprovada_gestor` | compara | `src/components/avaliacao/FeedbackAcoesRodape.tsx`<br>`src/components/avaliacao/FeedbacksTab.tsx`<br>`src/components/avaliacao/aprovacaoGestor.ts` |
| `status` | `aprovadasRejeitadas` | escreve | `src/components/horas-extras/horasExtrasComum.ts` |
| `status` | `aprovado` | compara, escreve, filtra | `src/components/dashboard/AnalyticsSection.tsx`<br>`src/components/dashboard/analytics/PendenciasDetailDialog.tsx`<br>`src/components/descontos/AdiantamentosTable.tsx`<br>`src/components/descontos/adiantamentoEdicao.ts`<br>`src/components/ferias/FeriasAuditTimeline.tsx`<br>… +18 |
| `status` | `aprovado_financeiro` | compara, escreve | `src/components/premiacoes/pagamentosComum.ts`<br>`src/mocks/premiacoesMock.ts`<br>`src/services/premiacoesService.ts` |
| `status` | `aprovado_gestor` | compara, escreve | `src/components/ferias/programacao/CardProgramacao.tsx`<br>`src/mocks/premiacoesMock.ts`<br>`src/pages/FeriasProgramacaoPage.tsx` |
| `status` | `aprovado_parcial` | compara | `src/components/folha/CNABDialog.tsx`<br>`supabase/functions/pix-lote/index.ts` |
| `status` | `aprovado_rh` | compara, escreve | `src/components/ferias/programacao/CardProgramacao.tsx`<br>`src/mocks/premiacoesMock.ts`<br>`src/pages/FeriasProgramacaoPage.tsx` |
| `status` | `arquivada` | escreve | `supabase/functions/gerar-ltcat-os/index.ts` |
| `status` | `arquivado` | compara, escreve | `src/pages/CanalContabilidadePage.tsx`<br>`supabase/functions/gerar-ltcat-os/index.ts`<br>`supabase/functions/gerar-pgr/index.ts` |
| `status` | `assinada` | compara, escreve | `src/pages/AdminEpisFichasPage.tsx` |
| `status` | `assinado` | compara, escreve | `src/components/contratos/ContratosVencendoPanel.tsx`<br>`src/components/portal/PortalDocumentosTab.tsx`<br>`src/hooks/useAssinaturas.ts`<br>`src/pages/ContratosGeradosPage.tsx` |
| `status` | `ativa` | compara, escreve, filtra | `src/components/pesquisas/pesquisasComum.ts`<br>`src/components/portal/PortalPesquisasTab.tsx`<br>`src/mocks/pesquisasClimaMock.ts`<br>`src/pages/PesquisasClimaPage.tsx`<br>`supabase/functions/gerar-ltcat-os/index.ts` |
| `status` | `ativo` | compara, escreve, filtra | `src/components/banco-horas/LancamentoBancoHorasDialog.tsx`<br>`src/components/convenios/ConsignadosPanel.tsx`<br>`src/components/dashboard/useMorningBriefing.ts`<br>`src/components/descontos/EmprestimosTable.tsx`<br>`src/components/descontos/FinancialSummaryCards.tsx`<br>… +70 |
| `status` | `ativos` | compara | `src/components/admissoes/GestaoKits.tsx` |
| `status` | `calculada` | compara, escreve | `src/components/obrigacoes/FgtsDigitalTable.tsx`<br>`src/services/folha/calculoLoteService.ts`<br>`src/services/folhaPagamentoService.ts`<br>`supabase/functions/calcular-folha/index.ts`<br>`supabase/functions/distribuir-holerites/distribuicao.ts`<br>… +3 |
| `status` | `calculado` | compara, escreve | `src/components/desligamentos/trilhaDerivacoes.ts`<br>`src/components/premiacoes/PagamentosTabela.tsx`<br>`src/components/premiacoes/pagamentosComum.ts`<br>`src/mocks/premiacoesMock.ts`<br>`src/services/rescisaoService.ts` |
| `status` | `cancelada` | compara, escreve, filtra | `src/components/colaborador-detalhes/FeriasResumoTab.tsx`<br>`src/components/ferias/CalendarioFerias.tsx`<br>`src/components/ferias/FeriasAuditTimeline.tsx`<br>`src/components/ponto/MeusAjustesCard.tsx`<br>`src/hooks/usePontoMelhorado.ts`<br>… +5 |
| `status` | `cancelado` | compara, escreve | `src/components/afastamentos/AfastamentoTable.tsx`<br>`src/components/contratos/ContratosVencendoPanel.tsx`<br>`src/components/convenios/ConsignadosPanel.tsx`<br>`src/components/descontos/AdiantamentosTable.tsx`<br>`src/components/descontos/EmprestimosTable.tsx`<br>… +4 |
| `status` | `completed` | compara, filtra | `supabase/functions/_shared/idempotency.ts` |
| `status` | `completo` | compara, escreve | `src/services/backupService.ts`<br>`src/utils/importacao/resumo.ts`<br>`supabase/functions/importacao/resultado.ts` |
| `status` | `comunicado` | compara | `src/components/desligamentos/desligamentosDerivacoes.ts`<br>`src/components/desligamentos/trilhaDerivacoes.ts` |
| `status` | `concluida` | compara, escreve | `src/calculators/passivoTrabalhista.ts`<br>`src/components/colaborador-detalhes/FeriasResumoTab.tsx`<br>`src/components/ferias/CalendarioFerias.tsx`<br>`src/mocks/colaboradoresMock.ts`<br>`src/mocks/layoutMock/dados.ts`<br>… +3 |
| `status` | `concluida_validada` | compara | `src/components/avaliacao/FeedbackAcoesRodape.tsx`<br>`src/components/avaliacao/aprovacaoGestor.ts`<br>`src/components/avaliacao/feedbackCanonico.ts` |
| `status` | `concluido` | compara, escreve | `src/components/avaliacao/nineBoxMock.ts`<br>`src/components/dashboard/AnalyticsSection.tsx`<br>`src/components/dashboard/analytics/PendenciasDetailDialog.tsx`<br>`src/components/desligamentos/DesligamentoKPIs.tsx`<br>`src/components/desligamentos/desligamentosDerivacoes.ts`<br>… +11 |
| `status` | `configurando` | escreve | `src/pages/IntegracoesPage.tsx` |
| `status` | `consolidado` | compara | `src/components/avaliacao/nineBoxComum.ts` |
| `status` | `contabilizado` | escreve | `src/mocks/gestaoMock/dados.ts` |
| `status` | `contratado` | compara | `src/components/recrutamento/analyticsComum.ts`<br>`src/components/recrutamento/pipelineEtapas.ts` |
| `status` | `convertido` | compara | `src/mocks/layoutMock/dados.ts`<br>`src/pages/FeriasProgramacaoPage.tsx` |
| `status` | `desabilitado` | compara | `src/services/whatsappService.ts` |
| `status` | `desconhecido` | compara, escreve | `src/components/avaliacao/aprovacaoGestor.ts`<br>`src/components/avaliacao/feedbackCanonico.ts`<br>`src/components/avaliacao/statusFeedback.ts` |
| `status` | `desligado` | compara, escreve, filtra | `src/components/colaboradores/CadastrosPendentesCard.tsx`<br>`src/components/colaboradores/RecontratarColaboradorDialog.tsx`<br>`src/components/ferias/FeriasForm.tsx`<br>`src/mocks/colaboradoresMock.ts`<br>`src/mocks/gestaoMock/dados.ts`<br>… +11 |
| `status` | `devolvida` | compara | `src/components/avaliacao/feedbackCanonico.ts`<br>`src/pages/AvaliacaoPage.tsx` |
| `status` | `divergente_em_revisao` | compara | `src/components/premiacoes/PagamentosTabela.tsx`<br>`src/components/premiacoes/pagamentosComum.ts` |
| `status` | `done` | escreve | `supabase/functions/training-image-dispatch/index.ts` |
| `status` | `duplicado` | compara | `src/pages/ImportacaoPage.tsx` |
| `status` | `duplicate` | compara | `supabase/functions/_shared/canalWhatsapp.ts` |
| `status` | `em_analise` | compara, escreve | `src/components/dashboard/AnalyticsSection.tsx`<br>`src/components/dashboard/analytics/PendenciasDetailDialog.tsx`<br>`src/components/ferias/CalendarioFerias.tsx`<br>`src/mocks/gestaoMock/dados.ts`<br>`src/pages/FeriasPage.tsx` |
| `status` | `em_andamento` | compara, escreve | `src/components/avaliacao/nineBoxMock.ts`<br>`src/components/desligamentos/DesligamentoKPIs.tsx`<br>`src/components/desligamentos/desligamentosDerivacoes.ts`<br>`src/hooks/useAdmissaoWorkflow.ts`<br>`src/mocks/colaboradoresMock.ts`<br>… +5 |
| `status` | `em_curso` | escreve | `src/mocks/treinamentosMock.ts` |
| `status` | `em_gozo` | compara, escreve | `src/components/colaborador-detalhes/FeriasResumoTab.tsx`<br>`src/components/ferias/CalendarioFerias.tsx`<br>`src/mocks/layoutMock/dados.ts`<br>`src/pages/FeriasPage.tsx` |
| `status` | `em_investigacao` | compara | `src/components/sst/SSTIncidentesTab.tsx` |
| `status` | `em_preparacao` | compara | `src/components/avaliacao/aprovacaoGestor.ts` |
| `status` | `emitido_clinica` | compara | `src/pages/AdminAsoWorkflowPage.tsx` |
| `status` | `encerrada` | compara, escreve | `src/components/pesquisas/CardPesquisa.tsx`<br>`src/components/pesquisas/pesquisasComum.ts`<br>`src/mocks/pesquisasClimaMock.ts`<br>`src/pages/PesquisasClimaPage.tsx` |
| `status` | `encerrado` | compara, escreve | `src/components/afastamentos/AfastamentoTable.tsx`<br>`src/mocks/colaboradoresMock.ts`<br>`src/pages/AfastamentosPage.tsx`<br>`src/services/contratoService.ts`<br>`src/services/vinculoService.ts` |
| `status` | `enfileirado` | compara, escreve, filtra | `supabase/functions/distribuir-holerites/claim.ts`<br>`supabase/functions/distribuir-holerites/index.ts` |
| `status` | `entregue` | compara | `src/components/recrutamento/CandidatoTimeline.tsx` |
| `status` | `enviado` | compara, escreve, filtra | `src/components/admissao/AdmissaoChecklist.tsx`<br>`src/components/admissoes/DetalhesAdmissaoDialog.tsx`<br>`src/components/colaborador-detalhes/JornadaPontoTab.tsx`<br>`src/components/dashboard/AnalyticsSection.tsx`<br>`src/components/esocial/ESocialTimeline.tsx`<br>… +17 |
| `status` | `erro` | compara, escreve | `src/components/dashboard/useMorningBriefing.ts`<br>`src/components/esocial/ESocialAuditDialog.tsx`<br>`src/components/esocial/ESocialTimeline.tsx`<br>`src/components/folha/FolhaESocialSync.tsx`<br>`src/components/medidas-disciplinares/MedidaIntegracoesCard.tsx`<br>… +12 |
| `status` | `erro_permanente` | compara | `supabase/functions/processar-agendamentos/scheduleContract.ts` |
| `status` | `error` | compara, escreve | `src/components/admin/BackupHealthSection.tsx`<br>`src/components/folha/FolhaESocialSync.tsx`<br>`src/pages/ContratacaoPage.tsx`<br>`supabase/functions/backup-automatico/index.ts`<br>`supabase/functions/external-db-bridge/index.ts` |
| `status` | `excellent` | escreve | `src/components/dashboard/WorkforceHealthScore.tsx` |
| `status` | `excluido` | compara, escreve | `src/pages/PlanosSaudePage.tsx`<br>`src/services/tabelas/beneficiosService.ts` |
| `status` | `expirado` | compara | `src/hooks/useAssinaturas.ts` |
| `status` | `fail` | compara, escreve | `src/pages/AdminDiagnosticoMigracaoPage.tsx` |
| `status` | `failed` | compara, escreve | `supabase/functions/_shared/canalWhatsapp.ts`<br>`supabase/functions/_shared/idempotency.ts`<br>`supabase/functions/_shared/outboundDelivery.ts`<br>`supabase/functions/_shared/trainingImages/estadoCapa.ts`<br>`supabase/functions/_shared/trainingImages/supabaseDeps.ts`<br>… +1 |
| `status` | `falha` | compara, escreve | `src/components/admissoes/auditoriaDerivacoes.ts`<br>`supabase/functions/processar-agendamentos/filaNotificacoes.ts` |
| `status` | `falhou` | compara, filtra | `src/components/folha/DistribuirHoleritesButton.tsx`<br>`supabase/functions/distribuir-holerites/index.ts`<br>`supabase/functions/distribuir-holerites/retentativa.ts` |
| `status` | `faltou` | compara | `src/pages/AdminAgendamentoExamesPage.tsx` |
| `status` | `fechada` | compara, escreve, filtra | `src/components/recrutamento/vagasComum.ts`<br>`src/pages/FolhaPagamentoPage.tsx`<br>`src/services/folhaPagamentoService.ts`<br>`supabase/functions/fechar-folha/index.ts`<br>`supabase/functions/gerar-guias/baseDarf.ts`<br>… +1 |
| `status` | `fechado` | escreve | `src/services/batidasPontoService.ts`<br>`src/services/tabelas/pontoService.ts` |
| `status` | `ferias` | compara, escreve | `src/mocks/colaboradoresMock.ts`<br>`supabase/functions/metricas/index.ts` |
| `status` | `finalizado` | compara, escreve | `src/components/desligamentos/DesligamentoDetailSheet.tsx`<br>`src/components/desligamentos/DesligamentoKPIs.tsx`<br>`src/components/desligamentos/desligamentosDerivacoes.ts`<br>`src/components/desligamentos/trilhaDerivacoes.ts`<br>`src/components/folha/CNABDialog.tsx`<br>… +4 |
| `status` | `fulfilled` | compara | `src/hooks/useExecutiveDashboard.ts`<br>`src/pages/AdminPontoDivergenciasPage.tsx`<br>`supabase/functions/_shared/ssrf-guard.ts`<br>`supabase/functions/healthcheck/index.ts`<br>`supabase/functions/metricas/index.ts`<br>… +1 |
| `status` | `gerada` | compara, escreve, filtra | `src/components/obrigacoes/FgtsDigitalTable.tsx`<br>`src/pages/ObrigacoesFiscaisPage.tsx`<br>`supabase/functions/dctfweb/index.ts`<br>`supabase/functions/gerar-guias/index.ts` |
| `status` | `gerado` | compara, escreve | `src/pages/ContratosGeradosPage.tsx`<br>`supabase/functions/cnab-remessa/index.ts`<br>`supabase/functions/gerar-aej/index.ts`<br>`supabase/functions/gerar-afd/index.ts`<br>`supabase/functions/gerar-contrato-pdf/index.ts` |
| `status` | `gozado` | compara | `src/components/colaborador-detalhes/FeriasResumoTab.tsx`<br>`src/components/ferias/programacao/NovaProgramacaoDialog.tsx` |
| `status` | `healthy` | compara, escreve | `src/components/settings/SystemHealthTab.tsx` |
| `status` | `homologado` | compara | `src/components/desligamentos/DesligamentoDetailSheet.tsx`<br>`src/components/desligamentos/trilhaDerivacoes.ts` |
| `status` | `idle` | escreve | `src/pages/AdminDiagnosticoMigracaoPage.tsx` |
| `status` | `in_progress` | compara, escreve | `supabase/functions/_shared/idempotency.ts` |
| `status` | `inativa` | compara | `src/components/treinamentos/TrilhaCard.tsx` |
| `status` | `inativo` | compara, escreve | `src/pages/IntegracoesPage.tsx`<br>`src/pages/SegurosVidaPage.tsx`<br>`src/services/tabelas/beneficiosService.ts` |
| `status` | `inativos` | compara | `src/components/admissoes/GestaoKits.tsx` |
| `status` | `incompleto` | compara | `src/components/avaliacao/nineBoxConsolidacao.ts` |
| `status` | `indisponivel` | compara, escreve | `src/hooks/useEnvironments.ts`<br>`supabase/functions/enviar-relatorio/deliveryStatus.ts`<br>`supabase/functions/enviar-relatorio/index.ts` |
| `status` | `inscrito` | escreve | `src/components/colaborador-detalhes/desenvolvimento/TreinamentosCard.tsx`<br>`src/mocks/treinamentosMock.ts`<br>`src/pages/TreinamentosPage.tsx` |
| `status` | `integrado_folha` | compara, escreve | `src/pages/DespesasPage.tsx`<br>`src/services/despesaService.ts` |
| `status` | `investigacao` | compara | `src/components/sst/SSTIncidentesTab.tsx` |
| `status` | `justificada` | escreve | `src/pages/FaltasPage.tsx` |
| `status` | `morto` | compara | `supabase/functions/_shared/promo-tarefas/eventos.ts` |
| `status` | `nao_implementado` | escreve | `supabase/functions/integracao/index.ts`<br>`supabase/functions/integracao/sync_093_test.ts` |
| `status` | `no_recipients` | compara | `supabase/functions/alertas-dp/deliveryStatus.ts` |
| `status` | `not_configured` | compara | `supabase/functions/alertas-dp/deliveryStatus.ts` |
| `status` | `not_needed` | compara | `supabase/functions/alertas-dp/deliveryStatus.ts` |
| `status` | `number` | compara | `supabase/functions/_shared/trainingImages/pipeline.ts` |
| `status` | `offline` | compara, escreve | `src/components/admin/HealthTrendCard.tsx`<br>`src/components/dashboard/SystemStatusCard.tsx`<br>`src/hooks/useSystemHealthHistory.ts` |
| `status` | `ok` | compara, escreve | `src/components/settings/SystemHealthTab.tsx`<br>`src/hooks/useEnvironments.ts`<br>`src/pages/AdminDiagnosticoMigracaoPage.tsx`<br>`src/services/dominioAlterdataService.ts`<br>`supabase/functions/external-db-bridge/index.ts` |
| `status` | `online` | compara, escreve | `src/components/admin/HealthTrendCard.tsx`<br>`src/components/dashboard/SystemStatusCard.tsx`<br>`src/components/layout/Header.tsx`<br>`src/hooks/useSystemHealthHistory.ts`<br>`src/pages/AdminDiagnosticoMigracaoPage.tsx` |
| `status` | `paga` | compara, escreve, filtra | `src/components/folha/FGTSDigitalDashboard.tsx`<br>`src/components/obrigacoes/FgtsDigitalTable.tsx`<br>`src/components/obrigacoes/GuiasTable.tsx`<br>`src/pages/ObrigacoesFiscaisPage.tsx`<br>`src/services/decimoTerceiroPagoService.ts`<br>… +3 |
| `status` | `pagamento` | compara | `src/components/desligamentos/trilhaDerivacoes.ts` |
| `status` | `pago` | compara, escreve | `src/components/colaborador-detalhes/FeriasResumoTab.tsx`<br>`src/components/desligamentos/DesligamentoDetailSheet.tsx`<br>`src/components/desligamentos/desligamentosDerivacoes.ts`<br>`src/components/desligamentos/trilhaDerivacoes.ts`<br>`src/components/premiacoes/PagamentosTabela.tsx`<br>… +6 |
| `status` | `parcial` | compara | `src/hooks/useImportacaoColaboradores.ts`<br>`supabase/functions/importacao/resultado.ts` |
| `status` | `pausado` | escreve | `src/mocks/desempenhoMock.ts` |
| `status` | `pendente` | compara, escreve, filtra | `src/components/admissao/AdmissaoChecklist.tsx`<br>`src/components/admissoes/auditoriaDerivacoes.ts`<br>`src/components/avaliacao/NovoFeedbackDialog.tsx`<br>`src/components/avaliacao/OrigemHomologacao.tsx`<br>`src/components/avaliacao/nineBoxConsolidacao.ts`<br>… +44 |
| `status` | `pendente_aprovacao` | compara, escreve | `src/components/ferias/CalendarioFerias.tsx`<br>`src/components/folha/CNABDialog.tsx`<br>`src/pages/FeriasPage.tsx`<br>`supabase/functions/pix-lote/index.ts` |
| `status` | `pending` | compara, escreve | `src/components/folha/FolhaESocialSync.tsx`<br>`supabase/functions/_shared/trainingImages/estadoCapa.ts`<br>`supabase/functions/_shared/trainingImages/pipeline.ts`<br>`supabase/functions/training-image-dispatch/index.ts` |
| `status` | `planejada` | escreve | `src/mocks/layoutMock/dados.ts` |
| `status` | `planejado` | escreve | `src/mocks/treinamentosMock.ts` |
| `status` | `processado` | compara, escreve | `src/components/medidas-disciplinares/MedidaIntegracoesCard.tsx`<br>`src/mocks/gestaoMock/dados.ts`<br>`src/pages/ValesPage.tsx`<br>`src/services/calculoBeneficiosService.ts`<br>`supabase/functions/ingest-ponto-rep/index.ts`<br>… +2 |
| `status` | `processando` | compara, escreve, filtra | `src/pages/ESocialPage.tsx`<br>`src/services/cnabService.ts`<br>`supabase/functions/enviar-esocial/index.ts`<br>`supabase/functions/processar-agendamentos/filaNotificacoes.ts` |
| `status` | `processing` | compara | `supabase/functions/_shared/trainingImages/estadoCapa.ts`<br>`supabase/functions/_shared/trainingImages/pipeline.ts`<br>`supabase/functions/training-image-dispatch/index.ts` |
| `status` | `prorrogado` | escreve | `src/pages/AfastamentosPage.tsx`<br>`src/services/afastamentoService.ts` |
| `status` | `quitado` | compara, escreve | `src/components/descontos/EmprestimosTable.tsx` |
| `status` | `rascunho` | compara, escreve, filtra | `src/components/medidas-disciplinares/medidaEdicao.ts`<br>`src/components/pesquisas/CardPesquisa.tsx`<br>`src/components/pesquisas/pesquisasComum.ts`<br>`src/components/premiacoes/CampaignWizard.tsx`<br>`src/components/premiacoes/CampanhaTabela.tsx`<br>… +10 |
| `status` | `reagendado` | escreve | `src/pages/AdminAgendamentoExamesPage.tsx` |
| `status` | `realizada` | compara | `src/components/recrutamento/CandidatoTimeline.tsx` |
| `status` | `realizado` | compara, escreve | `src/pages/AdminAgendamentoExamesPage.tsx` |
| `status` | `recebido_nao_processado` | escreve | `supabase/functions/webhook/index.ts` |
| `status` | `recebido_rh` | compara | `src/pages/AdminAsoWorkflowPage.tsx` |
| `status` | `received` | escreve | `supabase/functions/integracao/sync_093_test.ts`<br>`supabase/functions/webhook/index.ts` |
| `status` | `recusada` | compara | `src/pages/AdminEpisFichasPage.tsx` |
| `status` | `recusado` | compara, escreve | `src/components/dashboard/AnalyticsSection.tsx`<br>`src/components/dashboard/analytics/PendenciasDetailDialog.tsx`<br>`src/hooks/usePontoMelhorado.ts`<br>`src/mocks/layoutMock/dados.ts`<br>`src/mocks/pontoAuditoriaMock.ts` |
| `status` | `rejected` | compara | `src/components/premiacoes/PagamentosTab.tsx`<br>`supabase/functions/alertas-dp/deliveryStatus.ts` |
| `status` | `rejeitada` | compara, escreve | `src/components/colaborador-detalhes/FeriasResumoTab.tsx`<br>`src/components/ferias/CalendarioFerias.tsx`<br>`src/components/ferias/FeriasActions.tsx`<br>`src/components/ferias/FeriasAuditTimeline.tsx`<br>`src/components/horas-extras/horasExtrasComum.ts`<br>… +6 |
| `status` | `rejeitado` | compara, escreve | `src/components/admissao/AdmissaoChecklist.tsx`<br>`src/components/descontos/AdiantamentosTable.tsx`<br>`src/components/ferias/FeriasWorkflowStepper.tsx`<br>`src/components/medidas-disciplinares/MedidaIntegracoesCard.tsx`<br>`src/components/premiacoes/PagamentosTabela.tsx`<br>… +5 |
| `status` | `resolvido` | compara | `src/pages/CanalContabilidadePage.tsx`<br>`src/services/canalContabilidadeService.ts` |
| `status` | `respondido` | compara, escreve | `src/mocks/gestaoMock/dados.ts` |
| `status` | `revisando` | escreve | `src/mocks/premiacoesMock.ts` |
| `status` | `running` | compara, escreve | `src/pages/AdminDiagnosticoMigracaoPage.tsx` |
| `status` | `sem_base` | compara | `src/components/avaliacao/nineBoxConsolidacao.ts` |
| `status` | `sem_colaboradores` | compara, escreve | `src/components/dashboard/analytics/AlertasPreditivosWidget.tsx`<br>`src/hooks/useAlertasPreditivos.ts`<br>`supabase/functions/alertas-preditivos/index.ts` |
| `status` | `sem_gestor` | compara | `src/components/avaliacao/aprovacaoGestor.ts` |
| `status` | `sem_registro` | compara, escreve | `supabase/functions/processar-ponto/index.ts` |
| `status` | `sent` | compara, escreve | `src/components/folha/FolhaESocialSync.tsx`<br>`supabase/functions/_shared/canalWhatsapp.ts`<br>`supabase/functions/_shared/outboundDelivery.ts`<br>`supabase/functions/distribuir-holerites/index.ts`<br>`supabase/functions/whatsapp-send/index.ts` |
| `status` | `simulado` | escreve | `supabase/functions/enviar-esocial/index.ts` |
| `status` | `skipped` | compara, escreve | `supabase/functions/processar-agendamentos/index.ts`<br>`supabase/functions/processar-agendamentos/scheduleContract.ts` |
| `status` | `slow` | compara, escreve | `src/components/admin/HealthTrendCard.tsx`<br>`src/components/dashboard/SystemStatusCard.tsx`<br>`src/components/layout/Header.tsx`<br>`src/hooks/useSystemHealthHistory.ts`<br>`src/pages/AdminDiagnosticoMigracaoPage.tsx`<br>… +1 |
| `status` | `solicitada` | compara, filtra | `src/components/ferias/CalendarioFerias.tsx`<br>`src/components/ferias/FeriasRelatorioDialog.tsx`<br>`src/components/folha/FeriasSemAprovacaoAviso.tsx`<br>`src/hooks/useExecutiveDashboard.ts`<br>`src/pages/DashboardPage.tsx`<br>… +1 |
| `status` | `succeeded` | compara, escreve, filtra | `src/services/trainingImages/service.ts`<br>`supabase/functions/_shared/trainingImages/estadoCapa.ts`<br>`supabase/functions/_shared/trainingImages/pipeline.ts`<br>`supabase/functions/_shared/trainingImages/supabaseDeps.ts`<br>`supabase/functions/training-image-generate/index.ts` |
| `status` | `success` | compara, escreve | `src/components/admin/BackupHealthSection.tsx`<br>`src/components/settings/LogsIntegracoesTab.tsx`<br>`src/pages/ContratacaoPage.tsx`<br>`supabase/functions/backup-automatico/index.ts`<br>`supabase/functions/metricas/index.ts` |
| `status` | `sucesso` | compara, escreve | `src/components/admissoes/auditoriaDerivacoes.ts`<br>`src/components/relatorios/RelatoriosAgendadosTab.tsx`<br>`src/components/settings/LogsIntegracoesTab.tsx`<br>`src/mocks/gestaoMock/dados.ts`<br>`supabase/functions/enviar-relatorio/deliveryStatus.ts`<br>… +2 |
| `status` | `sugerido_gestor` | compara, escreve | `src/components/ferias/programacao/CardProgramacao.tsx`<br>`src/hooks/ferias/useProgramacaoFerias.ts` |
| `status` | `suspenso` | compara, escreve | `src/components/convenios/ConsignadosPanel.tsx`<br>`src/components/premiacoes/CampanhaTabela.tsx` |
| `status` | `todas` | compara, escreve | `src/components/avaliacao/MetasFiltros.tsx`<br>`src/components/avaliacao/MetasOKRsTab.tsx`<br>`src/components/recrutamento/vagasComum.ts` |
| `status` | `todos` | compara, escreve | `src/components/admissoes/GestaoCandidatos.tsx`<br>`src/components/avaliacao/PdiFiltros.tsx`<br>`src/components/avaliacao/PdiTab.tsx`<br>`src/components/desligamentos/GestaoDesligamentos.tsx`<br>`src/components/pesquisas/pesquisasComum.ts`<br>… +13 |
| `status` | `uploading` | compara, escreve | `src/pages/ContratacaoPage.tsx` |
| `status` | `validado` | compara, escreve | `src/components/admissao/AdmissaoChecklist.tsx`<br>`src/components/admissoes/DetalhesAdmissaoDialog.tsx`<br>`src/hooks/useContratacaoDigital.ts`<br>`src/pages/AdminAsoWorkflowPage.tsx`<br>`src/services/contratacaoService.ts` |
| `status` | `valido` | compara, escreve | `src/hooks/useImportacaoColaboradores.ts`<br>`src/pages/ImportacaoPage.tsx`<br>`src/utils/importacao/parser.ts` |
| `status` | `vazio` | compara | `src/utils/importacao/resumo.ts`<br>`supabase/functions/importacao/resultado.ts` |
| `status` | `vencida` | compara | `src/components/ferias/FeriasRelatorioDialog.tsx`<br>`src/pages/FeriasPage.tsx` |
| `status` | `vencido` | compara | `src/components/colaborador-detalhes/FeriasResumoTab.tsx`<br>`src/components/ferias/FeriasForm.tsx`<br>`src/components/ferias/GerenciamentoPeriodos.tsx` |
| `status` | `verified` | compara | `src/components/MfaGate.tsx`<br>`src/components/ProtectedRoute.tsx`<br>`src/components/settings/MFASetup.tsx`<br>`src/hooks/useStepUpMfa.ts`<br>`src/pages/PerfilPage.tsx` |
| `status` | `very_slow` | compara | `supabase/functions/external-db-bridge/index.ts` |
| `status` | `vigente` | escreve | `src/components/sst/SSTProgramasTab.tsx` |
| `status` | `warn` | compara, escreve | `src/pages/AdminDiagnosticoMigracaoPage.tsx` |
| `estado` | `animar` | compara | `src/components/avaliacao/AnaliticosDesempenho.tsx` |
| `estado` | `aprovado` | compara | `src/components/ponto/CentralAjustesPainel.tsx`<br>`src/components/ponto/centralAjustes.ts` |
| `estado` | `atual` | compara | `src/components/avaliacao/CicloAtivoPanel.tsx` |
| `estado` | `concluida` | compara | `src/components/avaliacao/CicloAtivoPanel.tsx` |
| `estado` | `desconhecido` | compara | `src/schemas/gatewayMcp.ts` |
| `estado` | `divergente` | compara, escreve | `src/components/ponto/centralAuditoria.ts` |
| `estado` | `error` | compara | `src/components/PermissionRoute.tsx` |
| `estado` | `final` | compara | `src/components/avaliacao/AnaliticosDesempenho.tsx` |
| `estado` | `futura` | compara | `src/components/avaliacao/CicloAtivoPanel.tsx` |
| `estado` | `informado` | compara, escreve | `src/components/avaliacao/CartaoFeedbackCanonico.tsx`<br>`src/components/avaliacao/FeedbackDetalheDialog.tsx`<br>`src/components/avaliacao/HistoricoFeedbackDialog.tsx`<br>`src/components/avaliacao/feedbackCanonico.ts` |
| `estado` | `loading` | compara | `src/components/PermissionRoute.tsx` |
| `estado` | `nao_aplicavel` | compara, escreve | `src/components/avaliacao/feedbackCanonico.ts` |
| `estado` | `nao_informado` | escreve | `src/components/avaliacao/feedbackCanonico.ts` |
| `estado` | `pendente` | compara | `src/components/ponto/CentralAjustesDetalhesDialog.tsx`<br>`src/components/ponto/CentralAjustesPainel.tsx`<br>`src/components/ponto/centralAjustes.ts` |
| `estado` | `revisao` | compara, escreve | `src/components/ponto/centralAuditoria.ts` |
| `estado` | `sem_comprovacao` | escreve | `src/components/ponto/CentralAuditoriaDetalhes.tsx`<br>`src/components/ponto/centralAuditoria.ts` |
| `estado` | `verificada` | escreve | `src/components/ponto/centralAuditoria.ts` |
| `etapa` | `Etapa` | escreve | `src/components/desligamentos/trilhaDerivacoes.ts` |
| `etapa` | `assinatura` | compara | `src/components/admissoes/AdmissoesDashboard.tsx`<br>`src/components/admissoes/kanbanComum.ts` |
| `etapa` | `banco` | compara | `src/components/portal/PortalDocumentosTab.tsx` |
| `etapa` | `banco-sem-arquivo` | compara | `src/components/portal/PortalDocumentosTab.tsx` |
| `etapa` | `calculo` | escreve | `src/components/desligamentos/desligamentosComum.ts` |
| `etapa` | `calculo_rescisao` | escreve | `src/services/rescisaoService.ts` |
| `etapa` | `cancelada` | compara, escreve | `src/components/admissoes/AdmissoesDashboard.tsx`<br>`src/components/admissoes/DetalhesAdmissaoDialog.tsx`<br>`src/components/admissoes/GestaoCandidatos.tsx`<br>`src/components/admissoes/KanbanCard.tsx`<br>`src/components/admissoes/kanbanComum.ts`<br>… +3 |
| `etapa` | `comunicacao` | compara | `src/components/desligamentos/DesligamentoDetailSheet.tsx` |
| `etapa` | `concluida` | compara, escreve | `src/components/admissoes/AdmissoesDashboard.tsx`<br>`src/components/admissoes/DetalhesAdmissaoDialog.tsx`<br>`src/components/admissoes/GestaoCandidatos.tsx`<br>`src/components/admissoes/KanbanCard.tsx`<br>`src/components/admissoes/kanbanComum.ts`<br>… +2 |
| `etapa` | `concluido` | escreve | `src/services/rescisaoService.ts` |
| `etapa` | `contrato` | compara, escreve | `src/components/admissoes/AdmissoesDashboard.tsx`<br>`src/components/admissoes/auditoriaDerivacoes.ts`<br>`src/components/admissoes/kanbanComum.ts` |
| `etapa` | `documentacao` | compara | `src/components/desligamentos/DesligamentoDetailSheet.tsx` |
| `etapa` | `documentos` | compara, escreve | `src/components/admissoes/AdmissoesDashboard.tsx`<br>`src/components/admissoes/auditoriaDerivacoes.ts`<br>`src/components/admissoes/kanbanComum.ts`<br>`src/hooks/useAdmissaoWorkflow.ts` |
| `etapa` | `esocial` | compara, escreve | `src/components/admissoes/AdmissoesDashboard.tsx`<br>`src/components/admissoes/auditoriaDerivacoes.ts`<br>`src/components/admissoes/kanbanComum.ts` |
| `etapa` | `exame` | compara | `src/components/admissoes/AdmissoesDashboard.tsx`<br>`src/components/admissoes/kanbanComum.ts` |
| `etapa` | `finalizado` | compara, escreve | `src/components/desligamentos/DesligamentoDetailSheet.tsx`<br>`src/components/desligamentos/desligamentosComum.ts`<br>`src/components/desligamentos/desligamentosDerivacoes.ts` |
| `etapa` | `outras` | compara | `src/components/recrutamento/PipelineBoard.tsx`<br>`src/components/recrutamento/vagasComum.ts` |
| `etapa` | `pendente` | compara | `src/components/admissoes/kanbanComum.ts` |
| `etapa` | `solicitacao` | compara | `src/components/admissoes/kanbanComum.ts` |
| `etapa` | `todas` | compara, escreve | `src/components/premiacoes/pagamentosComum.ts`<br>`src/components/recrutamento/candidatosComum.ts` |
| `etapa` | `todos` | compara | `src/components/admissoes/GestaoCandidatos.tsx`<br>`src/components/desligamentos/GestaoDesligamentos.tsx` |
| `etapa` | `triagem` | escreve | `src/pages/RecrutamentoPage.tsx` |
| `etapa` | `validacao` | compara, escreve | `src/components/admissoes/auditoriaDerivacoes.ts`<br>`src/components/admissoes/kanbanComum.ts` |
| `tipo` | `12x36` | escreve | `src/mocks/layoutMock/dados.ts` |
| `tipo` | `13` | escreve | `src/mocks/gestaoMock/dados.ts` |
| `tipo` | `13_primeira` | filtra | `src/services/decimoTerceiroPagoService.ts` |
| … +327 linhas — lista completa em `context.json` | | | |

### E.4 Enums e listas de valores

| Nome | Valores | Onde |
|---|---|---|
| aal_level | `aal1`, `aal2`, `aal3` | banco |
| code_challenge_method | `s256`, `plain` | banco |
| factor_status | `unverified`, `verified` | banco |
| factor_type | `totp`, `webauthn`, `phone` | banco |
| oauth_authorization_status | `pending`, `approved`, `denied`, `expired` | banco |
| oauth_client_type | `public`, `confidential` | banco |
| oauth_registration_type | `dynamic`, `manual` | banco |
| oauth_response_type | `code` | banco |
| one_time_token_type | `confirmation_token`, `reauthentication_token`, `recovery_token`, `email_change_token_new`, `email_change_token_current`, `phone_change_token` | banco |
| app_role | `admin`, `gestor`, `rh`, `user` | banco |
| dp_pii_sensitivity | `publico`, `interno`, `confidencial`, `sensivel`, `critico` | banco |
| dp_user_role | `colaborador`, `gestor`, `rh`, `auditoria`, `admin`, `dpo` | banco |
| escolaridade | `fundamental_incompleto`, `fundamental_completo`, `medio_incompleto`, `medio_completo`, `superior_incompleto`, `superior_completo`, `pos_graduacao`, `mestrado`, `doutorado` | banco |
| estado_civil | `solteiro`, `casado`, `divorciado`, `viuvo`, `separado`, `uniao_estavel` | banco |
| etapa_admissao | `solicitacao`, `documentos`, `validacao`, `pendente`, `exame`, `contrato`, `assinatura`, `esocial` | banco |
| programacao_ferias_status | `rascunho`, `sugerido_gestor`, `aprovado_gestor`, `aprovado_rh`, `convertido`, `rejeitado`, `cancelado` | banco |
| regime_tributario | `simples_nacional`, `lucro_presumido`, `lucro_real`, `mei` | banco |
| sexo | `masculino`, `feminino` | banco |
| status_afastamento | `ativo`, `encerrado`, `cancelado`, `prorrogado` | banco |
| status_colaborador | `ativo`, `ferias`, `afastado`, `desligado`, `pendente` | banco |
| status_folha | `aberta`, `calculada`, `fechada`, `paga` | banco |
| tipo_afastamento | `doenca`, `acidente_trabalho`, `acidente_trajeto`, `licenca_maternidade`, `licenca_paternidade`, `licenca_casamento`, `licenca_obito`, `licenca_nao_remunerada`, `servico_militar`, `mandato_sindical`, `suspensao_disciplinar`, `outros` | banco |
| tipo_conta | `corrente`, `poupanca`, `salario` | banco |
| tipo_contrato | `clt`, `pj`, `estagiario`, `temporario`, `intermitente`, `aprendiz` | banco |
| tipo_desligamento | `sem_justa_causa`, `justa_causa`, `pedido_demissao`, `acordo`, `fim_contrato`, `falecimento` | banco |
| tipo_evento_folha | `provento`, `desconto`, `informativo` | banco |
| buckettype | `STANDARD`, `ANALYTICS`, `VECTOR` | banco |
| GrauInsalubridade | minimo \| medio \| maximo | `src/calculators/beneficios.ts` |
| TipoRescisao | sem_justa_causa \| com_justa_causa \| justa_causa \| pedido_demissao \| acordo_mutuo \| culpa_reciproca \| termino_contrato \| falecimento | `src/calculators/rescisao.ts` |
| AbaAdmissoes | gestao \| kanban | `src/components/admissoes/AdmissoesDashboard.tsx` |
| GestaoVisualizacao | tabela \| cards | `src/components/admissoes/GestaoCandidatos.tsx` |
| Tone | primary \| info \| success \| warning \| destructive | `src/components/admissoes/admissoesComum.ts` |
| ToneSelo | success \| warning \| destructive | `src/components/admissoes/admissoesComum.ts` |
| CampoChecklist | checklist_documentos_pessoais \| checklist_comprovante_endereco \| checklist_foto \| checklist_ctps \| checklist_exame_admissional \| checklist_contrato_assinado \| checklist_esocial_enviado | `src/components/admissoes/admissoesComum.ts` |
| ETAPA_FLUXO | 'solicitacao', 'documentos', 'validacao', 'pendente', 'exame', 'contrato', 'assinatura', 'esocial', | `src/components/admissoes/admissoesComum.ts` |
| SlaSegmento | dentro \| risco \| atrasada | `src/components/admissoes/admissoesDashboardModais.tsx` |
| ChaveResumo | eventos \| sucesso \| pendentes \| falhas | `src/components/admissoes/auditoriaComum.ts` |
| StatusAuditoria | sucesso \| pendente \| falha | `src/components/admissoes/auditoriaDerivacoes.ts` |
| PeriodoAuditoria | todos \| 7d \| 30d \| 90d \| ano | `src/components/admissoes/auditoriaDerivacoes.ts` |
| QuickFilter | todos \| sucesso \| pendente \| falha \| esocial \| documentos \| contrato \| validacao | `src/components/admissoes/auditoriaDerivacoes.ts` |
| OrdemAuditoria | recentes \| antigos \| candidato \| status | `src/components/admissoes/auditoriaDerivacoes.ts` |
| TomEtapa | info \| warning \| teal \| violet \| success \| primary \| destructive \| aqua | `src/components/admissoes/kanbanComum.ts` |
| TomLinha | neutro \| acento \| alerta \| ok | `src/components/admissoes/kanbanComum.ts` |
| DOCS_CHECKLIST | 'checklist_documentos_pessoais', 'checklist_comprovante_endereco', 'checklist_foto', 'checklist_ctps', 'checklist_exame_admissional', 'checklist_contrato_assinado', | `src/components/admissoes/kanbanComum.ts` |
| MARCOS_ONBOARDING | 'Início', 'Parcial', 'Avançado', 'Completo' | `src/components/admissoes/onboardingComum.ts` |
| EstadoMarco | concluido \| atual \| pendente | `src/components/admissoes/onboardingDerivacoes.ts` |
| TomPrazo | atraso \| hoje \| proximo \| neutro | `src/components/admissoes/onboardingDerivacoes.ts` |
| SituacaoOnboarding | concluido \| em_dia \| em_risco \| atrasado \| sem_proxima_acao \| cancelado | `src/components/admissoes/onboardingDerivacoes.ts` |
| OrdemOnboarding | criticos \| atrasados \| inicio_recente \| inicio_antigo \| maior_progresso \| menor_progresso \| nome | `src/components/admissoes/onboardingDerivacoes.ts` |
| EstadoAnimacaoLegenda | aguardando \| animar \| final | `src/components/avaliacao/AnaliticosDesempenho.tsx` |
| ContextoAcoes | avaliacoes \| aguardando_gestor \| rh | `src/components/avaliacao/FeedbackAcoesRodape.tsx` |
| SituacaoPotencial | sem_validacao \| validada \| desatualizada | `src/components/avaliacao/acoesFeedback.ts` |
| OperacaoDemo | aprovar \| devolver \| reenviar \| validar_potencial \| enviar | `src/components/avaliacao/aprovacaoLocal.ts` |
| PeriodoAuditoria | todos \| hoje \| ontem \| 7d \| 30d | `src/components/avaliacao/auditoriaComum.ts` |
| OrigemAuditoria | todos \| usuario \| sistema | `src/components/avaliacao/auditoriaComum.ts` |
| AcaoAuditoria | INSERT \| UPDATE \| DELETE | `src/components/avaliacao/auditoriaFeedback.ts` |
| ImpedimentoAuditoria | registro_ausente \| tabela_ausente \| sem_campos_alterados \| campos_divergentes | `src/components/avaliacao/auditoriaFeedback.ts` |
| PaletaChip | lime \| blue \| emerald \| amber \| red \| violet | `src/components/avaliacao/chipFiltroComum.ts` |
| TIPOS_FEEDBACK | 'gestor', 'par', 'auto', 'subordinado' | `src/components/avaliacao/criacaoFeedback.ts` |
| EntidadeDemo | ciclos \| metas \| feedbacks \| pdis | `src/components/avaliacao/desempenhoDemoStore.ts` |
| MotivoBloqueioEscrita | dado_ficticio \| demonstracao | `src/components/avaliacao/escritaOperacional.ts` |
| OrigemExecucao | real \| demo \| previa \| indisponivel | `src/components/avaliacao/execucaoFeedback.ts` |
| AcaoFinalizacao | concluir \| cancelar \| reabrir | `src/components/avaliacao/execucaoFeedback.ts` |
| EstadoCampo | informado \| nao_informado \| nao_aplicavel | `src/components/avaliacao/feedbackCanonico.ts` |
| StatusCanonicoChave | pendente \| em_revisao \| concluido \| cancelado \| desconhecido | `src/components/avaliacao/feedbackCanonico.ts` |
| AcaoFeedbackId | ver \| editar \| verColaborador \| enviar \| concluir \| cancelar \| reabrir \| devolver \| aprovar \| validarPotencial | `src/components/avaliacao/feedbackCanonico.ts` |
| VarianteAcao | outline \| sucesso \| destrutiva \| primaria | `src/components/avaliacao/feedbackCanonico.ts` |
| TipoFeedback | gestor \| par \| auto \| subordinado | `src/components/avaliacao/feedbacksComum.ts` |
| SegmentoFeedback | todos \| gestor \| par \| auto | `src/components/avaliacao/feedbacksComum.ts` |
| CriterioOrdemFeedback | recentes \| antigos \| maior_nota \| menor_nota | `src/components/avaliacao/feedbacksComum.ts` |
| TipoEventoHistorico | criado \| editado \| concluido \| encaminhado \| devolvido \| aprovado \| cancelado \| reaberto | `src/components/avaliacao/historicoFeedback.ts` |
| SituacaoMeta | emdia \| risco \| atrasada \| concluida | `src/components/avaliacao/metasComum.ts` |
| CriterioOrdem | criticos \| prazo \| maior_progresso \| menor_progresso | `src/components/avaliacao/metasComum.ts` |
| MotivoNaoClassificado360 | sem_colaborador \| sem_ciclo \| sem_gestor \| gestor_pendente \| gestor_sem_desempenho \| gestor_sem_potencial \| aprovacao_sem_valores \| potencial_sem_validacao \| aprovacao_pendente \| aprovacao_devolvida \| sem_notas_disponiveis | `src/components/avaliacao/motorAvaliacao360.ts` |
| CATEGORIAS_360 | 'gestor', 'par', 'auto', 'subordinado' | `src/components/avaliacao/motorAvaliacao360.ts` |
| SentidoMovimento | evoluiu \| permaneceu \| regrediu | `src/components/avaliacao/nineBoxComum.ts` |
| TipoInsight | risco \| pdi \| potencial \| oportunidade \| historico | `src/components/avaliacao/nineBoxComum.ts` |
| StatusConsolidacao | consolidado \| incompleto \| sem_base | `src/components/avaliacao/nineBoxConsolidacao.ts` |
| EstrategiaConsolidacao | mais_recente \| media_simples \| media_por_tipo | `src/components/avaliacao/nineBoxConsolidacao.ts` |
| MotivoPeso | ok \| sem_pesos_aprovados \| sem_tipos_com_peso \| sem_avaliacoes | `src/components/avaliacao/nineBoxConsolidacao.ts` |
| QuadranteKey | 1-1 \| 1-2 \| 1-3 \| 2-1 \| 2-2 \| 2-3 \| 3-1 \| 3-2 \| 3-3 | `src/components/avaliacao/nineBoxConsolidacao.ts` |
| SentidoEixo | subiu \| desceu \| estavel | `src/components/avaliacao/nineBoxConsolidacao.ts` |
| SentidoMovimento | evoluiu \| regrediu \| estavel \| mista | `src/components/avaliacao/nineBoxConsolidacao.ts` |
| ModoNineBox | demonstracao \| real | `src/components/avaliacao/nineBoxModo.ts` |
| CategoriaPdi | todos \| em_andamento \| pendente \| concluido | `src/components/avaliacao/pdiComum.ts` |
| SituacaoPrazo | concluido \| vencido \| em_dia | `src/components/avaliacao/pdiComum.ts` |
| FiltroPrazo | todos \| vencidos \| no_prazo | `src/components/avaliacao/pdiComum.ts` |
| CriterioOrdemPdi | prazo \| prazo_desc \| recentes \| antigos | `src/components/avaliacao/pdiComum.ts` |
| AcaoStatus | concluir \| cancelar \| reabrir | `src/components/avaliacao/statusFeedback.ts` |
| PerfilOperador | admin_rh \| gestor \| avaliador \| desconhecido | `src/components/avaliacao/statusFeedback.ts` |
| ImpedimentoConclusao | avaliado_ausente \| avaliador_ausente \| ciclo_ausente \| desempenho_ausente \| desempenho_fora_da_escala | `src/components/avaliacao/statusFeedback.ts` |
| AvisoConclusao | potencial_ausente \| potencial_fora_da_escala \| sem_texto_de_apoio | `src/components/avaliacao/statusFeedback.ts` |
| ImpedimentoCancelamento | motivo_ausente \| motivo_curto | `src/components/avaliacao/statusFeedback.ts` |
| ImpedimentoReabertura | justificativa_ausente \| justificativa_curta | `src/components/avaliacao/statusFeedback.ts` |
| MotivoChaveInvalida | operacao_ausente \| operacao_sem_idempotencia \| feedback_ausente \| id_operacao_ausente | `src/components/avaliacao/statusFeedback.ts` |
| TipoMovimento | credito \| debito | `src/components/banco-horas/bancoHorasComum.ts` |
| OrdemExtrato | recentes \| antigos | `src/components/banco-horas/bancoHorasComum.ts` |
| DirecaoVariacao | aumento \| queda \| estavel \| sem-base | `src/components/banco-horas/bancoHorasComum.ts` |
| MetricaMiniBarra | movimentacoes \| credito \| debito | `src/components/banco-horas/bancoHorasComum.ts` |
| MecanismoCalculo | local \| servidor | `src/components/calculadoraRescisao/rescisaoView.ts` |
| TomResumo | success \| destructive \| info \| primary | `src/components/calculadoraRescisao/rescisaoView.ts` |
| TIPOS_RESCISAO | { value: 'sem_justa_causa', label: 'Sem Justa Causa' }, { value: 'justa_causa', label: 'Justa Causa' }, { value: 'pedido_demissao', label: 'Pedido de Demissão' }, | `src/components/calculadoraRescisao/rescisaoView.ts` |
| AbaPrincipal | geral \| pessoal \| profissional \| jornada \| financeiro \| documentos \| beneficios \| historico \| timeline | `src/components/colaborador-detalhes/destinosDossie.ts` |
| ColaboradorViewMode | tabela \| diretorio | `src/components/colaboradores/ColaboradorViewSwitcher.tsx` |
| MetricTone | primary \| warning \| destructive \| muted \| info \| accent \| success | `src/components/dashboard/MetricCard.tsx` |
| GrupoEntradaDashboard | kpi \| conteudo | `src/components/dashboard/entradaDashboard.ts` |
| CORES_TIPO_VINCULO | 'hsl(var(--chart-1))', 'hsl(var(--warning))', 'hsl(var(--success))', 'hsl(var(--info))', 'hsl(var(--destructive-vivid))', 'hsl(var(--chart-4))', | `src/components/dashboard/estruturaAnimacoes.ts` |
| GestaoVisualizacao | tabela \| cards | `src/components/desligamentos/GestaoDesligamentos.tsx` |
| Tone | primary \| info \| success \| warning \| destructive | `src/components/desligamentos/desligamentosComum.ts` |
| EtapaDesligamento | comunicacao \| documentacao \| calculo \| homologacao \| pagamento \| finalizado | `src/components/desligamentos/desligamentosComum.ts` |
| TomPrazo | destructive \| warning \| muted | `src/components/desligamentos/desligamentosDerivacoes.ts` |
| STATUS_TERMINAIS | 'finalizado', 'concluido', 'cancelado', 'pago' | `src/components/desligamentos/desligamentosDerivacoes.ts` |
| CategoriaTrilha | alteracoes \| calculos \| documentos \| status \| sistema | `src/components/desligamentos/trilhaComum.ts` |
| NivelTrilha | critico \| atencao \| informativo | `src/components/desligamentos/trilhaComum.ts` |
| OrdemTrilha | recentes \| antigos | `src/components/desligamentos/trilhaDerivacoes.ts` |
| StatusHoraExtra | pendente \| aprovada \| rejeitada | `src/components/horas-extras/horasExtrasComum.ts` |
| FiltroStatus | aprovadasRejeitadas \| pendente \| aprovada \| rejeitada \| todas | `src/components/horas-extras/horasExtrasComum.ts` |
| OrdemHistorico | recentes \| antigas \| nome \| horas | `src/components/horas-extras/horasExtrasComum.ts` |
| PeriodoId | todos \| 7d \| 30d \| mesAtual \| mesAnterior | `src/components/horas-extras/horasExtrasComum.ts` |
| TransitionEffect | fade \| slide \| zoom \| flip \| parallax \| none | `src/components/layout/PageTransition.tsx` |
| TransitionDirection | left \| right \| up \| down | `src/components/layout/PageTransition.tsx` |
| DarfIrrfSituacao | sem_folha \| nao_calculada \| sem_itens | `src/components/obrigacoes/DarfTab.tsx` |
| GuiaTabela | guias_fgts \| guias_inss | `src/components/obrigacoes/GuiasTable.tsx` |
| TipoPesquisa | clima \| enps \| satisfacao \| custom | `src/components/pesquisas/pesquisasComum.ts` |
| StatusPesquisa | ativa \| encerrada \| rascunho | `src/components/pesquisas/pesquisasComum.ts` |
| PeriodoFiltro | qualquer \| 30d \| 90d \| ano | `src/components/pesquisas/pesquisasComum.ts` |
| Ordenacao | recentes \| antigas \| adesao \| titulo | `src/components/pesquisas/pesquisasComum.ts` |
| ModoVisualizacaoGeo | mapa \| satelite \| calor | `src/components/ponto/PontoGeoMapa.tsx` |
| StatusAjusteResolvido | pendente \| aprovado \| rejeitado | `src/components/ponto/centralAjustes.ts` |
| NivelRiscoAjuste | baixo \| medio \| alto | `src/components/ponto/centralAjustes.ts` |
| FiltroStatusAjuste | todos \| pendente \| aprovado \| rejeitado | `src/components/ponto/centralAjustes.ts` |
| PeriodoAjustes | hoje \| 7d \| 30d | `src/components/ponto/centralAjustes.ts` |
| PeriodoAuditoria | 7d \| 30d \| 90d \| personalizado | `src/components/ponto/centralAuditoria.ts` |
| OperacaoAuditoria | INSERT \| UPDATE \| DELETE \| OUTRA | `src/components/ponto/centralAuditoria.ts` |
| EstadoEvidencia | verificada \| divergente \| revisao \| sem_comprovacao | `src/components/ponto/centralAuditoria.ts` |
| StatusColetor | online \| atrasado \| nunca \| revogado | `src/components/ponto/relogio/statusColetor.ts` |
| ScenarioParameterUnit | integer \| currency \| percentage | `src/components/premiacoes/ScenarioParameterCard.tsx` |
| CategoriaAuditoriaId | todas \| campanhas \| pagamentos \| regras \| conciliacao \| integracoes \| aprovacoes | `src/components/premiacoes/auditoriaComum.ts` |
| TomAuditoria | success \| warning \| destructive \| info \| primary \| muted | `src/components/premiacoes/auditoriaComum.ts` |
| PeriodoAuditoria | todos \| hoje \| 7d \| 30d \| 90d \| ano | `src/components/premiacoes/auditoriaComum.ts` |
| OrdemAuditoria | recentes \| antigos | `src/components/premiacoes/auditoriaComum.ts` |
| EtapaFluxoPagamento | calculado \| em_aprovacao \| aprovado \| enviado_folha \| conciliado | `src/components/premiacoes/pagamentosComum.ts` |
| OrdenacaoPagamento | recentes \| antigos \| valor_desc \| valor_asc \| colaborador \| campanha | `src/components/premiacoes/pagamentosComum.ts` |
| TipoAcaoPagamento | avancar \| conciliar \| detalhes \| reiniciar | `src/components/premiacoes/pagamentosComum.ts` |
| STATUS_FORA_DO_FLUXO | 'rejeitado', 'divergente_em_revisao' | `src/components/premiacoes/pagamentosComum.ts` |
| FiltroStatusCampanha | todos \| ativo \| finalizado \| rascunho \| suspenso | `src/components/premiacoes/premiacoesComum.ts` |
| FiltroPeriodoCampanha | todos \| mes_atual \| ultimos_90 \| ano_atual | `src/components/premiacoes/premiacoesComum.ts` |
| OrdenacaoCampanha | inicio_recente \| inicio_antigo \| nome \| nome_desc \| atualizadas \| orcamento \| participantes \| aprovacao | `src/components/premiacoes/premiacoesComum.ts` |
| SituacaoTemporal | futura \| vigente \| encerrada | `src/components/premiacoes/premiacoesComum.ts` |
| TipoAcaoPendente | configuracao \| aprovacao \| conciliacao | `src/components/premiacoes/premiacoesComum.ts` |
| DestinoAcao | campanhas \| pagamentos | `src/components/premiacoes/premiacoesComum.ts` |
| STATUS_PAGAMENTO_PENDENTE | 'calculado', 'revisando', 'aprovado_gestor', 'aprovado_rh' | `src/components/premiacoes/premiacoesComum.ts` |
| STATUS_PAGAMENTO_LIQUIDADO | 'aprovado_financeiro', 'pago' | `src/components/premiacoes/premiacoesComum.ts` |
| TomAnalytics | primary \| info \| chart4 \| success \| warning | `src/components/recrutamento/AnalyticsPainel.tsx` |
| SeveridadeAtencao | alta \| media \| baixa | `src/components/recrutamento/analyticsComum.ts` |
| SituacaoVaga | aberta \| pausada \| encerrada \| indefinida | `src/components/recrutamento/analyticsComum.ts` |
| PeriodoAnalytics | tudo \| 30 \| 90 \| 180 \| 365 | `src/components/recrutamento/analyticsFiltros.ts` |
| FiltroSituacao | todas \| aberta \| pausada \| encerrada | `src/components/recrutamento/analyticsVagasFiltros.ts` |
| OrdenacaoDesempenho | candidatos \| maior-conversao \| menor-conversao \| titulo | `src/components/recrutamento/analyticsVagasFiltros.ts` |
| SituacaoCandidato | todas \| em_processo \| contratados \| reprovados \| arquivados | `src/components/recrutamento/candidatosComum.ts` |
| OrdenacaoCandidato | recentes \| antigos \| avaliacao \| pretensao \| nome \| experiencia | `src/components/recrutamento/candidatosComum.ts` |
| NovaVagaStatus | aberta \| rascunho | `src/components/recrutamento/novaVagaRascunho.ts` |
| OPCOES_TIPO_CONTRATO | 'CLT', 'PJ', 'Estágio', 'Aprendiz', 'Temporário' | `src/components/recrutamento/novaVagaRascunho.ts` |
| OPCOES_SENIORIDADE | 'Júnior', 'Pleno', 'Sênior', 'Especialista' | `src/components/recrutamento/novaVagaRascunho.ts` |
| OPCOES_MODALIDADE | 'Presencial', 'Híbrido', 'Remoto' | `src/components/recrutamento/novaVagaRascunho.ts` |
| EtapaPipelineId | triagem \| entrevista \| teste \| proposta \| contratado | `src/components/recrutamento/pipelineEtapas.ts` |
| TomStatusCard | success \| info \| warning \| chart-4 \| chart-5 | `src/components/recrutamento/pipelineEtapas.ts` |
| FiltroStatusVaga | todas \| aberta \| fechada | `src/components/recrutamento/vagasComum.ts` |
| OrdenacaoVaga | recentes \| antigas \| candidatos \| titulo | `src/components/recrutamento/vagasComum.ts` |
| OPCOES_TIPO_CONTRATO | { valor: 'clt', rotulo: 'CLT' }, { valor: 'pj', rotulo: 'PJ' }, { valor: 'estagiario', rotulo: 'Estágio' }, { valor: 'temporario', rotulo: 'Temporário' }, { valor: 'intermitente', rotulo: 'Intermitente' }, { valor: 'aprendiz', rotulo: 'Aprendiz' }, | `src/components/recrutamento/vagasComum.ts` |
| ReportScheduleFrequency | diario \| semanal \| mensal | `src/components/relatorios/reportScheduleContract.ts` |
| REPORT_SCHEDULE_TYPES | 'lista_colaboradores', 'folha_resumo', 'ferias_proximas', 'afastamentos_ativos', 'indicadores_dp', | `src/components/relatorios/reportScheduleContract.ts` |
| SituacaoNr | aplicavel \| nao_aplicavel \| nao_avaliado | `src/components/sst/sstNrAvaliacao.ts` |
| SituacaoCertificado | todos \| valido \| a_vencer \| vencido \| vitalicio | `src/components/treinamentos/certificadosDerivacoes.ts` |
| SituacaoRealCertificado | valido \| a_vencer \| vencido \| vitalicio \| sem_validade | `src/components/treinamentos/certificadosDerivacoes.ts` |
| OrdenacaoCertificado | recentes \| antigos \| validade \| curso \| colaborador | `src/components/treinamentos/certificadosDerivacoes.ts` |
| TomInscricao | sucesso \| andamento \| inscrito \| alerta \| perigo \| neutro | `src/components/treinamentos/inscricoesDerivacoes.ts` |
| INSCRICOES_OPCOES_POR_PAGINA | 10, 25, 50 | `src/components/treinamentos/inscricoesDerivacoes.ts` |
| TomStatusTreinamento | success \| info \| warning \| teal \| neutral \| danger | `src/components/treinamentos/treinamentosDerivacoes.ts` |
| PeriodoTreinamento | todos \| mes \| 30d \| 90d \| ano | `src/components/treinamentos/treinamentosDerivacoes.ts` |
| OrdenacaoCatalogo | nome \| recentes \| carga \| obrigatorios | `src/components/treinamentos/treinamentosDerivacoes.ts` |
| ObrigatoriedadeFiltro | todas \| obrigatorio \| opcional | `src/components/treinamentos/treinamentosDerivacoes.ts` |
| TREINAMENTOS_OPCOES_POR_PAGINA | 5, 10, 20, 50 | `src/components/treinamentos/treinamentosDerivacoes.ts` |
| CATALOGO_OPCOES_POR_PAGINA | 6, 12, 24, 48 | `src/components/treinamentos/treinamentosDerivacoes.ts` |
| StatusTrilha | ativa \| inativa \| indefinido | `src/components/treinamentos/trilhasDerivacoes.ts` |
| TRILHAS_OPCOES_POR_PAGINA | 6, 9, 12, 24 | `src/components/treinamentos/trilhasDerivacoes.ts` |
| NIVEIS_TRILHA | { value: 'basico', label: 'Básico' }, { value: 'intermediario', label: 'Intermediário' }, { value: 'avancado', label: 'Avançado' }, | `src/components/treinamentos/trilhasDerivacoes.ts` |
| OPCOES_STATUS_TRILHA | { value: 'ativa', label: 'Ativa' }, { value: 'inativa', label: 'Inativa' }, | `src/components/treinamentos/trilhasDerivacoes.ts` |
| GrupoTurma | proximas \| andamento \| concluidas | `src/components/treinamentos/turmasDerivacoes.ts` |
| PeriodoTurma | todas \| proximas30 \| proximas90 \| mes \| ano | `src/components/treinamentos/turmasDerivacoes.ts` |
| OrdenacaoTurma | data_asc \| data_desc \| curso \| capacidade | `src/components/treinamentos/turmasDerivacoes.ts` |
| ModoPeriodo | semana \| mes | `src/components/turnos/turnosCalendario.ts` |
| VisualizacaoTurnos | semana \| mes \| lista | `src/components/turnos/turnosCalendario.ts` |
| RecorrenciaEscala | unica \| diaria \| semanal | `src/components/turnos/turnosCalendario.ts` |
| CORES_GRAFICO | 'hsl(var(--chart-1))', 'hsl(var(--chart-2))', 'hsl(var(--chart-3))', 'hsl(var(--chart-4))', 'hsl(var(--info))', 'hsl(var(--chart-5))', | `src/components/ui/coresGrafico.ts` |
| VarianteFilterChip | padrao \| compacto \| brilho | `src/components/ui/filter-chip.tsx` |
| TomChipBrilho | primary \| success \| warning \| destructive \| neutro | `src/components/ui/filter-chip.tsx` |
| StatusVariant | success \| warning \| error \| info \| default | `src/components/ui/status-badge.tsx` |
| WfNodeType | start \| end \| aprovador \| gateway_xor \| gateway_and \| email \| delay \| webhook | `src/components/workflows/workflowTypes.ts` |
| ESTADOS_CIVIS | { value: 'solteiro', label: 'Solteiro(a)' }, { value: 'casado', label: 'Casado(a)' }, { value: 'divorciado', label: 'Divorciado(a)' }, { value: 'viuvo', label: 'Viúvo(a)' }, { value: 'separado', label: 'Separado(a)' }, { value: 'uniao_estavel', label: 'União estável' }, | `src/constants/estadosCivis.ts` |
| RegimeTributario | simples_nacional \| lucro_presumido \| lucro_real \| mei | `src/constants/regimes.ts` |
| TipoRubrica | provento \| desconto \| informativa | `src/constants/rubricas.ts` |
| VINCULOS | 'clt', 'pj', 'estagiario', 'temporario', 'intermitente', 'aprendiz', 'representante' | `src/constants/vinculos.ts` |
| FERIAS_STATUS | 'solicitada', 'em_analise', 'aprovada', 'rejeitada', 'cancelada', 'agendada', 'em_gozo', 'concluida', 'pendente_aprovacao', 'vencida', | `src/constants/workflow-status.ts` |
| CICLO_AVALIACAO_STATUS | 'rascunho', 'ativo', 'em_andamento', 'concluido', 'cancelado', 'arquivado', | `src/constants/workflow-status.ts` |
| CICLO_AVALIACAO_TIPO | 'desempenho', '360', 'competencias', 'okr', 'pdi', 'experiencia', 'anual', 'semestral', 'trimestral', | `src/constants/workflow-status.ts` |
| FOLHA_STATUS | 'aberta', 'calculada', 'fechada', 'paga' | `src/constants/workflow-status.ts` |
| DESLIGAMENTO_STATUS | 'rascunho', 'pendente', 'em_andamento', 'aguardando_aprovacao', 'aprovado', 'rejeitado', 'calculado', 'em_homologacao', 'homologado', 'pago', 'concluido', 'finalizado', 'cancelado', | `src/constants/workflow-status.ts` |
| DESLIGAMENTO_ETAPA | 'iniciado', 'comunicacao', 'documentacao', 'calculo_rescisao', 'pagamento', 'homologacao', 'esocial', 'devolucao_equipamentos', 'revogacao_acessos', 'concluido', | `src/constants/workflow-status.ts` |
| FALTA_STATUS | 'pendente', 'justificada', 'abonada', 'injustificada', 'em_analise', 'rejeitada' | `src/constants/workflow-status.ts` |
| FALTA_TIPO | 'atestado_medico', 'falta_injustificada', 'falta_justificada', 'licenca', 'ausencia_parcial', 'atraso', 'saida_antecipada', 'luto', 'casamento', 'doacao_sangue', 'servico_militar', 'doenca_familiar', 'maternidade', 'paternidade', 'outros', | `src/constants/workflow-status.ts` |
| FOLHA_TIPO | 'mensal', '13_primeira', '13_segunda', 'ferias', 'rescisao', 'adiantamento', 'complementar', 'pro_labore', | `src/constants/workflow-status.ts` |
| NOTIFICACAO_TIPO | 'info', 'sucesso', 'aviso', 'erro', 'sistema', 'ponto', 'ferias', 'folha', 'beneficio', 'documento', 'avaliacao', 'treinamento', 'admissao', 'desligamento', | `src/constants/workflow-status.ts` |
| PDI_STATUS | 'rascunho', 'ativo', 'em_andamento', 'pausado', 'concluido', 'cancelado', 'vencido', | `src/constants/workflow-status.ts` |
| PESQUISA_STATUS | 'rascunho', 'ativa', 'encerrada', 'arquivada', 'cancelada' | `src/constants/workflow-status.ts` |
| PESQUISA_TIPO | 'clima', 'engajamento', 'enps', 'pulse', 'saida', 'onboarding', '360', 'ad_hoc' | `src/constants/workflow-status.ts` |
| AJUSTE_PONTO_STATUS | 'pendente', 'em_analise', 'aprovada', 'rejeitada', 'cancelada', 'estornada', | `src/constants/workflow-status.ts` |
| VAGA_STATUS | 'rascunho', 'aberta', 'pausada', 'encerrada', 'preenchida', 'cancelada', 'arquivada', | `src/constants/workflow-status.ts` |
| AppRole | admin \| gestor \| rh \| user \| supervisor \| coordenador | `src/contexts/AuthContext.tsx` |
| RolesStatus | loading \| success \| error | `src/contexts/AuthContext.tsx` |
| CHAVE_ACESSO_BANCARIO | 'manutencao-observabilidade', 'acesso-bancario' | `src/hooks/useAcessoBancarioAuditoria.ts` |
| NivelAlertaPreditivo | critica \| alta \| media | `src/hooks/useAlertasPreditivos.ts` |
| CHAVE_AUDIT_CONFIG | 'dp-audit-config' | `src/hooks/useAuditConfig.ts` |
| MotivoRecusa | sem-empresa \| fase-bloqueada \| ja-concluido \| confirmacao-invalida \| producao-exige-admin | `src/hooks/useBackupRunbook.ts` |
| SeveridadeContrato | vencido \| critico \| atencao \| ok | `src/hooks/useContratosVencendo.ts` |
| CHAVE_CATALOGO | 'dp-data-catalog' | `src/hooks/useDataCatalog.ts` |
| CHAVE_PAPEIS_DP | 'dp-user-roles', 'todos' | `src/hooks/useDpUserRoles.ts` |
| CHAVE_PAPEIS_LEGADOS | 'user-roles-list' | `src/hooks/useDpUserRoles.ts` |
| EmpresaModo | consolidado \| empresa_unica | `src/hooks/useEmpresas.ts` |
| STATUS_BACKUP_VALIDO | 'success', 'partial' | `src/hooks/useEnvironments.ts` |
| ExportacaoAcao | colaboradores \| folha | `src/hooks/useExportacaoDados.ts` |
| ExportacaoFormato | csv \| json | `src/hooks/useExportacaoDados.ts` |
| AuditoriaEvento | CALCULO \| CONFERENCIA \| ESOCIAL \| AJUSTE | `src/hooks/useFolhaAuditoria.ts` |
| AuditoriaSeveridade | INFO \| AVISO \| ERRO \| CRITICO | `src/hooks/useFolhaAuditoria.ts` |
| CHAVE_JORNADAS | 'onboarding-list' | `src/hooks/useJornadaOnboarding.ts` |
| CHAVE_KITS | 'onboarding-kits' | `src/hooks/useJornadaOnboarding.ts` |
| CHAVE_ESTADO_MANUTENCAO | 'manutencao-observabilidade', 'estado' | `src/hooks/useManutencaoRotinas.ts` |
| CHAVE_CONFIG_MCP | 'dp-mcp-config' | `src/hooks/useMcpConfig.ts` |
| CHAVE_NINEBOX_HOMOLOGACAO | 'manutencao-observabilidade', 'ninebox-homologacao' | `src/hooks/useNineboxHomologacao.ts` |
| CHAVE_ADVISORS | 'dp-security-advisors' | `src/hooks/useObservabilidadeDp.ts` |
| CHAVE_SLOW_QUERIES | 'dp-slow-queries' | `src/hooks/useObservabilidadeDp.ts` |
| PendenciaChave | ponto \| onboarding \| aso \| documentos | `src/hooks/usePendenciasColaborador.ts` |
| EstadoPermissoes | loading \| success \| error | `src/hooks/usePermissions.ts` |
| ProximoEventoBadgeTone | info \| success \| warning | `src/hooks/useProximosEventos.ts` |
| TIPOS_PROGRAMA_SST | 'PGR', 'PCMSO', 'LTCAT', 'PPP' | `src/hooks/useSstProgramas.ts` |
| CATEGORIAS_RISCO | 'Físico', 'Químico', 'Biológico', 'Ergonômico', 'Acidente' | `src/hooks/useSstRiscos.ts` |
| Locale | pt-BR \| en-US \| es-ES | `src/hooks/useTranslation.ts` |
| SEVERIDADES_CRITICAS_FERIAS | 'DOBRA_VENCIDA', 'DOBRA_IMINENTE_30', 'DOBRA_IMINENTE_60', 'PAGAMENTO_ATRASADO_ART_145', | `src/hooks/ferias/useAlertasCriticosFerias.ts` |
| SeveridadePagamento | ok \| atencao \| critico \| violacao_grave | `src/hooks/ferias/useAlertasPagamentoD2.ts` |
| MotivoBloqueio13 | ja_solicitado \| enviado_contabilidade \| prazo_expirado \| duplicidade_no_ano \| sem_dados | `src/hooks/ferias/useElegibilidadeAdiantamento13.ts` |
| ProgramacaoStatus | rascunho \| sugerido_gestor \| aprovado_gestor \| aprovado_rh \| convertido \| rejeitado \| cancelado | `src/hooks/ferias/useProgramacaoFerias.ts` |
| SituacaoReconciliacao | ok \| divergente \| pendente_envio | `src/hooks/ferias/useReconciliacaoFolha.ts` |
| TONS_AVATAR | 'bg-primary/20 text-primary', 'bg-info/20 text-info', 'bg-success/20 text-success', 'bg-xp/20 text-xp', 'bg-warning/20 text-warning', | `src/lib/avatarTons.ts` |
| CircuitState | CLOSED \| OPEN \| HALF_OPEN | `src/lib/circuitBreaker.ts` |
| DialogSize | sm \| md \| lg \| xl | `src/lib/larguraJanela.ts` |
| MotionReducedMode | user \| never | `src/lib/motionMode.ts` |
| FaixaIdade | proibida \| aprendiz \| livre | `src/lib/regrasTrabalhistas.ts` |
| TipoColuna | id \| numero \| booleano \| data \| competencia \| json \| lista \| texto | `src/mocks/gestaoMock/esquema.ts` |
| ROTAS_GESTAO_EXCLUIDAS | '/sst/colaborador', // dossiê do colaborador → já vem do colaboradoresMock '/sst/portal', | `src/mocks/gestaoMock/gate.ts` |
| ROTAS_LAYOUT_MOCK | '/ponto', '/horas-extras', '/banco-horas', '/turnos', '/escalas', '/ferias', '/afastamentos', '/feriados', '/controle-acesso', | `src/mocks/layoutMock/index.ts` |
| NULLABLE_TEXT_FIELDS | 'nome_social', 'telefone', 'celular', 'nome_pai', 'cep', 'logradouro', 'numero', 'complemento', 'bairro', 'cidade', 'uf', 'matricula', 'banco_codigo', 'agencia', 'conta', 'pix_chave', 'rg', 'rg_orgao_emissor', 'pis_pasep', 'ctps_numero', 'ctps_serie', 'insalubridade_grau', | `src/pages/colaboradorPayload.ts` |
| STATUS_ENCERRAVEIS | 'aberta', 'calculada' | `src/pages/folhaResumo.ts` |
| EstadoConexaoGateway | ativo \| pronto_para_ativar \| pendente \| desconhecido | `src/schemas/gatewayMcp.ts` |
| PADROES_CHAVE_SENSIVEL | 'token', 'key', 'api_key', 'secret', 'password', 'senha', 'pwd', 'bearer', 'credential', 'credencial', 'url', | `src/schemas/gatewayMcp.ts` |
| SENSIBILIDADES_PII | 'publico', 'interno', 'confidencial', 'sensivel', 'critico' | `src/schemas/governancaDados.ts` |
| BASES_LEGAIS_LGPD | 'consentimento', 'cumprimento_obrigacao_legal', 'execucao_contrato', 'exercicio_direitos', 'protecao_vida', 'tutela_saude', 'legitimo_interesse', 'protecao_credito', | `src/schemas/governancaDados.ts` |
| TITULARES_DADOS | 'colaborador', 'candidato', 'dependente', 'terceiro' | `src/schemas/governancaDados.ts` |
| PAPEIS_DP | 'colaborador', 'gestor', 'rh', 'auditoria', 'admin', 'dpo', | `src/schemas/papeisAcesso.ts` |
| TABELAS_TRILHA_ADMISSAO | 'admissoes', 'onboarding_colaborador', 'onboarding_tarefas' | `src/services/auditoriaAdmissoesService.ts` |
| ThreadStatus | aberto \| respondido \| resolvido \| arquivado | `src/services/canalContabilidadeService.ts` |
| ThreadCategoria | folha \| esocial \| admissao \| rescisao \| tributos \| ferias \| outro | `src/services/canalContabilidadeService.ts` |
| ThreadPrioridade | baixa \| normal \| alta \| urgente | `src/services/canalContabilidadeService.ts` |
| AutorTipo | rh \| contabilidade \| sistema | `src/services/canalContabilidadeService.ts` |
| CatalogoTabela | cbo \| cnae | `src/services/catalogoReferenciaService.ts` |
| STATUS_CONSIGNADO | 'ativo', 'quitado', 'suspenso', 'cancelado' | `src/services/consignadoService.ts` |
| TipoContrato | clt_indeterminado \| clt_experiencia \| clt_determinado \| estagio \| pj \| temporario \| intermitente \| jovem_aprendiz | `src/services/contratoTemplateService.ts` |
| DespesaStatus | rascunho \| pendente \| aprovado \| rejeitado \| integrado_folha \| pago \| cancelado | `src/services/despesaService.ts` |
| DespesaTipo | reembolso \| adiantamento \| despesa_viagem \| material \| alimentacao \| transporte \| outro | `src/services/despesaService.ts` |
| STATUS_FOLHA_ACEITA_DESPESA | 'aberta', 'calculada' | `src/services/despesaService.ts` |
| DomainType | cbo \| cnae \| irrf \| inss \| feriados \| rubricas | `src/services/dominioService.ts` |
| TipoChavePix | cpf \| cnpj \| email \| telefone \| evp \| aleatoria | `src/services/edgeFunctionsService.ts` |
| PerfilConvidavel | admin \| gestor \| rh \| supervisor \| coordenador | `src/services/edgeFunctionsService.ts` |
| LogLevel | info \| warn \| error \| fatal | `src/services/loggerService.ts` |
| PiiAcao | select \| export \| print \| download | `src/services/piiAccessLogService.ts` |
| SEQUENCIA_HOMOLOGACAO | 'rh', 'financeiro', 'juridico', 'colaborador' | `src/services/rescisaoService.ts` |
| SituacaoEspelho | revogado \| assinado \| pendente | `src/services/ponto/espelhosAssinadosService.ts` |
| VinculoMetodo | cpf \| pis \| matricula \| manual | `src/services/relogio/vinculosService.ts` |
| TIPOS_DIA_RELOGIO | 'normal', 'feriado', 'compensado', 'folga', 'falta', 'atestado', 'ferias', 'licenca', | `src/services/relogio/vinculosService.ts` |
| TipoAgenteNocivo | fisico \| quimico \| biologico \| ergonomico | `src/services/sst/documentosTecnicosService.ts` |
| TRAINING_IMAGES_MIME_TYPES | 'image/webp', 'image/png', 'image/jpeg' | `src/services/trainingImages/config.ts` |
| TrainingContentType | course \| learning_path \| training_session \| certificate | `src/services/trainingImages/types.ts` |
| TrainingCoverFormat | quadrada \| faixa \| miniatura | `src/services/trainingImages/types.ts` |
| TrainingImageStatus | pending \| processing \| succeeded \| failed \| disabled | `src/services/trainingImages/types.ts` |
| AdiantamentoStatus | pendente \| aprovado \| rejeitado \| pago \| cancelado | `src/types/descontos.ts` |
| PcsAderencia | abaixo_mercado \| alinhado \| acima_mercado \| sem_referencia | `src/types/pcs.ts` |
| PcsSituacao | abaixo_faixa \| dentro_faixa \| acima_faixa | `src/types/pcs.ts` |
| PCS_STATUS | 'rascunho', 'em_avaliacao', 'ativo', 'arquivado' | `src/types/pcs.ts` |
| TimelineEventType | vinculo \| salario \| contrato \| cargo \| promocao \| transferencia \| ferias \| afastamento \| treinamento \| avaliacao \| onboarding \| medida_disciplinar \| desligamento \| auditoria | `src/types/timelineEvent.ts` |
| DocFileKind | pdf \| image \| word \| excel \| archive \| unknown | `src/utils/documentFileType.ts` |
| SignedFileType | application/pdf \| image/jpeg \| image/png \| image/webp \| image/heic \| application/x-pkcs12 | `src/utils/fileSignature.ts` |
| … +39 linhas — lista completa em `context.json` | | |

## F. Validações de entrada

### F.1 Schemas Zod

- **schema** (`src/components/afastamentos/AfastamentoForm.tsx`, z.object):
  ```ts
  { colaborador_id: z.string().min(1, 'Colaborador é obrigatório'), tipo: z.string().min(1, 'Tipo é obrigatório'), data_inicio: z.string().min(1, 'Data de início é obrigatória'), data_fim_prevista: z.string().min(1, 'Data de fim é obrigatória'), cid_id: z.string().optional(), nome_medico: z.string().optional(), crm_medico: z.string().optional(), observacoes: z.string().optional(), status: z.string().default('ativo'), data_pericia: z.string().optional().nullable(), local_pericia: z.string().optional().nullable(), numero_beneficio: z.string().optional().nullable(), }
  ```
- **catSchema** (`src/pages/AdminCatPage.tsx`, z.object):
  ```ts
  { colaborador_id: z.string().uuid('Colaborador obrigatório'), data_acidente: z.string().min(1, 'Data obrigatória'), hora_acidente: z.string().optional(), tipo_acidente: z.enum(['tipico', 'trajeto', 'doenca_ocupacional'], { error: 'Tipo de acidente obrigatório' }), tipo_cat: z.enum(['inicial', 'reabertura', 'comunicacao_obito']), cid_principal: z.string().min(3, 'CID obrigatório').max(10), parte_corpo_atingida: z.string().optional(), agente_causador: z.string().optional(), local_acidente: z.string().optional(), tipo_local: z.enum(['estabelecimento_empregador', 'via_publica', 'area_rural', 'outros']).optional(), situacao_geradora: z.string().optional(), minutos_trabalhados_antes: numeroOpcional, houve_afastamento: z.boolean().default(false), dias_afastamento_estimado: numeroOpcional, houve_o …
  ```
- **extintorSchema** (`src/pages/AdminExtintoresPage.tsx`, z.object):
  ```ts
  { codigo_patrimonio: z.string().trim().min(1).max(50), tipo: z.enum(['AGUA', 'PO_QUIMICO_ABC', 'PO_QUIMICO_BC', 'CO2', 'ESPUMA', 'CLASSE_K']), capacidade_kg: z.number().positive().max(999), localizacao: z.string().trim().min(1).max(255), data_proxima_recarga: z.string().min(1), data_proximo_teste_hidrostatico: z.string().min(1), }
  ```
- **colaboradorFormSchema** (`src/pages/colaboradorFormSchema.ts`, z.object):
  ```ts
  { // Geral nome_completo: z.string().min(3, 'Nome deve ter no mínimo 3 caracteres'), nome_social: z.string().optional(), // Item colaborado-0312: contava só 11 caracteres, então um CPF com dígito // verificador errado passava no formulário. Mesmo validador de `colaboradorSchema`. cpf: z .string() .length(11, 'CPF inválido') .refine((v) => validarCPF(v), 'CPF inválido'), email: z.string().email('Email inválido').optional().or(z.literal('')), telefone: z.string().optional(), celular: z.string().optional(), data_nascimento: z.string().min(1, 'Data de nascimento obrigatória'), sexo: z.enum(['masculino', 'feminino']).default('masculino'), estado_civil: z.enum(ESTADOS_CIVIS_VALORES).default('solteiro'), nome_mae: z.string().min(1, 'Nome da mãe obrigatório'), nome_pai: z.string().optional(), // E …
  ```
  - Regras cruzadas (refine): “CPF inválido”
- **admissaoSchema** (`src/schemas/admissao.ts`, z.object):
  ```ts
  { nome: z.string().min(3, 'Nome deve ter no mínimo 3 caracteres'), // Etapa 139 do QA: opcional (nullish), mas validado quando preenchido. cpf: z .string() .nullish() .refine((v) => !v || validarCPF(v), 'CPF inválido'), email: z.string().email('Email inválido').nullish().or(z.literal('')), telefone: z.string().nullish(), cargo: z.string().min(1, 'Cargo obrigatório'), departamento: z.string().min(1, 'Departamento obrigatório'), data_prevista: z.string().min(1, 'Data prevista obrigatória'), salario_proposto: z.number().min(0, 'Salário deve ser positivo'), empresa_id: uuidPg().optional(), observacoes: z.string().nullish(), }
  ```
  - Regras cruzadas (refine): “CPF inválido”
- **afastamentoSchema** (`src/schemas/afastamento.ts`, z.object):
  ```ts
  { colaborador_id: uuidPg('Colaborador obrigatório'), tipo: z.string().min(1, 'Tipo de afastamento obrigatório'), data_inicio: z.string().min(1, 'Data de início obrigatória'), data_fim_prevista: z.string().min(1, 'Data de fim prevista obrigatória'), cid_id: uuidPg('CID inválido').optional(), cid_descricao: z.string().optional(), medico_nome: z.string().optional(), nome_medico: z.string().optional(), medico_crm: z.string().optional(), crm_medico: z.string().optional(), observacoes: z.string().optional(), empresa_id: uuidPg().optional(), }
  ```
- **beneficioSchema** (`src/schemas/beneficio.ts`, z.object):
  ```ts
  { nome: z.string().min(2, 'Nome do benefício obrigatório'), tipo: z.string().optional(), valor: z.number().min(0).optional(), descricao: z.string().optional(), ativo: z.boolean().default(true), empresa_id: uuidPg().optional(), }
  ```
- **cargoSchema** (`src/schemas/cargo.ts`, z.object):
  ```ts
  { nome: z.string().min(2, 'Nome do cargo obrigatório'), cbo: z.string().optional(), departamento_id: uuidPg().optional(), salario_base: z.number().min(0).optional(), ativo: z.boolean().default(true), empresa_id: uuidPg().optional(), }
  ```
- **colaboradorSchema** (`src/schemas/colaborador.ts`, z.object):
  ```ts
  { nome_completo: z.string().min(3, 'Nome deve ter no mínimo 3 caracteres'), // Etapa 139 do QA: valida os dois dígitos verificadores (antes só contava 11 caracteres). cpf: z .string() .min(11, 'CPF inválido') .refine((v) => validarCPF(v), 'CPF inválido'), data_nascimento: z.string().min(1, 'Data de nascimento obrigatória'), sexo: z.enum(['masculino', 'feminino']), estado_civil: z.enum(ESTADOS_CIVIS_VALORES), nome_mae: z.string().min(3, 'Nome da mãe obrigatório'), nome_pai: z.string().optional(), rg: z.string().optional(), // PIS é opcional, mas quando preenchido precisa ser válido. pis_pasep: z .string() .optional() .refine((v) => !v || validarPIS(v), 'PIS/PASEP inválido'), email: z.string().email('Email inválido').optional().or(z.literal('')), telefone: z.string().optional(), celular: z.s …
  ```
  - Regras cruzadas (refine): “CPF inválido” · “PIS/PASEP inválido”
- **dataISO** (`src/schemas/colaboradorDetalhes.ts`, z.string):
  ```ts
  
  ```
- **dependenteSchema** (`src/schemas/colaboradorDetalhes.ts`, z.object):
  ```ts
  { colaborador_id: uuid, nome: z.string().min(1).max(200), cpf: z .string() .regex(/^\d{11}$/, 'CPF deve ter 11 dígitos') .nullable() .optional(), data_nascimento: dataISO.nullable().optional(), data_inicio_vigencia: dataISO.nullable().optional(), grau_parentesco: z.string().max(50).nullable().optional(), parentesco: z.string().max(50), relacionamento_id: z.number().int().nullable().optional(), genero_documento_id: z.number().int().nullable().optional(), }
  ```
- **contatoEmergenciaSchema** (`src/schemas/colaboradorDetalhes.ts`, z.object):
  ```ts
  { colaborador_id: uuid, nome: z.string().min(1).max(200), parentesco: z.string().max(50).nullable().optional(), relacionamento_id: z.number().int().nullable().optional(), telefone: z.string().max(20).nullable().optional(), telefone_trabalho: z.string().max(20).nullable().optional(), celular: z.string().max(20).nullable().optional(), email: z.string().email('E-mail inválido').max(320).nullable().optional(), }
  ```
- **historicoSalarialSchema** (`src/schemas/colaboradorDetalhes.ts`, z.object):
  ```ts
  { colaborador_id: uuid, empresa_id: uuid.nullable().optional(), data_vigencia: dataISO, motivo: z.string().min(1).max(300), salario_anterior: z.number().min(0).nullable().optional(), salario_novo: z.number().positive('Salário deve ser positivo'), cargo_anterior: z.string().max(150).nullable().optional(), cargo_novo: z.string().max(150).nullable().optional(), departamento_anterior: z.string().max(150).nullable().optional(), departamento_novo: z.string().max(150).nullable().optional(), }
  ```
- **asoSchema** (`src/schemas/colaboradorDetalhes.ts`, z.object):
  ```ts
  { colaborador_id: uuid, empresa_id: uuid.nullable().optional(), tipo: z.string().min(1).max(50), data_exame: dataISO, data_validade: dataISO.nullable().optional(), resultado: z.string().max(100).nullable().optional(), status: z.string().max(50).optional(), clinica: z.string().max(200).nullable().optional(), medico_nome: z.string().max(200).nullable().optional(), medico_crm: z.string().max(20).nullable().optional(), }
  ```
- **formacaoSchema** (`src/schemas/colaboradorDetalhes.ts`, z.object):
  ```ts
  { colaborador_id: uuid, curso: z.string().max(200).nullable().optional(), instituicao: z.string().max(200).nullable().optional(), situacao: z.string().max(50).nullable().optional(), tipo_escolaridade: z.string().max(50).nullable().optional(), ano_conclusao: z.number().int().min(1900).max(2100).nullable().optional(), }
  ```
- **dadosEstrangeiroSchema** (`src/schemas/colaboradorDetalhes.ts`, z.object):
  ```ts
  { colaborador_id: uuid, pais_origem: z.string().max(100).nullable().optional(), tipo_visto: z.string().max(50).nullable().optional(), tempo_residencia: z.string().max(50).nullable().optional(), condicao_ingresso: z.string().max(100).nullable().optional(), data_chegada: dataISO.nullable().optional(), data_naturalizacao: dataISO.nullable().optional(), }
  ```
- **deficienciaSchema** (`src/schemas/colaboradorDetalhes.ts`, z.object):
  ```ts
  { colaborador_id: uuid, tipo: z.string().min(1).max(100), cid: z.string().max(10).nullable().optional(), laudo_url: z.string().url('URL de laudo inválida').nullable().optional(), descricao: z.string().max(1000).nullable().optional(), observacoes: z.string().max(1000).nullable().optional(), }
  ```
- **periodoExperienciaSchema** (`src/schemas/colaboradorDetalhes.ts`, z.object, encadeia superRefine):
  ```ts
  { colaborador_id: uuid, data_inicio: dataISO, primeira_etapa_fim: dataISO.nullable().optional(), segunda_etapa_fim: dataISO.nullable().optional(), dias_total: z.number().int().min(1).nullable().optional(), tipo: z.string().max(50).nullable().optional(), status: z.string().max(50).nullable().optional(), }
  ```
  - Regras cruzadas (refine): “Contrato de experiência não pode passar de ${LIMITE_DIAS_EXPERIENCIA} dias (art. 445 da CLT)”
- **anotacaoSchema** (`src/schemas/colaboradorDetalhes.ts`, z.object):
  ```ts
  { colaborador_id: uuid, titulo: z.string().min(1).max(300), conteudo: z.string().max(5000).nullable().optional(), data: dataISO.nullable().optional(), tipo: z.string().max(50).nullable().optional(), }
  ```
- **timeSchema** (`src/schemas/colaboradorDetalhes.ts`, z.object):
  ```ts
  { empresa_id: uuid, nome: z.string().min(1).max(200), descricao: z.string().max(1000).nullable().optional(), departamento_id: uuid.nullable().optional(), lider_id: uuid.nullable().optional(), }
  ```
- **webhookConfigSchema** (`src/schemas/colaboradorDetalhes.ts`, z.object):
  ```ts
  { empresa_id: uuid.nullable().optional(), url: z .string() .url('URL de webhook inválida') .max(2048) .refine((u) => u.startsWith('https://'), 'Webhook exige HTTPS (SSRF/javascript: bloqueados)'), eventos: z.array(z.string().max(100)).max(50).optional(), secret: z.string().max(200).nullable().optional(), }
  ```
  - Regras cruzadas (refine): “Webhook exige HTTPS (SSRF/javascript: bloqueados)”
- **feriasColetivaSchema** (`src/schemas/colaboradorDetalhes.ts`, z.object):
  ```ts
  { empresa_id: uuid, data_inicio: dataISO, data_fim: dataISO, dias: z.number().int().min(1).max(30, 'Férias coletivas máx. 30 dias por período'), justificativa: z.string().max(1000).nullable().optional(), departamentos: z.array(z.string().max(150)).max(100).nullable().optional(), status: z.string().max(50).nullable().optional(), }
  ```
- **campoCustomizadoSchema** (`src/schemas/colaboradorDetalhes.ts`, z.object):
  ```ts
  { empresa_id: uuid.nullable().optional(), nome: z.string().min(1).max(200), tipo: z.string().max(50).optional(), secao: z.string().max(100).nullable().optional(), ordem: z.number().int().min(0).nullable().optional(), }
  ```
- **metricasSchema** (`src/schemas/common.ts`, z.object):
  ```ts
  { empresaId: uuidPg('ID da empresa deve ser um UUID válido'), }
  ```
- **webhookSchema** (`src/schemas/common.ts`, z.object, encadeia refine):
  ```ts
  { event_id: z.string().min(1, 'event_id é obrigatório para idempotência').max(128), event: z.string().min(1, 'Evento é obrigatório').max(128), data: z.record(z.string(), z.unknown()), timestamp: z.string().datetime().optional(), version: z.enum(['v1', 'v2']).optional().default('v1'), }
  ```
  - Regras cruzadas (refine): “timestamp é obrigatório na v2”
- **healthcheckSchema** (`src/schemas/common.ts`, z.object):
  ```ts
  {}
  ```
- **cnpjSchema** (`src/schemas/common.ts`, z.object):
  ```ts
  { // Espelha supabase/functions/_shared/schemas/common.ts: o regex confere a // forma, o refine confere o dígito verificador. cnpj: z .string() .regex(/^\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}$/, 'CNPJ inválido') .refine(validarCNPJ, 'CNPJ inválido (dígito verificador não confere)'), }
  ```
  - Regras cruzadas (refine): “CNPJ inválido (dígito verificador não confere)”
- **holeriteSchema** (`src/schemas/common.ts`, z.object):
  ```ts
  { colaboradorId: uuidPg('ID do colaborador deve ser um UUID válido'), competencia: z .string() .regex(/^\d{4}-(?:0[1-9]|1[0-2])$/, 'Competência deve estar no formato AAAA-MM') // O schema valida a FORMA da competência, não a homologação da tabela. // Antes era `startsWith('2025-') || startsWith('2026-')`: a virada do // exercício derrubava a geração de holerite com 400 antes de qualquer // cálculo, e publicar as faixas do novo ano em `faixas_inss`/`faixas_irrf` // não resolvia. Quem recusa exercício sem tabela homologada é o motor // (_shared/inss.ts e _shared/irrf.ts), com mensagem que diz qual tabela falta. .refine((value) => Number(value.slice(0, 4)) >= 2025, { message: 'Competência anterior a 2025 não é suportada', }), }
  ```
  - Regras cruzadas (refine): “Competência anterior a 2025 não é suportada”
- **calcularFolhaSchema** (`src/schemas/common.ts`, z.object):
  ```ts
  { empresa_id: uuidPg('ID da empresa inválido'), competencia: z.string().regex(/^\d{4}-(?:0[1-9]|1[0-2])$/, 'Formato de competência inválido (AAAA-MM)'), }
  ```
- **notificacaoSchema** (`src/schemas/common.ts`, z.discriminatedUnion):
  ```ts
  'action', [ z .object({ action: z.literal('enviar'), empresaId: uuidPg(), tipo: z.enum(['info', 'aviso', 'erro', 'sucesso']).default('info'), destinatarios: z .array(z.object({ user_id: uuidPg() }).strict()) .min(1) .max(500), assunto: z.string().trim().min(1).max(200), conteudo: z.string().trim().min(1).max(5000), }) .strict(), z .object({ action: z.literal('listar'), empresaId: uuidPg().optional(), }) .strict(), ]
  ```
- **auditoriaSchema** (`src/schemas/common.ts`, z.object):
  ```ts
  { action: z.enum(['registrar', 'listar', 'resumo']), empresaId: uuidPg().optional(), data: z .object({ acao: z.string(), entidade: z.string(), entidade_id: z.string().optional(), usuario_id: z.string().optional(), usuario_nome: z.string().optional(), descricao: z.string().optional(), dados_anteriores: z.unknown().optional(), dados_novos: z.unknown().optional(), ip_address: z.union([z.ipv4(), z.ipv6()]).optional(), data_inicio: z.string().datetime().optional(), data_fim: z.string().datetime().optional(), }) .optional(), }
  ```
- **dataISO** (`src/schemas/cursos.ts`, z.string):
  ```ts
  
  ```
- **cursoSchema** (`src/schemas/cursos.ts`, z.object):
  ```ts
  { empresa_id: uuid.nullable().optional(), nome: z.string().min(1).max(300), descricao: z.string().max(5000).nullable().optional(), categoria: z.string().max(100).nullable().optional(), modalidade: z.string().max(50).nullable().optional(), carga_horaria: z.number().min(0).max(2000).nullable().optional(), nr_relacionada: z.string().max(50).nullable().optional(), obrigatorio: z.boolean().nullable().optional(), ativo: z.boolean().nullable().optional(), }
  ```
- **trilhaSchema** (`src/schemas/cursos.ts`, z.object):
  ```ts
  { empresa_id: uuid.nullable().optional(), nome: z.string().min(1).max(300), descricao: z.string().max(5000).nullable().optional(), nivel: z.string().max(50).nullable().optional(), ativo: z.boolean().nullable().optional(), }
  ```
- **inscricaoCursoSchema** (`src/schemas/cursos.ts`, z.object):
  ```ts
  { colaborador_id: uuid, curso_id: uuid, empresa_id: uuid.nullable().optional(), status: z.string().max(50).nullable().optional(), data_inicio: dataISO.nullable().optional(), data_conclusao: dataISO.nullable().optional(), nota: z.number().min(0).max(10).nullable().optional(), certificado_url: z.string().max(2048).nullable().optional(), }
  ```
- **trilhaCursoSchema** (`src/schemas/cursos.ts`, z.object):
  ```ts
  { trilha_id: uuid, curso_id: uuid, ordem: z.number().int().min(0).nullable().optional(), obrigatorio: z.boolean().nullable().optional(), }
  ```
- **departamentoSchema** (`src/schemas/departamento.ts`, z.object):
  ```ts
  { nome: z.string().min(2, 'Nome do departamento obrigatório'), // departamentos não tem coluna descricao — era campo fantasma no schema. responsavel_id: uuidPg().optional(), gestor_id: uuidPg().optional(), departamento_pai_id: uuidPg().optional(), codigo_centro_custo: z.string().optional(), empresa_id: uuidPg().optional(), ativo: z.boolean().default(true), }
  ```
- **documentoSchema** (`src/schemas/documento.ts`, z.object):
  ```ts
  { nome: z.string().min(1, 'Nome do documento obrigatório'), tipo: z.string().min(1, 'Tipo do documento obrigatório'), colaborador_id: uuidPg().optional(), url: z.string().optional(), observacoes: z.string().optional(), }
  ```
- **empresaSchema** (`src/schemas/empresa.ts`, z.object):
  ```ts
  { razao_social: z.string().min(3, 'Razão social deve ter no mínimo 3 caracteres'), nome_fantasia: z.string().optional(), // `min(14)` só contava caracteres: CNPJ com dígito verificador errado entrava // no cadastro e só era recusado depois, no eSocial/DCTFWeb. Mesmo tratamento // que `colaborador.ts` já dá a CPF e PIS (etapa 139). cnpj: z.string().refine(validarCNPJ, 'CNPJ inválido (dígito verificador não confere)'), inscricao_estadual: z.string().optional(), cnae: z.string().optional(), email: z.string().email('Email inválido').optional().or(z.literal('')), telefone: z.string().optional(), cep: z.string().optional(), logradouro: z.string().optional(), numero: z.string().optional(), bairro: z.string().optional(), cidade: z.string().optional(), uf: z.string().max(2).optional(), ativa: z.boo …
  ```
  - Regras cruzadas (refine): “CNPJ inválido (dígito verificador não confere)”
- **feriasSchemaBase** (`src/schemas/ferias.ts`, z.object):
  ```ts
  { colaborador_id: uuidPg('Colaborador obrigatório'), periodo_aquisitivo_id: uuidPg('Período aquisitivo obrigatório').optional(), data_inicio: z.string().min(1, 'Data de início obrigatória'), data_fim: z.string().min(1, 'Data de fim obrigatória'), dias_gozo: z.number().min(5, 'Mínimo de 5 dias por período (Art. 134 §1º CLT)').max(30, 'Máximo de 30 dias'), dias_abono: z.number().min(0).max(10, 'Abono pecuniário máximo: 10 dias (Art. 143 CLT)').default(0), observacoes: z.string().optional(), empresa_id: uuidPg().optional(), }
  ```
- **folhaSchema** (`src/schemas/folha.ts`, z.object):
  ```ts
  { competencia: z.string().regex(/^\d{4}-(?:0[1-9]|1[0-2])$/, 'Competência deve estar no formato AAAA-MM'), empresa_id: uuidPg().optional(), status: z.enum(FOLHA_STATUS).default('aberta'), }
  ```
- **catalogoEntradaSchema** (`src/schemas/governancaDados.ts`, z.object, encadeia superRefine):
  ```ts
  camposCatalogo
  ```
- **catalogoEdicaoSchema** (`src/schemas/governancaDados.ts`, z.object, encadeia superRefine):
  ```ts
  { ...camposCatalogo, retention_days_anterior: z.number().int().nullable(), justificativa: z.string().trim().max(1000, 'Justificativa longa demais'), }
  ```
- **auditoriaConfigSchema** (`src/schemas/governancaDados.ts`, z.object, encadeia superRefine):
  ```ts
  { table_name: z.string().trim().min(1, 'Tabela obrigatória').max(120, 'Nome de tabela longo demais'), audit_reads: z.boolean(), audit_writes: z.boolean(), audit_ddl: z.boolean(), enabled: z.boolean(), notes: z.string().trim().max(1000, 'Observação longa demais').nullable(), }
  ```
- **dataISO** (`src/schemas/recrutamento.ts`, z.string):
  ```ts
  
  ```
- **vagaSchema** (`src/schemas/recrutamento.ts`, z.object):
  ```ts
  { empresa_id: uuid.nullable().optional(), titulo: z.string().min(1).max(200), cargo: z.string().max(200).nullable().optional(), departamento: z.string().max(200).nullable().optional(), descricao: z.string().max(10000).nullable().optional(), requisitos: z.string().max(10000).nullable().optional(), beneficios_oferecidos: z.string().max(5000).nullable().optional(), modalidade: z.string().max(50).nullable().optional(), tipo_contrato: z.enum(['clt', 'pj', 'estagiario', 'temporario', 'intermitente', 'aprendiz']).nullable().optional(), quantidade: z.number().int().min(1).nullable().optional(), faixa_salarial_min: z.number().min(0).nullable().optional(), faixa_salarial_max: z.number().min(0).nullable().optional(), responsavel_id: uuid.nullable().optional(), data_abertura: dataISO.nullable().option …
  ```
- **candidatoSchema** (`src/schemas/recrutamento.ts`, z.object):
  ```ts
  { empresa_id: uuid.nullable().optional(), nome: z.string().min(1).max(200), email: z.string().email('E-mail inválido').max(320).nullable().optional(), telefone: z.string().max(20).nullable().optional(), cpf: z .string() .regex(/^\d{11}$/, 'CPF deve ter 11 dígitos') .nullable() .optional(), linkedin: z.string().max(300).nullable().optional(), curriculo_url: z.string().max(2048).nullable().optional(), formacao: z.string().max(200).nullable().optional(), experiencia_anos: z.number().int().min(0).max(70).nullable().optional(), pretensao_salarial: z.number().min(0).nullable().optional(), origem: z.string().max(100).nullable().optional(), observacoes: z.string().max(5000).nullable().optional(), }
  ```
- **candidaturaSchema** (`src/schemas/recrutamento.ts`, z.object):
  ```ts
  { candidato_id: uuid, vaga_id: uuid, empresa_id: uuid, etapa: z.string().max(50).nullable().optional(), status: z.string().max(50).nullable().optional(), nota_geral: z.number().min(0).max(10).nullable().optional(), entrevistador: z.string().max(200).nullable().optional(), data_entrevista: z.string().nullable().optional(), data_proxima_etapa: dataISO.nullable().optional(), motivo_rejeicao: z.string().max(1000).nullable().optional(), feedback: z.string().max(5000).nullable().optional(), }
  ```
- **dataISO** (`src/schemas/referencias.ts`, z.string):
  ```ts
  
  ```
- **centroCustoSchema** (`src/schemas/referencias.ts`, z.object):
  ```ts
  { empresa_id: uuid.nullable().optional(), codigo: z.string().max(50).nullable().optional(), nome: z.string().min(1).max(200), descricao: z.string().max(1000).nullable().optional(), ativo: z.boolean().nullable().optional(), }
  ```
- **contaBancariaSchema** (`src/schemas/referencias.ts`, z.object):
  ```ts
  { colaborador_id: uuid, empresa_id: uuid.nullable().optional(), banco_codigo: z.string().max(10).nullable().optional(), banco_nome: z.string().max(100).nullable().optional(), agencia: z.string().max(10).nullable().optional(), agencia_digito: z.string().max(2).nullable().optional(), conta: z.string().max(20).nullable().optional(), digito: z.string().max(2).nullable().optional(), modalidade: z.string().max(50).nullable().optional(), tipo_conta: z.enum(['corrente', 'poupanca', 'salario']).nullable().optional(), pix_tipo: z.string().max(20).nullable().optional(), pix_chave: z.string().max(200).nullable().optional(), }
  ```
- **dadosEstagiarioSchema** (`src/schemas/referencias.ts`, z.object):
  ```ts
  { colaborador_id: uuid, empresa_id: uuid.nullable().optional(), curso: z.string().max(200).nullable().optional(), nivel: z.string().max(50).nullable().optional(), categoria_estagio: z.string().max(50).nullable().optional(), area_atuacao: z.string().max(200).nullable().optional(), carga_horaria_semanal: z.number().min(0).max(44).nullable().optional(), data_inicio: dataISO.nullable().optional(), data_fim: dataISO.nullable().optional(), instituicao_nome: z.string().max(300).nullable().optional(), instituicao_cnpj: z.string().max(18).nullable().optional(), instituicao_cep: z.string().max(9).nullable().optional(), instituicao_cidade: z.string().max(100).nullable().optional(), instituicao_uf: z.string().max(2).nullable().optional(), }
  ```
- **documentoPessoalSchema** (`src/schemas/referencias.ts`, z.object):
  ```ts
  { colaborador_id: uuid, tipo_documento: z.string().min(1).max(50), numero: z.string().max(50).nullable().optional(), orgao_emissor: z.string().max(100).nullable().optional(), data_emissao: dataISO.nullable().optional(), data_validade: dataISO.nullable().optional(), arquivo_nome: z.string().max(300).nullable().optional(), arquivo_tamanho: z .number() .int() .min(0) .max(50 * 1024 * 1024) .nullable() .optional(), arquivo_url: z.string().max(2048).nullable().optional(), }
  ```
- **feriasAprovacaoSchema** (`src/schemas/referencias.ts`, z.object):
  ```ts
  { ferias_id: uuid, aprovador_id: uuid.nullable().optional(), tipo: z.string().min(1).max(50), status: z.string().max(50).nullable().optional(), observacoes: z.string().max(2000).nullable().optional(), }
  ```
- **configAfastamentoSchema** (`src/schemas/referencias.ts`, z.object):
  ```ts
  { tipo: z.enum([ 'doenca', 'acidente_trabalho', 'acidente_trajeto', 'licenca_maternidade', 'licenca_paternidade', 'licenca_casamento', 'licenca_obito', 'licenca_nao_remunerada', 'servico_militar', 'mandato_sindical', 'suspensao_disciplinar', 'outros', ]), descricao: z.string().max(500).nullable().optional(), dias_minimos: z.number().int().min(0).nullable().optional(), dias_maximos: z.number().int().min(1).nullable().optional(), dias_empresa_maximo: z.number().int().min(0).max(15, 'CLT: até 15 dias pagos pela empresa').nullable().optional(), exige_cid: z.boolean().nullable().optional(), pago_empresa: z.boolean().nullable().optional(), pago_inss: z.boolean().nullable().optional(), }
  ```
- **feriasSolicitacaoSchema** (`src/schemas/referencias.ts`, z.object):
  ```ts
  { colaborador_id: uuid.nullable().optional(), empresa_id: uuid.nullable().optional(), data_inicio: dataISO, data_fim: dataISO, dias: z.number().int().min(1).max(30).nullable().optional(), abono_pecuniario: z.boolean().nullable().optional(), status: z.string().max(50).nullable().optional(), observacoes: z.string().max(2000).nullable().optional(), }
  ```
- **linhaTransporteSchema** (`src/schemas/referencias.ts`, z.object):
  ```ts
  { nome: z.string().min(1).max(200), tipo: z.string().max(50).nullable().optional(), valor: z.number().min(0).nullable().optional(), ida_volta: z.boolean().nullable().optional(), vale_transporte_id: uuid.nullable().optional(), }
  ```
- **onboardingTemplateTarefaSchema** (`src/schemas/referencias.ts`, z.object):
  ```ts
  { template_id: uuid, titulo: z.string().min(1).max(300), descricao: z.string().max(2000).nullable().optional(), categoria: z.string().max(100).optional(), responsavel_tipo: z.string().max(50).nullable().optional(), dias_prazo: z.number().int().min(0).nullable().optional(), obrigatoria: z.boolean().nullable().optional(), ordem: z.number().int().min(0).optional(), }
  ```
- **feriasArquivoSchema** (`src/schemas/referencias.ts`, z.object):
  ```ts
  { ferias_id: uuid, nome: z.string().min(1).max(300), arquivo_url: z.string().max(2048).nullable().optional(), assinavel: z.boolean().nullable().optional(), }
  ```
- **onboardingTemplateSchema** (`src/schemas/referencias.ts`, z.object):
  ```ts
  { empresa_id: uuid.nullable().optional(), nome: z.string().min(1).max(300), descricao: z.string().max(2000).nullable().optional(), ativo: z.boolean().nullable().optional(), }
  ```
- **onboardingColaboradorSchema** (`src/schemas/referencias.ts`, z.object):
  ```ts
  { colaborador_id: uuid, empresa_id: uuid.nullable().optional(), template_id: uuid.nullable().optional(), data_inicio: dataISO.optional(), status: z.string().max(50).optional(), progresso: z.number().min(0).max(100).nullable().optional(), }
  ```
- **base** (`src/schemas/validate.ts`, z.object):
  ```ts
  raw
  ```
- **workflowDefinicaoSchema** (`src/schemas/workflowsPremiacoesCnab.ts`, z.object):
  ```ts
  { empresa_id: uuid.nullable().optional(), nome: z.string().min(1).max(200), tipo: z.string().min(1).max(50), descricao: z.string().max(2000).nullable().optional(), ativo: z.boolean().nullable().optional(), }
  ```
- **workflowEtapaSchema** (`src/schemas/workflowsPremiacoesCnab.ts`, z.object):
  ```ts
  { workflow_id: uuid, nome: z.string().min(1).max(200), ordem: z.number().int().min(1), tipo: z.string().max(50).nullable().optional(), aprovador_tipo: z.string().max(50).nullable().optional(), aprovador_id: uuid.nullable().optional(), config: z.record(z.string(), z.unknown()).nullable().optional(), }
  ```
- **premiacaoRegraSchema** (`src/schemas/workflowsPremiacoesCnab.ts`, z.object):
  ```ts
  { campanha_id: uuid, meta_id: uuid.nullable().optional(), titulo: z.string().min(1).max(300), tipo_calculo: z.string().min(1).max(50), valor_base: z.number().min(0).nullable().optional(), }
  ```
- **premiacaoRoiCenarioSchema** (`src/schemas/workflowsPremiacoesCnab.ts`, z.object):
  ```ts
  { nome: z.string().min(1).max(300), user_id: uuid.nullable().optional(), }
  ```
- **cnabConfiguracaoSchema** (`src/schemas/workflowsPremiacoesCnab.ts`, z.object):
  ```ts
  { empresa_id: uuid.nullable().optional(), banco_codigo: z.string().min(1).max(10), codigo_empresa: z.string().max(30).nullable().optional(), agencia: z.string().min(1).max(10), agencia_digito: z.string().max(2).nullable().optional(), conta: z.string().min(1).max(20), conta_digito: z.string().min(1).max(2), convenio: z.string().min(1).max(30), nome_empresa: z.string().max(200).nullable().optional(), }
  ```
- **cenarioRoiInputSchema** (`src/schemas/workflowsPremiacoesCnab.ts`, z.object):
  ```ts
  { name: z.string().min(1).max(300), employees: z.number().int().min(0).optional(), avgSalary: z.number().min(0).optional(), bonusPercent: z.number().min(0).max(100).optional(), performanceLevel: z.number().optional(), retentionImpact: z.number().optional(), }
  ```
- **esquemaLancamentoBancoHoras** (`src/services/bancoHorasService.ts`, z.object):
  ```ts
  { empresa_id: z.string().min(1, 'empresa_id obrigatório'), colaborador_id: z.string().min(1, 'colaborador_id obrigatório'), data: z .string() .regex(/^\d{4}-\d{2}-\d{2}$/, 'data deve estar no formato AAAA-MM-DD') .refine((v) => !Number.isNaN(Date.parse(`${v}T00:00:00Z`)), 'data inválida'), tipo: z.enum(['credito', 'debito'], { message: 'tipo deve ser credito ou debito' }), horas: z .string() .regex(/^\d{1,2}:\d{2}(:\d{2})?$/, 'horas deve estar no formato HH:MM') .refine((v) => { const [h, m] = v.split(':').map(Number); return h < 24 && m < 60 && h * 60 + m > 0; }, 'horas deve ser maior que zero e menor que 24h'), /** * Etapa 124 do QA: natureza do crédito (50 = dia útil, 100 = domingo/feriado). * `null`/ausente = crédito legado, gravado antes da separação. */ percentual_adicional: z .union …
  ```
  - Regras cruzadas (refine): “data inválida” · “horas deve ser maior que zero e menor que 24h”
- **resolutionNoteSchema** (`src/services/securityService.ts`, z.string):
  ```ts
  
  ```
- **BodySchema** (`supabase/functions/OCR/index.ts`, z.object, encadeia refine):
  ```ts
  { fileUrl: z.string().url().max(2048).optional(), bucket: z.string().min(1).max(100).optional(), filePath: z.string().min(1).max(500).optional(), documentType: z.enum(['cpf', 'rg', 'ctps', 'comprovante_endereco', 'generic']).optional().default('generic'), }
  ```
  - Regras cruzadas (refine): “Forneça fileUrl ou bucket+filePath” · “Bucket não permitido” · “URL de arquivo não permitida”
- **ArquivoBody** (`supabase/functions/_shared/arquivoPeriodo.ts`, z.object, encadeia refine):
  ```ts
  { empresa_id: z.string().uuid('empresa_id deve ser um UUID'), periodo_inicio: z .string() .refine(ehDataISO, 'periodo_inicio deve estar no formato AAAA-MM-DD e existir no calendário'), periodo_fim: z .string() .refine(ehDataISO, 'periodo_fim deve estar no formato AAAA-MM-DD e existir no calendário'), }
  ```
  - Regras cruzadas (refine): “periodo_inicio deve estar no formato AAAA-MM-DD e existir no calendário” · “periodo_fim deve estar no formato AAAA-MM-DD e existir no calendário” · “periodo_inicio não pode ser posterior a periodo_fim”
- **EnvelopeSchema** (`supabase/functions/_shared/promo-tarefas/eventos.ts`, z.object):
  ```ts
  { evento_id: z.string().regex(UUID), tipo: z.string().regex(TIPO), dados: z.unknown() .transform((v) => v ?? {}) .pipe(z.record(z.unknown())), ids: z.unknown() .transform((v) => v ?? {}) .pipe( z.record(z.string()).superRefine((ids, ctx) => { for (const chave of Object.keys(ids)) { if (!NOME_ID.test(chave)) ctx.addIssue({ code: z.ZodIssueCode.custom, message: chave }); } }), ), ocorrido_em: z.unknown() .transform((v) => v ?? null) .pipe(z.union([z.null(), z.string().refine((s) => !Number.isNaN(Date.parse(s)))])), versao: z.unknown().transform((v) => (typeof v === 'number' ? v : 1)), origem: z.unknown().transform((v) => (typeof v === 'string' ? v : null)), correlacao_id: z.unknown().transform((v) => (typeof v === 'string' && v.trim() ? v.trim() : undefined)), }
  ```
- **colaboradorSchema** (`supabase/functions/_shared/schemas/colaborador.ts`, z.object):
  ```ts
  { nome_completo: z.string().min(3, 'Nome deve ter no mínimo 3 caracteres'), cpf: z.string().min(11, 'CPF inválido'), data_nascimento: z.string().min(1, 'Data de nascimento obrigatória'), sexo: z.enum(['masculino', 'feminino', 'outro']), estado_civil: z.enum(['solteiro', 'casado', 'divorciado', 'viuvo', 'uniao_estavel']), nome_mae: z.string().min(3, 'Nome da mãe obrigatório'), nome_pai: z.string().optional(), rg: z.string().optional(), pis_pasep: z.string().optional(), email: z.string().email('Email inválido').optional().or(z.literal('')), telefone: z.string().optional(), celular: z.string().optional(), cep: z.string().optional(), logradouro: z.string().optional(), numero: z.string().optional(), complemento: z.string().optional(), bairro: z.string().optional(), cidade: z.string().optional() …
  ```
- **metricasSchema** (`supabase/functions/_shared/schemas/common.ts`, z.object):
  ```ts
  { empresaId: uuidPg('ID da empresa deve ser um UUID válido'), }
  ```
- **webhookSchema** (`supabase/functions/_shared/schemas/common.ts`, z.object, encadeia refine):
  ```ts
  { event_id: z.string().min(1, 'event_id é obrigatório para idempotência').max(128), event: z.string().min(1, 'Evento é obrigatório').max(128), data: z.record(z.any()), timestamp: z.string().datetime().optional(), version: z.enum(['v1', 'v2']).optional().default('v1'), }
  ```
  - Regras cruzadas (refine): “timestamp é obrigatório na v2”
- **healthcheckSchema** (`supabase/functions/_shared/schemas/common.ts`, z.object):
  ```ts
  {}
  ```
- **cepSchema** (`supabase/functions/_shared/schemas/common.ts`, z.object):
  ```ts
  { cep: z.string().regex(/^\d{5}-?\d{3}$/, 'CEP deve ter 8 dígitos (pode conter hífen)'), }
  ```
- **cnpjSchema** (`supabase/functions/_shared/schemas/common.ts`, z.object):
  ```ts
  { // O regex só conferia a FORMA. CNPJ com dígito verificador errado passava e // só era recusado depois, no eSocial/DCTFWeb — ou gastava uma consulta // externa à toa em `consultarCNPJ`. Mesmo tratamento que CPF e PIS já têm. cnpj: z .string() .regex(/^\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}$/, 'CNPJ inválido') .refine(validarCNPJ, 'CNPJ inválido (dígito verificador não confere)'), }
  ```
  - Regras cruzadas (refine): “CNPJ inválido (dígito verificador não confere)”
- **holeriteSchema** (`supabase/functions/_shared/schemas/common.ts`, z.object):
  ```ts
  { colaboradorId: uuidPg('ID do colaborador deve ser um UUID válido'), competencia: z.string() .regex(/^\d{4}-(?:0[1-9]|1[0-2])$/, 'Competência deve estar no formato AAAA-MM') // Espelha src/schemas/common.ts: o schema valida a FORMA, a homologação da // tabela é decidida pelo motor (_shared/inss.ts, _shared/irrf.ts). .refine((value) => Number(value.slice(0, 4)) >= 2025, { message: 'Competência anterior a 2025 não é suportada', }), }
  ```
  - Regras cruzadas (refine): “Competência anterior a 2025 não é suportada”
- **calcularFolhaSchema** (`supabase/functions/_shared/schemas/common.ts`, z.object):
  ```ts
  { empresa_id: uuidPg('ID da empresa inválido'), competencia: z.string().regex(/^\d{4}-\d{2}$/, 'Formato de competência inválido (AAAA-MM)'), }
  ```
- **notificacaoSchema** (`supabase/functions/_shared/schemas/common.ts`, z.discriminatedUnion):
  ```ts
  'action', [ z.object({ action: z.literal('enviar'), empresaId: uuidPg(), tipo: z.enum(['info', 'aviso', 'erro', 'sucesso']).default('info'), destinatarios: z.array( z.object({ user_id: uuidPg() }).strict() ).min(1).max(500), assunto: z.string().trim().min(1).max(200), conteudo: z.string().trim().min(1).max(5000), }).strict(), z.object({ action: z.literal('listar'), empresaId: uuidPg().optional(), }).strict(), ]
  ```
- **auditoriaSchema** (`supabase/functions/_shared/schemas/common.ts`, z.object):
  ```ts
  { action: z.enum(['registrar', 'listar', 'resumo']), empresaId: uuidPg().optional(), data: z.object({ acao: z.string(), entidade: z.string(), entidade_id: z.string().optional(), usuario_id: z.string().optional(), usuario_nome: z.string().optional(), descricao: z.string().optional(), dados_anteriores: z.any().optional(), dados_novos: z.any().optional(), ip_address: z.string().ip().optional(), data_inicio: z.string().datetime().optional(), data_fim: z.string().datetime().optional(), }).optional(), }
  ```
- **bodySchema** (`supabase/functions/adiantamento-salarial/index.ts`, z.object):
  ```ts
  { empresa_id: z.string().uuid(), colaborador_id: z.string().uuid(), valor_centavos: z.number().int().positive().max(100_000_000), // R$ 1M cap absoluto competencia: z.string().regex(/^\d{4}-\d{2}$/, 'Competência deve ser AAAA-MM'), motivo: z.string().max(500).optional(), }
  ```
- **CorpoSchema** (`supabase/functions/admin-retencao-auditoria/index.ts`, z.object):
  ```ts
  { acao: z.literal('listar') }
  ```
- **CorpoSchema** (`supabase/functions/admin-usuarios/index.ts`, z.discriminatedUnion):
  ```ts
  'acao', [ z .object({ acao: z.literal('convidar'), email: z.string().email(), empresa_id: z.string().uuid(), role: z.enum(['admin', 'gestor', 'rh', 'supervisor', 'coordenador']).default('gestor'), }) .strict(), z .object({ acao: z.literal('desativar'), user_id: z.string().uuid(), }) .strict(), z.object({ acao: z.literal('listar_bloqueios') }).strict(), z .object({ acao: z.literal('desbloquear'), identifier: z.string().trim().min(3).max(320), identifier_type: z.enum(IDENTIFICADOR_TIPOS).default('email'), }) .strict(), ]
  ```
- **FormSchema** (`supabase/functions/admissao-publica/index.ts`, z.object, encadeia refine):
  ```ts
  { tipo: z.string().regex(ALLOWED_TIPO, 'Tipo de documento inválido'), file: z .instanceof(File, { message: 'Arquivo ausente' }) .refine((f) => f.size > 0, 'Arquivo ausente') .refine((f) => ALLOWED_EXT.has(extensao(f)), 'Extensão não permitida (pdf, jpg, png, webp)'), ocr: z.string().optional(), doc_type: z.string().optional(), }
  ```
  - Regras cruzadas (refine): “Arquivo ausente” · “Extensão não permitida (pdf, jpg, png, webp)” · “Tipo de documento inválido para OCR”
- **BodySchema** (`supabase/functions/alertas-dp/index.ts`, z.object):
  ```ts
  { empresaId: uuidPg("empresaId deve ser um UUID") }
  ```
- **BodySchema** (`supabase/functions/alertas-preditivos/index.ts`, z.object):
  ```ts
  { empresaId: z.string().uuid(), mode: z.enum(['turnover', 'absenteismo', 'both']).default('both'), }
  ```
- **BodySchema** (`supabase/functions/assinaturaDigital/index.ts`, z.discriminatedUnion):
  ```ts
  'action', [ z.object({ action: z.literal('verificar'), tokenId: z.string().uuid(), token: z.string().min(16).max(512) }), z.object({ action: z.literal('assinar'), tokenId: z.string().uuid(), token: z.string().min(16).max(512), assinaturaBase64: z.string().min(50).max(5_000_000), ipAddress: z.string().max(64).optional(), }), z.object({ action: z.literal('listar') }), ]
  ```
- **HistoricoItem** (`supabase/functions/assistente-ia/schema.ts`, z.object):
  ```ts
  { role: z.enum(['user', 'assistant']), content: z.string().max(LIMITE_MENSAGEM), }
  ```
- **BodySchema** (`supabase/functions/assistente-ia/schema.ts`, z.object):
  ```ts
  { message: z.string().min(1).max(LIMITE_MENSAGEM), history: z.array(HistoricoItem).max(20).optional().default([]), regime: z.string().max(40).optional(), }
  ```
- **DadosSchema** (`supabase/functions/auditoria/index.ts`, z.object, encadeia refine):
  ```ts
  { acao: z.string().min(1).max(64).regex(/^[A-Z0-9_]+$/, 'ACAO deve ser UPPER_SNAKE'), entidade: z.string().min(1).max(64).regex(/^[a-z0-9_]+$/, 'entidade deve ser snake_case'), entidade_id: z.string().min(1).max(64).optional(), descricao: z.string().max(1000).optional(), dados_anteriores: z.unknown().optional(), dados_novos: z.unknown().optional(), }
  ```
  - Regras cruzadas (refine): “Campos JSON excedem ${MAX_JSON_BYTES} bytes”
- **ListarSchema** (`supabase/functions/auditoria/index.ts`, z.object, encadeia optional):
  ```ts
  { entidade: z.string().max(64).regex(/^[a-z0-9_]+$/).optional(), data_inicio: z.string().datetime().optional(), data_fim: z.string().datetime().optional(), limit: z.number().int().min(1).max(500).optional().default(100), }
  ```
- **AlertasPiiSchema** (`supabase/functions/auditoria/index.ts`, z.object, encadeia optional):
  ```ts
  { limit: z.number().int().min(1).max(200).optional().default(50), }
  ```
- **BodySchema** (`supabase/functions/auditoria/index.ts`, z.discriminatedUnion):
  ```ts
  'action', [ z.object({ action: z.literal('registrar'), empresaId: z.string().uuid(), data: DadosSchema }), z.object({ action: z.literal('listar'), empresaId: z.string().uuid(), data: ListarSchema }), z.object({ action: z.literal('resumo'), empresaId: z.string().uuid() }), z.object({ action: z.literal('alertas_pii'), empresaId: z.string().uuid(), data: AlertasPiiSchema }), ]
  ```
- **BodySchema** (`supabase/functions/auth-gov-br/index.ts`, z.discriminatedUnion):
  ```ts
  'action', [ z.object({ action: z.literal('get_auth_url'), redirectUri: z.string().url().max(512), }), z.object({ action: z.literal('callback'), code: z.string().min(1).max(2048), state: z.string().uuid(), redirectUri: z.string().url().max(512).optional(), }), ]
  ```
- **BodySchema** (`supabase/functions/auth-login/index.ts`, z.object):
  ```ts
  { email: z.string().email().max(254).toLowerCase(), password: z.string().min(1).max(128), // Cloudflare Turnstile — opcional, ativado quando TURNSTILE_SECRET_KEY // está configurada. Sem a env, o campo é ignorado (comportamento atual). turnstileToken: z.string().max(4096).optional(), }
  ```
- **BodySchema** (`supabase/functions/backup-automatico/index.ts`, z.object):
  ```ts
  { action: z.enum(['run', 'status', 'list']), empresaId: z.string().uuid().optional(), tables: z.array(z.string().min(1).max(64)).max(50).optional(), destino: z.enum(['storage', 'inline']).optional().default('storage'), }
  ```
- **BodySchema** (`supabase/functions/cache/index.ts`, z.discriminatedUnion):
  ```ts
  'action', [ z.object({ action: z.literal('get'), key: z.string().min(1).max(256) }), z.object({ action: z.literal('set'), key: z.string().min(1).max(256), ttlSeconds: z.number().int().min(5).max(900).optional(), value: z.any(), }), z.object({ action: z.literal('invalidate'), key: z.string().min(1).max(256) }), z.object({ action: z.literal('query_cached'), table: z.string().min(1).max(64), empresaId: z.string().uuid(), ttlSeconds: z.number().int().min(5).max(900).optional(), query: z.object({ select: z.string().max(256).optional(), limit: z.number().int().min(1).max(1000).optional(), orderBy: z.string().max(64).optional(), ascending: z.boolean().optional(), }).optional(), }), z.object({ action: z.literal('stats') }), // P4-067: invalidar cache de bridge por tabela z.object({ action: z.liter …
  ```
- **BodySchema** (`supabase/functions/calcular-13-salario/index.ts`, z.object):
  ```ts
  { colaborador_id: z.string().uuid(), empresa_id: z.string().uuid(), competencia: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'YYYY-MM'), parcela: z.enum(['1', '2', 'integral']), salario_base: z.number().positive().max(1_000_000), media_variaveis: z.number().min(0).max(1_000_000).optional().default(0), data_admissao: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), dias_afastamento_ano: z.number().int().min(0).max(365).optional().default(0), // folha-paga-0020: afastamento mes a mes e data de desligamento (quem sai no // meio do ano perde os avos seguintes; o mes da saida segue a regra dos 15 dias). dias_afastamento_por_mes: z.record(z.string(), z.number().int().min(0).max(31)).optional(), data_desligamento: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(), dependentes_irrf: z.number().int().min( …
  ```
- **BodySchema** (`supabase/functions/calcular-ferias/index.ts`, z.object, encadeia refine):
  ```ts
  { salario_base: z.number().positive().max(1_000_000), dias_ferias: z.number().int().min(1).max(30).default(30), dias_abono: z.number().int().min(0).max(10).default(0), // Art. 143 CLT // Ausente com colaborador_id: conta os dependentes de IRRF do cadastro. dependentes_irrf: z.number().int().min(0).max(30).optional(), // Competência 'YYYY-MM' das férias — seleciona a tabela INSS do ano. // Opcional: simulações sem competência usam o mês corrente. competencia: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).optional(), colaborador_id: z.string().uuid().optional(), empresa_id: z.string().uuid().optional(), // Quando informado, o resultado é persistido na solicitação de férias // (antes o cálculo ia só para audit_log e a tela guardava nada — §6.2). ferias_id: z.string().uuid().optional(), // Etapa …
  ```
  - Regras cruzadas (refine): “Soma de férias + abono não pode exceder 30 dias”
- **BodySchema** (`supabase/functions/calcular-provisoes/index.ts`, z.object, encadeia refine):
  ```ts
  { empresa_id: z.string().uuid(), competencia: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'YYYY-MM'), }
  ```
  - Regras cruzadas (refine): “Competência fora do intervalo permitido (últimos 60 meses)”
- **BodySchema** (`supabase/functions/calcular-rescisao/index.ts`, z.object, encadeia refine):
  ```ts
  { salario_base: z.number().positive().max(1_000_000), data_admissao: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), data_desligamento: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), // 'com_justa_causa' aceito por compat retroativa e normalizado para // 'justa_causa'; 'acordo'/'fim_contrato' são os valores do enum // tipo_desligamento do banco, normalizados pelo motor (motor.ts). tipo_rescisao: z.enum(['sem_justa_causa', 'com_justa_causa', 'justa_causa', 'culpa_reciproca', 'pedido_demissao', 'acordo_mutuo', 'acordo', 'termino_contrato', 'fim_contrato', 'falecimento']).default('sem_justa_causa'), aviso_previo: z.enum(['trabalhado', 'indenizado']).default('indenizado'), saldo_fgts: z.number().nonnegative().max(10_000_000).default(0), // A UI envia 0/1 (não um boolean literal) — z.coerce tolera ambos. fe …
  ```
  - Regras cruzadas (refine): “data_fim_contrato é obrigatória para antecipação de contrato a prazo (arts. 479/480)”
- **dataIso** (`supabase/functions/calendario-api/logica.ts`, z.string, encadeia refine):
  ```ts
  
  ```
  - Regras cruzadas (refine): “data inexistente”
- **instanteIso** (`supabase/functions/calendario-api/logica.ts`, z.string, encadeia refine):
  ```ts
  
  ```
  - Regras cruzadas (refine): “instante inválido”
- **pedidoSchema** (`supabase/functions/calendario-api/logica.ts`, z.discriminatedUnion, encadeia superRefine):
  ```ts
  'acao', [ z.object({ acao: z.literal('feriados'), empresa_id: uuidPg(), de: dataIso, ate: dataIso }).strict(), z.object({ acao: z.literal('dia_util'), empresa_id: uuidPg(), data: dataIso }).strict(), z.object({ acao: z.literal('somar_horas_uteis'), empresa_id: uuidPg(), inicio: instanteIso, horas: z.number().finite().min(0).max(20000) }).strict(), z.object({ acao: z.literal('horas_uteis_entre'), empresa_id: uuidPg(), inicio: instanteIso, fim: instanteIso }).strict(), ]
  ```
  - Regras cruzadas (refine): “ate deve ser >= de”
- **itemSchema** (`supabase/functions/cnab-remessa/index.ts`, z.object):
  ```ts
  { colaborador_id: z.string().uuid().optional().nullable(), folha_item_id: z.string().uuid().optional().nullable(), nome_favorecido: z.string().min(1).max(140), cpf_cnpj_favorecido: z.string().regex(/^\d{11}(\d{3})?$/, 'CPF/CNPJ apenas dígitos'), banco_favorecido: z.string().max(10).optional().nullable(), agencia_favorecido: z.string().max(10).optional().nullable(), conta_favorecido: z.string().max(20).optional().nullable(), valor_centavos: z.number().int().positive().max(1_000_000_000), data_pagamento: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), tipo_pagamento: z.string().max(30).optional().nullable(), seu_numero: z.string().max(30).optional().nullable(), }
  ```
- **bodySchema** (`supabase/functions/cnab-remessa/index.ts`, z.object):
  ```ts
  { empresa_id: z.string().uuid(), banco_codigo: z.string().regex(/^\d{3}$/, 'Código do banco em 3 dígitos'), itens: z.array(itemSchema).min(1).max(MAX_ITENS), idempotency_key: z.string().optional(), idempotencyKey: z.string().optional(), }
  ```
- **BodySchema** (`supabase/functions/criptografia/index.ts`, z.discriminatedUnion):
  ```ts
  'action', [ z.object({ action: z.literal('encrypt'), data: z.union([z.string(), z.record(z.any()), z.array(z.any())]) }), z.object({ action: z.literal('decrypt'), data: z.object({ encrypted: z.string().min(1), salt: z.string().min(1), iv: z.string().min(1), }), }), z.object({ action: z.literal('hash'), data: z.union([z.string(), z.record(z.any()), z.array(z.any())]) }), z.object({ action: z.literal('generate_token'), length: z.number().int().min(16).max(128).optional() }), ]
  ```
- **debitoSchema** (`supabase/functions/dctfweb/index.ts`, z.object):
  ```ts
  { codigo_receita: z.string().min(3).max(10), descricao: z.string().min(1).max(200), valor_centavos: z.number().int().positive().max(100_000_000_000), }
  ```
- **bodySchema** (`supabase/functions/dctfweb/index.ts`, z.object):
  ```ts
  { empresa_id: z.string().uuid(), competencia: z.string().regex(/^\d{4}-\d{2}$/, 'Competência AAAA-MM'), total_remuneracao_centavos: z.number().int().nonnegative().max(1_000_000_000_000), total_fgts_centavos: z.number().int().nonnegative().max(1_000_000_000_000), debitos: z.array(debitoSchema).min(1).max(500), }
  ```
- **BodySchema** (`supabase/functions/disparo-webhooks/index.ts`, z.object):
  ```ts
  { empresa_id: uuidPg('empresa_id inválido'), evento: z.string().trim().min(1, 'evento obrigatório'), payload: z.unknown(), event_id: uuidPg('event_id deve ser um UUID').nullish(), }
  ```
- **DistribuirBody** (`supabase/functions/distribuir-holerites/index.ts`, z.object):
  ```ts
  { folha_id: z.string().uuid('folha_id deve ser um UUID'), canais: z.array(z.string()).optional(), }
  ```
- **bodySchema** (`supabase/functions/emprestimo-consignado/index.ts`, z.object):
  ```ts
  { empresa_id: z.string().uuid(), colaborador_id: z.string().uuid(), convenio_id: z.string().uuid().optional().nullable(), instituicao_financeira: z.string().min(1).max(140), valor_principal_centavos: z.number().int().positive().max(1_000_000_000), // R$ 10M cap taxa_juros_mensal: z.number().min(0).max(15), // % prazo_meses: z.number().int().min(1).max(84), observacoes: z.string().max(500).optional(), // Declarados porque o helper aceita a chave pelo corpo quando o preflight // não deixa passar header custom (_shared/idempotency.ts). idempotency_key: z.string().optional(), idempotencyKey: z.string().optional(), }
  ```
- **bodySchema** (`supabase/functions/enviar-email-admissao/index.ts`, z.object):
  ```ts
  { empresa_id: uuidPg(), admissao_id: uuidPg(), // id do admissao_tokens recém-criado; o link é montado no servidor. token_id: uuidPg(), // Opcional: se vier, precisa bater com admissoes.email (o destinatário // é SEMPRE o e-mail cadastrado na admissão). email: z.string().email().max(320).optional(), }
  ```
- **BodySchema** (`supabase/functions/enviar-esocial/index.ts`, z.object):
  ```ts
  { empresaId: z.string().uuid(), eventoId: z.string().uuid(), claimToken: z.string().uuid().optional(), idempotency_key: z.string().optional(), idempotencyKey: z.string().optional(), }
  ```
- **BodySchema** (`supabase/functions/enviar-relatorio/index.ts`, z.object):
  ```ts
  { agendamentoId: z.string().uuid().optional(), claimToken: z.string().uuid().optional(), dispatchKey: z.string().min(1).max(200).regex(/^[A-Za-z0-9:._-]+$/).optional(), tipoRelatorio: z.enum(RELATORIOS_PERMITIDOS), formato: z.enum(FORMATOS_PERMITIDOS), // Canonicalize before hashing and provider submission. This keeps the // complete Resend payload byte-identical when a retry changes only casing // or surrounding whitespace in the address. emailDestinatario: z.string().trim().toLowerCase().email().max(254), parametros: z .object({ empresaId: z.string().uuid(), competencia: z .string() .regex(/^\d{4}-\d{2}$/) .optional(), }) .passthrough(), }
  ```
- **BodySchema** (`supabase/functions/exportacao/index.ts`, z.object):
  ```ts
  { action: z.enum(['colaboradores', 'folha']), format: z.enum(['csv', 'json']).default('json'), empresaId: z.string().uuid().optional(), filters: z.object({ // Regex restritivo evita valores exóticos passados adiante status: z.string().regex(/^[a-z_]{1,32}$/i).optional(), competencia: z.string().regex(/^\d{4}-\d{2}$/).optional(), }).optional(), }
  ```
- **FilterSchema** (`supabase/functions/external-db-bridge/request-schema.ts`, z.object):
  ```ts
  { column: z.string().max(120), op: z.string().max(20), value: boundedFilterValue, extraOp: z.string().max(20).optional(), }
  ```
- **OnConflictSchema** (`supabase/functions/external-db-bridge/request-schema.ts`, z.string):
  ```ts
  
  ```
- **BodySchema** (`supabase/functions/external-db-bridge/request-schema.ts`, z.object):
  ```ts
  { action: z.enum(["select", "insert", "update", "delete", "upsert", "rpc"]), table: z.string().max(63).optional(), rpcName: z.string().max(63).optional(), fn: z.string().max(63).optional(), columns: z.string().max(2000).optional(), filters: z.array(FilterSchema).max(50).optional(), order: z.object({ column: z.string().max(120), ascending: z.boolean().optional() }).optional(), limit: z.number().int().optional(), offset: z.number().int().min(0).optional(), countMode: z.enum(["none", "exact", "planned", "estimated"]).optional(), single: z.boolean().optional(), maybeSingle: z.boolean().optional(), onConflict: OnConflictSchema.optional(), data: z.union([z.record(z.unknown()), z.array(z.record(z.unknown()))]).optional(), params: z.record(z.unknown()).optional(), userId: z.string().max(64).option …
  ```
- **BodySchema** (`supabase/functions/fechar-folha/index.ts`, z.object):
  ```ts
  { empresaId: z.string().uuid(), folhaId: z.string().uuid(), version: z.number().int().nonnegative(), observacoes: z.string().max(500).optional(), }
  ```
- **bodySchema** (`supabase/functions/fgts-digital/index.ts`, z.object):
  ```ts
  { empresa_id: z.string().uuid(), competencia: z.string().regex(/^\d{4}-\d{2}$/), tipo: z.enum(['mensal', 'rescisorio', 'complementar']), valor_total_centavos: z.number().int().positive().max(100_000_000_000), vencimento: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), }
  ```
- **QuerySchema** (`supabase/functions/folha-metrics/index.ts`, z.object):
  ```ts
  { empresa_id: z.string().trim().pipe(uuidPg('empresa_id inválido')) }
  ```
- **BodySchema** (`supabase/functions/gerar-contrato-pdf/index.ts`, z.object):
  ```ts
  { admissao_id: z.string().uuid(), template_id: z.string().uuid().optional(), }
  ```
- **BodySchema** (`supabase/functions/gerar-guias/index.ts`, z.object):
  ```ts
  { empresa_id: z.string().uuid(), competencia: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'YYYY-MM'), tipo: z.enum(['GPS', 'DARF', 'FGTS', 'FGTS_DIGITAL', 'GFD', 'TODAS']), codigo_receita: z.string().max(20).optional(), }
  ```
- **OSSchema** (`supabase/functions/gerar-ltcat-os/index.ts`, z.object):
  ```ts
  { tipo: z.literal("os"), empresa_id: z.string().uuid(), escopo: z.enum(["cargo", "colaborador"]), cargo_id: z.string().uuid().optional(), colaborador_id: z.string().uuid().optional(), titulo: z.string().min(3).max(200), descricao_atividades: z.string().max(4000).optional().default(""), riscos: z.array(z.object({ tipo: z.string(), descricao: z.string(), nivel: z.string().optional(), })).default([]), medidas_controle: z.array(z.string()).default([]), epis_obrigatorios: z.array(z.string()).default([]), procedimentos_emergencia: z.string().max(2000).optional().default(""), responsavel_nome: z.string().min(3).max(120), responsavel_cargo: z.string().max(120).optional().default(""), responsavel_registro: z.string().max(60).optional().default(""), }
  ```
- **LTCATSchema** (`supabase/functions/gerar-ltcat-os/index.ts`, z.object):
  ```ts
  { tipo: z.literal("ltcat"), empresa_id: z.string().uuid(), titulo: z.string().min(3).max(200), data_validade: z.string().optional(), ghes_avaliados: z.array(z.object({ nome: z.string(), setor: z.string().optional(), funcoes: z.array(z.string()).default([]), })).default([]), agentes_nocivos: z.array(z.object({ agente: z.string(), tipo: z.enum(["fisico", "quimico", "biologico", "ergonomico"]).optional(), limite_tolerancia: z.string().optional(), medicao: z.string().optional(), tecnica_medicao: z.string().optional(), })).default([]), conclusao: z.string().max(4000), aposentadoria_especial: z.object({ aplicavel: z.boolean().default(false), tempo_anos: z.number().nullable().optional(), justificativa: z.string().optional(), }).default({ aplicavel: false }), responsavel_tecnico_nome: z.string().m …
  ```
- **Schema** (`supabase/functions/gerar-ltcat-os/index.ts`, z.discriminatedUnion):
  ```ts
  "tipo", [OSSchema, LTCATSchema]
  ```
- **BodySchema** (`supabase/functions/gerar-medida-disciplinar-pdf/index.ts`, z.object):
  ```ts
  { medida_id: z.string().uuid(), }
  ```
- **BodySchema** (`supabase/functions/gerar-pgr/index.ts`, z.object):
  ```ts
  { empresa_id: uuidPg('empresa_id deve ser um UUID'), responsavel_tecnico: z.string().nullish(), registro_profissional: z.string().nullish(), }
  ```
- **BodySchema** (`supabase/functions/importacao/index.ts`, z.object):
  ```ts
  { action: z.enum(['validar', 'importar', 'template']), tabela: z.enum(ALLOWED_TABLES), formato: z.enum(['csv', 'json']).optional(), csvContent: z.string().max(5 * 1024 * 1024).optional(), // 5MB total dados: z.union([z.array(z.record(z.unknown())), z.record(z.unknown())]).optional(), empresaId: z.string().uuid().optional(), }
  ```
- **data** (`supabase/functions/ingest-ponto-rep/logica.ts`, z.string):
  ```ts
  
  ```
- **hora** (`supabase/functions/ingest-ponto-rep/logica.ts`, z.string):
  ```ts
  
  ```
- **marcacaoSchema** (`supabase/functions/ingest-ponto-rep/logica.ts`, z.object):
  ```ts
  { pos: z.enum(POSICOES), hora: hora.nullable(), data: data.nullable(), ref: z.number().int().nullable(), obs: z.string().max(200).nullable(), justificativa: z.number().int().nullable(), equip: z.number().int().nullable(), }
  ```
- **diaSchema** (`supabase/functions/ingest-ponto-rep/logica.ts`, z.object):
  ```ts
  { funcionario_codigo: z.number().int().positive(), data, marcacoes: z.array(marcacaoSchema).max(12), abono: hora.nullable(), abono_negativo: hora.nullable(), folga: z.boolean(), neutro: z.boolean(), justificativa_abono: z.number().int().nullable(), horario_codigo: z.number().int().nullable(), hash: z.string().regex(/^[0-9a-f]{64}$/), }
  ```
- **funcionarioSchema** (`supabase/functions/ingest-ponto-rep/logica.ts`, z.object):
  ```ts
  { codigo: z.number().int().positive(), nome: z.string().max(120).nullable(), matricula: z.string().max(40).nullable(), cpf: z.string().regex(/^\d{1,20}$/).nullable(), pis: z.string().regex(/^\d{1,20}$/).nullable(), situacao: z.string().max(40).nullable(), empresa_codigo: z.number().int().nullable(), horario_codigo: z.number().int().nullable(), data_admissao: data.nullable(), data_desligamento: data.nullable(), }
  ```
- **justificativaSchema** (`supabase/functions/ingest-ponto-rep/logica.ts`, z.object):
  ```ts
  { codigo: z.number().int().positive(), nome: z.string().min(1).max(60), considera_normal: z.boolean(), considera_falta: z.boolean(), }
  ```
- **feriadoSchema** (`supabase/functions/ingest-ponto-rep/logica.ts`, z.object):
  ```ts
  { codigo: z.number().int().positive(), nome: z.string().max(80).nullable(), data, nao_computa_banco_horas: z.boolean(), vinculo_cidade: z.number().int().nullable(), vinculo_departamento: z.number().int().nullable(), vinculo_empresa: z.number().int().nullable(), }
  ```
- **parHorarioSchema** (`supabase/functions/ingest-ponto-rep/logica.ts`, z.object):
  ```ts
  { entrada: hora.nullable(), saida: hora.nullable(), }
  ```
- **horarioSchema** (`supabase/functions/ingest-ponto-rep/logica.ts`, z.object):
  ```ts
  { codigo: z.number().int().positive(), ident: z.number().int().nullable(), dia_semana: z.number().int().min(1).max(7), pares: z.array(parHorarioSchema).max(6), tipo_calculo: z.number().int().nullable(), tolerancia_falta: hora.nullable(), tolerancia_extra: hora.nullable(), neutro: z.boolean(), fecha: z.boolean(), ajuste: z.boolean(), folga: z.boolean(), extra: z.boolean(), }
  ```
- **envioSchema** (`supabase/functions/ingest-ponto-rep/logica.ts`, z.object):
  ```ts
  { versao_coletor: z.string().min(1).max(20), periodo: z.object({ inicio: data, fim: data }).strict(), parte: z.number().int().positive(), partes: z.number().int().positive(), funcionarios: z.array(funcionarioSchema).max(5000), justificativas: z.array(justificativaSchema).max(500), // Coletor 1.0.0 não envia estas chaves: o default mantém o contrato antigo válido. feriados: z.array(feriadoSchema).max(2000).default([]), horarios: z.array(horarioSchema).max(5000).default([]), dias: z.array(diaSchema).max(1000), }
  ```
- **BodySchema** (`supabase/functions/integracao/index.ts`, z.discriminatedUnion):
  ```ts
  'action', [ z.object({ action: z.literal('ping'), empresaId: z.string().uuid(), }), z.object({ action: z.literal('sync'), empresaId: z.string().uuid(), provider: z.enum(['esocial', 'resend', 'webhook_generic']), payload: z.record(z.unknown()).optional(), }), z.object({ action: z.literal('status'), empresaId: z.string().uuid(), provider: z.enum(['esocial', 'resend', 'webhook_generic']).optional(), }), ]
  ```
- **CorpoSchema** (`supabase/functions/manutencao-observabilidade/index.ts`, z.discriminatedUnion):
  ```ts
  'acao', [ z.object({ acao: z.literal('estado') }).strict(), z.object({ acao: z.literal('acesso_bancario'), limite: z.number().int().min(1).max(LIMITE_LINHAS).optional() }).strict(), z.object({ acao: z.literal('ninebox_homologacao') }).strict(), z.object({ acao: z.literal('executar_rotina'), rotina: z.enum(ROTINAS) }).strict(), ]
  ```
- **BodySchema** (`supabase/functions/metabase-embed/index.ts`, z.object):
  ```ts
  { empresaId: uuidPg('empresaId deve ser um UUID'), dashboardId: z.coerce.number().int().positive().max(ID_MAXIMO), }
  ```
- **BodySchema** (`supabase/functions/pagar-desligamento/index.ts`, z.object):
  ```ts
  { empresaId: z.string().uuid(), desligamentoId: z.string().uuid(), comprovanteUrl: z.string().url().max(2048).nullish(), // O schema é `.strict()`: sem declarar os dois nomes, a chave enviada no // corpo seria recusada com 400 antes de chegar ao helper. O front manda // no corpo quando o preflight não aceita header custom (ver // _shared/idempotency.ts: extractIdempotencyKey). idempotency_key: z.string().optional(), idempotencyKey: z.string().optional(), }
  ```
- **BodySchema** (`supabase/functions/parse-afdt/index.ts`, z.object):
  ```ts
  { conteudo: z.string().min(1, 'conteudo obrigatório'), nome_arquivo: z.string().nullish(), tipo: z.enum(['AFDT', 'ACJEF', 'AEJ']).nullish(), empresa_id: uuidPg('empresa_id deve ser um UUID'), }
  ```
- **itemSchema** (`supabase/functions/pix-lote/index.ts`, z.object, encadeia refine):
  ```ts
  { colaborador_id: z.string().uuid().optional().nullable(), tipo_chave: z.enum(['cpf', 'cnpj', 'email', 'telefone', 'evp', 'aleatoria']), chave_pix: z.string().min(1).max(140), valor_centavos: z.number().int().positive().max(50_000_000), // R$ 500k por item descricao: z.string().max(140).optional(), }
  ```
  - Regras cruzadas (refine): “Chave PIX inválida para o tipo informado”
- **bodySchema** (`supabase/functions/pix-lote/index.ts`, z.discriminatedUnion):
  ```ts
  'action', [ z.object({ action: z.literal('criar'), empresa_id: z.string().uuid(), itens: z.array(itemSchema).min(1).max(MAX_ITENS), valor_total_centavos: z.number().int().positive(), idempotency_key: z.string().optional(), idempotencyKey: z.string().optional(), }), z.object({ action: z.literal('aprovar'), lote_id: z.string().uuid(), }), ]
  ```
- **BodySchema** (`supabase/functions/process-document-ocr/index.ts`, z.object):
  ```ts
  { fileUrl: z.string().url().max(2048).refine(isAllowedFileUrl, { message: 'URL de arquivo não permitida' }), docType: z.enum(OCR_DOC_TYPES).optional().default('generic'), }
  ```
  - Regras cruzadas (refine): “URL de arquivo não permitida”
- **dataOpcional** (`supabase/functions/processar-ponto/index.ts`, z.string, encadeia refine):
  ```ts
  
  ```
  - Regras cruzadas (refine): “deve estar no formato AAAA-MM-DD”
- **BodySchema** (`supabase/functions/processar-ponto/index.ts`, z.object, encadeia refine):
  ```ts
  { empresaId: uuidPg('empresaId inválido'), colaboradorId: uuidPg('colaboradorId inválido').nullish(), data: dataOpcional, dataInicio: dataOpcional, dataFim: dataOpcional, cursor: uuidPg('cursor inválido').nullish(), dataRef: dataOpcional, }
  ```
  - Regras cruzadas (refine): “Informe colaboradorId (um dia) ou dataInicio e dataFim (lote)”
- **schemaBatidaOffline** (`supabase/functions/processar-ponto-offline/schemaBatida.ts`, z.object):
  ```ts
  { id: z.string().min(1), empresa_id: z.string().uuid(), colaborador_id: z.string().uuid(), timestamp: z.string().min(1).refine((v) => !separarTimestampDataHora(v).erro, { message: 'timestamp deve ser ISO 8601 (2026-11-20T08:00:00Z) ou AAAA-MM-DD HH:MM', }), tipo: z.enum(TIPOS_BATIDA), dispositivoId: z.string().min(1), hash: z.string().optional(), latitude: z.number().finite().optional(), longitude: z.number().finite().optional(), precisao: z.number().finite().optional(), foto_base64: z.string().nullable().optional(), has_photo_in_idb: z.boolean().optional(), criado_em: z.string().optional(), tentativas: z.number().int().nonnegative().optional(), }
  ```
  - Regras cruzadas (refine): “timestamp deve ser ISO 8601 (2026-11-20T08:00:00Z) ou AAAA-MM-DD HH:MM”
- **schemaLoteOffline** (`supabase/functions/processar-ponto-offline/schemaBatida.ts`, z.object):
  ```ts
  { // deno-lint-ignore no-explicit-any registros: z.array(z.any()).min(1, 'Nenhum registro fornecido'), }
  ```
- **BodySchema** (`supabase/functions/rateLimit/index.ts`, z.object):
  ```ts
  { key: z.string().min(1).max(128).regex(/^[a-zA-Z0-9:_.-]+$/, 'chave inválida'), // Depreciados: aceitos para não quebrar chamadores antigos, ignorados abaixo. limit: z.number().int().min(1).max(1_000_000).optional(), window_seconds: z.number().int().min(1).max(86_400).optional(), }
  ```
- **BodySchema** (`supabase/functions/reabrir-folha/index.ts`, z.object):
  ```ts
  { empresaId: z.string().uuid(), folhaId: z.string().uuid(), version: z.number().int().nonnegative(), motivo: z.string().trim().min(10, 'Motivo deve ter ao menos 10 caracteres').max(500), override_esocial: z.boolean().optional().default(false), }
  ```
- **DateStr** (`supabase/functions/relatorio/index.ts`, z.string):
  ```ts
  
  ```
- **Competencia** (`supabase/functions/relatorio/index.ts`, z.string):
  ```ts
  
  ```
- **BodySchema** (`supabase/functions/relatorio/index.ts`, z.discriminatedUnion):
  ```ts
  'tipo', [ z.object({ tipo: z.literal('folha'), ...CommonFilter, competencia: Competencia, }).strict(), z.object({ tipo: z.literal('ponto'), ...CommonFilter, dataInicio: DateStr, dataFim: DateStr, colaboradorId: z.string().uuid().optional(), }).strict(), z.object({ tipo: z.literal('ferias'), ...CommonFilter, dataInicio: DateStr, dataFim: DateStr, }).strict(), z.object({ tipo: z.literal('colaboradores'), ...CommonFilter, status: z.enum(['ativo', 'inativo', 'ferias', 'afastado', 'todos']).default('ativo'), }).strict(), z.object({ tipo: z.literal('auditoria'), ...CommonFilter, dataInicio: DateStr, dataFim: DateStr, entidade: z.string().regex(/^[a-z_][a-z0-9_]{1,60}$/i).optional(), }).strict(), ]
  ```
- **ParamsSchema** (`supabase/functions/tabelas-dominio/index.ts`, z.object):
  ```ts
  { type: z.string().toLowerCase().pipe(z.enum(SUPPORTED_TYPES)), ano: z.coerce.number().int().min(2000).max(2100).nullish(), }
  ```
- **BodySchema** (`supabase/functions/training-image-generate/index.ts`, z.object):
  ```ts
  { empresa_id: z.string().trim().refine(isUuid, 'empresa_id deve ser um UUID'), content_type: z.enum(TIPOS_COM_GERACAO), content_id: z.string().trim().refine(isUuid, 'content_id deve ser um UUID'), }
  ```
  - Regras cruzadas (refine): “empresa_id deve ser um UUID” · “content_id deve ser um UUID”
- **BodySchema** (`supabase/functions/upload-certificado/index.ts`, z.object):
  ```ts
  { empresaId: z.string().uuid(), nome: z.string().min(1).max(200), cnpj: z.string().max(18).optional(), issuer: z.string().max(200).optional(), validFrom: z.string().optional(), validTo: z.string().optional(), arquivoBase64: z.string().min(64).max(8_000_000), senha: z.string().min(1).max(200), }
  ```
- **BiometriaBody** (`supabase/functions/validar-biometria/index.ts`, z.object):
  ```ts
  { batidaId: z.string().uuid('batidaId deve ser um UUID'), colaboradorId: z.string().uuid('colaboradorId deve ser um UUID'), fotoBase64: z.string().min(1, 'fotoBase64 e obrigatorio'), }
  ```
- **bodySchema** (`supabase/functions/whatsapp-config/index.ts`, z.object):
  ```ts
  { action: z.enum(['status', 'salvar']), empresa_id: uuidPg(), instancia_url: z.string().url().max(500).nullable().optional(), instancia_nome: z.string().max(200).nullable().optional(), api_key: z.string().max(500).optional(), habilitado: z.boolean().optional(), notificar_ponto: z.boolean().optional(), notificar_ferias: z.boolean().optional(), notificar_holerite: z.boolean().optional(), // Canal de mensagem ao colaborador: Zapp Web V2 é o padrão; o WhatsApp // pessoal só entra como reserva autorizada (decisão do dono, 14/12/2026). canal_mensagem: z.enum(['zapp', 'evolution', 'auto']).optional(), permitir_whatsapp_pessoal: z.boolean().optional(), }
  ```
- **bodySchema** (`supabase/functions/whatsapp-send/index.ts`, z.object, encadeia refine):
  ```ts
  { empresa_id: uuidPg(), telefone: z.string().min(8).max(20).optional(), time_id: uuidPg().optional(), mensagem: z.string().min(1).max(4096).optional(), colaborador_id: uuidPg().optional(), template_id: uuidPg().optional(), }
  ```
  - Regras cruzadas (refine): “mensagem ou template_id obrigatório” · “telefone ou time_id obrigatório” · “informe telefone ou time_id, não os dois”
- **BodySchema** (`supabase/functions/zapp-sync-identidades/index.ts`, z.object):
  ```ts
  { empresa_id: uuidPg('empresa_id deve ser um UUID').nullish() }
  ```

### F.2 react-hook-form (register/rules)

| Campo | Regras | Arquivo |
|---|---|---|
| `tipo_beneficio_id` | `required: true` | `src/components/colaborador-detalhes/BeneficiosTab.tsx` |
| `nome` | `required: 'Nome é obrigatório'` | `src/pages/BeneficioFormPage.tsx` |
| `valor` | `required: 'Valor é obrigatório'` | `src/pages/BeneficioFormPage.tsx` |
| `tipo` | `required: true` | `src/pages/BeneficioFormPage.tsx` |

### F.3 Restrições em inputs HTML (required/min/max/pattern)

| Campo | Restrições | Arquivo |
|---|---|---|
| `totp-code` | pattern=[0-9 ]{6,7, max | `src/components/MfaGate.tsx` |
| `step-up-mfa-code` | step, max | `src/components/MfaStepUpDialog.tsx` |
| `pr-totp-code` | pattern=[0-9 ]{6,7, max | `src/components/ProtectedRoute.tsx` |
| `gestao-salario-min` | min, type=number, min=0 | `src/components/admissoes/GestaoCandidatos.tsx` |
| `data_prevista` | type=date | `src/components/admissoes/NovaAdmissaoDialog.tsx` |
| `salario_proposto` | type=number, step=0.01, min=0 | `src/components/admissoes/NovaAdmissaoDialog.tsx` |
| `email` | type=email | `src/components/admissoes/NovaAdmissaoDialog.tsx` |
| `data_nascimento` | type=date | `src/components/admissoes/NovaAdmissaoDialog.tsx` |
| `tarefa-prazo` | type=number, min=1 | `src/components/admissoes/OnboardingDetalheDialog.tsx` |
| `file-upload` | accept=.pdf,.jpg,.jpeg,.png | `src/components/afastamentos/AfastamentoDocumentManager.tsx` |
| `idDataInicio` | type=date | `src/components/afastamentos/AfastamentoForm.tsx` |
| `idDataFim` | type=date | `src/components/afastamentos/AfastamentoForm.tsx` |
| `idDataPericia` | type=datetime-local | `src/components/afastamentos/AfastamentoForm.tsx` |
| `prorr-data-fim` | type=date, min=fimAnterior \|\| undefined | `src/components/afastamentos/ProrrogacaoDialog.tsx` |
| `prorr-pericia` | type=date | `src/components/afastamentos/ProrrogacaoDialog.tsx` |
| `email` | type=email | `src/components/auth/LoginForm.tsx` |
| `password` | type=password | `src/components/auth/LoginForm.tsx` |
| `justificativa-devolucao` | disabled=salvando | `src/components/avaliacao/DialogoDevolucao.tsx` |
| `nova-meta-prazo` | type=date | `src/components/avaliacao/NovaMetaDialog.tsx` |
| `novo-ciclo-inicio` | type=date | `src/components/avaliacao/NovoCicloDialog.tsx` |
| `novo-ciclo-fim` | type=date | `src/components/avaliacao/NovoCicloDialog.tsx` |
| `feedback-nota` | type=number, min=1, max=5 | `src/components/avaliacao/NovoFeedbackDialog.tsx` |
| `feedback-potencial` | type=number, min=1, max=5 | `src/components/avaliacao/NovoFeedbackDialog.tsx` |
| `novo-pdi-prazo` | type=date | `src/components/avaliacao/NovoPdiDialog.tsx` |
| `banco-horas-data` | type=date | `src/components/banco-horas/LancamentoBancoHorasDialog.tsx` |
| `adesao-inicio` | type=date | `src/components/beneficios/AdesoesBeneficioDialog.tsx` |
| `adesao-valor` | type=number, min=0, step=0.01 | `src/components/beneficios/AdesoesBeneficioDialog.tsx` |
| `servico-preco` | type=number, step=0.01, min=0 | `src/components/clinicas/ClinicaServicosHorariosDialog.tsx` |
| `servico-prazo` | type=number, min=0 | `src/components/clinicas/ClinicaServicosHorariosDialog.tsx` |
| `horario-intervalo` | type=number, min=1 | `src/components/clinicas/ClinicaServicosHorariosDialog.tsx` |
| `horario-capacidade` | type=number, min=1 | `src/components/clinicas/ClinicaServicosHorariosDialog.tsx` |
| `id` | accept=accept, disabled=disabled | `src/components/colaborador-detalhes/documentos/FileUploadField.tsx` |
| `prorrogar-nova-data` | type=date | `src/components/contratos/ProrrogarContratoDialog.tsx` |
| `dep-almoco` | type=number, min=0, max=240 | `src/components/departamentos/ExpedienteDoDepartamento.tsx` |
| `edit-emprestimo-valor-total-r` | type=number, min=0.01, step=0.01 | `src/components/descontos/EditarEmprestimoDialog.tsx` |
| `edit-emprestimo-numero-de-parcelas` | type=number, min=1, step=1 | `src/components/descontos/EditarEmprestimoDialog.tsx` |
| `edit-emprestimo-data-de-inicio` | type=date | `src/components/descontos/EditarEmprestimoDialog.tsx` |
| `novo-adiantamento-valor-solicitado-r` | type=number | `src/components/descontos/NewAdvanceDialog.tsx` |
| `novo-emprestimo-valor-total-r` | type=number, min=0.01, step=0.01 | `src/components/descontos/NewLoanDialog.tsx` |
| `novo-emprestimo-numero-de-parcelas` | type=number, min=1, step=1 | `src/components/descontos/NewLoanDialog.tsx` |
| `novo-emprestimo-data-de-inicio` | type=date | `src/components/descontos/NewLoanDialog.tsx` |
| `saldo-fgts` | type=number, min=0, step=0.01 | `src/components/desligamentos/DesligamentoDetailSheet.tsx` |
| `dias-aviso` | type=number, min=0, max=30 | `src/components/desligamentos/DesligamentoDetailSheet.tsx` |
| `data-fim-contrato` | type=date | `src/components/desligamentos/DesligamentoDetailSheet.tsx` |
| `prejuizo-480` | type=number, min=0, step=0.01 | `src/components/desligamentos/DesligamentoDetailSheet.tsx` |
| `desl-data` | type=date | `src/components/desligamentos/NovoDesligamentoDialog.tsx` |
| `desl-saldo-fgts` | type=number | `src/components/desligamentos/NovoDesligamentoDialog.tsx` |
| `desl-aviso-previo` | type=date | `src/components/desligamentos/NovoDesligamentoDialog.tsx` |
| `file` | accept=.pfx,.p12, required | `src/components/esocial/tabs.tsx` |
| `password` | type=password, required | `src/components/esocial/tabs.tsx` |
| `subject` | required | `src/components/esocial/tabs.tsx` |
| `exame-data-do-exame` | type=date | `src/components/exames/ExameFormDialog.tsx` |
| `exame-validade` | type=date | `src/components/exames/ExameFormDialog.tsx` |
| `valor` | type=number, step=0.01, min=0.01 | `src/components/ferias/FeriasAlertasPagamentoCard.tsx` |
| `ferias-data-inicio` | type=date | `src/components/ferias/FeriasForm.tsx` |
| `ferias-data-fim` | type=date, readOnly, disabled | `src/components/ferias/FeriasForm.tsx` |
| `ferias-dias-gozo` | type=number, min=5, max=30 | `src/components/ferias/FeriasForm.tsx` |
| `ferias-dias-abono` | type=number, min=0, max=10 | `src/components/ferias/FeriasForm.tsx` |
| `ger-periodos-numero-periodo` | type=number | `src/components/ferias/GerenciamentoPeriodos.tsx` |
| `ger-periodos-data-inicio` | type=date | `src/components/ferias/GerenciamentoPeriodos.tsx` |
| `ger-periodos-data-fim` | type=date | `src/components/ferias/GerenciamentoPeriodos.tsx` |
| `ger-periodos-dias-de-direito` | type=number | `src/components/ferias/GerenciamentoPeriodos.tsx` |
| `nova-prog-dias` | type=number, min=5, max=30 | `src/components/ferias/programacao/NovaProgramacaoDialog.tsx` |
| `id` | max | `src/components/folha/LiquidoNegativoCard.tsx` |
| `sim13-salario-base-r` | type=number | `src/components/folha/Simulador13Dialog.tsx` |
| `sim13-data-de-admissao` | type=date | `src/components/folha/Simulador13Dialog.tsx` |
| `sim13-dependentes-irrf` | type=number, min=0 | `src/components/folha/Simulador13Dialog.tsx` |
| `sim13-media-variaveis` | type=number, min=0 | `src/components/folha/Simulador13Dialog.tsx` |
| `sim13-primeira-paga` | type=number, min=0 | `src/components/folha/Simulador13Dialog.tsx` |
| `whatif-salario-bruto-proposto-r` | type=number | `src/components/folha/SimuladorWhatIf.tsx` |
| `whatif-inss-patronal` | type=number, step=0.1 | `src/components/folha/SimuladorWhatIf.tsx` |
| `whatif-fgts` | type=number, step=0.1 | `src/components/folha/SimuladorWhatIf.tsx` |
| `whatif-rat-fap` | type=number, step=0.1 | `src/components/folha/SimuladorWhatIf.tsx` |
| `whatif-terceiros` | type=number, step=0.1 | `src/components/folha/SimuladorWhatIf.tsx` |
| `whatif-beneficios-mensais-r` | type=number | `src/components/folha/SimuladorWhatIf.tsx` |
| `he-data` | type=date | `src/components/horas-extras/NovaSolicitacaoDialog.tsx` |
| `he-horas` | type=number, step=0.5, min=0.5, max=HORAS_MAXIMAS_POR_DIA | `src/components/horas-extras/NovaSolicitacaoDialog.tsx` |
| `webhook-secret` | type=password | `src/components/integracoes/ConfigPanels.tsx` |
| `whatsapp-api-key` | readOnly, disabled | `src/components/integracoes/ConfigPanels.tsx` |
| `whatsapp-api-key` | type=password | `src/components/integracoes/ConfigPanels.tsx` |
| `regra-dias` | type=number, min=1, max=DIAS_MAXIMO | `src/components/lgpd/RetencaoLogsPanel.tsx` |
| `regra-observacao` | max | `src/components/lgpd/RetencaoLogsPanel.tsx` |
| `trilha-de` | type=date | `src/components/lgpd/TrilhaAcessoPiiTab.tsx` |
| `trilha-ate` | type=date | `src/components/lgpd/TrilhaAcessoPiiTab.tsx` |
| `medidas-data-ocorrencia` | type=date | `src/components/medidas-disciplinares/MedidaFormFields.tsx` |
| `medidas-data-conhecimento` | type=date | `src/components/medidas-disciplinares/MedidaFormFields.tsx` |
| `medidas-dias-suspensao` | type=number, min=1, max=DIAS_SUSPENSAO_MAX | `src/components/medidas-disciplinares/MedidaFormFields.tsx` |
| `dctf-remuneracao` | type=number, step=0.01, min=0 | `src/components/obrigacoes/GerarDctfWebDialog.tsx` |
| `dctf-fgts` | type=number, step=0.01, min=0 | `src/components/obrigacoes/GerarDctfWebDialog.tsx` |
| `pcs-encargos` | type=number, min=0, max=200 | `src/components/pcs/PcsEquidadeTab.tsx` |
| `pcs-grades-n` | type=number, min=2, max=30 | `src/components/pcs/PcsGradesTab.tsx` |
| `pcs-grades-base` | type=number, min=0 | `src/components/pcs/PcsGradesTab.tsx` |
| `pcs-amp` | type=number, min=1 | `src/components/pcs/PcsPlanoHeader.tsx` |
| `pcs-ovl` | type=number, min=0 | `src/components/pcs/PcsPlanoHeader.tsx` |
| `pcs-stp` | type=number, min=1, step | `src/components/pcs/PcsPlanoHeader.tsx` |
| `pin-novo-pin-4-a-6-digitos` | type=password, max | `src/components/ponto/DefinirPinQuiosqueDialog.tsx` |
| `pin-confirmar-pin` | type=password, max | `src/components/ponto/DefinirPinQuiosqueDialog.tsx` |
| `aej-inicio` | type=date | `src/components/ponto/GerarAEJDialog.tsx` |
| `aej-fim` | type=date | `src/components/ponto/GerarAEJDialog.tsx` |
| `afd-inicio` | type=date | `src/components/ponto/GerarAFDDialog.tsx` |
| `afd-fim` | type=date | `src/components/ponto/GerarAFDDialog.tsx` |
| `idArquivo` | accept=.txt,text/plain | `src/components/ponto/ImportarAFDTDialog.tsx` |
| `ajuste-dia` | type=date, max=hoje | `src/components/ponto/PedirAjusteDialog.tsx` |
| `ajuste-motivo` | max | `src/components/ponto/PedirAjusteDialog.tsx` |
| `coletor-unidade` | max | `src/components/ponto/relogio/RelogiosPanel.tsx` |
| `coletor-nome` | max | `src/components/ponto/relogio/RelogiosPanel.tsx` |
| `premios-inicio` | type=date | `src/components/premiacoes/CampaignWizard.tsx` |
| `premios-fim` | type=date | `src/components/premiacoes/CampaignWizard.tsx` |
| `premios-orcamento-maximo-estimado` | max, type=number | `src/components/premiacoes/CampaignWizard.tsx` |
| `valor-folha` | type=number, step=0.01 | `src/components/premiacoes/PagamentosDialogs.tsx` |
| `candidato-email` | type=email | `src/components/recrutamento/CandidatoFormDialog.tsx` |
| `candidato-experiencia` | type=number, min=0, max=70 | `src/components/recrutamento/CandidatoFormDialog.tsx` |
| `candidato-pretensao` | type=number, min=0, step=0.01 | `src/components/recrutamento/CandidatoFormDialog.tsx` |
| `evento-data` | type=date | `src/components/recrutamento/RegistrarEventoHistorico.tsx` |
| `idCampoNoturno` | type=number, min=1, max=100, step=0.5 | `src/components/settings/ConfiguracoesGeraisTab.tsx` |
| `ids.data` | type=date | `src/components/settings/DivisorHoraCard.tsx` |
| `ids.horas` | type=number, min=150, max=220 | `src/components/settings/DivisorHoraCard.tsx` |
| `ids.motivo` | max | `src/components/settings/DivisorHoraCard.tsx` |
| `prog-versao` | type=number, min=1 | `src/components/sst/SSTProgramasTab.tsx` |
| `prog-titulo` | max | `src/components/sst/SSTProgramasTab.tsx` |
| `prog-emissao` | type=date | `src/components/sst/SSTProgramasTab.tsx` |
| `prog-validade` | type=date | `src/components/sst/SSTProgramasTab.tsx` |
| `prog-responsavel` | max | `src/components/sst/SSTProgramasTab.tsx` |
| `prog-registro` | max | `src/components/sst/SSTProgramasTab.tsx` |
| `prog-arquivo` | accept=application/pdf,image/* | `src/components/sst/SSTProgramasTab.tsx` |
| `risco-agente` | max | `src/components/sst/SSTRiscosTab.tsx` |
| `risco-intensidade` | max | `src/components/sst/SSTRiscosTab.tsx` |
| `risco-limite` | max | `src/components/sst/SSTRiscosTab.tsx` |
| `risco-tecnica` | max | `src/components/sst/SSTRiscosTab.tsx` |
| `nova-turma-capacidade` | type=number, min=1 | `src/components/treinamentos/NovaTurmaDialog.tsx` |
| `nova-escala-data` | type=date | `src/components/turnos/DialogoNovaEscala.tsx` |
| `nova-escala-ocorrencias` | type=number, min=1, max=MAX_OCORRENCIAS_ESCALA | `src/components/turnos/DialogoNovaEscala.tsx` |
| `turno-intervalo` | type=number, min=0 | `src/components/turnos/DialogoTurno.tsx` |
| `id` | disabled=disabled | `src/components/ui/catalogo-combobox.tsx` |
| `id` | disabled=disabled, max | `src/components/ui/cep-input.tsx` |
| `id` | disabled=disabled, max | `src/components/ui/cnpj-input.tsx` |
| `id` | disabled=disabled, max | `src/components/ui/cpf-input.tsx` |
| `id` | disabled=disabled | `src/components/ui/currency-input.tsx` |
| `id` | disabled=disabled | `src/components/ui/phone-input.tsx` |
| `wf-node-nivel` | type=number | `src/components/workflows/NodeInspector.tsx` |
| `wf-node-sla-horas` | type=number | `src/components/workflows/NodeInspector.tsx` |
| `wf-node-duracao-horas` | type=number | `src/components/workflows/NodeInspector.tsx` |
| `nova-data-agendada` | type=datetime-local | `src/pages/AdminAgendamentoExamesPage.tsx` |
| `idCampo3` | type=datetime-local | `src/pages/AdminCatPage.tsx` |
| `idCampo11` | type=number, min=0 | `src/pages/AdminCatPage.tsx` |
| `trilha-de` | type=date | `src/pages/AdminManutencaoObservabilidadePage.tsx` |
| `trilha-ate` | type=date | `src/pages/AdminManutencaoObservabilidadePage.tsx` |
| `idVencimento` | type=date | `src/pages/AdministracaoPapeisPage.tsx` |
| `cargo-nivel` | type=number, min=1, step=1 | `src/pages/CargosPage.tsx` |
| `idCampo7` | readOnly | `src/pages/ContratacaoPage.tsx` |
| `idCampo9` | readOnly | `src/pages/ContratacaoPage.tsx` |
| `banco_codigo` | required | `src/pages/FinanceiroBancarioPage.tsx` |
| `convenio` | required | `src/pages/FinanceiroBancarioPage.tsx` |
| `agencia` | required | `src/pages/FinanceiroBancarioPage.tsx` |
| `conta` | required | `src/pages/FinanceiroBancarioPage.tsx` |
| `conta_digito` | required | `src/pages/FinanceiroBancarioPage.tsx` |
| `nome_empresa` | required | `src/pages/FinanceiroBancarioPage.tsx` |
| `idRetencao` | type=number, min=1 | `src/pages/GovernancaDadosPage.tsx` |
| `totp` | pattern=[0-9 ]*, max | `src/pages/LoginPage.tsx` |
| `forgot-email` | type=email | `src/pages/LoginPage.tsx` |
| `email` | type=email | `src/pages/LoginPage.tsx` |
| `inicio-analytics` | type=date | `src/pages/MedidasAnalyticsPage.tsx` |
| `fim-analytics` | type=date | `src/pages/MedidasAnalyticsPage.tsx` |
| `nova-senha` | type=password | `src/pages/PerfilPage.tsx` |
| `confirmar-senha` | type=password | `src/pages/PerfilPage.tsx` |
| `pesquisa-inicio` | type=date | `src/pages/PesquisasClimaPage.tsx` |
| `pesquisa-fim` | type=date | `src/pages/PesquisasClimaPage.tsx` |
| `estoque` | type=number | `src/pages/PromoBrindesPage.tsx` |
| `preco` | type=number, step=0.01 | `src/pages/PromoBrindesPage.tsx` |
| `nova-senha` | type=password | `src/pages/RedefinirSenhaPage.tsx` |
| `confirmar-senha` | type=password | `src/pages/RedefinirSenhaPage.tsx` |
| `convite-email` | type=email | `src/pages/UsuariosPage.tsx` |

## G. Fórmulas e derivações (como valores são calculados)

### G.1 Colunas calculadas no banco

| Tabela | Coluna | Expressão |
|---|---|---|
| `auth.users` | `confirmed_at` | `LEAST("email_confirmed_at", "phone_confirmed_at")` |

### G.2 Views (consultas derivadas)

| View | SELECT |
|---|---|
| `dp_audit_log_colaborador` | `SELECT "id", "event", "event_type", "actor_user_id", CASE WHEN ("ip_address" IS NULL) THEN NULL::"inet" ELSE (((((("split_part"(("ip_address")::"text", '.'::"text", 1) \|\| '.'::"text") \|\| "split_part"(("ip_address")::"text", '.'::"text", 2)) \|\| '.'::"text") \|\| "split_part"(("ip_address")::"text", '.' …` |
| `dp_audit_log_rh` | `SELECT "id", "event", "event_type", "actor_user_id", "actor_role", CASE WHEN ("ip_address" IS NULL) THEN NULL::"text" ELSE ((("split_part"(("ip_address")::"text", '.'::"text", 1) \|\| '.'::"text") \|\| "split_part"(("ip_address")::"text", '.'::"text", 2)) \|\| '.X.X'::"text") END AS "ip_address_masked", " …` |
| `dp_data_catalog_public` | `SELECT "table_name", "column_name", ("sensitivity")::"text" AS "sensitivity", "lgpd_category", "legal_basis", "retention_days", "encrypted", "masking_rule" FROM "public"."dp_data_catalog" WHERE (("auth"."jwt"() ->> 'role'::"text") = ANY (ARRAY['rh'::"text", 'auditoria'::"text", 'admin'::"text", 'dpo …` |
| `dp_security_advisors` | `SELECT 'RLS_DISABLED'::"text" AS "category", "pg_tables"."tablename" AS "object_name", 'HIGH'::"text" AS "severity", (('ALTER TABLE public.'::"text" \|\| ("pg_tables"."tablename")::"text") \|\| ' ENABLE ROW LEVEL SECURITY'::"text") AS "fix_sql" FROM "pg_tables" WHERE (("pg_tables"."schemaname" = 'public …` |
| `dp_slow_queries` | `SELECT "left"("query", 200) AS "query_snippet", "calls", "round"(("mean_exec_time")::numeric, 2) AS "avg_ms", "round"(("total_exec_time")::numeric, 2) AS "total_ms", "round"(("stddev_exec_time")::numeric, 2) AS "stddev_ms", "rows", "round"(((100.0 * ("shared_blks_hit")::numeric) / (NULLIF(("shared_b …` |
| `excecoes_ponto` | `SELECT "b"."colaborador_id", "c"."nome_completo" AS "colaborador_nome", "b"."data", "count"(*) AS "total_batidas", CASE WHEN (("count"(*) % (2)::bigint) <> 0) THEN 'Batida Ímpar (Possível esquecimento)'::"text" WHEN (("count"(*) < 4) AND ("count"(*) > 0)) THEN 'Batidas Insuficientes'::"text" ELSE 'O …` |
| `pontos_abertos` | `SELECT "rp"."id", "rp"."colaborador_id", "c"."nome_completo", "rp"."data", "rp"."entrada_1", "rp"."saida_1", "rp"."entrada_2", "rp"."saida_2", "rp"."empresa_id" FROM ("public"."registros_ponto" "rp" JOIN "public"."colaboradores" "c" ON (("c"."id" = "rp"."colaborador_id"))) WHERE (("rp"."saida_1" IS …` |
| `v_alertas_timeout` | `SELECT "funcao_nome", "count"(*) AS "ocorrencias", "avg"("tempo_execucao_ms") AS "media_ms", "max"("timestamp") AS "ultima_ocorrencia" FROM "public"."metricas_processamento" WHERE (("tempo_execucao_ms" > 55000) OR ("status" = 'timeout'::"text")) GROUP BY "funcao_nome"` |
| `v_audit_events_unified` | `SELECT 'audit_log'::"text" AS "source_table", "audit_log"."tabela" AS "entidade", ("audit_log"."registro_id")::"text" AS "entidade_id", "audit_log"."acao", "audit_log"."user_id", "audit_log"."dados_anteriores", "audit_log"."dados_novos", "audit_log"."created_at" FROM "public"."audit_log" UNION ALL S …` |
| `v_audit_legacy` | `SELECT "id", "source_table", "source_id", "empresa_id", "user_id", "action", "entity", "entity_id", "payload", "ip_address", "user_agent", "occurred_at", "ingested_at" FROM "public"."audit_log_unified"` |
| `v_audit_trail` | `SELECT "a"."id", "a"."created_at", "a"."tabela", "a"."registro_id", "a"."acao", "a"."user_id", "u"."email" AS "user_email", "p"."nome" AS "user_nome", ("a"."dados_anteriores" ->> 'status'::"text") AS "status_anterior", ("a"."dados_novos" ->> 'status'::"text") AS "status_novo", (NULLIF(("a"."dados_no …` |
| `v_contrato_token_timeline` | `SELECT "e"."id", "e"."empresa_id", "e"."contrato_id", "e"."token_id", "e"."evento", "e"."detalhes", "e"."ator_id", "p"."nome" AS "ator_nome", "e"."ip", "e"."user_agent", "e"."created_at" FROM ("public"."contrato_token_eventos" "e" LEFT JOIN "public"."profiles" "p" ON (("p"."user_id" = "e"."ator_id") …` |
| `v_contratos_assinatura_kpi` | `SELECT "empresa_id", "count"(*) AS "tokens_gerados", "count"(*) FILTER (WHERE ("usado_em" IS NOT NULL)) AS "tokens_assinados", "count"(*) FILTER (WHERE (("usado_em" IS NULL) AND ("revogado_em" IS NULL) AND ("expira_em" > "now"()))) AS "tokens_pendentes", "count"(*) FILTER (WHERE (("usado_em" IS NULL …` |
| `v_contratos_tokens_pendentes` | `SELECT "t"."id", "t"."empresa_id", "t"."contrato_id", "t"."email_destinatario", "t"."expira_em", "t"."created_at", "t"."reminders_enviados", "t"."ultimo_reminder_at", (EXTRACT(day FROM ("now"() - "t"."created_at")))::integer AS "dias_desde_geracao", (EXTRACT(day FROM ("t"."expira_em" - "now"())))::i …` |
| `v_contratos_vencendo` | `SELECT "cg"."id", "cg"."empresa_id", "cg"."admissao_id", "cg"."colaborador_id", "cg"."data_inicio", "cg"."data_fim", "cg"."status", "cg"."prorrogado", "ct"."tipo_contrato", "ct"."nome" AS "template_nome", ("cg"."data_fim" - CURRENT_DATE) AS "dias_para_vencer", CASE WHEN ("cg"."data_fim" < CURRENT_DA …` |
| `v_ferias_adiant13_elegibilidade` | `SELECT "id" AS "ferias_id", "empresa_id", "colaborador_id", "data_inicio", (EXTRACT(year FROM "data_inicio"))::integer AS "ano_exercicio", "adiantamento_13o" AS "ja_solicitado", (CURRENT_DATE <= "make_date"((EXTRACT(year FROM "data_inicio"))::integer, 1, 31)) AS "dentro_do_prazo", (NOT (EXISTS ( SEL …` |
| `v_ferias_alerta_pagamento_d2` | `SELECT "id", "empresa_id", "colaborador_id", "data_inicio", "data_pagamento", "pagamento_confirmado_em", "status", ("data_inicio" - CURRENT_DATE) AS "dias_ate_inicio", CASE WHEN ("pagamento_confirmado_em" IS NOT NULL) THEN 'ok'::"text" WHEN ("data_inicio" < CURRENT_DATE) THEN 'violacao_grave'::"text …` |
| `v_ferias_alertas_criticos` | `SELECT "pa"."id" AS "periodo_aquisitivo_id", "pa"."colaborador_id", "c"."empresa_id", "c"."nome_completo" AS "colaborador", "pa"."data_inicio" AS "aquisitivo_inicio", "pa"."data_fim" AS "aquisitivo_fim", "pa"."data_limite_concessao", "pa"."dias_direito", "pa"."em_dobra", "pa"."perdeu_direito", ("pa" …` |
| `v_ferias_folha_reconciliacao` | `SELECT "f"."id" AS "ferias_id", "f"."empresa_id", "f"."colaborador_id", "c"."nome_completo" AS "colaborador_nome", "f"."data_inicio", "f"."data_fim", "f"."status", "f"."enviado_contabilidade", ("date_trunc"('month'::"text", ("f"."data_inicio")::timestamp with time zone))::"date" AS "competencia", (( …` |
| `v_idempotency_metrics` | `SELECT "endpoint", "count"(*) FILTER (WHERE ("created_at" > ("now"() - '24:00:00'::interval))) AS "total_24h", "count"(*) FILTER (WHERE ("created_at" > ("now"() - '7 days'::interval))) AS "total_7d", "count"(*) FILTER (WHERE (("status" = 'completed'::"text") AND ("created_at" > ("now"() - '24:00:00' …` |
| `v_pii_access_suspeitos` | `SELECT "user_id", "empresa_id", "tabela", "acao", "date_trunc"('hour'::"text", "created_at") AS "janela", "sum"("registro_count") AS "total_registros", "count"(*) AS "total_eventos", "max"("created_at") AS "ultimo_evento" FROM "public"."pii_access_logs" WHERE ("created_at" > ("now"() - '24:00:00'::i …` |
| `v_slow_queries_top50` | `SELECT "substring"("query", 1, 500) AS "query_sample", "calls", "round"(("mean_exec_time")::numeric, 2) AS "mean_ms", "round"(("max_exec_time")::numeric, 2) AS "max_ms", "round"(("total_exec_time")::numeric, 2) AS "total_ms", "round"(("stddev_exec_time")::numeric, 2) AS "stddev_ms", "rows", "round"( …` |
| `v_system_health` | `SELECT ( SELECT "count"(*) AS "count" FROM "pg_tables" "t" WHERE (("t"."schemaname" = 'public'::"name") AND (EXISTS ( SELECT 1 FROM ("pg_class" "c" JOIN "pg_namespace" "n" ON (("n"."oid" = "c"."relnamespace"))) WHERE (("n"."nspname" = 'public'::"name") AND ("c"."relname" = "t"."tablename") AND "c"." …` |
| `vw_alertas_compensacao` | `SELECT "bh"."colaborador_id", "c"."nome_completo", "bh"."empresa_id", "sum"( CASE WHEN (("bh"."tipo")::"text" = 'credito'::"text") THEN ((("split_part"(("bh"."horas")::"text", ':'::"text", 1))::integer * 60) + COALESCE(("split_part"(("bh"."horas")::"text", ':'::"text", 2))::integer, 0)) ELSE (- (((" …` |
| `vw_alertas_rh` | `SELECT "id", "user_id", "tipo", "titulo", "mensagem", "entidade_tipo", "entidade_id", "lida", "data_referencia", "created_at", "empresa_id" FROM "public"."notificacoes" WHERE ("lida" = false)` |
| `vw_banco_horas_saldo` | `SELECT "bh"."colaborador_id", "c"."nome_completo", "c"."empresa_id", "sum"(((( CASE WHEN (("bh"."tipo")::"text" = 'credito'::"text") THEN 1 ELSE '-1'::integer END)::numeric * EXTRACT(epoch FROM "bh"."horas")) / (3600)::numeric)) AS "saldo_horas", "max"("bh"."data") AS "ultima_movimentacao" FROM ("pu …` |
| `vw_batidas_dia` | `SELECT "bp"."id", "bp"."colaborador_id", "bp"."data", "bp"."hora", "bp"."ordem", "bp"."tipo", "bp"."origem", "bp"."ajustado", "bp"."latitude", "bp"."longitude", "bp"."dentro_raio", "bp"."empresa_id", "c"."nome_completo", "c"."foto_url", "c"."departamento" FROM ("public"."batidas_ponto" "bp" JOIN "pu …` |
| `vw_batidas_resumo` | `SELECT "bp"."colaborador_id", "c"."nome_completo", "bp"."data", "bp"."empresa_id", "jsonb_agg"("jsonb_build_object"('ordem', "bp"."ordem", 'hora', ("bp"."hora")::"text", 'tipo', "bp"."tipo") ORDER BY "bp"."ordem") AS "batidas", "count"(*) AS "total_batidas", ("min"( CASE WHEN ("bp"."tipo" = 'entrada …` |
| `vw_cadastro_incompleto` | `SELECT "id", "nome_completo", "empresa_id", "status", "array_remove"(ARRAY[ CASE WHEN (("cpf" IS NULL) OR ("cpf" = ''::"text")) THEN 'CPF'::"text" ELSE NULL::"text" END, CASE WHEN (("rg" IS NULL) OR ("rg" = ''::"text")) THEN 'RG'::"text" ELSE NULL::"text" END, CASE WHEN (("email" IS NULL) OR ("email …` |
| `vw_colaboradores_completo` | `SELECT c.id, c.nome_completo, c.cpf, c.email_corporativo, c.data_admissao, c.status, e.nome_fantasia AS empresa_nome, c.departamento AS departamento_nome, c.cargo AS cargo_nome, c.empresa_id FROM public.colaboradores c LEFT JOIN public.empresas e ON c.empresa_id = e.id WHERE c.status::text = 'ativo' …` |
| `vw_dashboard_time` | `SELECT "empresa_id", "count"(*) AS "total_colaboradores", "count"(*) FILTER (WHERE ("status" = 'ativo'::"public"."status_colaborador")) AS "ativos", "count"(*) FILTER (WHERE ("status" = 'afastado'::"public"."status_colaborador")) AS "afastados" FROM "public"."colaboradores" GROUP BY "empresa_id"` |
| `vw_espelho_ponto_mensal` | `SELECT "bp"."colaborador_id", "bp"."data", "min"("bp"."hora") FILTER (WHERE ("bp"."tipo" = 'entrada'::"text")) AS "entrada_1", "max"("bp"."hora") FILTER (WHERE ("bp"."tipo" = 'saida'::"text")) AS "saida_1", "count"("bp"."id") AS "total_batidas", "c"."empresa_id" FROM ("public"."batidas_ponto" "bp" J …` |
| `vw_faltas_mensal` | `SELECT "to_char"(("data")::timestamp with time zone, 'YYYY-MM'::"text") AS "mes", "empresa_id", "tipo", "count"(*) AS "total", "sum"("dias_total") AS "dias_total", "count"(*) FILTER (WHERE ("justificada" = true)) AS "justificadas", "count"(*) FILTER (WHERE (("justificada" = false) OR ("justificada" …` |
| `vw_ferias_resumo` | `SELECT "f"."id", "f"."colaborador_id", "f"."data_inicio", "f"."data_fim", "f"."status", "f"."dias_gozo", "f"."dias_abono", "f"."empresa_id", "c"."nome_completo", "c"."departamento", "c"."cargo", "c"."data_admissao" FROM ("public"."ferias" "f" JOIN "public"."colaboradores" "c" ON (("c"."id" = "f"."co …` |
| `vw_folha_compliance` | `SELECT "id" AS "audit_id", "created_at" AS "event_at", "acao", "registro_id" AS "folha_id", COALESCE((("dados_novos" ->> 'empresaId'::"text"))::"uuid", (("dados_novos" ->> 'empresa_id'::"text"))::"uuid") AS "empresa_id", COALESCE(("dados_novos" ->> 'competencia'::"text"), (("dados_novos" -> 'integri …` |
| `vw_folha_ponto_mensal` | `SELECT "rp"."colaborador_id", "c"."nome_completo", "c"."empresa_id", "c"."departamento", "to_char"(("rp"."data")::timestamp with time zone, 'YYYY-MM'::"text") AS "mes_referencia", "count"(*) AS "dias_trabalhados", "count"(*) FILTER (WHERE (("rp"."entrada_1" IS NOT NULL) AND ("rp"."saida_1" IS NOT NU …` |
| `vw_kpi_absenteismo` | `SELECT "to_char"(("data")::timestamp with time zone, 'YYYY-MM'::"text") AS "mes", "count"(*) AS "total_faltas", "sum"("dias_total") AS "dias_faltados", "empresa_id" FROM "public"."faltas" "f" WHERE ("data" >= (CURRENT_DATE - '1 year'::interval)) GROUP BY ("to_char"(("data")::timestamp with time zone …` |
| `vw_kpi_beneficios_custo` | `SELECT "tipo", "empresa_id", "count"(*) AS "total_beneficios", "sum"(COALESCE("valor", (0)::numeric)) AS "valor_total", "sum"(COALESCE("valor_empresa", (0)::numeric)) AS "custo_empresa", "sum"(COALESCE("valor_colaborador", (0)::numeric)) AS "custo_colaborador", "count"(DISTINCT "colaborador_id") AS …` |
| `vw_kpi_ponto_resumo` | `SELECT "rp"."colaborador_id", "c"."nome_completo", "c"."empresa_id", "to_char"(("rp"."data")::timestamp with time zone, 'YYYY-MM'::"text") AS "mes", "count"(*) AS "dias_registrados", "count"(*) FILTER (WHERE ("rp"."entrada_1" IS NOT NULL)) AS "dias_com_entrada", "count"(*) FILTER (WHERE ("rp"."saida …` |
| `vw_kpi_turnover` | `SELECT "to_char"(("data_desligamento")::timestamp with time zone, 'YYYY-MM'::"text") AS "mes", "count"(*) AS "desligamentos_mes", ( SELECT "count"(*) AS "count" FROM "public"."colaboradores" WHERE ("colaboradores"."status" = 'ativo'::"public"."status_colaborador")) AS "ativos_atual", "round"(((("cou …` |
| `vw_matriz_nine_box` | `SELECT "f"."avaliado_id", "c"."nome_completo", "f"."empresa_id", ("avg"("f"."performance"))::numeric(3,2) AS "media_performance", ("avg"("f"."potencial"))::numeric(3,2) AS "media_potencial", "count"("f"."id") AS "total_avaliacoes" FROM ("public"."feedbacks_360" "f" JOIN "public"."colaboradores" "c" …` |
| `vw_metricas_fila` | `SELECT "tipo_tarefa", "count"(*) FILTER (WHERE ("status" = 'completed'::"text")) AS "sucessos", "count"(*) FILTER (WHERE ("status" = 'failed'::"text")) AS "falhas", "avg"(EXTRACT(epoch FROM ("updated_at" - "created_at"))) AS "tempo_medio_segundos" FROM "public"."fila_processamento" GROUP BY "tipo_ta …` |
| `vw_passivo_trabalhista_consolidado` | `SELECT "c"."id" AS "colaborador_id", "c"."nome_completo", "c"."salario_base", "c"."data_admissao", "pa"."data_inicio" AS "periodo_aquisitivo_inicio", "pa"."data_fim" AS "periodo_aquisitivo_fim", LEAST((30)::numeric, ("floor"((EXTRACT(day FROM ("now"() - ("pa"."data_inicio")::timestamp with time zone …` |
| `vw_saldo_compensacao_mensal` | `SELECT "rp"."colaborador_id", "c"."nome_completo", "rp"."empresa_id", "to_char"(("rp"."data")::timestamp with time zone, 'YYYY-MM'::"text") AS "competencia", "count"(*) AS "dias_trabalhados", "sum"(((EXTRACT(epoch FROM COALESCE("rp"."horas_extras", '00:00:00'::interval)))::integer / 60)) AS "minutos …` |
| `v_filter_stats` | `SELECT user_id, entity_type, COUNT(*) AS filter_count FROM public.saved_filters GROUP BY user_id, entity_type` |
| `mv_status_change_daily` | `SELECT date_trunc('day', created_at)::date AS dia, tabela, acao, count(*)::bigint AS total, count(DISTINCT user_id)::bigint AS usuarios_distintos, count(DISTINCT registro_id)::bigint AS registros_distintos, min(created_at) AS primeiro_evento, max(created_at) AS ultimo_evento FROM public.audit_log WH …` |
| `mv_anomalies_hourly` | `SELECT date_trunc('hour', created_at) AS hora, type AS tipo, severity AS severidade, count(*)::bigint AS total, count(*) FILTER (WHERE resolved = false)::bigint AS abertos, count(*) FILTER (WHERE resolved = true )::bigint AS resolvidos FROM public.security_alerts WHERE created_at >= now() - interval …` |
| `mv_telemetry_dashboard` | `SELECT empresa_id, date_trunc('hour', created_at) AS hour, table_name, operation, severity, count(*) AS query_count, avg(duration_ms) AS avg_ms, min(duration_ms) AS min_ms, max(duration_ms) AS max_ms, percentile_cont(0.50) WITHIN GROUP (ORDER BY duration_ms) AS p50_ms, percentile_cont(0.75) WITHIN G …` |
| `v_telemetry_last_hour` | `SELECT empresa_id, table_name, operation, severity, count(*) AS query_count, avg(duration_ms)::integer AS avg_ms, max(duration_ms)::integer AS max_ms, count(*) FILTER (WHERE severity IN ('error','fatal')) AS error_count FROM public.query_telemetry WHERE empresa_id IS NOT NULL AND created_at >= now() …` |
| `v_telemetry_slow_queries` | `SELECT id, empresa_id, created_at, user_id, table_name, operation, duration_ms, severity FROM public.query_telemetry WHERE empresa_id IS NOT NULL AND created_at >= now() - interval '1 hour' AND duration_ms > 5000 ORDER BY created_at DESC` |
| `v_login_anomalies_ip` | `SELECT ip_address, COUNT(*) AS total_attempts, COUNT(*) FILTER (WHERE success = false) AS failed_attempts, COUNT(*) FILTER (WHERE success = true) AS successful_attempts, ROUND( COUNT(*) FILTER (WHERE success = false)::numeric / NULLIF(COUNT(*), 0) * 100, 2 ) AS failure_rate_pct, MIN(created_at) AS f …` |
| `v_login_anomalies_email` | `SELECT email, COUNT(*) AS total_attempts, COUNT(*) FILTER (WHERE success = false) AS failed_attempts, COUNT(*) FILTER (WHERE success = true) AS successful_attempts, ROUND( COUNT(*) FILTER (WHERE success = false)::numeric / NULLIF(COUNT(*), 0) * 100, 2 ) AS failure_rate_pct, MIN(created_at) AS first_ …` |
| `v_login_anomalies` | `SELECT 'ip' AS anomaly_type, ip_address AS identifier, failed_attempts, successful_attempts, failure_rate_pct, first_attempt, last_attempt, NULLIF(failures_per_minute_proj, 'NaN') AS failures_per_minute, last_failure_reason, NULL::text AS last_ip, NULL::text AS ip_type FROM v_login_anomalies_ip UNIO …` |
| `mv_headcount_daily` | `SELECT empresa_id, DATE_TRUNC('day', created_at)::DATE AS snapshot_date, status, departamento, COUNT(*) AS headcount, COUNT(*) FILTER (WHERE status = 'ativo') AS ativos, COUNT(*) FILTER (WHERE status = 'desligado') AS desligados, COUNT(*) FILTER (WHERE status = 'ferias') AS em_ferias, COUNT(*) FILTE …` |
| `mv_folha_summary` | `SELECT f.empresa_id, to_date(f.competencia \|\| '-01', 'YYYY-MM-DD') AS competencia_month, SUM(f.total_colaboradores) AS headcount_folha, SUM(f.total_proventos) AS total_bruto, SUM(f.total_descontos) AS total_descontos, SUM(f.total_liquido) AS total_liquido, SUM(f.total_fgts) AS total_fgts, SUM(f.tota …` |
| `mv_turnover_rate` | `WITH meses AS ( SELECT generate_series( DATE_TRUNC('month', NOW() - INTERVAL '3 years')::date, DATE_TRUNC('month', NOW())::date, '1 month'::interval )::date AS mes ), mensal AS ( SELECT e.empresa_id, m.mes, (SELECT COUNT(*) FROM public.colaboradores c WHERE c.empresa_id = e.empresa_id AND DATE_TRUNC …` |
| `mv_ferias_balance` | `SELECT c.empresa_id, c.departamento, c.id AS colaborador_id, c.nome_completo AS colaborador_nome, c.data_admissao, GREATEST(0, (EXTRACT(YEAR FROM AGE(NOW(), c.data_admissao)) * 30 - COALESCE( (SELECT SUM(f.dias_gozo) FROM public.ferias f WHERE f.colaborador_id = c.id AND f.status IN ('aprovada','age …` |
| `mv_afastamento_summary` | `SELECT a.empresa_id, DATE_TRUNC('month', a.data_inicio)::DATE AS mes, a.tipo AS tipo_afastamento, COUNT(*) AS total_afastamentos, SUM(a.dias_total) FILTER (WHERE a.dias_total IS NOT NULL) AS dias_totais, AVG(a.dias_total) FILTER (WHERE a.dias_total IS NOT NULL) AS media_dias, COUNT(*) FILTER (WHERE …` |
| `v_dashboard_refresh_status` | `SELECT c.relname::text COLLATE "default" AS view_name, c.relname AS table_name, s.n_live_tup AS row_count, s.last_vacuum, s.last_autovacuum, s.last_analyze, s.last_autoanalyze, GREATEST( COALESCE(s.last_autovacuum, s.last_vacuum), COALESCE(s.last_autoanalyze, s.last_analyze) ) AS last_refresh_hint F …` |
| `mv_saldo_ferias` | `SELECT f.id AS ferias_id, f.colaborador_id, c.empresa_id, c.nome_completo AS colaborador_nome, c.data_admissao, f.periodo_aquisitivo_inicio, f.periodo_aquisitivo_fim, f.dias_gozo AS dias_totais, GREATEST(0, 30 - COALESCE(f.dias_gozo, 0))::INTEGER AS dias_saldo, ROUND( (c.salario_base / 12) * (1 + 1. …` |
| `mv_provisao_13` | `SELECT c.id AS colaborador_id, c.empresa_id, c.nome_completo AS colaborador_nome, c.salario_base, ROUND(c.salario_base / 12, 2) AS provisao_mensal_13, GREATEST(0, EXTRACT(MONTH FROM CURRENT_DATE) - 1) AS meses_devidos, ROUND( c.salario_base / 12 * GREATEST(0, EXTRACT(MONTH FROM CURRENT_DATE) - 1) , …` |
| `mv_fgts_passivo` | `SELECT c.id AS colaborador_id, c.empresa_id, c.nome_completo AS colaborador_nome, c.salario_base, ROUND(c.salario_base * 0.08, 2) AS fgts_mensal, ROUND(c.salario_base * 0.08 / 12, 2) AS provisao_mensal_fgts, ROUND(c.salario_base * 3.2, 2) AS provisao_multa_estimada, ROUND(c.salario_base * 0.31 / 12, …` |
| `mv_passivo_trabalhista` | `SELECT fgts.empresa_id, fgts.colaborador_id, fgts.colaborador_nome, COALESCE(sf.valor_provisao_ferias, (0)::numeric) AS provisao_ferias, COALESCE(sf.provisao_mensal_ferias, (0)::numeric) AS provisao_mensal_ferias, COALESCE(t13.valor_acumulado_13, (0)::numeric) AS provisao_13, COALESCE(t13.provisao_m …` |
| `v_passivo_summary` | `SELECT empresa_id, count(*) AS total_colaboradores, (sum(total_passivo))::numeric(15,2) AS total_passivo_empresa, (sum(provisao_ferias))::numeric(15,2) AS total_ferias, (sum(provisao_13))::numeric(15,2) AS total_13, (sum(provisao_mensal_fgts))::numeric(15,2) AS total_fgts_mensal, (sum(provisao_multa …` |
| `v_documentos_unificado` | `SELECT 'admissao'::TEXT as contexto, d.id, a.empresa_id, d.admissao_id as referencia_id, d.tipo, NULL::TEXT as titulo, d.url as arquivo_url, NULL::TEXT as conteudo_html, NULL::TEXT as status, d.created_at, NULL::TIMESTAMPTZ as updated_at FROM public.documentos_admissao d JOIN public.admissoes a ON a …` |
| `admin.v_pgbouncer_stats` | `SELECT datname as database, count(*) as total_connections, count(*) FILTER (WHERE state = 'active') as active_connections, count(*) FILTER (WHERE state = 'idle') as idle_connections, count(*) FILTER (WHERE state = 'idle in transaction') as idle_in_tx_connections, count(*) FILTER (WHERE wait_event IS …` |
| `admin.v_slow_queries` | `SELECT now() - query_start as duration, usename as username, datname as database, state, left(query, 200) as query_preview, wait_event, pid FROM pg_stat_activity WHERE state != 'idle' AND now() - query_start > INTERVAL '5 seconds' ORDER BY duration DESC LIMIT 20` |
| `admin.v_long_running_queries` | `SELECT pid, usename, application_name, state, query, now() - query_start as duration, wait_event_type, wait_event FROM pg_stat_activity WHERE state = 'active' AND now() - query_start > INTERVAL '1 minute' ORDER BY duration DESC` |
| `admin.v_open_transactions` | `SELECT pid, usename, now() - xact_start as transaction_duration, state, left(query, 100) as query_preview FROM pg_stat_activity WHERE xact_start IS NOT NULL AND state = 'idle in transaction' ORDER BY transaction_duration DESC` |
| `mv_kpi_turnover_absenteismo` | `WITH admissoes AS ( SELECT empresa_id, DATE_TRUNC('month', data_admissao) AS mes, COUNT(*) AS total_admissoes FROM colaboradores WHERE data_admissao >= CURRENT_DATE - INTERVAL '12 months' AND data_admissao < CURRENT_DATE + INTERVAL '1 day' GROUP BY 1, 2 ), desligamentos AS ( SELECT empresa_id, DATE_ …` |
| `mv_dashboard_headcount` | `SELECT empresa_id, DATE_TRUNC('month', CURRENT_DATE)::DATE AS mes, COUNT(*) AS total_colaboradores, COUNT(*) FILTER (WHERE status = 'ativo') AS ativos, COUNT(*) FILTER (WHERE status = 'ferias') AS em_ferias, COUNT(*) FILTER (WHERE status = 'afastado') AS afastados, COUNT(*) FILTER (WHERE status = 'd …` |
| `mv_esocial_status` | `SELECT empresa_id, competencia, tipo_evento, status, COUNT(*) AS quantidade, MIN(created_at) AS primeira_criacao, MAX(created_at) AS ultima_criacao, COUNT(*) FILTER (WHERE status = 'rejeitado') AS total_rejeitados, COUNT(*) FILTER (WHERE status = 'pendente' AND created_at < CURRENT_DATE - INTERVAL ' …` |
| `mv_absenteismo_mensal` | `WITH dias_uteis AS ( SELECT e.id AS empresa_id, DATE_TRUNC('month', CURRENT_DATE)::DATE AS mes, COUNT(*) AS dias_uteis_mes FROM empresas e CROSS JOIN generate_series( DATE_TRUNC('month', CURRENT_DATE), DATE_TRUNC('month', CURRENT_DATE) + INTERVAL '1 month' - INTERVAL '1 day', '1 day' ) AS d(data) WH …` |
| `contas_bancarias_decrypted` | `SELECT id, colaborador_id, empresa_id, banco_nome, banco_codigo, public.decrypt_dados_bancarios_tenant(agencia_encrypted, empresa_id) AS agencia, public.decrypt_dados_bancarios_tenant(conta_encrypted, empresa_id) AS conta, public.decrypt_dados_bancarios_tenant(digito_encrypted, empresa_id) AS digito …` |
| `vw_feedbacks_360_versao` | `select f.id as feedback_id, f.empresa_id, f.ciclo_id, f.avaliado_id, f.avaliador_id, f.tipo, f.status, f.potencial, f.updated_at, public.versao_avaliacao_feedback(f.id) as versao_avaliacao from public.feedbacks_360 f` |
| `v_colaboradores_pii_projetada` | `SELECT agencia, aposentado, bairro, banco_codigo, banco_nome, bitrix_id, bitrix_sync_status, bitrix_ultima_sync, cargo, cargo_confianca, cargo_id, categoria_trabalhador, categoria_trabalhador_id, cbo, celular, centro_custo, centro_custo_id, cep, certificado_reservista, cidade, cipa, cnh_categoria, c …` |
| `dp_mcp_config_safe` | `SELECT c.config_key, c.description, c.updated_at, public.dp_mcp_config_chave_sensivel(c.config_key) AS sensivel, (c.config_val IS NOT NULL AND btrim(c.config_val) <> '') AS valor_definido, length(c.config_val) AS tamanho_valor, CASE WHEN public.dp_mcp_config_chave_sensivel(c.config_key) THEN NULL::t …` |
| `auditoria_ci.cron_jobs` | `SELECT j.jobid, j.jobname, j.schedule, j.active, j.username, (SELECT coalesce(jsonb_agg(DISTINCT m[1] ORDER BY m[1]), '[]'::jsonb) FROM regexp_matches(j.command, '((?:public\|net\|cron)\.[a-z_0-9]+)\s*\(', 'g') AS m) AS funcoes FROM cron.job j` |
| `auditoria_ci.cron_job_run_details` | `SELECT d.jobid, d.runid, d.status, d.start_time, d.end_time, d.username, d.database FROM cron.job_run_details d` |
| `colaboradores_publicos` | `SELECT c.id, c.empresa_id, c.nome_completo, c.cargo, c.departamento, CASE WHEN c.status::text IN ('ferias', 'afastado') AND current_user = 'authenticated' AND c.user_id IS DISTINCT FROM auth.uid() AND NOT COALESCE(public.pode_gerir_rh(c.empresa_id), false) THEN ('ausente'::text)::public.status_colab …` |
| `evento_fila_saude` | `select d.nome as destino, d.ativo, count(*) filter (where e.status = 'pendente') as pendentes, count(*) filter (where e.status in ('erro', 'enviando') and e.ultimo_erro is not null) as com_erro, count(*) filter (where e.status = 'morto') as mortos, (select count(*) from public.evento_publicacao_falh …` |
| `evento_fila_motivos` | `select 'sem_destino'::text as motivo, null::text as destino, count(*)::bigint as quantidade, min(f.criado_em) as mais_antiga from public.evento_publicacao_falha f where f.motivo = 'sem_destino' and f.republicado_em is null group by 1 union all select 'entrega_morta', e.destino, count(*), min(e.proxi …` |
| `evento_rota_saude` | `select d.nome as destino, d.ativo, case when not d.ativo then 'desligado' when t.status is null then 'sem_teste' when t.status = 'entregue' then 'ok' when t.status in ('pendente', 'enviando') and t.ultimo_erro is null then 'aguardando' else 'falhando' end as situacao, t.pedido_em as ultimo_teste_em, …` |
| `evento_rota_entrada` | `select i.origem, max(i.recebido_em) as ultimo_teste_recebido_em, count(*)::bigint as testes_recebidos from public.evento_inbox i where i.tipo = 'kit.rota.teste' group by i.origem` |
| `vw_colaboradores_situacao_cadastro` | `SELECT c.id AS colaborador_id, c.empresa_id, c.nome_completo, c.status, c.cadastro_incompleto, array_remove(ARRAY[ CASE WHEN c.cpf IS NULL THEN 'cpf' END, CASE WHEN c.nome_mae IS NULL THEN 'nome_mae' END, CASE WHEN c.data_admissao IS NULL THEN 'data_admissao' END, CASE WHEN c.tipo_contrato IS NULL T …` |
| `cargos_publicos` | `SELECT g.id, g.empresa_id, g.nome, g.departamento_id, g.cbo, g.nivel_hierarquico, g.ativo FROM public.cargos g WHERE current_user IN ('postgres', 'service_role', 'supabase_admin') OR (current_user = 'authenticated' AND public.pertence_a_empresa(g.empresa_id))` |
| `ausencias_da_equipe` | `SELECT p.id AS colaborador_id, p.empresa_id, p.nome_completo, a.data_inicio, a.data_fim FROM (SELECT f.colaborador_id, f.data_inicio, f.data_fim FROM public.ferias f WHERE NOT COALESCE(f.cancelado, false) AND f.status IN ('aprovada', 'agendada', 'em_gozo', 'concluida') UNION SELECT s.colaborador_id, …` |
| `vw_chaves_sem_dono` | `select tabela, entidade, coluna, dono, sem_chave, total, case when total = 0 then 0::numeric else round(100.0 * sem_chave / total, 2) end as pct_sem_chave from public.chaves_sem_dono()` |

### G.3 Funções de cálculo/decisão no código

- **signCalculation(data: unknown)** — `src/calculators/auditHelper.ts`
  ```
  // Item outros-0434: delega ao hashSeguro, que falha com mensagem acionável // quando o navegador não expõe WebCrypto (antes era um TypeError cru). return sha256Hex(serializarCanonico(data));
  ```
- **auditCalculation(colaboradorId: string, competencia: string, resultado: FolhaResultado)** — `src/calculators/auditHelper.ts`
  ```
  // Gera assinatura digital única do resultado const signature = await signCalculation(resultado); await auditLogger.log({ tabela: 'folhas_pagamento', registro_id: colaboradorId, acao: 'EXECUTE_CALC', dados_novos: { competencia, signature, // Metadados essenciais para conferência rápida total_proventos: (resultado.proventos as { totalProventos?: number } | undefined)?.totalProventos ?? (resultado.proventos as number | undefined), total_descontos: (resultado.descontos as { totalDescontos?: number …
  ```
- **verifyCalculationIntegrity(data: unknown, originalSignature: string)** — `src/calculators/auditHelper.ts`
  ```
  const currentSignature = await signCalculation(data); return currentSignature === originalSignature;
  ```
- **calcularDecimo13(params: ParamsDecimo13)** — `src/calculators/beneficios.ts`
  ```
  bruto: number; inss: number; irrf: number; fgts: number; liquido: number; mensagem?: string;
  ```
- **calcularFerias(salarioBase: number, diasFerias = 30, diasAbono = 0, dependentes = 0, emDobra = false, competencia: Referencia)** — `src/calculators/beneficios.ts`
  ```
  const valorDiario = salarioBase / 30; const valorFerias = roundCents(valorDiario * diasFerias); const tercoConstitucional = roundCents(valorFerias / 3); const valorAbono = roundCents(valorDiario * diasAbono); const tercoAbono = roundCents(valorAbono / 3); const dobraFerias = emDobra ? valorFerias : 0; const dobraTerco = emDobra ? tercoConstitucional : 0; const bruto = somaCents([valorFerias, tercoConstitucional, dobraFerias, dobraTerco, valorAbono, tercoAbono]); // Férias têm tributação separada …
  ```
- **calcularHorasExtrasComDsr(salarioBase: number, horasExtras50 = 0, horasExtras100 = 0, jornadaMensal: number, diasUteis = 26, domingosEFeriados = 4)** — `src/calculators/beneficios.ts`
  ```
  const valorHora = jornadaMensal > 0 ? salarioBase / jornadaMensal : 0; // Etapa 116: provento arredonda half-up (era truncado, contra a pol?tica). const valor50 = roundCents(valorHora * 1.5 * horasExtras50); const valor100 = roundCents(valorHora * 2.0 * horasExtras100); const totalExtras = roundCents(valor50 + valor100); const dsr = calcularDSR(totalExtras, diasUteis, domingosEFeriados); return { valor50, valor100, total: totalExtras, dsr, totalComDsr: roundCents(totalExtras + dsr) };
  ```
- **calcularDSR(totalVariaveis: number, diasUteis: number, domingosEFeriados: number)** — `src/calculators/beneficios.ts`
  ```
  return calcularDSRBase(totalVariaveis, diasUteis, domingosEFeriados);
  ```
- **calcularAdicionalNoturno(salarioBase: number, horasNoturnas: number, jornadaMensal: number, percentual = 20)** — `src/calculators/beneficios.ts`
  ```
  const valorHora = jornadaMensal > 0 ? salarioBase / jornadaMensal : 0; return roundCents(valorHora * (60 / 52.5) * (percentual / 100) * horasNoturnas);
  ```
- **calcularDescontoVT(salarioBase: number, valorVTMensal: number)** — `src/calculators/beneficios.ts`
  ```
  const limiteDesconto = salarioBase * 0.06; return Math.round(Math.min(valorVTMensal, limiteDesconto) * 100) / 100;
  ```
- **calcularPericulosidade(salarioBase: number)** — `src/calculators/beneficios.ts`
  ```
  return Math.round(salarioBase * 0.3 * 100) / 100;
  ```
- **calcularInsalubridade(grau: GrauInsalubridade, competencia: Referencia)** — `src/calculators/beneficios.ts`
  ```
  const percentuais = { minimo: 0.1, medio: 0.2, maximo: 0.4 }; return Math.round(salarioMinimo(competencia) * percentuais[grau] * 100) / 100;
  ```
- **calcularValeAlimentacao(valorMensal: number, salarioBase: number, usaPAT = true)** — `src/calculators/beneficios.ts`
  ```
  valor: number; desconto: number
  ```
- **calcularPlanoSaude(custoTotal: number, coparticipacao = 0, mensalidadeFixa = 0)** — `src/calculators/beneficios.ts`
  ```
  return Math.round((mensalidadeFixa + coparticipacao) * 100) / 100;
  ```
- **calcularPensaoAlimenticia(baseCalculo: number, percentual: number)** — `src/calculators/beneficios.ts`
  ```
  // Item beneficios-0156: sem limite, um percentual digitado errado (1100 ou // negativo) descontava mais do que o salário inteiro. const pct = Number.isFinite(percentual) ? Math.min(Math.max(percentual, 0), 100) : 0; return Math.round(baseCalculo * (pct / 100) * 100) / 100;
  ```
- **calcularSalarioMaternidade(salarioBase: number, diasLicenca = 120)** — `src/calculators/beneficios.ts`
  ```
  return Math.round((salarioBase / 30) * diasLicenca * 100) / 100;
  ```
- **calcularAuxilioDoenca(mediaSalarial: number, competencia: Referencia)** — `src/calculators/beneficios.ts`
  ```
  const beneficio = mediaSalarial * 0.91; return Math.round(Math.max(salarioMinimo(competencia), beneficio) * 100) / 100;
  ```
- **calcularSobreaviso(salarioBase: number, horas: number, jornadaMensal: number)** — `src/calculators/beneficios.ts`
  ```
  if (jornadaMensal <= 0 || horas <= 0) return 0; const valorHora = salarioBase / jornadaMensal; return Math.round(valorHora * (1 / 3) * horas * 100) / 100;
  ```
- **calcularProntidao(salarioBase: number, horas: number, jornadaMensal: number)** — `src/calculators/beneficios.ts`
  ```
  if (jornadaMensal <= 0 || horas <= 0) return 0; const valorHora = salarioBase / jornadaMensal; return Math.round(valorHora * (2 / 3) * horas * 100) / 100;
  ```
- **calcularGratificacao(salarioBase: number, percentual: number)** — `src/calculators/beneficios.ts`
  ```
  return Math.round(salarioBase * (percentual / 100) * 100) / 100;
  ```
- **calcularComissao(valorVendas: number, percentualComissao: number)** — `src/calculators/beneficios.ts`
  ```
  return Math.round(valorVendas * (percentualComissao / 100) * 100) / 100;
  ```
- **calcularDiarias(valorDiaria: number, dias: number, percentualDesconto = 0)** — `src/calculators/beneficios.ts`
  ```
  const total = Math.round(valorDiaria * dias * 100) / 100; const desconto = Math.round(total * (percentualDesconto / 100) * 100) / 100; return { total, desconto, liquido: Math.round((total - desconto) * 100) / 100 };
  ```
- **calcularQuilometragem(km: number, valorPorKm = 1.2)** — `src/calculators/beneficios.ts`
  ```
  return Math.round(km * valorPorKm * 100) / 100;
  ```
- **calcularMedias(valores: number[])** — `src/calculators/beneficios.ts`
  ```
  if (valores.length === 0) return 0; const soma = valores.reduce((acc, val) => acc + val, 0); return Math.round((soma / valores.length) * 100) / 100;
  ```
- **calcularLiquido(bruto: number, descontos: number)** — `src/calculators/beneficios.ts`
  ```
  return Math.round((bruto - descontos) * 100) / 100;
  ```
- **calcularAdicionalTransferencia(salarioBase: number, percentual = 25)** — `src/calculators/beneficios.ts`
  ```
  return Math.round(salarioBase * (percentual / 100) * 100) / 100;
  ```
- **calcularFGTS(salarioBruto: number)** — `src/calculators/impostos.ts`
  ```
  if (!(salarioBruto > 0)) return 0; // captura também NaN/negativos // IN RFB 2110/2022: truncar (não arredondar) na 2ª casa decimal return Math.trunc(salarioBruto * ALIQUOTA_FGTS * 100) / 100;
  ```
- **calcularPassivoColaborador(params: { salario: number; dataAdmissao: string | null | undefined; ferias: FeriasDoColaborador[]; hoje: Date; })** — `src/calculators/passivoTrabalhista.ts`
  ```
  const { salario, ferias: listaFerias, hoje } = params; const admissao = parseDateLocalISO(params.dataAdmissao); if (!(salario > 0) || !admissao || admissao > hoje) return null; const fim = fimUltimasFerias(listaFerias, hoje); const inicioPeriodo = fim ? addDays(fim, 1) : admissao; const vencimento = addMonths(inicioPeriodo, 12); // 12 avos = 30 dias: cada período completo vale 30 dias e o período em curso, // 2,5 dias por mês trabalhado. const diasDevidos = calcularAvos(inicioPeriodo, hoje) * DI …
  ```
- **calcularRescisao(params: { salarioBase: number; dataAdmissao: string; dataDesligamento: string; tipoRescisao: TipoRescisao; saldoFGTS?: n)** — `src/calculators/rescisao.ts`
  ```
  const r = calcularRescisaoCore({ salario: params.salarioBase, dataAdmissao: params.dataAdmissao, dataDesligamento: params.dataDesligamento, tipo: params.tipoRescisao, avisoTrabalhado: params.avisoTrabalhado ?? false, feriasVencidas: params.feriasVencidas ?? false, saldoFGTS: params.saldoFGTS ?? 0, dependentes: params.dependentes ?? 0, diasAvisoNaoCumpridos: params.diasAvisoNaoCumpridos, dataFimContrato: params.dataFimContrato, terminoIniciativa: params.terminoIniciativa, dataPagamento: params.da …
  ```
- **calcularSeguroDesemprego(ultimosSalarios: number[], mesesVinculo = 0, data: Referencia)** — `src/calculators/rescisao.ts`
  ```
  if (!ultimosSalarios.length) return { valorParcela: salarioMinimo(data), parcelas: 3 }; const media = ultimosSalarios.reduce((a, b) => a + b, 0) / ultimosSalarios.length; const ref = mesesVinculo > 0 ? mesesVinculo : ultimosSalarios.length; return { valorParcela: parcelaSeguroDesemprego(media, data), parcelas: ref >= 24 ? 5 : ref >= 12 ? 4 : 3 };
  ```
- **calcularEncargos(salarioBase: number, percentualRAT = 0.03, percentualTerceiros = 0.058, competencia: Referencia)** — `src/calculators/rescisao.ts`
  ```
  const inssEmpregado = calcularINSS(salarioBase, competencia); const irrfEmpregado = calcularIRRF(salarioBase, 0, 0, false, competencia); const fgts = calcularFGTS(salarioBase); const inssPatronal = Math.trunc(salarioBase * 0.2 * 100) / 100; const rat = Math.trunc(salarioBase * percentualRAT * 100) / 100; const terceiros = Math.trunc(salarioBase * percentualTerceiros * 100) / 100; const totalEncargosPatronais = Math.trunc((inssPatronal + rat + terceiros + fgts) * 100) / 100; const custoMensalTota …
  ```
- **calcularProRata(salarioBase: number, diasTrabalhados: number)** — `src/calculators/rescisao.ts`
  ```
  return round2((salarioBase / 30) * diasTrabalhados);
  ```
- **calcularPLR(valor: number, competencia: Referencia)** — `src/calculators/rescisao.ts`
  ```
  const irrf = impostoPlr(valor, competencia); return { bruto: round2(valor), irrf, liquido: round2(valor - irrf) };
  ```
- **calcularHorasExtras(salarioBase: number, jornadaMensal: number, horasExtras: number, percentual = 0.5)** — `src/calculators/trabalhista-base.ts`
  ```
  if (horasExtras <= 0 || jornadaMensal <= 0) return 0; const valorHora = salarioBase / jornadaMensal; const valorComAdicional = valorHora * (1 + percentual); return roundCents(valorComAdicional * horasExtras);
  ```
- **calcularDSR(totalVariavel: number, diasUteis = 26, domingosFeriados = 4)** — `src/calculators/trabalhista-base.ts`
  ```
  if (totalVariavel <= 0 || diasUteis <= 0) return 0; return roundCents((totalVariavel / diasUteis) * domingosFeriados);
  ```
- **calcular13Salario(salarioBase: number, mesesTrabalhados = 12, parcela: 1 | 2 = 2)** — `src/calculators/trabalhista-base.ts`
  ```
  const valorIntegral = (salarioBase / 12) * mesesTrabalhados; if (parcela === 1) { // 1ª Parcela é sempre 50% do valor de direito, sem descontos de INSS/IRRF return roundCents(valorIntegral / 2); } // 2ª Parcela é o valor integral (sobre o qual incidirão descontos no cálculo principal) return roundCents(valorIntegral);
  ```
- **validarJanela({ de, ate }: JanelaAuditoria)** — `src/components/admin/janelaAuditoria.ts`
  ```
  const inicio = parseDateLocalISO(de); const fim = parseDateLocalISO(ate); if (!inicio) return 'Informe a data inicial.'; if (!fim) return 'Informe a data final.'; if (inicio.getTime() > fim.getTime()) return 'A data inicial não pode ser depois da final.'; return null;
  ```
- **dataValida(valor?: string | null)** — `src/components/admissoes/AdmissoesDashboard.tsx`
  ```
  if (!valor) return null; const data = new Date(valor); return Number.isNaN(data.getTime()) ? null : data;
  ```
- **kpisBas(e)** — `src/components/admissoes/AdmissoesDashboard.tsx`
  ```
  label: string; valor: number; icon: LucideIcon; tone: Tone; descricao: string; amostra: AdmissaoLike[]; comTendencia: boolean;
  ```
- **totalDoChip(quick: QuickFilter)** — `src/components/admissoes/AuditoriaAdmissoesContent.tsx`
  ```
  const { status, etapa } = QUICK_FILTER_VALORES[quick]; if (status) return totalPorStatus[status]; if (etapa) return contagemPorEtapa[etapa] ?? 0; return resumo.total;
  ```
- **responsaveisDaFila(candidatos: AdmissaoDetalhe[])** — `src/components/admissoes/admissoesDashboardModais.tsx`
  ```
  const nomes = [...new Set(candidatos.map((c) => c.responsavel).filter((nome) => nome && nome !== 'Não atribuído'))]; return nomes.length > 0 ? nomes.join(', ') : 'Não atribuído — nenhuma admissão desta fila tem responsável preenchido.';
  ```
- **dataValida(valor?: string | null)** — `src/components/admissoes/admissoesDerivacoes.ts`
  ```
  if (!valor) return null; const data = dataLocal(valor); return Number.isNaN(data.getTime()) ? null : data;
  ```
- **progressoValor(a: AdmissaoLike)** — `src/components/admissoes/admissoesDerivacoes.ts`
  ```
  return progressoDaAdmissao(a).valor;
  ```
- **aplicarQuickFilter(filtros: FiltrosAuditoria, quick: QuickFilter)** — `src/components/admissoes/auditoriaDerivacoes.ts`
  ```
  return { ...filtros, ...QUICK_FILTER_VALORES[quick] };
  ```
- **responsaveisDisponiveis(eventos: EventoAuditoria[] | null | undefined)** — `src/components/admissoes/auditoriaDerivacoes.ts`
  ```
  const nomes = new Set<string>(); (eventos ?? []).forEach((evento) => { if (evento.responsavel) nomes.add(evento.responsavel); }); return [...nomes].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  ```
- **validateFile(file: File)** — `src/components/afastamentos/AfastamentoDocumentManager.tsx`
  ```
  // 1. Validação de Tamanho if (file.size > MAX_FILE_SIZE) { toast.error('O arquivo é muito grande. O limite é de 10MB.'); return false; } // 2. Validação de Tipo MIME if (!ALLOWED_TYPES.includes(file.type)) { toast.error('Tipo de arquivo não suportado. Use PDF, JPG ou PNG.'); return false; } // 3. Verificação de integridade básica if (file.size === 0) { toast.error('O arquivo está vazio ou corrompido.'); return false; } // 4. Verificação Avançada de Metadados (Excellence 10/10) try { const isVal …
  ```
- **podeProrrogar(af: AfastamentoItem)** — `src/components/afastamentos/AfastamentoTable.tsx`
  ```
  
  ```
- **iniciaisDe(email: string)** — `src/components/avaliacao/AuditoriaEvento.tsx`
  ```
  const local = email.split('@')[0] ?? email; const partes = local.split(/[._-]+/).filter(Boolean); const duas = partes.slice(0, 2).map((p) => p[0]?.toUpperCase() ?? ''); return duas.join('') || local.slice(0, 2).toUpperCase();
  ```
- **invalidar()** — `src/components/avaliacao/CompetenciasTab.tsx`
  ```
  qc.invalidateQueries({ queryKey: ['competencias'] });
  ```
- **FeedbackAcoesRodape({ item, previa, estadoAprovacao, servicoDemo, contexto = 'avaliacoes', }: { item: FeedbackDerivado; previa?: PreviewAcoe)** — `src/components/avaliacao/FeedbackAcoesRodape.tsx`
  ```
  const qc = useQueryClient(); const { user, isAdmin, hasRole } = useAuth(); const f = (item?.feedback ?? {}) as Record<string, unknown>; const feedbackId = String(f?.id ?? '').trim(); const empresaId = String(f?.empresa_id ?? '').trim(); const cicloId = String(f?.ciclo_id ?? '').trim(); const statusAtual = normalizarStatus(f?.status); /** Status canônico do registro — badge de fallback quando não há aprovação. */ const statusRegistro = statusCanonico(f?.status); /* ─── Prévia local (DEV) × operaç …
  ```
- **FeedbackCard({ item, onVer, onEditar, onFiltrarAvaliador, onFiltrarAvaliado }: FeedbackCardProps)** — `src/components/avaliacao/FeedbackCard.tsx`
  ```
  return ( <CartaoFeedbackCanonico item={item} contexto="lista" acoes={onVer ? ['ver', 'editar'] : ['editar']} onVer={() => onVer?.(item)} onEditar={() => onEditar?.(item)} onFiltrarAvaliador={onFiltrarAvaliador} onFiltrarAvaliado={onFiltrarAvaliado} /> );
  ```
- **FeedbackDetalheDialog({ item: entrada, aberto, onOpenChange, onFiltrarAvaliado, previa, estadoAprovacao, servicoDemo, contexto = 'avaliacoes',)** — `src/components/avaliacao/FeedbackDetalheDialog.tsx`
  ```
  if (!entrada) return null; /** * ACEITA OS DOIS FORMATOS: o modelo canônico (caminho normal da aba) ou um * registro apenas derivado (chamadores antigos/testes). O diálogo normaliza * sozinho para nunca depender de campos que o chamador "deveria" ter montado. */ const item: FeedbackCanonico = Array.isArray((entrada as FeedbackCanonico).acoes) ? (entrada as FeedbackCanonico) : normalizarFeedback(entrada as FeedbackDerivado); const local = [item.cargo, item.departamento].filter(Boolean).join(' · ' …
  ```
- **FeedbacksFiltros({ indice = 1, busca, onBusca, tipo, onTipo, avaliador, onAvaliador, avaliadores, somentePendentes, onSomentePendentes, o)** — `src/components/avaliacao/FeedbacksFiltros.tsx`
  ```
  /** * Existe filtro fora do padrão? Derivado SOMENTE dos props — a ORDENAÇÃO e o * chip de segmentação não entram (ordenar não recorta a lista e a segmentação * tem a própria linha de chips). */ const temFiltroAtivo = busca.trim() !== '' || tipo !== '' || avaliador !== '' || somentePendentes; return ( <motion.div {...entradaCard(indice)} className="space-y-2"> {/* ── Linha 1: busca + filtros + ordenação ─────────────────────────── */} <div className="flex flex-wrap items-center gap-2"> <SearchIn …
  ```
- **FeedbacksFocoBanner({ pendentes, prazo, indice = 0, onVerPendentes }: FeedbacksFocoBannerProps)** — `src/components/avaliacao/FeedbacksFocoBanner.tsx`
  ```
  if (pendentes <= 0) return null; return ( <motion.div {...entradaCard(indice)} className="flex flex-col gap-3 rounded-xl border border-destructive-vivid/30 bg-destructive-vivid/10 px-4 py-3 lg:flex-row lg:items-center lg:gap-4" > <div className="flex min-w-0 flex-1 items-center gap-3"> <span className="flex w-9 shrink-0 items-center justify-center rounded-full bg-destructive-vivid/15 text-destructive-vivid"> <AlertTriangle className="h-4.5 w-4.5" /> </span> <div className="min-w-0"> <p className …
  ```
- **FeedbacksResumo({ distribuicao, media, delta, tipos, total, indiceBase = 2, reduzirMovimento = false, onNovoFeedback, }: FeedbacksResumo)** — `src/components/avaliacao/FeedbacksResumo.tsx`
  ```
  const tomDelta = delta === null ? 'neutra' : delta > 0 ? 'alta' : delta < 0 ? 'baixa' : 'neutra'; const APARENCIA_DELTA = { alta: { Icone: TrendingUp, tinta: 'text-success' }, baixa: { Icone: TrendingDown, tinta: 'text-destructive-vivid' }, neutra: { Icone: Minus, tinta: 'text-muted-foreground' }, } as const; const { Icone: IconeDelta, tinta: tintaDelta } = APARENCIA_DELTA[tomDelta]; return ( <div className="space-y-4"> {/* ── 1. Dica + CTA real (abre a coluna) ─────────── */} <MotionCard {...en …
  ```
- **FeedbacksTimeline({ grupos, apresentacao, reduzirMovimento = false, onVer, onEditar, onFiltrarAvaliador, onFiltrarAvaliado, onLimpar, }: F)** — `src/components/avaliacao/FeedbacksTimeline.tsx`
  ```
  const alvo = useRef<HTMLDivElement>(null); /** Gatilho ÚNICO da sequência: dispara quando a lista aparece e só uma vez. */ const emVista = useInView(alvo, { once: true, amount: FRACAO_PARA_INICIAR }); // O índice da cascata é RELATIVO à lista (0 = primeiro card exibido, o que // recebe a expansão) e continua de um mês para o seguinte sem reiniciar. let contador = 0; const comIndice = grupos.map((grupo) => ({ ...grupo, itens: grupo.itens.map((item) => ({ item, indice: contador++ })), })); /** * I …
  ```
- **podeValidarPotencial(papeis: PapeisAvaliacao)** — `src/components/avaliacao/acoesFeedback.ts`
  ```
  return capacidadesAvaliacao(papeis).podeValidarPotencial;
  ```
- **podeGerirAvaliacoes(papeis: PapeisAvaliacao)** — `src/components/avaliacao/acoesFeedback.ts`
  ```
  return capacidadesAvaliacao(papeis).podeGerirAvaliacoes;
  ```
- **podeConcluirFeedback({ papeis, avaliadorId, vinculos = [], usuarioId, responsavel = false, autorizadoServidor = false, }: { papeis: PapeisAva)** — `src/components/avaliacao/acoesFeedback.ts`
  ```
  const c = capacidadesAvaliacao(papeis); if (c.admin || c.rh) return true; if (ehAvaliadorDesignado({ avaliadorId, vinculos, usuarioId })) return true; if (autorizadoServidor === true) return true; // Ser supervisor só autoriza quando a conta também tem o papel `gestor`; // um `user` que aparece como supervisor não recebe conclusão por engano. return c.gestor && responsavel === true;
  ```
- **perfisOperadorEfetivos(papeis: PapeisAvaliacao, _responsavel?: boolean)** — `src/components/avaliacao/acoesFeedback.ts`
  ```
  const c = capacidadesAvaliacao(papeis); const perfis: PerfilOperador[] = []; if (c.admin || c.rh) perfis.push('admin_rh'); if (c.gestor) perfis.push('gestor'); if (perfis.length === 0) perfis.push(normalizarPapeis(papeis).includes('user') ? 'avaliador' : 'desconhecido'); return perfis;
  ```
- **podeEnviarParaGestor(papeis: PapeisAvaliacao)** — `src/components/avaliacao/aprovacaoGestor.ts`
  ```
  return capacidadesAvaliacao(papeis).podeGerirAvaliacoes;
  ```
- **podeDecidirAprovacao(papeis: PapeisAvaliacao)** — `src/components/avaliacao/aprovacaoGestor.ts`
  ```
  return capacidadesAvaliacao(papeis).podeDecidirAprovacao;
  ```
- **validarJustificativaDevolucao(texto: unknown)** — `src/components/avaliacao/aprovacaoGestor.ts`
  ```
  const t = String(texto ?? '').trim(); if (!t) return { pode: false, motivo: 'vazia', descricao: 'Informe a justificativa da devolução.' }; if (t.length < MIN_CARACTERES_JUSTIFICATIVA_DEVOLUCAO) { return { pode: false, motivo: 'curta', descricao: `A justificativa precisa de pelo menos ${MIN_CARACTERES_JUSTIFICATIVA_DEVOLUCAO} caracteres.`, }; } return { pode: true, motivo: 'ok', descricao: '' };
  ```
- **feedbackDoGestor(grupo: unknown[])** — `src/components/avaliacao/aprovacaoGestor.ts`
  ```
  const gestores = (grupo ?? []) .map((bruto) => (bruto ?? {}) as Record<string, unknown>) .filter( (f) => tipoFeedback(f.tipo) === 'gestor' && texto(f.id) !== '' && texto(f.status).toLowerCase() !== 'cancelado' ); if (gestores.length === 0) return null; return gestores.sort( (a, b) => (instante(b.updated_at) || instante(b.created_at)) - (instante(a.updated_at) || instante(a.created_at)) )[0];
  ```
- **versaoValidacaoDemo(grupo: unknown[])** — `src/components/avaliacao/aprovacaoGestor.ts`
  ```
  const gestor = feedbackDoGestor(grupo); return gestor ? versaoConsolidadaDemo([gestor]) : null;
  ```
- **validacoesLocais(estado: EstadoLocalDemo)** — `src/components/avaliacao/aprovacaoLocal.ts`
  ```
  return Object.values(estado.validacoes).map((v) => ({ colaborador_id: v.colaboradorId, ciclo_id: v.cicloId, versao_avaliacao: v.versaoAvaliacao, validado_em: v.validadoEm, validado_por: v.validadoPor, observacao: v.observacao, }));
  ```
- **aplicarFiltros(eventos: EventoAuditoria[], filtros: FiltrosAuditoria, opcoes: { ignorarModulo?: boolean; agora?: Date } = {})** — `src/components/avaliacao/auditoriaComum.ts`
  ```
  const agora = opcoes.agora ?? new Date(); const busca = filtros.busca.trim().toLowerCase(); const registro = filtros.registro.trim().toLowerCase(); const campo = filtros.campo.trim().toLowerCase(); return eventos.filter((evento) => { if (!opcoes.ignorarModulo && filtros.modulo !== '' && evento.tabela !== filtros.modulo) return false; if (filtros.acao !== '' && String(evento.acao).toUpperCase() !== filtros.acao) return false; if (filtros.responsavel !== '') { if (filtros.responsavel === 'sistema' …
  ```
- **calcularCamposAlterados(anteriores: Record<string, unknown> | null, novos: Record<string, unknown> | null, ignorados: readonly string[] = CAMPOS)** — `src/components/avaliacao/auditoriaFeedback.ts`
  ```
  if (!anteriores || !novos) return []; const chaves = Array.from(new Set([...Object.keys(anteriores), ...Object.keys(novos)])); return chaves .filter((k) => !ignorados.includes(k)) .filter((k) => JSON.stringify(anteriores[k] ?? null) !== JSON.stringify(novos[k] ?? null)) .sort();
  ```
- **validarRegistroAuditoria(registro: Partial<RegistroAuditoria>)** — `src/components/avaliacao/auditoriaFeedback.ts`
  ```
  const impedimentos: ImpedimentoAuditoria[] = []; if (!String(registro.registroId ?? '').trim()) impedimentos.push('registro_ausente'); if (!String(registro.tabela ?? '').trim()) impedimentos.push('tabela_ausente'); const campos = registro.camposAlterados ?? []; if (campos.length === 0) impedimentos.push('sem_campos_alterados'); // Todo campo declarado como alterado precisa existir no antes OU no depois. const divergentes = campos.filter( (c) => !(registro.dadosAnteriores && c in registro.dadosAn …
  ```
- **assinaturaFeedback(entrada: EntradaFeedbackForm)** — `src/components/avaliacao/criacaoFeedback.ts`
  ```
  const tipo = textoOuNulo(entrada?.tipo) ?? ''; return JSON.stringify([ textoOuNulo(entrada?.avaliado_id) ?? '', textoOuNulo(entrada?.avaliador_id) ?? '', textoOuNulo(entrada?.ciclo_id) ?? '', tipo.toLowerCase(), notaNaEscala(entrada?.nota_geral) ?? '', notaNaEscala(entrada?.potencial) ?? '', textoOuNulo(entrada?.pontos_fortes) ?? '', textoOuNulo(entrada?.pontos_melhoria) ?? '', textoOuNulo(entrada?.comentarios) ?? '', ]);
  ```
- **gerarIdOperacao()** — `src/components/avaliacao/criacaoFeedback.ts`
  ```
  const cripto = (globalThis as { crypto?: Crypto }).crypto; if (cripto && typeof cripto.randomUUID === 'function') return cripto.randomUUID(); return `op-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  ```
- **validarEntradaFeedback(entrada: EntradaFeedbackForm)** — `src/components/avaliacao/criacaoFeedback.ts`
  ```
  const faltando: string[] = []; if (!textoOuNulo(entrada?.avaliado_id)) faltando.push('colaborador avaliado'); if (!textoOuNulo(entrada?.ciclo_id)) faltando.push('ciclo de avaliação'); const tipo = (textoOuNulo(entrada?.tipo) ?? '').toLowerCase(); if (!(TIPOS_FEEDBACK as readonly string[]).includes(tipo)) faltando.push('tipo do feedback'); if (notaNaEscala(entrada?.nota_geral) === null) faltando.push('nota de desempenho (escala de 0,5 a 5)'); return faltando.length === 0 ? { valida: true, faltand …
  ```
- **feedbackCancelado(status: unknown)** — `src/components/avaliacao/edicaoFeedback.ts`
  ```
  return ['cancelado', 'cancelada', 'cancel'].includes(chaveStatus(status));
  ```
- **normalizarFeedback(item: FeedbackDerivado, opcoes: OpcoesCanonicas = {})** — `src/components/avaliacao/feedbackCanonico.ts`
  ```
  const f = (item.feedback ?? {}) as Record<string, unknown>; const pendencia = opcoes.pendencia ?? null; const aprovacao = situacaoDaPendencia(pendencia); const gestorDaPendencia = nomeDeGestor(pendencia?.gestorResponsavel); const gestorDoVinculo = nomeDeGestor(opcoes.gestorResponsavel); const nota = Number(f?.nota_geral ?? 0); const potencialBruto = Number(f?.potencial ?? 0); const conteudo = { pontosFortes: campo(f?.pontos_fortes as string | null | undefined), pontosMelhoria: campo(f?.pontos_me …
  ```
- **tipoFeedback(tipo: unknown)** — `src/components/avaliacao/feedbacksComum.ts`
  ```
  const t = String(tipo ?? '') .trim() .toLowerCase(); if (t.includes('auto')) return 'auto'; if (t.includes('subordin')) return 'subordinado'; if (t.includes('par')) return 'par'; return 'gestor';
  ```
- **derivarFeedbacks(feedbacks: any[], contexto: ContextoFeedbacks & { ciclos?: any[] } = {})** — `src/components/avaliacao/feedbacksComum.ts`
  ```
  const { colaboradores = [], pdis = [], ciclos = [] } = contexto; return feedbacks.map((f) => { const nota = Number(f?.nota_geral ?? 0); const mesMs = inicioDoMes(f?.created_at); const avaliado = nomeDe(f?.avaliado, colaboradores, f?.avaliado_id); const avaliador = nomeDe(f?.avaliador, colaboradores, f?.avaliador_id); const local = localDe(colaboradores, f?.avaliado_id); const tipo = tipoFeedback(f?.tipo); return { feedback: f, tipo, segmento: segmentoDoTipo(f?.tipo), tipoRotulo: ROTULO_TIPO_FEED …
  ```
- **responsaveisDisponiveis(itens: MetaDerivada[])** — `src/components/avaliacao/metasComum.ts`
  ```
  const vistos = new Set<string>(); itens.forEach((i) => { if (i.responsavel && i.responsavel !== '—') vistos.add(i.responsavel); }); return [...vistos].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  ```
- **validacaoAplicavel(validacao: ValidacaoPotencial | null | undefined, atual: { versaoAvaliacao: string; empresaId: string | null; cicloId: s)** — `src/components/avaliacao/motorAvaliacao360.ts`
  ```
  if (!validacao) return false; if (!validacao.validadoPor || !validacao.validadoEm) return false; if (!validacao.versaoAvaliacao || !atual.versaoAvaliacao) return false; if (validacao.versaoAvaliacao !== atual.versaoAvaliacao) return false; if (validacao.empresaId !== atual.empresaId) return false; if (validacao.cicloId !== atual.cicloId) return false; return validacao.colaboradorId === atual.colaboradorId;
  ```
- **normalizarValidacaoPotencial(valor: unknown)** — `src/components/avaliacao/nineBox360.ts`
  ```
  const v = (valor ?? {}) as Record<string, unknown>; const texto = (x: unknown) => String(x ?? '').trim(); const versaoAvaliacao = texto(v.versaoAvaliacao ?? v.versao_avaliacao); const validadoPor = texto(v.validadoPor ?? v.validado_por); const validadoEm = texto(v.validadoEm ?? v.validado_em); const empresaId = texto(v.empresaId ?? v.empresa_id); const colaboradorId = texto(v.colaboradorId ?? v.colaborador_id); const feedbackId = texto(v.feedbackId ?? v.feedback_id); if (!versaoAvaliacao || !val …
  ```
- **rankingPontos(pontos: PontoNineBox[])** — `src/components/avaliacao/nineBoxComum.ts`
  ```
  return pontos .filter((p) => p.quadrante !== null && p.pontuacao !== null) .sort( (a, b) => (b.pontuacao as number) - (a.pontuacao as number) || (b.nota as number) - (a.nota as number) || a.nome.localeCompare(b.nome, 'pt-BR') );
  ```
- **avaliacaoElegivel(avaliacao: Pick<AvaliacaoNormalizada, 'colaboradorId' | 'nota' | 'potencial' | 'status'>, statusQueNaoConsolidam: readon)** — `src/components/avaliacao/nineBoxConsolidacao.ts`
  ```
  return ( avaliacao.colaboradorId !== null && notaNaEscala(avaliacao.nota) !== null && notaNaEscala(avaliacao.potencial) !== null && !statusQueNaoConsolidam.includes(avaliacao.status) );
  ```
- **classifyScore(score: number)** — `src/components/avaliacao/nineBoxConsolidacao.ts`
  ```
  if (score <= LIMIARES_CLASSIFICACAO.baixo) return 1; if (score <= LIMIARES_CLASSIFICACAO.medio) return 2; return 3;
  ```
- **validarInvariantes(consolidacoes: ConsolidacaoColaborador[])** — `src/components/avaliacao/nineBoxConsolidacao.ts`
  ```
  const vistos = new Set<string>(); const chavesDuplicadas: string[] = []; consolidacoes.forEach((c) => { const chave = `${c.empresaId ?? ''}|${c.cicloId ?? ''}|${c.colaboradorId}`; if (vistos.has(chave)) chavesDuplicadas.push(chave); vistos.add(chave); }); const classificados = consolidacoes.filter((c) => c.classificacao !== null); const naoClassificados = consolidacoes.filter((c) => c.status === 'incompleto').length; const semBase = consolidacoes.filter((c) => c.status === 'sem_base').length; // …
  ```
- **aplicarMockNineBox({ feedbacks, colaboradores, pdis, }: { feedbacks: unknown[]; colaboradores: ColaboradorNineBox[]; pdis: unknown[]; })** — `src/components/avaliacao/nineBoxMock.ts`
  ```
  feedbacks: unknown[]; colaboradores: ColaboradorNineBox[]; pdis: unknown[]
  ```
- **pdisEmAtencao(itens: PdiDerivado[])** — `src/components/avaliacao/pdiComum.ts`
  ```
  return itens.filter((i) => i.vencido || i.categoria === 'pendente');
  ```
- **validarPotencialAvaliacao(params: { feedbackId: string; idOperacao: string; observacao?: string | null })** — `src/components/avaliacao/servicoDemo.ts`
  ```
  const alvo = contexto.feedbackDe?.(params.feedbackId) ?? null; const colaboradorId = texto(alvo?.avaliado_id); const cicloId = texto(alvo?.ciclo_id); const alvoId = texto(params.feedbackId); const decisaoLocal = lerEstadoLocal().decisoes[chaveLocal(colaboradorId, cicloId)] ?? null; /** * A validação é ancorada na versão da AVALIAÇÃO DO GESTOR — a MESMA da * decisão de versão? NÃO: a decisão usa a versão do CONJUNTO e a validação * usa a versão canônica do feedback do gestor (`versao_avaliacao_fe …
  ```
- **validarTransicao({ statusAtual, acao, perfil, }: { statusAtual: unknown; acao: AcaoStatus; perfil: PerfilOperador; })** — `src/components/avaliacao/statusFeedback.ts`
  ```
  const base = { exigeBackend: true } as const; const status = normalizarStatus(statusAtual); if (status === 'desconhecido') { return { ...base, permitido: false, para: null, motivo: 'status_desconhecido', descricao: 'Status atual não reconhecido — regularize o registro antes de mudar o estado.', }; } const candidatas = TRANSICOES.filter((t) => t.de === status && t.acao === acao); if (candidatas.length === 0) { return { ...base, permitido: false, para: null, motivo: 'transicao_inexistente', descri …
  ```
- **validarConclusao(feedback: FeedbackParaValidar)** — `src/components/avaliacao/statusFeedback.ts`
  ```
  const impedimentos: ImpedimentoConclusao[] = []; const avisos: AvisoConclusao[] = []; const temAvaliado = String(feedback.avaliado_id ?? '').trim() !== ''; const temAvaliador = String(feedback.avaliador_id ?? '').trim() !== ''; const temCiclo = String(feedback.ciclo_id ?? '').trim() !== ''; if (!temAvaliado) impedimentos.push('avaliado_ausente'); if (!temAvaliador) impedimentos.push('avaliador_ausente'); if (!temCiclo) impedimentos.push('ciclo_ausente'); const desempenhoBruto = feedback.performa …
  ```
- **validarCancelamento({ motivo }: { motivo?: unknown })** — `src/components/avaliacao/statusFeedback.ts`
  ```
  const impedimentos: ImpedimentoCancelamento[] = []; const texto = String(motivo ?? '').trim(); if (texto === '') impedimentos.push('motivo_ausente'); else if (texto.length < MIN_CARACTERES_MOTIVO) impedimentos.push('motivo_curto'); return { podeCancelar: impedimentos.length === 0, impedimentos };
  ```
- **validarReabertura({ justificativa }: { justificativa?: unknown })** — `src/components/avaliacao/statusFeedback.ts`
  ```
  const impedimentos: ImpedimentoReabertura[] = []; const texto = String(justificativa ?? '').trim(); if (texto === '') impedimentos.push('justificativa_ausente'); else if (texto.length < MIN_CARACTERES_JUSTIFICATIVA) impedimentos.push('justificativa_curta'); return { podeReabrir: impedimentos.length === 0, impedimentos };
  ```
- **aplicar(mudanca: Partial<FiltrosExtrato>)** — `src/components/banco-horas/ExtratoBancoHoras.tsx`
  ```
  onFiltrosChange({ ...filtros, ...mudanca }); setPagina(1);
  ```
- **totalHorasAPagar(apuracoes: readonly ApuracaoBancoHoras[])** — `src/components/banco-horas/bancoHorasComum.ts`
  ```
  return Number(apuracoes.reduce((total, a) => total + a.horasAPagar, 0).toFixed(4));
  ```
- **saldosPorColaborador(registros: readonly RegistroBancoHoras[])** — `src/components/banco-horas/bancoHorasComum.ts`
  ```
  interface Acumulado { ultimo: RegistroBancoHoras; registros: number; liquido: number; } const mapa = new Map<string, Acumulado>(); for (const registro of registros) { const chave = chaveDoColaborador(registro); const liquido = horasComSinal(registro); const atual = mapa.get(chave); if (!atual) { mapa.set(chave, { ultimo: registro, registros: 1, liquido }); continue; } atual.registros += 1; atual.liquido += liquido; if (compararRecencia(registro, atual.ultimo) > 0) atual.ultimo = registro; } retu …
  ```
- **evolucaoSaldo(registros: readonly RegistroBancoHoras[])** — `src/components/banco-horas/bancoHorasComum.ts`
  ```
  const porDia = new Map<string, number>(); for (const registro of registros) { const data = (registro.data ?? '').slice(0, 10); if (!data) continue; porDia.set(data, (porDia.get(data) ?? 0) + horasComSinal(registro)); } let acumulado = 0; return Array.from(porDia.entries()) .sort((a, b) => (a[0] > b[0] ? 1 : a[0] < b[0] ? -1 : 0)) .map(([data, variacao]) => { acumulado += variacao; return { data, eixo: rotuloEixoData(data), saldo: acumulado, variacao }; });
  ```
- **formatCurrency(v: number | null)** — `src/components/beneficios/AdesoesBeneficioDialog.tsx`
  ```
  return v === null || v === undefined ? '—' : new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);
  ```
- **formatCurrency(v: number)** — `src/components/beneficios/BeneficiosDashboard.tsx`
  ```
  v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  ```
- **invalidarServicos()** — `src/components/clinicas/ClinicaServicosHorariosDialog.tsx`
  ```
  qc.invalidateQueries({ queryKey: ['clinica-servicos', clinicaId] });
  ```
- **invalidarHorarios()** — `src/components/clinicas/ClinicaServicosHorariosDialog.tsx`
  ```
  qc.invalidateQueries({ queryKey: ['clinica-horarios', clinicaId] });
  ```
- **formatCurrency(v: number | null)** — `src/components/colaborador-detalhes/BeneficiosTab.tsx`
  ```
  (v ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  ```
- **valorAtual(campoId: string)** — `src/components/colaborador-detalhes/CamposCustomizadosTab.tsx`
  ```
  edicoes[campoId] ?? valorSalvo[campoId] ?? '';
  ```
- **formatCurrency(v: number)** — `src/components/colaborador-detalhes/HistoricoSalarialTab.tsx`
  ```
  Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  ```
- **avaliarValidade(id: string, titulo: string, validade: string)** — `src/components/colaborador-detalhes/documentos/PrazosAlertasCard.tsx`
  ```
  const dataValidade = dataLocalDoEvento(validade); const dias = Math.round((dataValidade.getTime() - hoje.getTime()) / (1000 * 60 * 60 * 24)); const validadeBR = dataValidade.toLocaleDateString('pt-BR'); if (dias < 0) { alertas.push({ id, titulo, sub: `Venceu em ${validadeBR}`, tone: 'destructive', badgeLabel: 'Vencido' }); } else if (dias <= DIAS_ALERTA_VALIDADE) { alertas.push({ id, titulo, sub: `Vence em ${dias} dia${dias === 1 ? '' : 's'} (${validadeBR})`, tone: 'warning', badgeLabel: 'Em bre …
  ```
- **ComissaoPorColaboradorCard({ empresaId }: { empresaId?: string })** — `src/components/comissoes/ComissaoPorColaboradorCard.tsx`
  ```
  const [busca, setBusca] = useState(''); const { data = [], isLoading, error, refetch } = useComissaoPorColaborador(empresaId); const termo = busca.trim().toLowerCase(); const linhas = data.filter((l) => !termo || `${l.nome} ${l.cargo}`.toLowerCase().includes(termo)); return ( <Card className="rounded-2xl"> <CardHeader> <CardTitle className="font-display">Quanto cada pessoa ganha hoje</CardTitle> <CardDescription>A regra da pessoa vale acima da do cargo, que vale acima do padrão.</CardDescription …
  ```
- **ComissaoRegrasCard({ empresaId, podeAjustar }: { empresaId?: string; podeAjustar: boolean })** — `src/components/comissoes/ComissaoRegrasCard.tsx`
  ```
  const qc = useQueryClient(); const [escopo, setEscopo] = useState<'cargo' | 'colaborador'>('cargo'); const [alvo, setAlvo] = useState(''); const [percentual, setPercentual] = useState(''); const [inicio, setInicio] = useState(todayLocalISO()); const [motivo, setMotivo] = useState(''); const cargos = useQuery({ queryKey: ['comissao-cargos', empresaId], queryFn: async () => { const { data, error } = await supabase // Quem é autorizado a ajustar pode não ser do RH: a lista vem sem o salário do carg …
  ```
- **chaveComissao(parte: 'por-colaborador' | 'regras', empresaId?: string)** — `src/components/comissoes/tipos.ts`
  ```
  
  ```
- **valorLegivel(campo: string, valor: string | null | undefined, nomes: NomesPorId)** — `src/components/conferencia-cadastro/camposCadastro.ts`
  ```
  if (!valor) return 'Sem informação'; if (/^\d{4}-\d{2}-\d{2}$/.test(valor)) return parseDateLocalISO(valor)?.toLocaleDateString('pt-BR') ?? valor; if (campo === 'salario_base' && Number.isFinite(Number(valor))) { return Number(valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); } if (ehCodigo(campo)) return nomes[`${campo}:${valor}`] ?? nomes[valor] ?? `Código ${valor}, sem nome nas listas`; return OPCOES[campo]?.[valor] ?? valor;
  ```
- **valorEscolhido(d: Diferenca, e: Escolha)** — `src/components/conferencia-cadastro/camposCadastro.ts`
  ```
  
  ```
- **calcular()** — `src/components/contabilidade/ProvisoesTab.tsx`
  ```
  if (!empresaId) return; setCalculando(true); try { await provisoesService.calcularProvisoesMensais(empresaId, competencia); await queryClient.invalidateQueries({ queryKey: ['provisoes-folha', empresaId, competencia] }); toast.success('Provisões calculadas e gravadas.'); } catch (error) { toast.error(safeErrorMessage(error, 'Não foi possível calcular as provisões.')); } finally { setCalculando(false); }
  ```
- **formatCurrency(value: number, decimals = 0)** — `src/components/dashboard/MetricCard.tsx`
  ```
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: decimals, maximumFractionDigits: decimals, }).format(value);
  ```
- **aplicar()** — `src/components/dashboard/entradaDashboard.ts`
  ```
  agendado = false; if (!escopo) return; const cards = coletarCardsPendentes(escopo); if (cards.length === 0) return; // Agrupa ANTES de medir: cada grupo é ordenado e agendado por conta própria. const porGrupo = new Map<string, HTMLElement[]>(); for (const card of cards) { const chave = grupoDeEntradaDoCard(card, escopo); const doGrupo = porGrupo.get(chave); if (doGrupo) doGrupo.push(card); else porGrupo.set(chave, [card]); } const agora = performance.now(); for (const [chave, cardsDoGrupo] of po …
  ```
- **podeCancelarAdiantamento(a: Pick<AdiantamentoItem, 'status' | 'data_pagamento'>)** — `src/components/descontos/adiantamentoEdicao.ts`
  ```
  return a.status === 'aprovado' && !a.data_pagamento;
  ```
- **podeEditarEmprestimo(e: Pick<EmprestimoItem, 'status' | 'parcelas_pagas'>)** — `src/components/descontos/emprestimoEdicao.tsx`
  ```
  return e.status === 'ativo' && (e.parcelas_pagas ?? 0) === 0;
  ```
- **dataValida(valor?: string | null)** — `src/components/desligamentos/desligamentosDerivacoes.ts`
  ```
  if (!valor) return undefined; if (/^\d{4}-\d{2}-\d{2}$/.test(valor)) return parseDateLocalISO(valor); const data = new Date(valor); return Number.isNaN(data.getTime()) ? undefined : data;
  ```
- **formatCurrencyBRL(valor: number)** — `src/components/desligamentos/desligamentosDerivacoes.ts`
  ```
  return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2 });
  ```
- **formatarValor(chave: string, valor: unknown)** — `src/components/desligamentos/trilhaDerivacoes.ts`
  ```
  if (valor === null || valor === undefined || valor === '') return '—'; if (typeof valor === 'boolean') return valor ? 'Sim' : 'Não'; if (typeof valor === 'number') { if (CAMPOS_MOEDA.has(chave)) return formatCurrencyBRL(valor); if (CAMPOS_CONTAGEM.has(chave)) return `${valor} validado${valor === 1 ? '' : 's'}`; return valor.toLocaleString('pt-BR'); } if (typeof valor === 'string') { if (CAMPOS_DATA.has(chave)) return formatarData(valor); if (chave === 'status') return STATUS_LABELS[valor] ?? hum …
  ```
- **mesmoValorCru(a: unknown, b: unknown)** — `src/components/desligamentos/trilhaDerivacoes.ts`
  ```
  if (a === b) return true; try { return JSON.stringify(a ?? null) === JSON.stringify(b ?? null); } catch { return false; }
  ```
- **iniciaisDoAutor(nome: string)** — `src/components/desligamentos/trilhaDerivacoes.ts`
  ```
  if (!nome) return '—'; const limpo = nome.includes('@') ? nome.split('@')[0] : nome; const partes = limpo.split(/[.\s_-]+/).filter(Boolean); if (partes.length === 0) return '—'; if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase(); const segunda = partes[1][0] ?? ''; return /[a-z0-9]/i.test(segunda) ? `${partes[0][0]}${segunda}`.toUpperCase() : partes[0].slice(0, 2).toUpperCase();
  ```
- **formatCurrency(val: number | string)** — `src/components/esocial/NaoPeriodicos.tsx`
  ```
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(val));
  ```
- **formatCurrency(val: number)** — `src/components/esocial/Periodicos.tsx`
  ```
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);
  ```
- **formatCurrency(val: number | string)** — `src/components/esocial/S2206AlteracaoContratual.tsx`
  ```
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(val));
  ```
- **calcularDataFimFerias(dataInicio: string, diasGozo: number)** — `src/components/ferias/FeriasForm.tsx`
  ```
  if (!dataInicio || !Number.isFinite(diasGozo) || diasGozo < 1) return ''; return format(addDays(parseISO(dataInicio), diasGozo - 1), 'yyyy-MM-dd');
  ```
- **saldoDe(p: { id: string; dias_direito: number })** — `src/components/ferias/FeriasForm.tsx`
  ```
  p.dias_direito - (usoPorPeriodo.get(p.id)?.usado ?? 0);
  ```
- **calcularSeveridadePagamento(s: Ferias)** — `src/components/ferias/FeriasTable.tsx`
  ```
  if (s?.cancelado || s?.pagamento_confirmado_em) return null; const inicio = s?.data_inicio ? dataLocal(s.data_inicio) : null; if (!inicio || Number.isNaN(inicio.getTime())) return null; const dias = differenceInCalendarDays(inicio, new Date()); if (dias < 0) return null; if (dias <= 2) return { label: `Pgto D-${dias} (crítico)`, className: 'bg-destructive text-destructive-foreground border-destructive', }; if (dias <= 5) return { label: `Pgto D-${dias}`, className: 'bg-orange-500/15 text-orange- …
  ```
- **temValor(v: unknown)** — `src/components/filtros/SavedFiltersDropdown.tsx`
  ```
  v !== undefined && v !== null && v !== '' && v !== 'all';
  ```
- **CalculoFolhaWizard({ competencia }: { competencia: string })** — `src/components/folha/CalculoFolhaWizard.tsx`
  ```
  const { empresaAtualId } = useEmpresas(); const [isOpen, setIsOpen] = useState(false); const [currentStep, setCurrentStep] = useState(1); const [isProcessing, setIsProcessing] = useState(false); const [currentFolhaId, setCurrentFolhaId] = useState<string | null>(null); const [resultadoCalculo, setResultadoCalculo] = useState<CalculoResultado | null>(null); const { executarCalculoLote, progressoLote } = useCalculoFolha(); const queryClient = useQueryClient(); // Queries for validation const { dat …
  ```
- **DescontosDisciplinaresPendentesCard({ empresaId, competencia }: Props)** — `src/components/folha/DescontosDisciplinaresPendentesCard.tsx`
  ```
  const qc = useQueryClient(); const { user } = useAuth(); const { data: userRoles = [] } = useQuery({ queryKey: ['user-roles-current', user?.id], queryFn: async () => { const { data, error } = await supabase.rpc('get_user_roles', { _user_id: user!.id }); if (error) throw error; return (data ?? []) as string[]; }, enabled: !!user?.id, }); const podeAplicar = (userRoles as string[]).some((r) => r === 'admin' || r === 'rh'); const pendenciasQuery = useQuery({ queryKey: ['medidas-desconto-pendente', …
  ```
- **formatCurrency(value: number)** — `src/components/folha/FolhaComposicao.tsx`
  ```
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2 }).format(value);
  ```
- **formatCurrency(value: number)** — `src/components/folha/FolhaKPIs.tsx`
  ```
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2 }).format(value);
  ```
- **formatCurrency(value: number)** — `src/components/folha/HistoricoSimulacoesDialog.tsx`
  ```
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2 }).format(value);
  ```
- **formatCurrency(value: number)** — `src/components/folha/Simulador13Dialog.tsx`
  ```
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2 }).format(value);
  ```
- **formatCurrency(value: number)** — `src/components/folha/SimuladorWhatIf.tsx`
  ```
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2 }).format(value);
  ```
- **calcularImpacto()** — `src/components/folha/SimuladorWhatIf.tsx`
  ```
  setLoading(true); const salario = parseFloat(form.salario) || 0; const inss = salario * (parseFloat(form.percentualInssPatronal) / 100); const fgts = salario * (parseFloat(form.percentualFgts) / 100); const rat = salario * (parseFloat(form.percentualRat) / 100); const terceiros = salario * (parseFloat(form.percentualTerceiros) / 100); const provisaoFerias = (salario * 1.3333) / 12; const provisao13 = salario / 12; const encargosProvisoes = (provisaoFerias + provisao13) * ((parseFloat(form.percen …
  ```
- **aplicar(parcial: Partial<FiltrosHistorico>)** — `src/components/horas-extras/HistoricoSolicitacoes.tsx`
  ```
  setFiltros((atual) => ({ ...atual, ...parcial })); setPagina(1);
  ```
- **rotuloTaxaAprovacao(taxa: number | null)** — `src/components/horas-extras/horasExtrasComum.ts`
  ```
  return taxa === null ? '—' : `${taxa}%`;
  ```
- **descricaoTaxaAprovacao(resumo: ResumoDecisoes)** — `src/components/horas-extras/horasExtrasComum.ts`
  ```
  if (resumo.decididas === 0) return 'Nenhuma decisão no período'; const sufixo = resumo.decididas === 1 ? 'solicitação decidida' : 'solicitações decididas'; return `${resumo.aprovadas} de ${resumo.decididas} ${sufixo}`;
  ```
- **validarRegraRetencao(v: RegraRetencaoValores)** — `src/components/lgpd/retencaoRegra.ts`
  ```
  if (!Number.isInteger(v.dias)) return 'O prazo precisa ser um número inteiro de dias.'; if (v.dias < 1) return 'O prazo precisa ser de pelo menos 1 dia.'; if (v.dias > DIAS_MAXIMO) return `O prazo não pode passar de ${DIAS_MAXIMO} dias (10 anos).`; if (v.observacao !== null && v.observacao.length > 500) return 'A observação passa de 500 caracteres.'; return null;
  ```
- **GerarLinkCienciaDialog({ medidaId, colaboradorNome, open, onOpenChange }: GerarLinkCienciaDialogProps)** — `src/components/medidas-disciplinares/GerarLinkCienciaDialog.tsx`
  ```
  const [gerando, setGerando] = useState(false); const [link, setLink] = useState<LinkGerado | null>(null); const [copiado, setCopiado] = useState(false); async function gerar() { if (!medidaId) return; setGerando(true); try { const { data, error } = await supabase.rpc('medida_gerar_link_ciencia', { p_medida_id: medidaId, }); if (error) throw error; const res = data as unknown as { success: boolean; token: string; url_path: string; expires_at: string }; if (!res?.success) throw new Error('Não foi …
  ```
- **gerar()** — `src/components/medidas-disciplinares/GerarLinkCienciaDialog.tsx`
  ```
  if (!medidaId) return; setGerando(true); try { const { data, error } = await supabase.rpc('medida_gerar_link_ciencia', { p_medida_id: medidaId, }); if (error) throw error; const res = data as unknown as { success: boolean; token: string; url_path: string; expires_at: string }; if (!res?.success) throw new Error('Não foi possível gerar o link.'); setLink({ token: res.token, url: `${window.location.origin}${res.url_path}`, expires_at: res.expires_at, }); } catch (e) { toast.error(safeErrorMessage( …
  ```
- **invalidar()** — `src/components/medidas-disciplinares/MedidasKanban.tsx`
  ```
  qc.invalidateQueries({ queryKey: ['medidas-kanban', empresaAtual?.id] });
  ```
- **podeEditarMedida(m: Pick<MedidaDisciplinarRow, 'status_workflow' | 'colaborador_ciente' | 'assinado_em'>)** — `src/components/medidas-disciplinares/medidaEdicao.ts`
  ```
  const status = m.status_workflow ?? 'rascunho'; if (status !== 'rascunho') return false; if (m.colaborador_ciente) return false; if (m.assinado_em) return false; return true;
  ```
- **formatCurrency(v: number)** — `src/components/obrigacoes/DarfTab.tsx`
  ```
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);
  ```
- **formatCurrency(v: number)** — `src/components/obrigacoes/DeclaracoesTable.tsx`
  ```
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);
  ```
- **formatCurrency(v: number)** — `src/components/obrigacoes/FgtsDigitalTable.tsx`
  ```
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);
  ```
- **formatCurrency(v: number)** — `src/components/obrigacoes/GerarDctfWebDialog.tsx`
  ```
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);
  ```
- **GerarDctfWebDialog({ open, onOpenChange, competencia, empresaId, totalFgtsCompetencia = 0, onGerada, }: GerarDctfWebDialogProps)** — `src/components/obrigacoes/GerarDctfWebDialog.tsx`
  ```
  const [remuneracao, setRemuneracao] = useState(''); const [fgts, setFgts] = useState(''); const [debitos, setDebitos] = useState<DebitoForm[]>([{ ...DEBITO_VAZIO }]); const [gerando, setGerando] = useState(false); const debitosValidos = debitos.filter( (d) => d.codigoReceita.trim().length >= 3 && d.descricao.trim().length > 0 && Number(d.valor) > 0 ); const totalDebitos = debitosValidos.reduce((acc, d) => acc + centavos(Number(d.valor)), 0); const alterarDebito = (indice: number, campo: keyof De …
  ```
- **gerar()** — `src/components/obrigacoes/GerarDctfWebDialog.tsx`
  ```
  if (!empresaId) { toast.error('Selecione uma empresa'); return; } if (debitosValidos.length === 0) { toast.error('Informe pelo menos um débito com código de receita, descrição e valor.'); return; } const [mes, ano] = competencia.split('/'); setGerando(true); try { const resposta = await edgeFunctionsService.gerarDctfWeb({ empresaId, competencia: `${ano}-${mes}`, totalRemuneracaoCentavos: centavos(Number(remuneracao) || 0), // Sem valor digitado vale o FGTS já apurado da competência. totalFgtsCen …
  ```
- **formatCurrency(v: number)** — `src/components/obrigacoes/GuiasTable.tsx`
  ```
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);
  ```
- **calcularMetricas(pesquisas: PesquisaListada[])** — `src/components/pesquisas/pesquisasComum.ts`
  ```
  let respostas = 0; let convidados = 0; for (const pesquisa of pesquisas) { const adesao = adesaoDe(pesquisa); if (!adesao.disponivel) continue; respostas += adesao.respostas; convidados += adesao.convidados; } const comEnps = pesquisas .filter((p) => p.tipo === 'enps' && p.enps !== null && p.enps !== undefined) .sort((a, b) => dataDeReferencia(b) - dataDeReferencia(a)); return { total: pesquisas.length, ativas: pesquisas.filter((p) => p.status === 'ativa').length, encerradas: pesquisas.filter((p …
  ```
- **aplicar(r: EspelhoPapel)** — `src/components/ponto/EspelhosPapelPanel.tsx`
  ```
  
  ```
- **GerarAEJDialog()** — `src/components/ponto/GerarAEJDialog.tsx`
  ```
  const { empresaAtual } = useEmpresas(); const [open, setOpen] = useState(false); const [loading, setLoading] = useState(false); const [inicio, setInicio] = useState(''); const [fim, setFim] = useState(''); const [resultado, setResultado] = useState<{ hash: string; bytes: number; marcacoes: number; colaboradores: number; sem_pis: number; } | null>(null); const handleGerar = async () => { if (!empresaAtual?.id) return toast.error('Selecione uma empresa'); if (!inicio || !fim) return toast.error('I …
  ```
- **GerarAFDDialog()** — `src/components/ponto/GerarAFDDialog.tsx`
  ```
  const { empresaAtual } = useEmpresas(); const [open, setOpen] = useState(false); const [loading, setLoading] = useState(false); const [inicio, setInicio] = useState(''); const [fim, setFim] = useState(''); const [resultado, setResultado] = useState<{ hash: string; bytes: number; marcacoes: number; colaboradores: number; sem_pis: number; } | null>(null); const handleGerar = async () => { if (!empresaAtual?.id) return toast.error('Selecione uma empresa'); if (!inicio || !fim) return toast.error('I …
  ```
- **totalPaginasAjustes(total: number, tamanho: number)** — `src/components/ponto/centralAjustes.ts`
  ```
  return Math.max(1, Math.ceil(Math.max(0, total) / Math.max(1, tamanho)));
  ```
- **responsaveisDosEventos(eventos: readonly EventoAuditoria[])** — `src/components/ponto/centralAuditoria.ts`
  ```
  const nomes = new Set<string>(); eventos.forEach((evento) => nomes.add(responsavelDoEvento(evento))); return [...nomes].sort((a, b) => a.localeCompare(b));
  ```
- **iniciaisDoResponsavel(valor: string)** — `src/components/ponto/centralAuditoria.ts`
  ```
  const partes = valor .trim() .split(/[\s._@-]+/) .filter(Boolean); if (partes.length === 0) return '—'; if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase(); return `${partes[0][0]}${partes[1][0]}`.toUpperCase();
  ```
- **totalPaginasAuditoria(total: number, tamanho: number = TAMANHO_PAGINA_AUDITORIA)** — `src/components/ponto/centralAuditoria.ts`
  ```
  return Math.max(1, Math.ceil(Math.max(0, total) / Math.max(1, tamanho)));
  ```
- **calcularIndicadoresPonto(registrosSemana: RegistroIndicador[] = [])** — `src/components/ponto/indicadoresPonto.ts`
  ```
  const comEntrada = registrosSemana.filter((registro) => !!registro?.entrada_1); const pontuais = comEntrada.filter((registro) => !Number(registro?.atraso_minutos)).length; const pontualidade = comEntrada.length > 0 ? Math.round((pontuais / comEntrada.length) * 100) : 0; const diasComRegistro = new Set(registrosSemana.map((registro) => registro?.data).filter(Boolean)).size; const totalTrabalhado = registrosSemana.reduce( (soma, registro) => soma + minutosDeDuracao(registro?.horas_trabalhadas ?? n …
  ```
- **calcularRankingAssiduidade(colaboradores: ColaboradorEquipe[], registros: RegistroPontoResumo[])** — `src/components/ponto/pontoRanking.ts`
  ```
  const porColaborador = new Map<string, RegistroPontoResumo[]>(); registros.forEach((registro) => { const lista = porColaborador.get(registro.colaborador_id); if (lista) lista.push(registro); else porColaborador.set(registro.colaborador_id, [registro]); }); const linhas = colaboradores.flatMap((colaborador) => { const doColaborador = porColaborador.get(colaborador.id); if (!doColaborador || doColaborador.length === 0) return []; let pontual = 0; let atrasado = 0; let ausente = 0; let melhorSequen …
  ```
- **Valor({ rotulo, valor }: { rotulo: string; valor: number | null })** — `src/components/premiacoes/AuditoriaEventoDialog.tsx`
  ```
  return ( <div> <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">{rotulo}</dt> <dd className="mt-0.5 text-xs font-medium tabular-nums">{valor === null ? '—' : formatCurrency(valor)}</dd> </div> );
  ```
- **ValorEvento({ evento, compacto = false }: { evento: EventoAuditoria; compacto?: boolean })** — `src/components/premiacoes/AuditoriaTab.tsx`
  ```
  const temTransicao = evento.valorAnterior !== null && evento.valorPosterior !== null && evento.valorAnterior !== evento.valorPosterior; if (temTransicao) { return ( <div className={cn('min-w-0', compacto && 'text-right')}> <div className="flex flex-wrap items-center gap-1 text-[11px] font-semibold tabular-nums"> <span className="text-muted-foreground line-through">{formatCurrency(evento.valorAnterior)}</span> <ChevronRight className="h-3 w-3 text-muted-foreground" aria-hidden="true" /> <span>{fo …
  ```
- **invalidar()** — `src/components/premiacoes/PagamentosTab.tsx`
  ```
  CHAVES.forEach((key) => queryClient.invalidateQueries({ queryKey: key }));
  ```
- **valor(v: number | string | null | undefined)** — `src/components/premiacoes/PagamentosTabela.tsx`
  ```
  (v ? formatCurrency(Number(v)) : '—');
  ```
- **aplicarCenario(s: CenarioROI)** — `src/components/premiacoes/RewardsSimulator.tsx`
  ```
  setEmployees(s.configuracoes.employees ?? 0); setAvgSalary(s.configuracoes.avgSalary ?? 0); setBonusPercent(s.configuracoes.bonusPercent ?? 0); setPerformanceLevel(s.configuracoes.performanceLevel ?? 0); setRetentionImpact(s.configuracoes.retentionImpact ?? 0); setCenarioAtual(s.id); toast.info(`Cenário "${nomeDoCenario(s)}" carregado.`);
  ```
- **valorDoCenario(s: CenarioROI, chave: LinhaChave)** — `src/components/premiacoes/RewardsSimulator.tsx`
  ```
  switch (chave) { case 'totalBudget': return s.resultados.totalBudget ?? 0; case 'savings': return s.resultados.savings ?? 0; case 'roi': return s.resultados.roi ?? 0; case 'resultadoLiquido': return (s.resultados.savings ?? 0) - (s.resultados.totalBudget ?? 0); default: return s.configuracoes[chave] ?? 0; }
  ```
- **valorBase(chave: LinhaChave)** — `src/components/premiacoes/RewardsSimulator.tsx`
  ```
  switch (chave) { case 'totalBudget': return totalBudget; case 'savings': return savings; case 'roi': return roi; case 'resultadoLiquido': return resultadoLiquido; default: return valores[chave]; }
  ```
- **formatarValor(v: number, unit: ScenarioParameterUnit)** — `src/components/premiacoes/ScenarioParameterCard.tsx`
  ```
  if (unit === 'currency') return numero(v, 2); if (unit === 'percentage') return numero(v, Number.isInteger(v) ? 0 : 1); return numero(v, 0);
  ```
- **converterNumero(texto: string)** — `src/components/premiacoes/ScenarioParameterCard.tsx`
  ```
  let s = texto.trim().replace(/\s/g, '').replace(/^R\$/i, ''); if (!s) return null; let negativo = false; if (s.startsWith('-')) { negativo = true; s = s.slice(1); } if (!/^[\d.,]+$/.test(s)) return null; if (s.includes(',')) { s = s.replace(/\./g, '').replace(',', '.'); } else if (/^\d{1,3}(\.\d{3})+$/.test(s)) { s = s.replace(/\./g, ''); } if (!/^\d+(\.\d+)?$/.test(s)) return null; const n = Number(s); if (!Number.isFinite(n)) return null; return negativo ? -n : n;
  ```
- **arredondar(v: number, casas: number)** — `src/components/premiacoes/ScenarioParameterCard.tsx`
  ```
  const fator = 10 ** casas; return Math.round(v * fator) / fator;
  ```
- **primeiroValor(...fontes: unknown[])** — `src/components/premiacoes/auditoriaComum.ts`
  ```
  for (const fonte of fontes) { const obj = objeto(fonte); if (!obj) continue; for (const campo of CAMPOS_VALOR) { const n = numero(obj[campo]); if (n !== null) return n; } } return null;
  ```
- **valorCitado(motivo: string)** — `src/components/premiacoes/auditoriaComum.ts`
  ```
  const achado = motivo.match(/R\$\s*([\d.]+(?:,\d{2})?)/i); return achado ? numero(achado[1]) : null;
  ```
- **valorDoPagamento(p: PagamentoHub)** — `src/components/premiacoes/pagamentosComum.ts`
  ```
  return numero(p.valor_folha_real) || numero(p.valor_aprovado) || numero(p.valor_calculado);
  ```
- **valorParaGravar(p: PagamentoHub, proximoStatus: string)** — `src/components/premiacoes/pagamentosComum.ts`
  ```
  if (proximoStatus === 'rejeitado') return 0; if (proximoStatus === STATUS_REINICIO_PAGAMENTO) return numero(p.valor_calculado); return numero(p.valor_aprovado) || numero(p.valor_calculado);
  ```
- **podeRejeitarPagamento(status: string)** — `src/components/premiacoes/pagamentosComum.ts`
  ```
  return status !== 'rejeitado' && status !== 'pago';
  ```
- **podeConciliarPagamento(status: string)** — `src/components/premiacoes/pagamentosComum.ts`
  ```
  return status === 'aprovado_financeiro' || status === 'divergente_em_revisao';
  ```
- **iniciaisDe(nome: string | null | undefined)** — `src/components/premiacoes/premiacoesComum.ts`
  ```
  const partes = String(nome ?? '') .trim() .split(/\s+/) .filter(Boolean); if (partes.length === 0) return '?'; if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase(); return `${partes[0][0]}${partes[partes.length - 1][0]}`.toUpperCase();
  ```
- **maisAntigo(lista: PagamentoHub[])** — `src/components/premiacoes/premiacoesComum.ts`
  ```
  
  ```
- **calcularMetricas(p: ParametrosRoi)** — `src/components/premiacoes/simuladorRoiComum.ts`
  ```
  const totalBudget = p.employees * p.avgSalary * (p.bonusPercent / 100) * (p.performanceLevel / 100); const custoReposicao = p.avgSalary * PREMISSAS_ROI.salariosPorReposicao * p.employees * PREMISSAS_ROI.turnoverBase; const savings = custoReposicao * (p.retentionImpact / 100); const roi = totalBudget > 0 ? savings / totalBudget : 0; const retidos = p.employees * (p.retentionImpact / 100); const resultadoLiquido = savings - totalBudget; return { totalBudget, custoReposicao, savings, roi, resultado …
  ```
- **aplicarFiltros(patch: Partial<FiltrosCandidatos>)** — `src/components/recrutamento/CandidatosPainel.tsx`
  ```
  setFiltros((atual) => ({ ...atual, ...patch })); setPagina(1); setSelecionados(new Set());
  ```
- **aplicar(proximo: number)** — `src/components/recrutamento/NovaVagaDialog.tsx`
  ```
  aoMudar(Math.min(999, Math.max(1, proximo)));
  ```
- **dataValida(valor: string | null | undefined)** — `src/components/recrutamento/analyticsComum.ts`
  ```
  if (!valor) return null; const data = dataLocal(valor); return Number.isNaN(data.getTime()) ? null : data;
  ```
- **arredondar(valor: number, casas = 1)** — `src/components/recrutamento/analyticsComum.ts`
  ```
  const fator = 10 ** casas; return Math.round(valor * fator) / fator + 0;
  ```
- **taxaConversaoDaJanela(candidaturas: CandidaturaComRelacoes[], referencia: Date, deslocamento = 0)** — `src/components/recrutamento/analyticsComum.ts`
  ```
  const daJanela = candidaturas.filter((candidatura) => { const criada = dataValida(candidatura.created_at); if (!criada) return false; const fim = inicioDoDia(referencia) + DIA_MS - deslocamento * JANELA_COMPARACAO_DIAS * DIA_MS; const inicio = fim - JANELA_COMPARACAO_DIAS * DIA_MS; return criada.getTime() >= inicio && criada.getTime() < fim; }); if (daJanela.length === 0) return null; return arredondar((daJanela.filter(ehContratada).length / daJanela.length) * 100);
  ```
- **duracaoTotalS()** — `src/components/recrutamento/analyticsFunilAnimacao.ts`
  ```
  return atrasoMiniCard(3) + DURACAO_MINI_S;
  ```
- **validarCandidato(v: CandidatoFormValores)** — `src/components/recrutamento/candidatoForm.ts`
  ```
  if (!v.nome.trim()) return 'Informe o nome do candidato.'; if (v.nome.trim().length > 200) return 'O nome passa de 200 caracteres.'; if (v.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) return 'E-mail inválido.'; if (v.cpf && v.cpf.length !== 11) return 'O CPF precisa ter 11 dígitos.'; if (v.experiencia_anos !== null && (v.experiencia_anos < 0 || v.experiencia_anos > 70)) return 'Anos de experiência deve ficar entre 0 e 70.'; if (v.pretensao_salarial !== null && v.pretensao_salarial < 0) …
  ```
- **validarEtapa(etapa: EtapaNovaVaga, rascunho: RascunhoVaga)** — `src/components/recrutamento/novaVagaRascunho.ts`
  ```
  const erros: ErrosRascunho = {}; if (etapa === 1) { const titulo = rascunho.titulo.trim(); if (!titulo) erros.titulo = 'Informe o título da vaga.'; else if (titulo.length < LIMITES.titulo.min) erros.titulo = 'O título precisa de pelo menos 3 caracteres.'; if (!rascunho.departamento.trim()) erros.departamento = 'Informe o departamento.'; if (!rascunho.tipoContrato.trim()) erros.tipoContrato = 'Selecione o tipo de contratação.'; if (!rascunho.senioridade.trim()) erros.senioridade = 'Selecione a se …
  ```
- **podeSalvarRascunho(rascunho: RascunhoVaga)** — `src/components/recrutamento/novaVagaRascunho.ts`
  ```
  return rascunho.titulo.trim().length >= LIMITES.titulo.min;
  ```
- **podeArrastarCandidatura(status: string | null | undefined)** — `src/components/recrutamento/pipelineDragDrop.ts`
  ```
  const normalizado = (status ?? '').trim().toLowerCase(); return !STATUS_FORA_DO_FLUXO.includes(normalizado as (typeof STATUS_FORA_DO_FLUXO)[number]);
  ```
- **iniciaisDoNome(nome: string | null | undefined)** — `src/components/recrutamento/pipelineEtapas.ts`
  ```
  const partes = (nome ?? '').trim().split(/\s+/).filter(Boolean); if (partes.length === 0) return '?'; if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase(); return `${partes[0][0]}${partes[partes.length - 1][0]}`.toUpperCase();
  ```
- **ComissaoConfigTab()** — `src/components/settings/ComissaoConfigTab.tsx`
  ```
  const qc = useQueryClient(); const { isAdmin } = useAuth(); const { empresaAtual } = useEmpresas(); const empresaId = empresaAtual?.id; // Edicoes do usuario sobre o que veio do servidor (estado derivado). const [draft, setDraft] = useState<Record<string, string>>({}); const [emailAutorizar, setEmailAutorizar] = useState(''); const { data: params = [] } = useQuery({ queryKey: ['parametros-comissao', empresaId], queryFn: async () => { const { data, error } = await supabase .from('parametros_siste …
  ```
- **valorDe(chave: string)** — `src/components/settings/ComissaoConfigTab.tsx`
  ```
  draft[chave] ?? server[chave] ?? '4';
  ```
- **perfisDoUsuario(userId: string)** — `src/components/settings/UserRolesTab.tsx`
  ```
  new Set(roles.filter((x) => x.user_id === userId).map((x) => x.role));
  ```
- **GerarLtcatOsButton()** — `src/components/sst/GerarLtcatOsButton.tsx`
  ```
  const { empresaAtual } = useEmpresas(); const queryClient = useQueryClient(); const [open, setOpen] = useState(false); const [loading, setLoading] = useState(false); const [tipo, setTipo] = useState<'os' | 'ltcat'>('os'); const [escopo, setEscopo] = useState<Escopo>('cargo'); const [cargoId, setCargoId] = useState(''); const [colaboradorId, setColaboradorId] = useState(''); const [riscosMarcados, setRiscosMarcados] = useState<Set<string>>(new Set()); const [episMarcados, setEpisMarcados] = useSt …
  ```
- **GerarPgrButton()** — `src/components/sst/GerarPgrButton.tsx`
  ```
  const { empresaAtual } = useEmpresas(); const qc = useQueryClient(); const [open, setOpen] = useState(false); const [responsavel, setResponsavel] = useState(''); const [registro, setRegistro] = useState(''); const { data: programas } = useQuery({ queryKey: ['sst-programas-pgr', empresaAtual?.id], enabled: !!empresaAtual?.id && open, queryFn: async () => { const { data, error } = await supabase .from('sst_programas') .select('id, versao, data_emissao, data_validade, status, hash_sha256, arquivo_u …
  ```
- **iniciaisColaborador(nome: string)** — `src/components/treinamentos/TreinamentoParticipantes.tsx`
  ```
  const partes = nome.trim().split(/\s+/).filter(Boolean); if (partes.length === 0) return '?'; if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase(); return `${partes[0][0]}${partes[partes.length - 1][0]}`.toUpperCase();
  ```
- **textoValidade(situacao: SituacaoRealCertificado, validade: Date | null)** — `src/components/treinamentos/certificadosDerivacoes.ts`
  ```
  if (situacao === 'vitalicio') return 'Vitalício'; if (situacao === 'sem_validade' || !validade) return 'Validade não informada'; return formatarDataTreinamento( `${validade.getFullYear()}-${String(validade.getMonth() + 1).padStart(2, '0')}-${String( validade.getDate() ).padStart(2, '0')}` );
  ```
- **detalheValidade(situacao: SituacaoRealCertificado, dias: number | null)** — `src/components/treinamentos/certificadosDerivacoes.ts`
  ```
  if (dias === null) return null; if (situacao === 'a_vencer') return dias === 0 ? 'Vence hoje' : `Vence em ${dias} dia${dias === 1 ? '' : 's'}`; if (situacao === 'vencido') { const abs = Math.abs(dias); return `Vencido há ${abs} dia${abs === 1 ? '' : 's'}`; } return null;
  ```
- **calcularMetricasTrilha(vinculos: readonly TrilhaCursoVinculo[])** — `src/components/treinamentos/trilhasDerivacoes.ts`
  ```
  const unicos = new Map<string, TrilhaCursoVinculo>(); for (const vinculo of vinculos) { if (!unicos.has(vinculo.curso_id)) unicos.set(vinculo.curso_id, vinculo); } let horas = 0; let comCarga = 0; for (const vinculo of unicos.values()) { const carga = cargaHorariaNumerica(vinculo.curso?.carga_horaria); if (carga !== null) { horas += carga; comCarga += 1; } } return { cursos: unicos.size, horas, horasCompletas: unicos.size > 0 && comCarga === unicos.size, horasDisponiveis: comCarga > 0, };
  ```
- **calcularOcupacaoTurma(inscritos: number | string | null | undefined, capacidade: number | null)** — `src/components/treinamentos/turmasDerivacoes.ts`
  ```
  if (!capacidade || capacidade <= 0) return null; if (inscritos === null || inscritos === undefined || inscritos === '') return null; const total = typeof inscritos === 'number' ? inscritos : Number(String(inscritos).replace(',', '.')); if (!Number.isFinite(total) || total < 0) return null; return { inscritos: total, capacidade, percentual: Math.round((total / capacidade) * 100) };
  ```
- **aplicarCor(hex: string)** — `src/components/turnos/SeletorCor.tsx`
  ```
  const normalizado = normalizarHex(hex); setAssinatura(normalizado); setTexto(normalizado); setHsv(hexParaHsv(normalizado)); onValor(normalizado);
  ```
- **aplicarHsv(parcial: Partial<CorHsv>)** — `src/components/turnos/SeletorCor.tsx`
  ```
  const proximo = { ...hsv, ...parcial }; const hex = hsvParaHex(proximo); setHsv(proximo); setAssinatura(hex); setTexto(hex); onValor(hex);
  ```
- **gerarDatasRecorrentes(data: string, recorrencia: RecorrenciaEscala, ocorrencias: number)** — `src/components/turnos/turnosCalendario.ts`
  ```
  const base = data.slice(0, 10); if (!/^\d{4}-\d{2}-\d{2}$/.test(base)) return []; if (recorrencia === 'unica') return [base]; const total = Math.min(Math.max(Math.round(ocorrencias) || 1, 1), MAX_OCORRENCIAS_ESCALA); const passoDias = recorrencia === 'semanal' ? 7 : 1; const referencia = dataDaChave(base); const datas: string[] = []; for (let indice = 0; indice < total; indice += 1) { datas.push(chaveData(addDays(referencia, indice * passoDias))); } return datas;
  ```
- **validateCNPJ(cnpj: string)** — `src/components/ui/cnpj-input.tsx`
  ```
  const cleaned = cnpj.replace(/\D/g, ''); if (cleaned.length !== 14 || /^(\d)\1+$/.test(cleaned)) return false; const calc = (x: number) => { const slice = cleaned.slice(0, x); let factor = x - 7, sum = 0; for (let i = x; i >= 1; i--) { sum += parseInt(slice[x - i]) * factor--; if (factor < 2) factor = 9; } const result = 11 - (sum % 11); return result > 9 ? 0 : result; }; return calc(12) === parseInt(cleaned[12]) && calc(13) === parseInt(cleaned[13]);
  ```
- **calc(x: number)** — `src/components/ui/cnpj-input.tsx`
  ```
  const slice = cleaned.slice(0, x); let factor = x - 7, sum = 0; for (let i = x; i >= 1; i--) { sum += parseInt(slice[x - i]) * factor--; if (factor < 2) factor = 9; } const result = 11 - (sum % 11); return result > 9 ? 0 : result;
  ```
- **validateCPF(cpf: string)** — `src/components/ui/cpf-input.tsx`
  ```
  const cleaned = cpf.replace(/\D/g, ''); // Rejeita tamanho inválido ou todos os dígitos iguais (ex.: 111.111.111-11). if (cleaned.length !== 11 || /^(\d)\1{10}$/.test(cleaned)) return false; let sum = 0; for (let i = 0; i < 9; i++) sum += parseInt(cleaned[i]) * (10 - i); let d1 = (sum * 10) % 11; if (d1 === 10) d1 = 0; if (d1 !== parseInt(cleaned[9])) return false; sum = 0; for (let i = 0; i < 10; i++) sum += parseInt(cleaned[i]) * (11 - i); let d2 = (sum * 10) % 11; if (d2 === 10) d2 = 0; retur …
  ```
- **duracaoTotalCrescimento(total: number)** — `src/components/ui/crescimentoBarras.ts`
  ```
  const barras = Math.max(0, Math.floor(total)); if (barras === 0) return 0; return CRESCIMENTO_BARRA_DURACAO_MS + (barras - 1) * CRESCIMENTO_BARRA_INTERVALO_MS;
  ```
- **formatCurrency(value: number)** — `src/components/ui/currency-input.tsx`
  ```
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  ```
- **posicaoValida(posicao: number)** — `src/components/ui/entradaGlobal.ts`
  ```
  if (!Number.isFinite(posicao)) return 0; return Math.min(Math.max(Math.round(posicao), 0), 999);
  ```
- **valorPadraoRosca(valor: number)** — `src/components/ui/tooltipGrafico.tsx`
  ```
  return valor.toLocaleString('pt-BR');
  ```
- **applyStagger(stepMs: number)** — `src/hooks/use-stagger-cards.ts`
  ```
  const cards = Array.from(document.querySelectorAll<HTMLElement>('.animate-squash')).filter( (card) => !card.hasAttribute(PROCESSED_ATTR) ); if (cards.length === 0) return; for (const siblings of groupByNearestSharedAncestor(cards)) { siblings.forEach((card, index) => { card.style.animationDelay = `${Math.min(index, MAX_STAGGER_INDEX) * stepMs}ms`; card.setAttribute(PROCESSED_ATTR, ''); }); }
  ```
- **invalidate()** — `src/hooks/useAdmissoes.ts`
  ```
  queryClient.invalidateQueries({ queryKey: ['admissoes', empresaId] }); // A aba Auditoria da mesma página lê a trilha por OUTRA chave // (['auditoria-admissoes', empresaId]) e o botão "Nova Admissão" continua // disponível com ela aberta. Sem invalidar as duas, o RH cria a admissão e // a trilha segue afirmando que nenhum evento foi registrado. queryClient.invalidateQueries({ queryKey: ['auditoria-admissoes', empresaId] });
  ```
- **invalidar()** — `src/hooks/useAuditConfig.ts`
  ```
  void queryClient.invalidateQueries({ queryKey: CHAVE_AUDIT_CONFIG });
  ```
- **validar(valores: AuditoriaConfigValores)** — `src/hooks/useAuditConfig.ts`
  ```
  if (!podeEscrever) throw new Error(ERRO_SEM_PAPEL_DPO); const parsed = auditoriaConfigSchema.safeParse(valores); if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? 'Valor fora do domínio.'); return parsed.data;
  ```
- **podeAvancarDeFase(grupo: GrupoFase, concluidos: ReadonlySet<string>)** — `src/hooks/useBackupRunbook.ts`
  ```
  return passosObrigatoriosPendentes(grupo, concluidos).length === 0;
  ```
- **validarMarcacao(params: MarcarPassoParams, ctx: ContextoMarcacao)** — `src/hooks/useBackupRunbook.ts`
  ```
  const { passo, ambiente, confirmacaoAmbiente } = params; if (!ctx.empresaId) { return { ok: false, motivo: 'sem-empresa', mensagem: 'Selecione uma empresa antes de registrar o ensaio.' }; } if (!ctx.faseLiberada) { return { ok: false, motivo: 'fase-bloqueada', mensagem: 'Conclua os passos obrigatórios das fases anteriores antes de avançar.', }; } if (ctx.concluidos.has(passo.id)) { return { ok: false, motivo: 'ja-concluido', mensagem: 'Este passo já foi registrado como concluído.' }; } if (passo …
  ```
- **invalidar()** — `src/hooks/useBancoHoras.ts`
  ```
  queryClient.invalidateQueries({ queryKey: ['banco_horas'] });
  ```
- **calcular(dados: Dados13Salario, empresaId?: string | null)** — `src/hooks/useCalcular13Salario.ts`
  ```
  setLoading(true); setResultado(null); try { const { data, error } = await supabase.functions.invoke('calcular-13-salario', { // folha-paga-0020: a edge valida snake_case; mandar o objeto da tela // (camelCase, sem empresa_id) dava 400 em toda simulação. body: montarPayload13Salario(dados, empresaId), }); if (error) throw error; if (!data?.success) throw new Error(data?.error || 'Erro no cálculo'); const lido = lerResultado13(data.resultado as RespostaEdge); setResultado(lido); toast.success(`13º …
  ```
- **useValoresCamposCustomizados(colaboradorId?: string)** — `src/hooks/useColaboradorDetalhes.ts`
  ```
  return useQuery({ queryKey: ['valores-campos-customizados', colaboradorId], queryFn: () => service.obterValoresCamposCustomizados(colaboradorId!), enabled: !!colaboradorId, });
  ```
- **invalidate()** — `src/hooks/useContratoTemplates.ts`
  ```
  queryClient.invalidateQueries({ queryKey: ['contrato-templates'] });
  ```
- **invalidateAll()** — `src/hooks/useContratosAssinaturaKPI.ts`
  ```
  queryClient.invalidateQueries({ queryKey: ['contratos-assinatura-kpi'] }); queryClient.invalidateQueries({ queryKey: ['contratos-tokens-pendentes'] });
  ```
- **invalidar()** — `src/hooks/useDataCatalog.ts`
  ```
  void queryClient.invalidateQueries({ queryKey: CHAVE_CATALOGO });
  ```
- **invalidar()** — `src/hooks/useDpUserRoles.ts`
  ```
  void queryClient.invalidateQueries({ queryKey: CHAVE_PAPEIS_DP });
  ```
- **invalidate()** — `src/hooks/useESocial.ts`
  ```
  queryClient.invalidateQueries({ queryKey: ['esocial-eventos'] }); queryClient.invalidateQueries({ queryKey: ['esocial-stats'] });
  ```
- **invalidarCertificados()** — `src/hooks/useESocial.ts`
  ```
  queryClient.invalidateQueries({ queryKey: ['esocial-certificados', empresaId] });
  ```
- **invalidate()** — `src/hooks/useFeriasAprovacao.ts`
  ```
  qc.invalidateQueries({ queryKey: ['ferias', empresaId] });
  ```
- **formatCurrency(v: number | null | undefined)** — `src/hooks/useHistoricoColaborador.ts`
  ```
  if (v === null || v === undefined) return '—'; return Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  ```
- **invalidar()** — `src/hooks/useJornadas.ts`
  ```
  queryClient.invalidateQueries({ queryKey: ['jornadas'] });
  ```
- **periodoValido(inicio: string, fim: string)** — `src/hooks/useMedidasAnalytics.ts`
  ```
  if (!inicio || !fim) return false; return inicio <= fim;
  ```
- **invalidarNotificacoes(queryClient: QueryClient)** — `src/hooks/useNotificacoes.ts`
  ```
  queryClient.invalidateQueries({ queryKey: ['notificacoes'] }); queryClient.invalidateQueries({ queryKey: ['notificacoes-db'] });
  ```
- **invalidar()** — `src/hooks/useSavedFilters.ts`
  ```
  queryClient.invalidateQueries({ queryKey });
  ```
- **computeSessionFingerprint()** — `src/hooks/useSecurityMonitor.ts`
  ```
  const components = [navigator.userAgent, navigator.language, navigator.hardwareConcurrency?.toString() || '']; let hash = 0; const str = components.join('|'); for (let i = 0; i < str.length; i++) { hash = ((hash << 5) - hash + str.charCodeAt(i)) | 0; } return FP_VERSAO + hash.toString(36);
  ```
- **invalidarCapasDeTreinamento(queryClient: QueryClient, empresaId?: string | null)** — `src/hooks/useTrainingImages.ts`
  ```
  return queryClient.invalidateQueries({ queryKey: trainingImagesQueryKey(empresaId) });
  ```
- **invalidate()** — `src/hooks/ferias/useProgramacaoFerias.ts`
  ```
  qc.invalidateQueries({ queryKey: ['ferias-programacao', empresaId, ano] });
  ```
- **generateToken()** — `src/lib/csrf.ts`
  ```
  const bytes = new Uint8Array(32); crypto.getRandomValues(bytes); return btoa(String.fromCharCode(...bytes)) .replace(/\+/g, '-') .replace(/\//g, '_') .replace(/=+$/, '');
  ```
- **validarCPF(cpf: string | null | undefined)** — `src/lib/documentos.ts`
  ```
  const limpo = somenteDigitos(cpf); if (limpo.length !== 11 || /^(\d)\1{10}$/.test(limpo)) return false; let soma = 0; for (let i = 0; i < 9; i++) soma += parseInt(limpo[i], 10) * (10 - i); let resto = (soma * 10) % 11; if (resto === 10) resto = 0; if (resto !== parseInt(limpo[9], 10)) return false; soma = 0; for (let i = 0; i < 10; i++) soma += parseInt(limpo[i], 10) * (11 - i); resto = (soma * 10) % 11; if (resto === 10) resto = 0; return resto === parseInt(limpo[10], 10);
  ```
- **validarPIS(pis: string | null | undefined)** — `src/lib/documentos.ts`
  ```
  const limpo = somenteDigitos(pis); if (limpo.length !== 11 || /^(\d)\1{10}$/.test(limpo)) return false; const pesos = [3, 2, 9, 8, 7, 6, 5, 4, 3, 2]; let soma = 0; for (let i = 0; i < 10; i++) soma += parseInt(limpo[i], 10) * pesos[i]; const resto = soma % 11; const digito = resto < 2 ? 0 : 11 - resto; return digito === parseInt(limpo[10], 10);
  ```
- **validarCNPJ(cnpj: string | null | undefined)** — `src/lib/documentos.ts`
  ```
  const limpo = somenteDigitos(cnpj); if (limpo.length !== 14 || /^(\d)\1{13}$/.test(limpo)) return false; const digitoVerificador = (base: string): number => { // Pesos descem de 9 até 2 e recomeçam em 9 — para 12 dígitos dá // 5,4,3,2,9,8,7,6,5,4,3,2; para 13, 6,5,4,3,2,9,8,7,6,5,4,3,2. let soma = 0; let peso = 2; for (let i = base.length - 1; i >= 0; i--) { soma += parseInt(base[i], 10) * peso; peso = peso === 9 ? 2 : peso + 1; } const resto = soma % 11; return resto < 2 ? 0 : 11 - resto; }; if …
  ```
- **validateCPF(cpf: string)** — `src/lib/masks.ts`
  ```
  const cleaned = cpf.replace(/\D/g, ''); if (cleaned.length !== 11 || /^(\d)\1{10}$/.test(cleaned)) return false; let sum = 0; for (let i = 0; i < 9; i++) sum += parseInt(cleaned.charAt(i), 10) * (10 - i); let rest = 11 - (sum % 11); if (rest === 10 || rest === 11) rest = 0; if (rest !== parseInt(cleaned.charAt(9), 10)) return false; sum = 0; for (let i = 0; i < 10; i++) sum += parseInt(cleaned.charAt(i), 10) * (11 - i); rest = 11 - (sum % 11); if (rest === 10 || rest === 11) rest = 0; return res …
  ```
- **validatePIS(pis: string)** — `src/lib/masks.ts`
  ```
  const cleaned = pis.replace(/\D/g, ''); if (cleaned.length !== 11) return false; const weights = [3, 2, 9, 8, 7, 6, 5, 4, 3, 2]; let sum = 0; for (let i = 0; i < 10; i++) sum += parseInt(cleaned.charAt(i), 10) * weights[i]; const rest = 11 - (sum % 11); const digit = rest === 10 || rest === 11 ? 0 : rest; return digit === parseInt(cleaned.charAt(10), 10);
  ```
- **validateRG(rg: string)** — `src/lib/masks.ts`
  ```
  const cleaned = rg.replace(/\D/g, ''); return cleaned.length >= 5 && cleaned.length <= 14;
  ```
- **validateTituloEleitor(titulo: string)** — `src/lib/masks.ts`
  ```
  const cleaned = titulo.replace(/\D/g, ''); return cleaned.length === 12;
  ```
- **validateCNH(cnh: string)** — `src/lib/masks.ts`
  ```
  const cleaned = cnh.replace(/\D/g, ''); return cleaned.length === 11;
  ```
- **validateCNPJ(cnpj: string)** — `src/lib/masks.ts`
  ```
  const cleaned = cnpj.replace(/\D/g, ''); if (cleaned.length !== 14 || /^(\d)\1{13}$/.test(cleaned)) return false; let sum = 0; const w1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]; for (let i = 0; i < 12; i++) sum += parseInt(cleaned.charAt(i), 10) * w1[i]; let rest = sum % 11 < 2 ? 0 : 11 - (sum % 11); if (rest !== parseInt(cleaned.charAt(12), 10)) return false; sum = 0; const w2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]; for (let i = 0; i < 13; i++) sum += parseInt(cleaned.charAt(i), 10) * w2[i]; r …
  ```
- **roundCents(valorReais: number)** — `src/lib/money.ts`
  ```
  if (!Number.isFinite(valorReais)) return 0; return centavos(valorReais) / 100;
  ```
- **papeisDevOverride()** — `src/lib/papeisDevOverride.ts`
  ```
  if (import.meta.env.DEV !== true) return null; try { const bruto = window.localStorage.getItem(CHAVE_PAPEIS_DEV); if (!bruto) return null; const lista: unknown = JSON.parse(bruto); if (!Array.isArray(lista)) return null; const papeis = lista .map((valor) => String(valor).toLowerCase().trim()) .filter((papel) => PAPEIS_CONHECIDOS.has(papel)) as AppRole[]; return papeis.length > 0 ? papeis : null; } catch { return null; }
  ```
- **invalidateQueries(key: string | string[])** — `src/lib/queryClient.ts`
  ```
  queryClient.invalidateQueries({ queryKey: Array.isArray(key) ? key : [key] });
  ```
- **gerarReciboAssinaturaPDF(data: ReciboAssinaturaData)** — `src/lib/reciboAssinaturaPdf.ts`
  ```
  const url = `${data.origin}/verificar-contrato/${data.hash}`; const qrDataUrl = await QRCode.toDataURL(url, { errorCorrectionLevel: 'M', margin: 1, width: 320, }); const doc = new jsPDF({ unit: 'mm', format: 'a4' }); const pageW = doc.internal.pageSize.getWidth(); // Cabeçalho doc.setFillColor(15, 23, 42); doc.rect(0, 0, pageW, 28, 'F'); doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(16); doc.text('Recibo de Assinatura Eletrônica', pageW / 2, 12, { align: 'cen …
  ```
- **computeDelay(attempt: number, baseDelayMs: number, maxDelayMs: number, jitterRatio: number, retryAfterSeconds?: number)** — `src/lib/retry.ts`
  ```
  if (retryAfterSeconds !== undefined && retryAfterSeconds > 0) { return Math.min(retryAfterSeconds * 1000, maxDelayMs); } const exponential = baseDelayMs * Math.pow(2, attempt - 1); const jitter = exponential * jitterRatio * (Math.random() * 2 - 1); return Math.min(Math.max(exponential + jitter, 0), maxDelayMs);
  ```
- **mascararValor(valor: unknown, profundidade = 0)** — `src/lib/sentryPrivacidade.ts`
  ```
  if (typeof valor === 'string') return mascararTexto(valor); if (valor === null || typeof valor !== 'object') return valor; if (profundidade >= PROFUNDIDADE_MAXIMA) return '[cortado]'; if (Array.isArray(valor)) return valor.map((item) => mascararValor(item, profundidade + 1)); const saida: Record<string, unknown> = {}; for (const [chave, item] of Object.entries(valor as Record<string, unknown>)) { saida[chave] = mascararValor(item, profundidade + 1); } return saida;
  ```
- **mockFormatCurrency(v: number | null | undefined)** — `src/mocks/colaboradoresMock.ts`
  ```
  if (v === null || v === undefined) return '—'; return Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  ```
- **arredondar(valor: number)** — `src/mocks/gestaoMock/dados.ts`
  ```
  Math.round(valor * 100) / 100;
  ```
- **valorGenerico(tabela: string, coluna: string, tipo: TipoColuna, indice: number)** — `src/mocks/gestaoMock/dados.ts`
  ```
  if (coluna === 'id') return `${tabela}-${indice + 1}`; if (tipo === 'id') { if (coluna === 'empresa_id') return EMPRESA_ID; if (coluna === 'colaborador_id') return ciclo(ATIVOS, indice).id; const base = coluna.slice(0, -3); const alvo = TABELA_DA_FK[base] ?? (ESQUEMA_TABELAS[`${base}s`] ? `${base}s` : undefined); return idDaTabela(alvo, indice); } if (tipo === 'numero') { if (/salario|vencimento|provento|liquido/.test(coluna)) return brl(3200 + indice * 480); if (/valor|total|base|capital|premio …
  ```
- **calcularItens(indiceCompetencia: number)** — `src/mocks/gestaoMock/dados.ts`
  ```
  return ATIVOS.map((c, i) => { const salario = c.salario_base; const extras = (i + indiceCompetencia) % 3 === 0 ? brl((salario / divisorSemDia(COMPETENCIAS_FOLHA[indiceCompetencia])) * 10 * 1.5) : 0; const gratificacao = /Gerente|Supervisor|Coordenador/.test(c.cargo) ? brl(salario * 0.1) : 0; const proventos = brl(salario + extras + gratificacao); const inss = brl(Math.min(proventos, 8157.41) * 0.14); const irrf = brl(Math.max(0, (proventos - inss - 528) * 0.15 - 896)); const vt = brl(salario * 0 …
  ```
- **semearDescontos(semear: Semear)** — `src/mocks/gestaoMock/dados.ts`
  ```
  semear( 'adiantamentos_salariais', ATIVOS.slice(0, 6).map((c, i) => ({ id: `adiantamento-${i + 1}`, colaborador_id: c.id, valor_solicitado: brl(c.salario_base * 0.4), data_solicitacao: dia(-12 + i), data_pagamento: i < 4 ? dia(-10 + i) : null, competencia_desconto: competencia(0), status: i < 4 ? 'aprovado' : 'pendente', motivo: 'Adiantamento quinzenal solicitado pelo colaborador (demonstração).', aprovado_por: i < 4 ? RH : null, created_at: instante(-12 + i, '08:20'), updated_at: instante(-9 + …
  ```
- **celulaValor(item: ItemConfigMcp)** — `src/pages/AdministracaoPapeisPage.tsx`
  ```
  if (item.sensivel) { return ( <div className="flex flex-wrap items-center gap-2"> <Badge variant={item.valor_definido ? 'secondary' : 'outline'}> {item.valor_definido ? 'definido' : 'não definido'} </Badge> <span className="text-xs text-muted-foreground"> {item.tamanho_valor === null ? 'tamanho não informado' : `${item.tamanho_valor} caracteres`} </span> <span className="text-xs text-muted-foreground">valor não exibido</span> </div> ); } if (!item.valor_definido) return <span className="text-xs …
  ```
- **invalidarDemo()** — `src/pages/AvaliacaoPage.tsx`
  ```
  qc.invalidateQueries({ queryKey: [CHAVE_DEMO] });
  ```
- **formatCurrency(v: number | null)** — `src/pages/BeneficiosPage.tsx`
  ```
  (v ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  ```
- **CalculadoraRescisaoPage()** — `src/pages/CalculadoraRescisaoPage.tsx`
  ```
  const uid = useId().replace(/:/g, ''); // QA 253 (UI-22) const idCampo16 = useId(); const idCampo1 = useId(); const idCampo2 = useId(); const idCampo3 = useId(); const idCampo4 = useId(); const idCampo5 = useId(); const idCampo6 = useId(); const idCampo7 = useId(); const idCampo8 = useId(); const idCampo9 = useId(); const idCampo10 = useId(); const idCampo11 = useId(); const idCampo12 = useId(); const idCampo13 = useId(); const idCampo14 = useId(); const idCampo15 = useId(); const { user } = use …
  ```
- **formatCurrency(v: number | null)** — `src/pages/CargosPage.tsx`
  ```
  (v ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  ```
- **ComissoesConteudo()** — `src/pages/ComissoesPage.tsx`
  ```
  const { empresaAtual } = useEmpresas(); const empresaId = empresaAtual?.id; // Quem decide é o banco: admin, autorizado e RH veem; o RH não ajusta. const acesso = useQuery({ queryKey: ['comissao-pode-ver', empresaId], queryFn: async () => { const [ver, ajustar] = await Promise.all([ supabase.rpc('comissao_pode_ver', { _empresa_id: empresaId! }), supabase.rpc('comissao_pode_ajustar', { _empresa_id: empresaId! }), ]); if (ver.error) throw ver.error; if (ajustar.error) throw ajustar.error; return { …
  ```
- **ComissoesPage()** — `src/pages/ComissoesPage.tsx`
  ```
  return ( <MfaGate> <PageTitle title="Comissões" description="Percentual de comissão por padrão, cargo e pessoa" /> <PageLayout title="Comissões" description="Padrão, exceções por cargo e por pessoa, com vigência" icon={<Percent className="h-5 w-5 text-primary-foreground" />} > <ComissoesConteudo /> </PageLayout> </MfaGate> );
  ```
- **gerarLancamentos()** — `src/pages/ContabilidadePage.tsx`
  ```
  if (!selectedFolha) { toast.warning('Selecione uma folha de pagamento'); return; } try { setProcessing(true); await contabilidadeService.gerarLancamentosFolha(empresaAtual!.id, selectedFolha); toast.success('Lançamentos contábeis gerados com sucesso'); loadData(); } catch (error) { toast.error(safeErrorMessage(error, 'Erro ao gerar lançamentos contábeis.')); } finally { setProcessing(false); }
  ```
- **formatCurrency(val: number)** — `src/pages/ContabilidadePage.tsx`
  ```
  
  ```
- **formatCurrency(value: number)** — `src/pages/DashboardPage.tsx`
  ```
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 0, maximumFractionDigits: 0, }).format(value);
  ```
- **DescontosPage()** — `src/pages/DescontosPage.tsx`
  ```
  const { empresaAtual } = useEmpresas(); const qc = useQueryClient(); const [activeTab, setActiveTab] = useAbaNaUrl('emprestimos', ['emprestimos', 'adiantamentos']); const [abaNovo, setAbaNovo] = useState<'emprestimo' | 'adiantamento' | null>(null); const abrirNovo = useCallback( (aba: 'emprestimo' | 'adiantamento') => { setActiveTab(aba === 'emprestimo' ? 'emprestimos' : 'adiantamentos'); setAbaNovo(aba); }, [setActiveTab] ); const [emprestimoEmEdicao, setEmprestimoEmEdicao] = useState<Emprestim …
  ```
- **generateCNAB()** — `src/pages/FinanceiroBancarioPage.tsx`
  ```
  if (!selectedFolha) { toast.warning('Selecione uma folha de pagamento'); return; } if (!config) { toast.error('Configure os dados bancários primeiro'); setConfigDialogOpen(true); return; } try { setGenerating(true); // Etapa 071: mesmo gate de PagamentoBancarioWizard.tsx — com a flag // ligada, a remessa passa pela edge (que não expõe dado bancário no // navegador). Download e trilha LGPD seguem iguais nos dois caminhos. const content = import.meta.env.VITE_PAGAMENTO_VIA_EDGE === 'true' ? await …
  ```
- **generatePix()** — `src/pages/FinanceiroBancarioPage.tsx`
  ```
  if (!selectedFolha) { toast.warning('Selecione uma folha de pagamento'); return; } try { setGenerating(true); const content = await cnabService.generatePIXBatch(empresaAtual!.id, selectedFolha); // Download CSV const blob = new Blob([content], { type: 'text/csv' }); const url = window.URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = `PIX_LOTE_${todayLocalISO()}.csv`; a.click(); // Trilha LGPD — o lote carrega chaves PIX de toda a folha. void registrarA …
  ```
- **formatCurrency(val: number)** — `src/pages/FinanceiroBancarioPage.tsx`
  ```
  
  ```
- **gerarCompetencias()** — `src/pages/FolhaPagamentoPage.tsx`
  ```
  const competencias: string[] = []; const hoje = new Date(); for (let i = -12; i <= 2; i++) { const data = new Date(hoje.getFullYear(), hoje.getMonth() + i, 1); const mes = String(data.getMonth() + 1).padStart(2, '0'); competencias.push(`${mes}/${data.getFullYear()}`); } return competencias.reverse();
  ```
- **calcularFolhaServidor()** — `src/pages/FolhaPagamentoPage.tsx`
  ```
  const empresaId = empresaAtual?.id; if (!empresaId) { toast.error('Selecione uma empresa antes de calcular a folha.'); return; } setCalcServidor(true); const [mes, ano] = competencia.split('/'); const compServer = `${ano}-${mes}`; const intent = `calcular-folha:${empresaId}:${compServer}`; try { await edgeFunctionsService.calcularFolha({ empresaId, competencia: compServer, idempotencyKey: idemKey(intent), }); idemReset(intent); // sucesso → habilita nova operação legítima queryClient.invalidateQ …
  ```
- **gerarPDF(template: string, colaborador: | Pick< Tables<'v_colaboradores_pii_projetada'>, 'nome_completo' | 'cpf_proj' | 'cargo' |)** — `src/pages/GeradorDocumentosPage.tsx`
  ```
  const doc = new jsPDF(); const pageWidth = doc.internal.pageSize.getWidth(); const margin = 20; let y = 25; // Header doc.setFontSize(10); doc.setTextColor(100); doc.text(empresa?.razao_social || 'Empresa', margin, y); doc.text(`CNPJ: ${empresa?.cnpj || '—'}`, margin, y + 5); y += 20; doc.setDrawColor(59, 130, 246); doc.setLineWidth(0.5); doc.line(margin, y, pageWidth - margin, y); y += 15; const nome = colaborador?.nome_completo || '____________________'; const cpf = colaborador?.cpf_proj || '_ …
  ```
- **formatCurrency(value: number)** — `src/pages/HoleritesPage.tsx`
  ```
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2 }).format(value);
  ```
- **aplicarNoColaborador(colaboradorId: string, patch: Updatable<'colaboradores'>)** — `src/pages/MovimentacoesPage.tsx`
  ```
  const { data, error } = await supabase .from('colaboradores') .update(patch) .eq('id', colaboradorId) .eq('empresa_id', empresaAtual!.id) .select('id'); if (error) throw error; if (!data || data.length === 0) throw new Error('Sem permissão para atualizar o cadastro do colaborador.');
  ```
- **formatCurrency(v: number)** — `src/pages/ObrigacoesFiscaisPage.tsx`
  ```
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);
  ```
- **gerarCompetencias()** — `src/pages/ObrigacoesFiscaisPage.tsx`
  ```
  const items: string[] = []; const hoje = new Date(); for (let i = -6; i <= 1; i++) { const d = new Date(hoje.getFullYear(), hoje.getMonth() + i, 1); items.push(`${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`); } return items.reverse();
  ```
- **gerarFgtsDigital(valorCentavos: number)** — `src/pages/ObrigacoesFiscaisPage.tsx`
  ```
  if (!empresaAtual?.id) return; const [mes, ano] = competencia.split('/'); // Vencimento do FGTS Digital: dia 20 do mês seguinte à competência; se cair // em fim de semana/prorrogação legal, o próprio usuário ajusta no diálogo. const venc = new Date(Number(ano), Number(mes), 20); if (venc < new Date()) { toast.error('Vencimento já passou para esta competência. Selecione uma competência em aberto.'); return; } setGerandoFgtsDigital(true); try { const { data: r } = await edgeFunctionsService.gerarG …
  ```
- **gerarGuiasServidor()** — `src/pages/ObrigacoesFiscaisPage.tsx`
  ```
  if (!empresaAtual?.id) return; setGerandoServidor(true); try { const [mes, ano] = competencia.split('/'); // gerarGuias devolve o RetryResult de retryWithIdempotency: o corpo da edge vem em `.data`. const { data: r } = (await edgeFunctionsService.gerarGuias({ empresaId: empresaAtual.id, competencia: `${ano}-${mes}`, tipo: 'todos', })) as { data?: { guias?: unknown[]; duplicatas_bloqueadas?: string[]; nao_persistidas?: { tipo: string }[]; } | null; }; qc.invalidateQueries({ queryKey: ['guias-fgts …
  ```
- **totalDoChip(valor: ChipAtivo | ChipConcluido)** — `src/pages/OnboardingPage.tsx`
  ```
  baseFiltrada.filter((l) => combinaChip(l, valor)).length;
  ```
- **calcFerias(salario: number, admissao: string, ultimaFim: string | null, hoje: Date)** — `src/pages/PassivoTrabalhistaPage.tsx`
  ```
  const admiss = new Date(admissao); const ultFim = ultimaFim ? new Date(ultimaFim) : null; const periodoInicio = ultFim ? new Date(ultFim.getTime() + 86400000) : admiss; const vencimento = addMonths(periodoInicio, 12); const diasDecorridos = differenceInDays(vencimento, hoje); const vencidas = Math.max(0, -diasDecorridos); const direito = Math.min(vencidas, 30); const vf = (salario / 30) * direito; const tc = vf * TERCO; return { dias: vencidas, vf, tc, vencimento };
  ```
- **calc13(salario: number, admissao: string, hoje: Date)** — `src/pages/PassivoTrabalhistaPage.tsx`
  ```
  const iniAno = new Date(hoje.getFullYear(), 0, 1); const ini = new Date(admissao) > iniAno ? new Date(admissao) : iniAno; const meses = Math.min(12, Math.max(1, differenceInMonths(hoje, ini) + 1)); return salario * (meses / 12);
  ```
- **formatCurrency(v: number)** — `src/pages/PassivoTrabalhistaPage.tsx`
  ```
  
  ```
- **invalidar()** — `src/pages/PesquisasClimaPage.tsx`
  ```
  qc.invalidateQueries({ queryKey: ['pesquisas'] });
  ```
- **invalidarPerguntas(pesquisaId: string)** — `src/pages/PesquisasClimaPage.tsx`
  ```
  
  ```
- **calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number)** — `src/pages/PontoPage.tsx`
  ```
  const R = 6371e3; // metres const φ1 = (lat1 * Math.PI) / 180; const φ2 = (lat2 * Math.PI) / 180; const Δφ = ((lat2 - lat1) * Math.PI) / 180; const Δλ = ((lon2 - lon1) * Math.PI) / 180; const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) + Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2); const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)); return R * c; // in metres
  ```
- **formatCurrency(value: number)** — `src/pages/ProvisoesPage.tsx`
  ```
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
  ```
- **gerarCertificadoPdf(cert: CertificadoComJoins, empresaNome?: string)** — `src/pages/TreinamentosPage.tsx`
  ```
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' }); const cx = doc.internal.pageSize.getWidth() / 2; doc.setDrawColor(60); doc.setLineWidth(1.2); doc.rect(12, 12, doc.internal.pageSize.getWidth() - 24, doc.internal.pageSize.getHeight() - 24); doc.setFont('helvetica', 'bold'); doc.setFontSize(30); doc.text('CERTIFICADO', cx, 45, { align: 'center' }); doc.setFont('helvetica', 'normal'); doc.setFontSize(13); doc.text('Certificamos que', cx, 65, { align: 'center' }); doc.s …
  ```
- **podeEditarCat(c: CatEnvio)** — `src/pages/adminCatEdicao.ts`
  ```
  return c.status_esocial === 'pendente' && !c.protocolo_esocial && !c.data_envio_esocial;
  ```
- **podeEncerrarFolha(statusFechamento?: string | null)** — `src/pages/folhaResumo.ts`
  ```
  return (STATUS_ENCERRAVEIS as readonly string[]).includes(statusFechamento ?? '');
  ```
- **podeReabrirFolha(statusFechamento?: string | null)** — `src/pages/folhaResumo.ts`
  ```
  return statusFechamento === STATUS_REABRIVEL;
  ```
- **valorDe(chave: string)** — `src/schemas/gatewayMcp.ts`
  ```
  const item = itens.find((i) => i.config_key === chave); return item?.config_val?.trim() ?? '';
  ```
- **aplicarRegrasCatalogo(valores: ValoresCatalogo, ctx: z.RefinementCtx)** — `src/schemas/governancaDados.ts`
  ```
  const baseLegalDeclarada = (BASES_LEGAIS_LGPD as readonly string[]).includes(valores.legal_basis); if (SENSIBILIDADES_COM_BASE_LEGAL_OBRIGATORIA.includes(valores.sensitivity) && !baseLegalDeclarada) { ctx.addIssue({ code: 'custom', path: ['legal_basis'], message: ERRO_BASE_LEGAL_OBRIGATORIA }); } if (valores.mascarada && !valores.masking_rule) { ctx.addIssue({ code: 'custom', path: ['masking_rule'], message: ERRO_MASCARA_SEM_REGRA }); }
  ```
- **podeIntegrarFolhaPonto(entrada: { medida: MedidaParaIntegracao; isRHOrAdmin: boolean; })** — `src/schemas/medidasIntegracao.ts`
  ```
  const { medida, isRHOrAdmin } = entrada; if (!TIPOS_COM_INTEGRACAO_FOLHA.includes(medida.tipo)) { return { permitido: false, motivo: 'Advertência não gera afastamento nem desconto em folha.' }; } const guarda = guardaDaMedida(medida); if (guarda) return guarda; if (medida.tipo === 'suspensao' && diasSuspensao(medida) < 1) { return { permitido: false, motivo: 'Informe os dias de suspensão antes de integrar a folha.' }; } if (!isRHOrAdmin) { return { permitido: false, motivo: MOTIVO_SEM_PAPEL_FOLH …
  ```
- **papeisVigentesDoUsuario(atribuicoes: readonly AtribuicaoPapel[], userId: string, agora: Date)** — `src/schemas/papeisAcesso.ts`
  ```
  const papeis = new Set(atribuicoes.filter((a) => a.user_id === userId && papelVigente(a, agora)).map((a) => a.role)); return PAPEIS_DP.filter((papel) => papeis.has(papel));
  ```
- **podeEscreverCatalogoLgpd(papeis: readonly PapelDp[])** — `src/schemas/papeisAcesso.ts`
  ```
  return papeis.includes(PAPEL_ESCRITA_CATALOGO_LGPD);
  ```
- **validateInput(schema: z.ZodType, payload: object, contexto: string)** — `src/schemas/validate.ts`
  ```
  // {} passa por qualquer .partial() sem campo obrigatório — um update/insert // vazio nunca escreve nada útil e esconde bug no caller. if (Object.keys(payload).length === 0) { throw new Error(`${contexto}: payload vazio — nenhum campo informado`); } // Payload completo (todas as chaves obrigatórias presentes): roda o schema // INTEIRO — refinamentos cross-field (ex.: data_inicio < data_fim no // feriasSchema) só existem no schema original; o .partial() os descarta. const raw = shapeOf(schema); i …
  ```
- **cpfValido(cpf: string | null | undefined, campo: string, errors: ValidationError[])** — `src/schemas/esocial/helpers.ts`
  ```
  if (!cpf) return; const clean = cpf.replace(/\D/g, ''); if (clean.length !== 11 || /^(\d)\1+$/.test(clean)) { errors.push({ campo, mensagem: 'CPF inválido', regra: 'REGRA_CPF' }); return; } let s = 0; for (let i = 0; i < 9; i++) s += parseInt(clean[i], 10) * (10 - i); let d = 11 - (s % 11); if (d >= 10) d = 0; if (parseInt(clean[9], 10) !== d) { errors.push({ campo, mensagem: 'CPF inválido', regra: 'REGRA_CPF' }); return; } s = 0; for (let i = 0; i < 10; i++) s += parseInt(clean[i], 10) * (11 - …
  ```
- **cnpjValido(cnpj: string | null | undefined, campo: string, errors: ValidationError[])** — `src/schemas/esocial/helpers.ts`
  ```
  if (!cnpj) return; const clean = cnpj.replace(/\D/g, ''); if (clean.length !== 14 || /^(\d)\1+$/.test(clean)) { errors.push({ campo, mensagem: 'CNPJ inválido', regra: 'REGRA_CNPJ' }); return; } const pesos1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]; const pesos2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]; let s = 0; for (let i = 0; i < 12; i++) s += parseInt(clean[i], 10) * pesos1[i]; let d = s % 11 < 2 ? 0 : 11 - (s % 11); if (parseInt(clean[12], 10) !== d) { errors.push({ campo, mensagem: 'CNPJ in …
  ```
- **dataValida(val: string | null | undefined, campo: string, errors: ValidationError[])** — `src/schemas/esocial/helpers.ts`
  ```
  if (!val) return; const d = new Date(val); if (isNaN(d.getTime())) errors.push({ campo, mensagem: 'Data inválida', regra: 'REGRA_DATA' });
  ```
- **enumValido(val: string | null | undefined, opcoes: string[], campo: string, errors: ValidationError[])** — `src/schemas/esocial/helpers.ts`
  ```
  if (val && !opcoes.includes(val)) { errors.push({ campo, mensagem: `Valor '${val}' não permitido. Opções: ${opcoes.join(', ')}`, regra: 'REGRA_ENUM' }); }
  ```
- **validadore(s)** — `src/schemas/esocial/index.ts`
  ```
  ValidationResult> = {
  ```
- **validarEvento(tipo: string, dados: ESocialData)** — `src/schemas/esocial/index.ts`
  ```
  const fn = validadores[tipo]; if (!fn) { return { valid: false, errors: [ { campo: 'tpEvento', mensagem: `Validador não encontrado para ${tipo}. Verifique se este evento é suportado.`, regra: 'REGRA_TIPO_EVENTO', }, ], warnings: [], }; } return fn(dados);
  ```
- **validarTrabalhador(dados: ESocialData, errors: ValidationError[])** — `src/schemas/esocial/naoPeriodicosValidators.ts`
  ```
  required(dados.cpfTrab, 'cpfTrab', errors); cpfValido(dados.cpfTrab as string, 'cpfTrab', errors);
  ```
- **validarS2190(dados: ESocialData)** — `src/schemas/esocial/naoPeriodicosValidators.ts`
  ```
  const errors: ValidationError[] = []; const warnings: ValidationWarning[] = []; validarTrabalhador(dados, errors); required(dados.dtAdm, 'dtAdm', errors); dataValida(dados.dtAdm as string, 'dtAdm', errors); naoFutura(dados.dtAdm, 'dtAdm', errors); if (dados.dtNascto !== undefined && dados.dtNascto !== null && dados.dtNascto !== '') { dataValida(dados.dtNascto as string, 'dtNascto', errors); ordemCronologica( dados.dtNascto, dados.dtAdm, 'dtAdm', 'Data de admissão não pode ser anterior à data de …
  ```
- **validarS2200(dados: ESocialData)** — `src/schemas/esocial/naoPeriodicosValidators.ts`
  ```
  const errors: ValidationError[] = []; const warnings: ValidationWarning[] = []; validarTrabalhador(dados, errors); required(dados.nmTrab, 'nmTrab', errors); maxLen(dados.nmTrab as string, 70, 'nmTrab', errors); required(dados.dtAdm, 'dtAdm', errors); dataValida(dados.dtAdm as string, 'dtAdm', errors); naoFutura(dados.dtAdm, 'dtAdm', errors); // Data de nascimento: consistência com a admissão + idade mínima constitucional. if (dados.dtNascto !== undefined && dados.dtNascto !== null && dados.dtNas …
  ```
- **validarS2205(dados: ESocialData)** — `src/schemas/esocial/naoPeriodicosValidators.ts`
  ```
  const errors: ValidationError[] = []; const warnings: ValidationWarning[] = []; validarTrabalhador(dados, errors); if (dados.dtAlteracao !== undefined && dados.dtAlteracao !== null && dados.dtAlteracao !== '') { dataValida(dados.dtAlteracao as string, 'dtAlteracao', errors); } else { warnings.push({ campo: 'dtAlteracao', mensagem: 'Data de alteração não informada' }); } if (dados.nmTrab !== undefined && dados.nmTrab !== null && dados.nmTrab !== '') { maxLen(dados.nmTrab as string, 70, 'nmTrab', …
  ```
- **validarS2206(dados: ESocialData)** — `src/schemas/esocial/naoPeriodicosValidators.ts`
  ```
  const errors: ValidationError[] = []; const warnings: ValidationWarning[] = []; validarTrabalhador(dados, errors); required(dados.dtAlteracao, 'dtAlteracao', errors); dataValida(dados.dtAlteracao as string, 'dtAlteracao', errors); if (dados.codCBO !== undefined && dados.codCBO !== null && dados.codCBO !== '') { if (!/^\d{6}$/.test(String(dados.codCBO))) { errors.push({ campo: 'codCBO', mensagem: 'CBO deve conter exatamente 6 dígitos', regra: 'REGRA_CBO', }); } } if (dados.vrSalFx !== undefined & …
  ```
- **validarS2230(dados: ESocialData)** — `src/schemas/esocial/naoPeriodicosValidators.ts`
  ```
  const errors: ValidationError[] = []; const warnings: ValidationWarning[] = []; validarTrabalhador(dados, errors); required(dados.codMotAfast, 'codMotAfast', errors); required(dados.dtIniAfast, 'dtIniAfast', errors); dataValida(dados.dtIniAfast as string, 'dtIniAfast', errors); if (dados.dtTermAfast !== undefined && dados.dtTermAfast !== null && dados.dtTermAfast !== '') { dataValida(dados.dtTermAfast as string, 'dtTermAfast', errors); ordemCronologica( dados.dtIniAfast, dados.dtTermAfast, 'dtTe …
  ```
- **validarS2299(dados: ESocialData)** — `src/schemas/esocial/naoPeriodicosValidators.ts`
  ```
  const errors: ValidationError[] = []; const warnings: ValidationWarning[] = []; validarTrabalhador(dados, errors); required(dados.dtDeslig, 'dtDeslig', errors); dataValida(dados.dtDeslig as string, 'dtDeslig', errors); if (dados.dtAdm !== undefined && dados.dtAdm !== null && dados.dtAdm !== '') { ordemCronologica( dados.dtAdm, dados.dtDeslig, 'dtDeslig', 'Data de desligamento não pode ser anterior à data de admissão', errors ); } if (dados.mtvDeslig !== undefined && dados.mtvDeslig !== null && d …
  ```
- **validarS2300(dados: ESocialData)** — `src/schemas/esocial/naoPeriodicosValidators.ts`
  ```
  const errors: ValidationError[] = []; const warnings: ValidationWarning[] = []; validarTrabalhador(dados, errors); required(dados.dtInicio, 'dtInicio', errors); dataValida(dados.dtInicio as string, 'dtInicio', errors); if (dados.codCateg !== undefined && dados.codCateg !== null && dados.codCateg !== '') { // Categorias TSVE ficam na faixa 7xx/9xx da Tabela 1 do eSocial. if (!/^\d{3}$/.test(String(dados.codCateg))) { errors.push({ campo: 'codCateg', mensagem: 'Código de categoria deve ter 3 dígit …
  ```
- **validarS2306(dados: ESocialData)** — `src/schemas/esocial/naoPeriodicosValidators.ts`
  ```
  const errors: ValidationError[] = []; const warnings: ValidationWarning[] = []; validarTrabalhador(dados, errors); if (dados.dtAlteracao !== undefined && dados.dtAlteracao !== null && dados.dtAlteracao !== '') { dataValida(dados.dtAlteracao as string, 'dtAlteracao', errors); } else { warnings.push({ campo: 'dtAlteracao', mensagem: 'Data de alteração não informada' }); } if (dados.codCBO !== undefined && dados.codCBO !== null && dados.codCBO !== '') { if (!/^\d{6}$/.test(String(dados.codCBO))) { …
  ```
- **validarS2399(dados: ESocialData)** — `src/schemas/esocial/naoPeriodicosValidators.ts`
  ```
  const errors: ValidationError[] = []; const warnings: ValidationWarning[] = []; validarTrabalhador(dados, errors); required(dados.dtTerm, 'dtTerm', errors); dataValida(dados.dtTerm as string, 'dtTerm', errors); if (dados.dtInicio !== undefined && dados.dtInicio !== null && dados.dtInicio !== '') { ordemCronologica( dados.dtInicio, dados.dtTerm, 'dtTerm', 'Data de término não pode ser anterior à data de início', errors ); } if (dados.mtvDesligTSV !== undefined && dados.mtvDesligTSV !== null && da …
  ```
- **validarS2400(dados: ESocialData)** — `src/schemas/esocial/naoPeriodicosValidators.ts`
  ```
  const errors: ValidationError[] = []; const warnings: ValidationWarning[] = []; validarTrabalhador(dados, errors); if (dados.nmBenefic !== undefined && dados.nmBenefic !== null && dados.nmBenefic !== '') { maxLen(dados.nmBenefic as string, 70, 'nmBenefic', errors); } if (dados.dtNascto !== undefined && dados.dtNascto !== null && dados.dtNascto !== '') { dataValida(dados.dtNascto as string, 'dtNascto', errors); naoFutura(dados.dtNascto, 'dtNascto', errors); } if (dados.sexo !== undefined && dados …
  ```
- **validarS3000(dados: ESocialData)** — `src/schemas/esocial/naoPeriodicosValidators.ts`
  ```
  const errors: ValidationError[] = []; const warnings: ValidationWarning[] = []; required(dados.nrRecEvt, 'nrRecEvt', errors); maxLen(dados.nrRecEvt as string, 40, 'nrRecEvt', errors); required(dados.tpEvt, 'tpEvt', errors); if (dados.tpEvt !== undefined && dados.tpEvt !== null && dados.tpEvt !== '') { // Apenas eventos não periódicos e periódicos podem ser excluídos via S-3000. if (!/^S-\d{4}$/.test(String(dados.tpEvt))) { errors.push({ campo: 'tpEvt', mensagem: 'Tipo de evento deve seguir o pad …
  ```
- **validarS1298(dados: ESocialData)** — `src/schemas/esocial/periodicosValidators.ts`
  ```
  const errors: ValidationError[] = []; const warnings: ValidationWarning[] = []; // ── ideEmpregador ──────────────────────────────────────────────────── required(dados.tpInsc, 'ideEmpregador.tpInsc', errors); enumValido(String(dados.tpInsc), ['1', '2', '3', '4', '5', '6'], 'ideEmpregador.tpInsc', errors); required(dados.nrInsc, 'ideEmpregador.nrInsc', errors); if (dados.tpInsc === 1) cnpjValido(String(dados.nrInsc ?? ''), 'ideEmpregador.nrInsc', errors); if (dados.tpInsc === 2) cpfValido(String( …
  ```
- **validarS1299(dados: ESocialData)** — `src/schemas/esocial/periodicosValidators.ts`
  ```
  const errors: ValidationError[] = []; const warnings: ValidationWarning[] = []; // ── ideEmpregador ──────────────────────────────────────────────────── required(dados.tpInsc, 'ideEmpregador.tpInsc', errors); enumValido(String(dados.tpInsc), ['1', '2', '3', '4', '5', '6'], 'ideEmpregador.tpInsc', errors); required(dados.nrInsc, 'ideEmpregador.nrInsc', errors); if (dados.tpInsc === 1) cnpjValido(String(dados.nrInsc ?? ''), 'ideEmpregador.nrInsc', errors); // ── ideEvento ───────────────────────── …
  ```
- **validarS5001(dados: ESocialData)** — `src/schemas/esocial/periodicosValidators.ts`
  ```
  const errors: ValidationError[] = []; const warnings: ValidationWarning[] = []; // ── IDEEvento ───────────────────────────────────────────────────────── required(dados.tpInsc, 'IDEEvento.tpInsc', errors); enumValido(String(dados.tpInsc), ['1', '2'], 'IDEEvento.tpInsc', errors); required(dados.nrInsc, 'IDEEvento.nrInsc', errors); if (dados.tpInsc === 1) cnpjValido(String(dados.nrInsc ?? ''), 'IDEEvento.nrInsc', errors); required(dados.perApur, 'IDEEvento.perApur', errors); if (typeof dados.perAp …
  ```
- **validarS5011(dados: ESocialData)** — `src/schemas/esocial/periodicosValidators.ts`
  ```
  const errors: ValidationError[] = []; const warnings: ValidationWarning[] = []; // ── IDEEvento ───────────────────────────────────────────────────────── required(dados.tpInsc, 'IDEEvento.tpInsc', errors); enumValido(String(dados.tpInsc), ['1'], 'IDEEvento.tpInsc', errors); required(dados.nrInsc, 'IDEEvento.nrInsc', errors); cnpjValido(String(dados.nrInsc ?? ''), 'IDEEvento.nrInsc', errors); required(dados.perApur, 'IDEEvento.perApur', errors); if (typeof dados.perApur === 'string' && !/^\d{4}-( …
  ```
- **competenciaValida(val: unknown, campo: string, errors: ValidationError[])** — `src/schemas/esocial/periodicosValidators.ts`
  ```
  if (typeof val === 'string' && !COMPETENCIA_RE.test(val)) { errors.push({ campo, mensagem: `${campo} deve estar no formato AAAA-MM`, regra: 'REGRA_PERIODO', }); }
  ```
- **validarInscricao(dados: ESocialData, errors: ValidationError[], campoTp = 'tpInsc', campoNr = 'nrInsc')** — `src/schemas/esocial/periodicosValidators.ts`
  ```
  required(dados[campoTp], campoTp, errors); enumValido(String(dados[campoTp] ?? ''), ['1', '2', '3', '4', '5', '6'], campoTp, errors); required(dados[campoNr], campoNr, errors); if (Number(dados[campoTp]) === 1) cnpjValido(String(dados[campoNr] ?? ''), campoNr, errors); if (Number(dados[campoTp]) === 2) cpfValido(String(dados[campoNr] ?? ''), campoNr, errors);
  ```
- **validarS1000(dados: ESocialData)** — `src/schemas/esocial/periodicosValidators.ts`
  ```
  const errors: ValidationError[] = []; const warnings: ValidationWarning[] = []; validarInscricao(dados, errors); required(dados.nmRazao, 'nmRazao', errors); maxLen(String(dados.nmRazao ?? ''), 115, 'nmRazao', errors); required(dados.classTrib, 'classTrib', errors); maxLen(String(dados.classTrib ?? ''), 2, 'classTrib', errors); // Indicadores binários obrigatórios (0 = não, 1 = sim) for (const campo of ['indCoop', 'indConstr', 'indDesFolha', 'indOptRegEletron'] as const) { required(dados[campo], …
  ```
- **validarS1005(dados: ESocialData)** — `src/schemas/esocial/periodicosValidators.ts`
  ```
  const errors: ValidationError[] = []; const warnings: ValidationWarning[] = []; validarInscricao(dados, errors); required(dados.iniValid, 'iniValid', errors); competenciaValida(dados.iniValid, 'iniValid', errors); required(dados.cnaePrep, 'cnaePrep', errors); if (dados.cnaePrep !== undefined && dados.cnaePrep !== null && dados.cnaePrep !== '') { if (!/^\d{7}$/.test(String(dados.cnaePrep))) { errors.push({ campo: 'cnaePrep', mensagem: 'CNAE preponderante deve ter exatamente 7 dígitos', regra: 'RE …
  ```
- **validarS1010(dados: ESocialData)** — `src/schemas/esocial/periodicosValidators.ts`
  ```
  const errors: ValidationError[] = []; const warnings: ValidationWarning[] = []; required(dados.codRubr, 'codRubr', errors); maxLen(String(dados.codRubr ?? ''), 30, 'codRubr', errors); required(dados.ideTabRubr, 'ideTabRubr', errors); maxLen(String(dados.ideTabRubr ?? ''), 8, 'ideTabRubr', errors); required(dados.iniValid, 'iniValid', errors); competenciaValida(dados.iniValid, 'iniValid', errors); required(dados.dscRubr, 'dscRubr', errors); maxLen(String(dados.dscRubr ?? ''), 100, 'dscRubr', erro …
  ```
- **validarS1020(dados: ESocialData)** — `src/schemas/esocial/periodicosValidators.ts`
  ```
  const errors: ValidationError[] = []; const warnings: ValidationWarning[] = []; required(dados.codLotacao, 'codLotacao', errors); maxLen(String(dados.codLotacao ?? ''), 30, 'codLotacao', errors); required(dados.iniValid, 'iniValid', errors); competenciaValida(dados.iniValid, 'iniValid', errors); // tpLotacao conforme Tabela 10 do eSocial (01..10, 21..24, 90..91) required(dados.tpLotacao, 'tpLotacao', errors); enumValido( String(dados.tpLotacao ?? ''), ['01', '02', '03', '04', '05', '06', '07', ' …
  ```
- **validarS1070(dados: ESocialData)** — `src/schemas/esocial/periodicosValidators.ts`
  ```
  const errors: ValidationError[] = []; const warnings: ValidationWarning[] = []; // tpProc: 1=administrativo, 2=judicial, 3=judicial do trabalhador required(dados.tpProc, 'tpProc', errors); enumValido(String(dados.tpProc ?? ''), ['1', '2', '3'], 'tpProc', errors); required(dados.nrProc, 'nrProc', errors); maxLen(String(dados.nrProc ?? ''), 21, 'nrProc', errors); required(dados.iniValid, 'iniValid', errors); competenciaValida(dados.iniValid, 'iniValid', errors); // indAutoria: 1=próprio contribuin …
  ```
- **validarS1200(dados: ESocialData)** — `src/schemas/esocial/periodicosValidators.ts`
  ```
  const errors: ValidationError[] = []; const warnings: ValidationWarning[] = []; required(dados.perApur, 'perApur', errors); competenciaValida(dados.perApur, 'perApur', errors); required(dados.cpfTrab, 'cpfTrab', errors); cpfValido(String(dados.cpfTrab ?? ''), 'cpfTrab', errors); if (!Array.isArray(dados.dmDev) || dados.dmDev.length === 0) { errors.push({ campo: 'dmDev', mensagem: 'dmDev deve ser uma lista com ao menos um demonstrativo', regra: 'REGRA_ESTRUTURA', }); return { valid: false, errors …
  ```
- **validarS1210(dados: ESocialData)** — `src/schemas/esocial/periodicosValidators.ts`
  ```
  const errors: ValidationError[] = []; const warnings: ValidationWarning[] = []; required(dados.perApur, 'perApur', errors); competenciaValida(dados.perApur, 'perApur', errors); required(dados.cpfTrab, 'cpfTrab', errors); cpfValido(String(dados.cpfTrab ?? ''), 'cpfTrab', errors); if (!Array.isArray(dados.infoPgto) || dados.infoPgto.length === 0) { errors.push({ campo: 'infoPgto', mensagem: 'infoPgto deve ser uma lista com ao menos um pagamento', regra: 'REGRA_ESTRUTURA', }); return { valid: false …
  ```
- **validarS1260(dados: ESocialData)** — `src/schemas/esocial/periodicosValidators.ts`
  ```
  const errors: ValidationError[] = []; const warnings: ValidationWarning[] = []; required(dados.perApur, 'perApur', errors); competenciaValida(dados.perApur, 'perApur', errors); required(dados.nrInsc, 'nrInsc', errors); // indComerc conforme Tabela 13 — 1 não é código válido para este evento required(dados.indComerc, 'indComerc', errors); enumValido(String(dados.indComerc ?? ''), ['2', '3', '5', '6', '7', '8', '9'], 'indComerc', errors); required(dados.vrTotCom, 'vrTotCom', errors); if (dados.vrT …
  ```
- **validarS1270(dados: ESocialData)** — `src/schemas/esocial/periodicosValidators.ts`
  ```
  const errors: ValidationError[] = []; const warnings: ValidationWarning[] = []; required(dados.perApur, 'perApur', errors); competenciaValida(dados.perApur, 'perApur', errors); required(dados.nrInsc, 'nrInsc', errors); required(dados.codLotacao, 'codLotacao', errors); maxLen(String(dados.codLotacao ?? ''), 30, 'codLotacao', errors); return { valid: errors.length === 0, errors, warnings };
  ```
- **validarS1280(dados: ESocialData)** — `src/schemas/esocial/periodicosValidators.ts`
  ```
  const errors: ValidationError[] = []; const warnings: ValidationWarning[] = []; required(dados.perApur, 'perApur', errors); competenciaValida(dados.perApur, 'perApur', errors); // indSubstPatr: 1=integral, 2=proporcional if (dados.indSubstPatr !== undefined && dados.indSubstPatr !== null && dados.indSubstPatr !== '') { enumValido(String(dados.indSubstPatr), ['1', '2'], 'indSubstPatr', errors); } if (dados.percRedContrib !== undefined && dados.percRedContrib !== null && dados.percRedContrib !== ' …
  ```
- **validarRubricaESocial(rubrica: ESocialData)** — `src/schemas/esocial/rubricaValidator.ts`
  ```
  const errors: ValidationError[] = []; required(rubrica.codigo, 'codigo', errors); required(rubrica.descricao, 'descricao', errors); required(rubrica.tipo, 'tipo', errors); enumValido(rubrica.tipo as string, ['provento', 'desconto', 'informativa', 'informativo'], 'tipo', errors); // Validação contra rubricas padrão (se o código for um dos conhecidos) const padrao = RUBRICAS_PADRAO.find((r) => r.codigo === rubrica.codigo); if (padrao) { const norm = (t: unknown) => (t === 'informativa' ? 'informat …
  ```
- **validarS2210(dados: ESocialData)** — `src/schemas/esocial/sstValidators.ts`
  ```
  const errors: ValidationError[] = []; const warnings: ValidationWarning[] = []; required(dados.cpfTrab, 'cpfTrab', errors); cpfValido(dados.cpfTrab as string, 'cpfTrab', errors); required(dados.dtAcid, 'dtAcid', errors); dataValida(dados.dtAcid as string, 'dtAcid', errors); required(dados.tpAcid, 'tpAcid', errors); enumValido(dados.tpAcid?.toString(), ['1', '2', '3'], 'tpAcid', errors); required(dados.hrAcid, 'hrAcid', errors); if (presente(dados.hrAcid) && !HORA_RE.test(String(dados.hrAcid))) { …
  ```
- **validarS2220(dados: ESocialData)** — `src/schemas/esocial/sstValidators.ts`
  ```
  const errors: ValidationError[] = []; const warnings: ValidationWarning[] = []; required(dados.cpfTrab, 'cpfTrab', errors); cpfValido(dados.cpfTrab as string, 'cpfTrab', errors); required(dados.dtExame, 'dtExame', errors); dataValida(dados.dtExame as string, 'dtExame', errors); required(dados.tpExame, 'tpExame', errors); enumValido(dados.tpExame?.toString(), ['0', '1', '2', '3', '4', '9'], 'tpExame', errors); const exame = ts(dados.dtExame); if (exame !== null && exame > Date.now() + 86_400_000) …
  ```
- **validarS2240(dados: ESocialData)** — `src/schemas/esocial/sstValidators.ts`
  ```
  const errors: ValidationError[] = []; const warnings: ValidationWarning[] = []; required(dados.cpfTrab, 'cpfTrab', errors); cpfValido(dados.cpfTrab as string, 'cpfTrab', errors); required(dados.dtIniCondic, 'dtIniCondic', errors); dataValida(dados.dtIniCondic as string, 'dtIniCondic', errors); if (presente(dados.dtFimCondic)) { dataValida(dados.dtFimCondic as string, 'dtFimCondic', errors); const ini = ts(dados.dtIniCondic); const fim = ts(dados.dtFimCondic); if (ini !== null && fim !== null && …
  ```
- **cancelar(id: string, empresaId: string)** — `src/services/admissaoService.ts`
  ```
  if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant'); // Concluída já gerou colaborador ativo — cancelar pela etapa deixaria o // vínculo vivo. Reversão de colaborador é processo próprio (desligamento). const adm = await this.buscarPorId(id, empresaId); if (adm?.etapa === 'concluida') { throw new Error( 'Admissão já concluída — o colaborador criado permanece ativo; use desligamento para revertê-lo.' ); } return this.atualizar(id, { etapa: 'cancelada' }, empresaId);
  ```
- **validarDocumento(id: string, validado: boolean, empresaId: string)** — `src/services/afastamentoService.ts`
  ```
  if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant'); // documentos_afastamento não carrega empresa_id: escopamos pelo pai — fail closed. const { data: doc } = await supabase .from('documentos_afastamento') .select(sel('afastamento_id')) .eq('id', id) .maybeSingle<{ afastamento_id: string }>(); if (!doc?.afastamento_id) throw new Error('Documento não encontrado'); const { data: af } = await supabase .from('afastamentos') .select(sel('empresa_id')) .eq('id', doc.afa …
  ```
- **calcularDias(inicio: string, fim: string)** — `src/services/afastamentoService.ts`
  ```
  if (!inicio || !fim) return 0; const start = new Date(inicio); const end = new Date(fim); if (isNaN(start.getTime()) || isNaN(end.getTime())) return 0; start.setHours(0, 0, 0, 0); end.setHours(0, 0, 0, 0); const diffMs = end.getTime() - start.getTime(); const days = Math.ceil(diffMs / (1000 * 60 * 60 * 24)) + 1; return days > 0 ? days : 0;
  ```
- **calcularDistribuicaoDias(diasTotais: number, tipo: string, configs: ConfigAfastamentoRow[])** — `src/services/afastamentoService.ts`
  ```
  const config = configs.find((c) => c.tipo === tipo); const tiposComLimite = ['doenca', 'acidente_trabalho', 'acidente_trajeto']; const maxEmpresa = config?.dias_empresa_maximo ?? (tiposComLimite.includes(tipo) ? 15 : 0); if (maxEmpresa === 0) return { empresa: diasTotais, inss: 0 }; if (diasTotais <= maxEmpresa) return { empresa: diasTotais, inss: 0 }; return { empresa: maxEmpresa, inss: diasTotais - maxEmpresa };
  ```
- **cancel()** — `src/services/assistenteIAService.ts`
  ```
  cancelActiveRequest(); loggerService.info('[ASSISTENTE_IA] Request cancelada pelo usuário');
  ```
- **validateMessage(text: string)** — `src/services/assistenteIAService.ts`
  ```
  ok: boolean; reason?: string
  ```
- **validarPotencialAvaliacao(params: { feedbackId: string; idOperacao: string; observacao?: string | null })** — `src/services/avaliacaoService.ts`
  ```
  exigirEscritaOperacional('Validar potencial', { feedback_id: params.feedbackId }); const { data, error } = await (supabase as any).rpc('validar_potencial_avaliacao', { p_feedback_id: params.feedbackId, p_idempotencia: params.idOperacao, p_observacao: params.observacao ?? null, }); if (error) throw error; const confirmado = exigirOk( data as { ok?: boolean; validacao_id?: string; versao_avaliacao?: string; potencial_validado?: number; idempotente?: boolean; } | null, 'a validação do Potencial' ); …
  ```
- **podeAprovarColaborador(colaboradorId: string)** — `src/services/avaliacaoService.ts`
  ```
  const id = String(colaboradorId ?? '').trim(); if (!id) return false; const { data, error } = await (supabase as any).rpc('pode_aprovar_colaborador', { p_colaborador_id: id, }); if (error) throw error; return data === true;
  ```
- **calcularCustoMensal(colaboradorId: string, diasUteis = 22)** — `src/services/calculoBeneficiosService.ts`
  ```
  // O limite de 6% so fecha com o salario REAL: a view devolveria NULL // para quem nao gere o RH. A RPC recusa sem permissao. const empresaId = (await supabase.from('v_colaboradores_pii_projetada').select('empresa_id').eq('id', colaboradorId).single()).data ?.empresa_id || ''; const { data: rh, error: colabError } = await supabase.rpc('rpc_colaboradores_rh', { _empresa_id: empresaId, }); const colab = rh?.find((c) => c.id === colaboradorId) ?? null; if (colabError) throw colabError; const salari …
  ```
- **calcularCredito(beneficioId: string, diasTrabalhados = 22)** — `src/services/calculoBeneficiosService.ts`
  ```
  const { data: beneficio, error } = await supabase .from('beneficios') .select('valor, tipo') .eq('id', beneficioId) .single(); if (error) throw error; const valor = beneficio?.valor || 0; // Se for mensal (valor alto), retorna o valor cheio, senão calcula proporcional if (valor < 100) { return valor * diasTrabalhados; } return valor;
  ```
- **calcularCoparticipacao(colaboradorId: string, mesReferencia: string)** — `src/services/calculoBeneficiosService.ts`
  ```
  // `beneficiarios_plano` é o vínculo plano↔dependente e não guarda // competência (`mes_referencia`) nem valor: quem cobra coparticipação é o // plano do titular (`planos_saude.coparticipacao_teto`). O parâmetro fica // no contrato porque a competência segue sendo o recorte do RH. void mesReferencia; const { data, error } = await supabase .from('planos_saude') .select('valor_mensal, percentual_colaborador') .eq('colaborador_id', colaboradorId) .eq('ativo', true); if (error) throw error; return ( …
  ```
- **calcularCustosEmpresa(empresaId: string, mesReferencia: string)** — `src/services/calculoBeneficiosService.ts`
  ```
  // `beneficios_colaborador` não embute `beneficios` (a ligação é por // `tipos_beneficio`) e o custo da empresa é dividido no próprio catálogo: // o que sobra de `valor` depois da parte do colaborador. void mesReferencia; const { data: catalogo, error: erroCatalogo } = await supabase .from('beneficios') .select('id, valor, valor_colaborador, tipo') .eq('empresa_id', empresaId) .eq('tipo', 'plano_saude') .eq('ativo', true); if (erroCatalogo) throw erroCatalogo; const adesoes = await contarAdesoes …
  ```
- **calcularPremioMedio(empresaId: string)** — `src/services/calculoBeneficiosService.ts`
  ```
  const { data, error } = await supabase .from('beneficios') .select('id, valor, tipo') .eq('empresa_id', empresaId) .eq('tipo', 'seguro_vida'); if (error) throw error; if (!data || data.length === 0) return 0; const adesoes = await contarAdesoesAtivasPorCodigo(data.map((b) => String(b.tipo ?? ''))); let totalPremiums = 0; let totalParticipants = 0; for (const beneficio of data) { const count = adesoes.get(String(beneficio.tipo ?? '')) ?? 0; if (count > 0) { totalPremiums += (beneficio.valor || 0) …
  ```
- **generateCNAB240Real(empresaId: string, folhaId: string)** — `src/services/cnabLayoutService.ts`
  ```
  return cnabService.generateCNAB240(empresaId, folhaId);
  ```
- **generateCNAB240(empresaId: string, folhaId: string)** — `src/services/cnabService.ts`
  ```
  const config = await this.getConfig(empresaId); if (!config) throw new Error('Configuração CNAB não encontrada para esta empresa.'); // Idempotency guard (C46/C47): reject if a remessa already exists in 'enviado' // status for this folha to prevent double-payment. Allow recovery if 'pendente' // (previous attempt failed before sending). const { data: existingRemessa } = await (supabase.from('cnab_remessas') as unknown as QueryBuilderType) .select('id, status, arquivo_remessa') .eq('empresa_id', …
  ```
- **generateCNAB240ViaEdge(empresaId: string, folhaId: string)** — `src/services/cnabService.ts`
  ```
  const config = await this.getConfig(empresaId); if (!config) throw new Error('Configuração CNAB não encontrada para esta empresa.'); const dataPagamento = formatDateLocalISO(new Date()); const favorecidos = await montarFavorecidosRemessa(folhaId, dataPagamento); let reserva; try { reserva = await edgeFunctionsService.cnabRemessa({ empresaId, bancoCodigo: config.banco_codigo, itens: favorecidos, // Clique repetido na mesma folha devolve a mesma remessa em vez de // reservar um segundo sequencial. …
  ```
- **generatePIXBatch(empresaId: string, folhaId: string)** — `src/services/cnabService.ts`
  ```
  // Idempotência (BUG-2.5): o CSV PIX pagável fica registrado em pix_lotes // igual ao CNAB240 — um lote por (empresa, folha). Remessa finalizada é // reutilizada; uma segunda geração nunca cria arquivo paralelo. const { data: existingLote } = await (supabase.from('pix_lotes') as unknown as QueryBuilderType) .select('id, status, arquivo_lote') .eq('empresa_id', empresaId) .eq('folha_id', folhaId) .maybeSingle(); if (existingLote) { const rec = existingLote as { id: string; status: string; arquivo …
  ```
- **generateCNAB400(empresaId: string, folhaId: string, opts: { banco_codigo?: string; convenio?: string; nome_empresa?: string } = {})** — `src/services/cnabService.ts`
  ```
  // ── 1. Carregar config ──────────────────────────────────────────── const config = opts.banco_codigo ? { banco_codigo: opts.banco_codigo, convenio: opts.convenio ?? '', nome_empresa: opts.nome_empresa ?? '', agencia: '', agencia_digito: '', conta: '', conta_digito: '', } : await this.getConfig(empresaId); if (!config) throw new Error('Configuração CNAB não encontrada.'); // ── 2. Idempotency: se já enviado, retorna arquivo existente ─────── const { data: existingRemessa } = await (supabase.fro …
  ```
- **obterValoresCamposCustomizados(colaboradorId: string)** — `src/services/colaboradorDetalhesService.ts`
  ```
  const { data, error } = await supabase .from('valores_campos_customizados') .select('*') .eq('colaborador_id', colaboradorId); if (error) throw error; return data || [];
  ```
- **salvarValorCampoCustomizado(campoId: string, colaboradorId: string, valor: string)** — `src/services/colaboradorDetalhesService.ts`
  ```
  const { data, error } = await supabase .from('valores_campos_customizados') .upsert( validateTablePayload( 'valores_campos_customizados', { campo_customizado_id: campoId, colaborador_id: colaboradorId, valor }, 'colaboradorDetalhesService:valores_campos_customizados' ), { onConflict: 'campo_customizado_id,colaborador_id' } ) .select() .maybeSingle(); if (error) throw error; return data;
  ```
- **progressoParcelas(c: Pick<Consignado, 'parcelas_pagas' | 'numero_parcelas'>)** — `src/services/consignadoService.ts`
  ```
  if (!c.numero_parcelas) return 0; return Math.round(((c.parcelas_pagas ?? 0) / c.numero_parcelas) * 100);
  ```
- **registrarParcelaPaga(c: Consignado)** — `src/services/consignadoService.ts`
  ```
  const pagas = (c.parcelas_pagas ?? 0) + 1; if (pagas > c.numero_parcelas) { throw new Error('Todas as parcelas já foram registradas.'); } const { error } = await supabase .from('emprestimos_consignados') .update({ parcelas_pagas: pagas, status: pagas === c.numero_parcelas ? 'quitado' : c.status }) .eq('id', c.id); if (error) throw error;
  ```
- **valorSped(v: number)** — `src/services/contabilidadeService.ts`
  ```
  const n = Number.isFinite(v) ? v : 0; return n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  ```
- **gerarLancamentosFolha(empresaId: string, folhaId: string)** — `src/services/contabilidadeService.ts`
  ```
  try { // Fetch folha summary const { data: folha, error: fError } = await supabase .from('folhas_pagamento') .select('*') .eq('id', folhaId) .single(); if (fError) throw fError; // Fetch plano de contas const { data: plano, error: pError } = await supabase .from('plano_contas') .select('*') .eq('empresa_id', empresaId); if (pError) throw pError; const contaSalariosPagar = plano?.find((c) => c.codigo === '2.1.01.001'); const contaDespesaSalarios = plano?.find((c) => c.codigo === '3.1.01.001'); if …
  ```
- **gerarTemplateContrato(admissaoId: string)** — `src/services/contratacaoService.ts`
  ```
  const { data: admissao, error } = await supabase .from('admissoes') .select('*, empresa:empresas!admissoes_empresa_id_fkey(*)') .eq('id', admissaoId) .maybeSingle(); if (error) throw error; if (!admissao) throw new Error('Admissão não encontrada'); const empresa = admissao.empresa as unknown as Empresa; return ` <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 800px; margin: auto; padding: 40px; border: 1px solid #eee; background: #fff; border-radius: 8px; bo …
  ```
- **validarDocumento(admissaoId: string, docType: string, status: 'validado' | 'rejeitado', observacao?: string, empresaId?: string)** — `src/services/contratacaoService.ts`
  ```
  // Achado E51-026: a allowlist antiga (rg/cpf/titulo/reservista/ // comprovante_residencia/certidao/pis/cnh) não correspondia a nenhuma // coluna `checklist_*` real, nem aos `tipo` que o checklist de admissão // (DetalhesAdmissaoDialog) de fato envia — 4 dos 5 itens do checklist // (documentos pessoais, comprovante de endereço, exame admissional, // contrato assinado) sempre caíam nesse guard e retornavam "Tipo de // documento inválido" antes de tocar o banco; só `ctps` por coincidência // batia …
  ```
- **gerarPdf(admissao_id: string, template_id?: string)** — `src/services/contratoTemplateService.ts`
  ```
  const { data, error } = await supabase.functions.invoke('gerar-contrato-pdf', { body: { admissao_id, template_id }, }); if (error) throw error; return data as { contrato_id: string; template_id: string; template_nome: string; template_versao: number; path: string; hash: string; signed_url: string; };
  ```
- **gerarTokenAssinatura(contratoId: string, opts: { email?: string; cpf?: string; validadeDias?: number } = {})** — `src/services/contratoTemplateService.ts`
  ```
  token: string; url: string; expira_em: string
  ```
- **cancelarPropria(id: string)** — `src/services/despesaService.ts`
  ```
  const { data, error } = await supabase.rpc('cancelar_despesa_propria', { _despesa_id: id }); if (error) throw new Error(error.message || 'Falha ao cancelar a despesa'); return data as CancelarDespesaResult;
  ```
- **invalidateDomainCache(type?: DomainType)** — `src/services/dominioService.ts`
  ```
  if (type) { // Limpa também as chaves por exercício (`inss:2026`): invalidar o tipo // tem que valer para todas as faixas dele, não só para a entrada sem ano. for (const chave of Array.from(localCache.keys())) { if (chave === type || chave.startsWith(`${type}:`)) localCache.delete(chave); } } else { localCache.clear(); }
  ```
- **validateCPF(cpf: string)** — `src/services/encryptionService.ts`
  ```
  const cleanCPF = cpf.replace(/\D/g, ''); if (cleanCPF.length !== 11) return false; if (/^(\d)\1{10}$/.test(cleanCPF)) return false; // Validação dos dígitos verificadores let sum = 0; for (let i = 0; i < 9; i++) { sum += parseInt(cleanCPF[i]) * (10 - i); } let remainder = (sum * 10) % 11; if (remainder === 10 || remainder === 11) remainder = 0; if (remainder !== parseInt(cleanCPF[9])) return false; sum = 0; for (let i = 0; i < 10; i++) { sum += parseInt(cleanCPF[i]) * (11 - i); } remainder = (su …
  ```
- **validateCNPJ(cnpj: string)** — `src/services/encryptionService.ts`
  ```
  const cleanCNPJ = cnpj.replace(/\D/g, ''); if (cleanCNPJ.length !== 14) return false; if (/^(\d)\1{13}$/.test(cleanCNPJ)) return false; // Validação básica de dígitos verificadores // (implementação completa omitida para brevidade) return true;
  ```
- **validarAnteDeEnviar(tipoEvento: string, dados: Record<string, unknown>)** — `src/services/esocialService.ts`
  ```
  return validarEvento(tipoEvento, dados);
  ```
- **gerarEventosPeriodo(empresaId: string, competencia: string)** — `src/services/esocialService.ts`
  ```
  try { // esocial-fi-0595: nrInsc exige o CNPJ real do empregador (mesma // informação que criarEvento já busca para gerar o XML) — um pedaço do // UUID da empresa não é inscrição válida no eSocial. const { data: empresa, error: empresaError } = await supabase .from('empresas') .select('cnpj') .eq('id', empresaId) .maybeSingle(); if (empresaError) throw empresaError; const cnpjLimpo = (empresa?.cnpj ?? '').replace(/\D/g, ''); if (!cnpjLimpo) { throw new Error('Empresa sem CNPJ cadastrado — não é …
  ```
- **validateExportData(data: Record<string, unknown>[])** — `src/services/exportService.ts`
  ```
  if (!data || data.length === 0) { throw new Error('Nenhum dado disponível para exportação'); } // Verificação de integridade básica: garantir que todos os campos essenciais existem const sample = data[0]; const requiredKeys = ['colaborador', 'data']; const missingKeys = requiredKeys.filter((key) => !Object.keys(sample).includes(key)); if (missingKeys.length > 0) { loggerService.warn(`Aviso de integridade: Campos faltando no primeiro registro: ${missingKeys.join(', ')}`); } return true;
  ```
- **cancelar(id: string, empresaId: string, userId?: string)** — `src/services/feriasService.ts`
  ```
  if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant'); const { error } = await this.getQuery() .update({ cancelado: true, cancelado_em: new Date().toISOString(), cancelado_por: userId || null, status: 'cancelada', }) .eq('id', id) .eq('empresa_id', empresaId); if (error) throw error;
  ```
- **gerarPDF(medidaId: string)** — `src/services/medidasDisciplinaresService.ts`
  ```
  const { data, error } = await supabase.functions.invoke< Partial<MedidaPdfResultado> & { success?: boolean; error?: string } >('gerar-medida-disciplinar-pdf', { body: { medida_id: medidaId }, }); if (error) throw error; if (!data?.success) throw new Error(data?.error ?? 'Falha ao gerar documento'); if (!data.path || !data.hash || !data.signed_url) { throw new Error('Resposta incompleta ao gerar documento da medida disciplinar.'); } return { path: data.path, hash: data.hash, signed_url: data.sign …
  ```
- **aplicarIntegracao(medidaId: string)** — `src/services/medidasDisciplinaresService.ts`
  ```
  const { data, error } = await supabase.rpc('aplicar_medida_folha_ponto', { p_medida_id: medidaId, }); if (error) throw error; return data;
  ```
- **dataValidaIso(valor?: string | null)** — `src/services/onboardingJornadaService.ts`
  ```
  if (!valor) return undefined; const data = new Date(valor); return Number.isNaN(data.getTime()) ? undefined : formatDateLocalISO(data);
  ```
- **gerarGrades(planoId: string, numGrades: number, salarioBaseMenor?: number | null)** — `src/services/pcsService.ts`
  ```
  const { data, error } = await supabase.rpc('pcs_gerar_grades', { p_plano_id: planoId, p_num_grades: numGrades, p_salario_base_menor: salarioBaseMenor ?? undefined, }); if (error) throw error; return data ?? [];
  ```
- **validarBiometria(batidaId: string, colaboradorId: string, fotoBase64: string)** — `src/services/pontoService.ts`
  ```
  const { data, error } = await supabase.functions.invoke<ValidacaoBiometria>('validar-biometria', { body: { batidaId, colaboradorId, fotoBase64 }, }); if (error) throw error; if (!data) throw new Error('Nenhuma resposta recebida ao validar biometria.'); return data;
  ```
- **calcular(empresaId: string, competencia: string)** — `src/services/provisaoService.ts`
  ```
  const { data, error } = await supabase.functions.invoke<CalcularProvisoesResult>('calcular-provisoes', { body: { empresa_id: empresaId, competencia }, }); if (error) throw error; if (!data) throw new Error('Nenhuma resposta recebida ao calcular provisões.'); return data;
  ```
- **calcularEtapaDevida(aprovadas: Set<EtapaHomologacao>)** — `src/services/rescisaoService.ts`
  ```
  return SEQUENCIA_HOMOLOGACAO.find((e) => !aprovadas.has(e)) ?? null;
  ```
- **validarTransicao(id: string, novaEtapa: string, empresaId: string)** — `src/services/rescisaoService.ts`
  ```
  try { const { data: atual, error } = await supabase .from('desligamentos') .select('etapa, status') .eq('id', id) .eq('empresa_id', empresaId) .single(); if (error) throw new Error('Erro ao buscar dados do desligamento'); const indexAtual = ORDEM_ETAPAS.indexOf((atual.etapa || 'comunicacao') as DesligamentoEtapa); const indexNova = ORDEM_ETAPAS.indexOf(novaEtapa as DesligamentoEtapa); // Etapa fora do vocabulário é recusada aqui: indexOf devolve -1 e a // comparação abaixo deixaria passar qualqu …
  ```
- **calcularSLA(execucao: Execucao, etapa: Etapa)** — `src/services/workflowService.ts`
  ```
  const config = etapa.config ?? {}; const slaHoras = config.sla_horas ?? 48; const started = execucao.sla_iniciado_em ?? execucao.updated_at; const deadlineMs = new Date(started).getTime() + slaHoras * 60 * 60 * 1000; const nowMs = Date.now(); const hoursRemaining = (deadlineMs - nowMs) / (60 * 60 * 1000); return { expired: nowMs > deadlineMs, hoursRemaining: Math.round(hoursRemaining * 10) / 10, deadlineUtc: new Date(deadlineMs).toISOString(), };
  ```
- **round2(value: number)** — `src/services/folha/provisoesService.ts`
  ```
  return Math.round((value + Number.EPSILON) * 100) / 100;
  ```
- **calcularProvisaoColaborador(salarioBase: number)** — `src/services/folha/provisoesService.ts`
  ```
  const base = Number.isFinite(salarioBase) && salarioBase > 0 ? salarioBase : 0; const valor13 = round2(base / 12); const valorFerias = round2((base / 12) * (1 + TERCO_CONSTITUCIONAL)); const encargos = round2((valor13 + valorFerias) * ALIQUOTA_ENCARGOS_PROVISAO); return { valor_13_salario: valor13, valor_ferias: valorFerias, encargos_provisao: encargos, valor_total: round2(valor13 + valorFerias + encargos), };
  ```
- **totalizarProvisoes(linhas: ProvisaoListada[])** — `src/services/folha/provisoesService.ts`
  ```
  valor_13_salario: number; valor_ferias: number; encargos_provisao: number; valor_total: number;
  ```
- **calcularProvisoesMensais(empresaId: string, competencia: string)** — `src/services/folha/provisoesService.ts`
  ```
  if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant'); if (!competencia) throw new Error('competência obrigatória'); // Provisao e salario x 1/12 + terco: precisa do valor real. const { data: rh, error } = await supabase.rpc('rpc_colaboradores_rh', { _empresa_id: empresaId, }); const colaboradores = rh?.filter((c) => c.status === 'ativo'); if (error) throw error; if (!colaboradores) return undefined; for (const colaborador of colaboradores as Array<Record<string, un …
  ```
- **gerarToken(empresaId: string, unidade: string, nome: string)** — `src/services/relogio/coletoresService.ts`
  ```
  exigirEmpresa(empresaId); const { data, error } = await supabase.rpc('gerar_token_coletor_ponto', { _empresa_id: empresaId, _unidade: unidade.trim(), _nome: nome.trim(), }); if (error) throw error; const linha = Array.isArray(data) ? data[0] : null; if (!linha?.token) throw new Error('O banco não devolveu o token do coletor.'); return { dispositivo_id: linha.dispositivo_id, token: linha.token };
  ```
- **gerarCsvRegressoes(achados: RegressaoRls[])** — `src/services/seguranca/regressoesRlsService.ts`
  ```
  return toCsv( achados.map((l) => ({ scan_at: l.scan_at, tabela: l.tabela, policy_name: l.policy_name, cmd: l.cmd ?? '', motivo: l.motivo, })), COLUNAS_CSV, { delimiter: ';' } );
  ```
- **validarCaminhoDaEmpresa(caminho: string | null | undefined, empresaId: string | null | undefined)** — `src/services/trainingImages/paths.ts`
  ```
  if (!caminho || !empresaId) return false; if (!segmentoSeguro(empresaId)) return false; // Recusa navegação de diretório e segmentos vazios. if (caminho.includes('..') || caminho.includes('//') || caminho.startsWith('/')) return false; return empresaDoCaminho(caminho) === empresaId;
  ```
- **generate()** — `src/services/trainingImages/provider.ts`
  ```
  throw new TrainingImageIntegrationDisabledError();
  ```
- **validarArquivoDeCapa(arquivo: { mimeType?: string | null; tamanho: number })** — `src/services/trainingImages/storage.ts`
  ```
  const mime = String(arquivo.mimeType ?? '').toLowerCase(); if (!TRAINING_IMAGES_MIME_TYPES.includes(mime as (typeof TRAINING_IMAGES_MIME_TYPES)[number])) { throw new Error(`Formato de imagem não suportado: use ${TRAINING_IMAGES_MIME_TYPES.join(', ')}.`); } if (!Number.isFinite(arquivo.tamanho) || arquivo.tamanho <= 0) { throw new Error('Arquivo de imagem vazio.'); } if (arquivo.tamanho > TRAINING_IMAGES_LIMITE_BYTES) { throw new Error('Imagem acima do limite de 5 MB.'); }
  ```
- **gerarAfastamentosPDF(titulo: string, dados: AfastamentoPDFData[], filtros: { cid?: string; status?: string; tipo?: string } = {})** — `src/utils/afastamentoPDF.ts`
  ```
  try { const { default: jsPDF } = await import('jspdf'); const { default: autoTable } = await import('jspdf-autotable'); const doc = new jsPDF(); const pageWidth = doc.internal.pageSize.getWidth(); // Cabeçalho Profissional doc.setFillColor(240, 240, 240); doc.rect(0, 0, pageWidth, 40, 'F'); doc.setFontSize(22); doc.setTextColor(40, 40, 40); doc.setFont('helvetica', 'bold'); doc.text('ERP DP - Módulo de Afastamentos', 14, 20); doc.setFontSize(14); doc.setTextColor(100, 100, 100); doc.setFont('hel …
  ```
- **gerarAvisoFeriasPDF(input: AvisoFeriasInput)** — `src/utils/avisoFeriasPDF.ts`
  ```
  const { ferias, colaborador, empresa, assinatura } = input; const doc = new jsPDF({ unit: 'mm', format: 'a4' }); const pageWidth = doc.internal.pageSize.getWidth(); // Cabeçalho empresa doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.text((empresa?.razao_social || empresa?.nome_fantasia || 'EMPRESA').toUpperCase(), 14, 16); doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.text(`CNPJ: ${empresa?.cnpj || '—'}`, 14, 21); const endereco = [empresa?.logradouro, empresa?.numero, …
  ```
- **gerarComunicadoMTE(input: ComunicadoColetivasInput)** — `src/utils/comunicadoFeriasColetivasPDF.ts`
  ```
  const { coletiva, empresa, totalColaboradores } = input; const doc = baseDoc(); cabecalhoEmpresa(doc, empresa); const cidade = empresa.cidade || '__________'; const uf = empresa.uf || '__'; doc.setFont('helvetica', 'bold').setFontSize(12); doc.text('COMUNICADO DE FÉRIAS COLETIVAS — MTE/SRTE', 105, 45, { align: 'center' }); doc.setFont('helvetica', 'normal').setFontSize(9); doc.text('Fundamento legal: CLT arts. 139 a 141 (Decreto-Lei nº 5.452/1943)', 105, 50, { align: 'center', }); doc.setFontSiz …
  ```
- **gerarComunicadoSindicato(input: ComunicadoColetivasInput)** — `src/utils/comunicadoFeriasColetivasPDF.ts`
  ```
  const { coletiva, empresa, sindicato, totalColaboradores } = input; const doc = baseDoc(); cabecalhoEmpresa(doc, empresa); const cidade = empresa.cidade || '__________'; const uf = empresa.uf || '__'; doc.setFont('helvetica', 'bold').setFontSize(12); doc.text('COMUNICADO DE FÉRIAS COLETIVAS — SINDICATO', 105, 45, { align: 'center' }); doc.setFont('helvetica', 'normal').setFontSize(9); doc.text('Fundamento legal: CLT art. 139, §2º', 105, 50, { align: 'center' }); doc.setFontSize(10); doc.text(`${ …
  ```
- **gerarEventosSST(empresaId: string, dados: { acidente?: PayloadEvento; exame?: PayloadEvento; riscos?: PayloadEvento })** — `src/utils/esocialEventosSST.ts`
  ```
  // Mapeamento de eventos de Saúde e Segurança do Trabalho const eventos = []; if (dados.acidente) { eventos.push( await criarEvento({ empresa_id: empresaId, tipo_evento: 'S-2210', dados: dados.acidente, }) ); } if (dados.exame) { eventos.push( await criarEvento({ empresa_id: empresaId, tipo_evento: 'S-2220', dados: dados.exame, }) ); } if (dados.riscos) { eventos.push( await criarEvento({ empresa_id: empresaId, tipo_evento: 'S-2240', dados: dados.riscos, }) ); } return eventos;
  ```
- **gerarEventosSSTDaCompetencia(empresaId: string, competencia: string)** — `src/utils/esocialEventosSST.ts`
  ```
  try { const { inicio, fim } = intervaloCompetencia(competencia); const resultado: GerarEventosSSTResultado = { criados: 0, pulados: 0, invalidos: 0, erros: 0 }; const { data: incidentes, error: incErro } = await supabase .from('sst_incidentes') .select('id, colaborador_id, data_hora, tipo, local, descricao') .eq('empresa_id', empresaId) .gte('data_hora', inicio) .lt('data_hora', fim); if (incErro) throw incErro; const { data: asos, error: asoErro } = await supabase .from('asos') .select('id, col …
  ```
- **gerarXmlESocial({ tipo, dados, empresa, ambiente = '2' }: ESocialXmlParams)** — `src/utils/esocialXmlGenerator.ts`
  ```
  const now = new Date().toISOString(); const id = `ID1${(empresa.cnpj ?? '').replace(/\D/g, '').padStart(14, '0')}${now.replace(/[-T:.Z]/g, '').slice(0, 14)}`; let content: string; switch (tipo) { case 'S-1000': content = generateS1000(id, dados, empresa, ambiente); break; case 'S-2200': content = generateS2200(id, dados, empresa, ambiente); break; default: content = generateGeneric(id, tipo, dados, empresa, ambiente); } return `<?xml version="1.0" encoding="UTF-8"?> <eSocial xmlns="http://www.es …
  ```
- **generateS1000(id: string, dados: ESocialDados, empresa: ESocialXmlParams['empresa'], ambiente: string)** — `src/utils/esocialXmlGenerator.ts`
  ```
  return ` <evtInfoEmpregador Id="${id}"> <ideEvento> <tpAmb>${ambiente}</tpAmb> <procEmi>1</procEmi> <verProc>1.0.0</verProc> </ideEvento> <ideEmpregador> <tpInsc>1</tpInsc> <nrInsc>${(empresa.cnpj ?? '').replace(/\D/g, '')}</nrInsc> </ideEmpregador> <infoEmpregador> <inclusao> <idePeriodo> <iniValid>${dados.iniValid || '2023-01'}</iniValid> </idePeriodo> <infoCadastro> <nmRazao>${empresa.razao_social}</nmRazao> <classTrib>${dados.classTrib || '01'}</classTrib> <natJurid>${dados.natJurid || '2062 …
  ```
- **generateS2200(id: string, dados: ESocialDados, empresa: ESocialXmlParams['empresa'], ambiente: string)** — `src/utils/esocialXmlGenerator.ts`
  ```
  return ` <evtAdmissao Id="${id}"> <ideEvento> <indRetif>1</indRetif> <tpAmb>${ambiente}</tpAmb> <procEmi>1</procEmi> <verProc>1.0.0</verProc> </ideEvento> <ideEmpregador> <tpInsc>1</tpInsc> <nrInsc>${(empresa.cnpj ?? '').replace(/\D/g, '')}</nrInsc> </ideEmpregador> <trabalhador> <cpfTrab>${(dados.cpfTrab ?? '').replace(/\D/g, '')}</cpfTrab> <nmTrab>${dados.nmTrab}</nmTrab> <sexo>${dados.sexo || 'M'}</sexo> <racaCor>${dados.racaCor || '1'}</racaCor> <estCiv>${dados.estCiv || '1'}</estCiv> <grauI …
  ```
- **generateGeneric(id: string, _tipo: string, dados: ESocialDados, empresa: ESocialXmlParams['empresa'], ambiente: string)** — `src/utils/esocialXmlGenerator.ts`
  ```
  return ` <evento Id="${id}"> <ideEvento> <tpAmb>${ambiente}</tpAmb> <procEmi>1</procEmi> <verProc>1.0.0</verProc> </ideEvento> <ideEmpregador> <tpInsc>1</tpInsc> <nrInsc>${(empresa.cnpj ?? '').replace(/\D/g, '')}</nrInsc> </ideEmpregador> <dados> ${JSON.stringify(dados)} </dados> </evento>`;
  ```
- **gerarPDIPDF(colaborador: string, pdi: PDIData)** — `src/utils/evaluationPDF.ts`
  ```
  const { default: jsPDF } = await import('jspdf'); const { default: autoTable } = await import('jspdf-autotable'); const doc = new jsPDF(); const pw = doc.internal.pageSize.getWidth(); let y = 20; doc.setFontSize(14); doc.setFont('helvetica', 'bold'); doc.text('PLANO DE DESENVOLVIMENTO INDIVIDUAL (PDI)', pw / 2, y, { align: 'center' }); y += 12; doc.setFontSize(10); doc.setFont('helvetica', 'normal'); doc.text(`Colaborador: ${colaborador}`, 14, y); y += 6; doc.text(`Data de Emissão: ${new Date(). …
  ```
- **hasValidSignature(file: File, declaredType: SignedFileType)** — `src/utils/fileSignature.ts`
  ```
  const sigs = SIGNATURES[declaredType]; if (!sigs) return false; const header = await readHeader(file); return sigs.some((sig) => matches(header, sig));
  ```
- **formatCurrency(input: NumberInput, fallback = DEFAULT_FALLBACK)** — `src/utils/format.ts`
  ```
  const n = parseNumberSafe(input); if (n === null) return fallback; return new Intl.NumberFormat(LOCALE_BR, { style: 'currency', currency: 'BRL', minimumFractionDigits: 2, maximumFractionDigits: 2, }).format(n);
  ```
- **gerarPDFHolerite(h: HoleriteData)** — `src/utils/holeritePDF.ts`
  ```
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' }); const pw = doc.internal.pageSize.getWidth(); let y: number; // Header doc.setFillColor(30, 58, 138); doc.rect(0, 0, pw, 30, 'F'); doc.setTextColor(255, 255, 255); doc.setFontSize(16); doc.setFont('helvetica', 'bold'); doc.text('DEMONSTRATIVO DE PAGAMENTO', pw / 2, 12, { align: 'center' }); doc.setFontSize(10); doc.setFont('helvetica', 'normal'); doc.text(`Competência: ${h.competencia || 'N/A'}`, pw / 2, 22, { align: 'c …
  ```
- **validatePassword(password: string)** — `src/utils/passwordPolicy.ts`
  ```
  const errors: string[] = []; if (password.length < MIN_LENGTH) { errors.push(`Mínimo de ${MIN_LENGTH} caracteres`); } if (password.length > MAX_LENGTH) { errors.push(`Máximo de ${MAX_LENGTH} caracteres`); } if (!/[A-Z]/.test(password)) { errors.push('Pelo menos 1 letra maiúscula'); } if (!/[a-z]/.test(password)) { errors.push('Pelo menos 1 letra minúscula'); } if (!/[0-9]/.test(password)) { errors.push('Pelo menos 1 número'); } if (!/[^A-Za-z0-9]/.test(password)) { errors.push('Pelo menos 1 cara …
  ```
- **validatePasswordFull(password: string)** — `src/utils/passwordPolicy.ts`
  ```
  const base = validatePassword(password); if (!base.valid) return base; const { breached, count } = await checkPasswordBreach(password); const warnings: string[] = []; if (breached) { warnings.push(`Esta senha apareceu em ${count.toLocaleString('pt-BR')} vazamentos de dados. Considere usar outra.`); } return { ...base, warnings };
  ```
- **iniciaisDoNome(nome: string | null | undefined, alternativa = '—')** — `src/utils/pontoGeofencing.ts`
  ```
  const partes = String(nome ?? '') .trim() .split(/\s+/) .filter(Boolean); if (partes.length === 0) return alternativa; if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase(); return `${partes[0][0]}${partes[partes.length - 1][0]}`.toUpperCase();
  ```
- **validarSaldoFerias(params: { diasDireito: number; uso: UsoPeriodo; diasGozo: number; diasAbono: number; })** — `src/utils/regrasSolicitacaoFerias.ts`
  ```
  const { diasDireito, uso, diasGozo, diasAbono } = params; const saldo = diasDireito - uso.usado; if (diasGozo + diasAbono > saldo) { return `Dias de gozo + abono excedem o direito disponível no período (saldo ${Math.max(saldo, 0)} de ${diasDireito} dias).`; } const limiteAbono = Math.floor(diasDireito / 3); if (uso.abonoUsado + diasAbono > limiteAbono) { return `Abono pecuniário limitado a 1/3 do direito do período: ${limiteAbono} dias (já convertidos ${uso.abonoUsado}) — Art. 143 CLT.`; } if (u …
  ```
- **validarInicioFerias(dataInicio: string, hoje: string)** — `src/utils/regrasSolicitacaoFerias.ts`
  ```
  return dataInicio && dataInicio < hoje ? 'A data de início não pode estar no passado.' : null;
  ```
- **calcularRescisaoCore(params: RescisaoParams)** — `src/utils/rescisaoCalc.ts`
  ```
  const { salario, dataAdmissao, dataDesligamento, avisoTrabalhado, feriasVencidas: feriasVencidasFlag, saldoFGTS, dependentes = 0, } = params; if (salario <= 0) throw new Error('Salário deve ser maior que zero'); const admissao = new Date(dataAdmissao + 'T00:00:00'); const desligamento = new Date(dataDesligamento + 'T00:00:00'); if (isNaN(admissao.getTime()) || isNaN(desligamento.getTime())) { throw new Error('Datas inválidas'); } if (desligamento < admissao) { throw new Error('Data de desligamen …
  ```
- **calcularRescisao(params: RescisaoParams)** — `src/utils/rescisaoCalc.ts`
  ```
  try { const result = calcularRescisaoCore(params); // Assinatura digital do resultado para auditoria e integridade result.assinaturaDigital = await signCalculation(result); return result; } catch (e: unknown) { if (e instanceof Error) throw e; throw new Error(String(e), { cause: e }); }
  ```
- **gerarPDFRescisao(form: RescisaoPdfForm, result: RescisaoResult, auditoriaParam?: AuditoriaPdf | null, origem?: OrigemCalculoRescisao)** — `src/utils/rescisaoPDF.ts`
  ```
  const { default: jsPDF } = await import('jspdf'); const { default: autoTable } = await import('jspdf-autotable'); // Buscar trilha de auditoria se não fornecida let auditoria = auditoriaParam; if (!auditoria && form.id && form.empresa_id) { try { const [registro] = await auditoriaService.listarTrilha({ empresa_id: form.empresa_id, tabela: 'desligamentos', registro_id: form.id, limite: 1, }); auditoria = registro; } catch { // Audit metadata enriches the PDF but is not required to generate an // …
  ```
- **validateUploadFile(file: File, options?: { maxSizeMB?: number })** — `src/utils/uploadValidation.ts`
  ```
  const maxSize = (options?.maxSizeMB ?? 10) * 1024 * 1024; if (file.size > maxSize) { throw new Error(`Arquivo excede o limite de ${options?.maxSizeMB ?? 10}MB`); } if (file.size === 0) { throw new Error('Arquivo está vazio'); } // Check ALL extensions in the filename (double-extension attack: file.pdf.exe) const parts = file.name.split('.'); for (let i = 1; i < parts.length; i++) { const ext = parts[i].toLowerCase(); if (DANGEROUS_EXTENSIONS.has(ext)) { throw new Error(`Tipo de arquivo não permi …
  ```
- **formatCurrency(value: number)** — `src/utils/folha/validadorFolha.ts`
  ```
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
  ```
- **calcularPericulosidade(salarioBase: number)** — `supabase/functions/_shared/adicionaisRisco.ts`
  ```
  if (!Number.isFinite(salarioBase) || salarioBase <= 0) return 0; return roundCents(salarioBase * 0.3);
  ```
- **calcularInsalubridade(grau: string | null | undefined, referencia: Referencia,)** — `supabase/functions/_shared/adicionaisRisco.ts`
  ```
  const normalizado = normalizarGrauInsalubridade(grau); if (!normalizado) return 0; return roundCents(salarioMinimo(referencia) * PERCENTUAL_POR_GRAU[normalizado]);
  ```
- **podeGerirRh(admin: AdminClient, userId: string, empresaId: string | null | undefined)** — `supabase/functions/_shared/authz.ts`
  ```
  if (!empresaId) return Promise.resolve(false); return rpcBool(admin, 'pode_gerir_rh_para', { _user_id: userId, _empresa_id: empresaId });
  ```
- **podeGerirPessoas(admin: AdminClient, userId: string, empresaId: string | null | undefined)** — `supabase/functions/_shared/authz.ts`
  ```
  if (!empresaId) return Promise.resolve(false); return rpcBool(admin, 'pode_gerir_pessoas_para', { _user_id: userId, _empresa_id: empresaId });
  ```
- **aplicarBps(valorCents: bigint, bps: bigint)** — `supabase/functions/_shared/bigint-arredondamento.ts`
  ```
  return dividirHalfUp(valorCents * bps, 10000n);
  ```
- **computeETag(payload: unknown)** — `supabase/functions/_shared/cache.ts`
  ```
  const data = new TextEncoder().encode(JSON.stringify(payload)); const hash = await crypto.subtle.digest('SHA-256', data); const hex = Array.from(new Uint8Array(hash)) .map((b) => b.toString(16).padStart(2, '0')) .join(''); return `"${hex.slice(0, 32)}"`;
  ```
- **invalidateCache(keyOrPrefix: string)** — `supabase/functions/_shared/cache.ts`
  ```
  let removed = 0; for (const key of cache.keys()) { if (key === keyOrPrefix || key.startsWith(`${keyOrPrefix}:`)) { cache.delete(key); removed++; } } return removed;
  ```
- **canalValido(valor: unknown)** — `supabase/functions/_shared/canalWhatsapp.ts`
  ```
  return typeof valor === 'string' && (CANAIS as readonly string[]).includes(valor) ? (valor as CanalMensagem) : 'auto';
  ```
- **createValidationErrorResponse(zodError: { issues: z.ZodIssue[] }, req?: Request,)** — `supabase/functions/_shared/contract.ts`
  ```
  const fields = zodError.issues.flatMap((issue) => { const base = issue.path.join('.'); if (issue.code === 'unrecognized_keys') { return issue.keys.map((chave) => ({ field: base ? `${base}.${chave}` : chave, message: 'Campo não reconhecido', })); } return [{ field: base || 'body', message: issue.message }]; }); return createErrorResponse( 'Erro de validação nos dados fornecidos', 422, 'VALIDATION_ERROR', fields.slice(0, MAX_CAMPOS_DE_ERRO), req, );
  ```
- **hasValidServiceSecret(received: string, expected: string)** — `supabase/functions/_shared/csrf.ts`
  ```
  const secret = expected.trim(); if (!secret || !received) return false; return constantTimeEqual(received, secret);
  ```
- **generateCsrfToken()** — `supabase/functions/_shared/csrf.ts`
  ```
  const buf = new Uint8Array(32); crypto.getRandomValues(buf); return btoa(String.fromCharCode(...buf)) .replace(/\+/g, '-') .replace(/\//g, '_') .replace(/=+$/, '');
  ```
- **calcular13(e: Entrada13)** — `supabase/functions/_shared/decimoTerceiro.ts`
  ```
  const avos = BigInt(Math.min(12, Math.max(0, Math.trunc(e.avos)))); const integral = dividirHalfUp((cents(e.salarioBase) + cents(e.mediaVariaveis ?? 0)) * avos, 12n); const metade = dividirHalfUp(integral, 2n); const pensao = cents(e.pensao ?? 0); let adiantamento = 0n; let valorParcela = integral; let inss = 0n; let irrf = 0n; if (e.parcela === '1') { valorParcela = metade; } else { if (e.parcela === '2') { adiantamento = e.primeiraParcelaPaga === undefined ? metade : cents(e.primeiraParcelaPag …
  ```
- **valor(avos: number)** — `supabase/functions/_shared/decimoTerceiroRescisao.ts`
  ```
  roundCents((e.salario / 12) * avos * e.parte);
  ```
- **validarCNPJ(cnpj: string | null | undefined)** — `supabase/functions/_shared/documentos.ts`
  ```
  const limpo = somenteDigitos(cnpj); if (limpo.length !== 14 || /^(\d)\1{13}$/.test(limpo)) return false; const digitoVerificador = (base: string): number => { let soma = 0; let peso = 2; for (let i = base.length - 1; i >= 0; i--) { soma += parseInt(base[i], 10) * peso; peso = peso === 9 ? 2 : peso + 1; } const resto = soma % 11; return resto < 2 ? 0 : 11 - resto; }; if (digitoVerificador(limpo.slice(0, 12)) !== parseInt(limpo[12], 10)) return false; return digitoVerificador(limpo.slice(0, 13)) = …
  ```
- **calcularINSSCents(baseCents: bigint, referencia: Referencia)** — `supabase/functions/_shared/inss.ts`
  ```
  if (baseCents <= 0n) return 0n; const { teto, faixas } = tabelaInss(referencia); const tetoCents = centavos(teto); const b = baseCents < tetoCents ? baseCents : tetoCents; let inss = 0n; let anterior = 0n; for (const faixa of faixas) { if (b <= anterior) break; const limite = centavos(faixa.limite); const naFaixa = (b < limite ? b : limite) - anterior; inss += (naFaixa * BigInt(Math.round(faixa.aliquota * 1000))) / 1000n; anterior = limite; } return inss;
  ```
- **calcularINSS(salario: number, referencia: Referencia)** — `supabase/functions/_shared/inss.ts`
  ```
  if (!Number.isFinite(salario) || salario <= 0) return 0; return Number(calcularINSSCents(centavos(salario), referencia)) / 100;
  ```
- **impostoSobreBase(base: number, rendimento: number, referencia: Referencia)** — `supabase/functions/_shared/irrf.ts`
  ```
  const { faixas, reducao } = tabelaIrrf(referencia); if (!(base > 0)) return 0; let devido = pelaTabela(base, faixas); if (reducao && rendimento <= reducao.reduzAte) { // A redução é sobre o rendimento tributável do mês, não sobre a base. const abate = rendimento <= reducao.isentoAte ? centavos(reducao.maximo) * ESCALA : centavos(reducao.a) * ESCALA - centavos(rendimento) * BigInt(Math.round(reducao.b * 1_000_000)); if (abate > 0n) devido -= abate; } return emReais(devido);
  ```
- **impostoPlr(valorNoAno: number, referencia: Referencia)** — `supabase/functions/_shared/irrf.ts`
  ```
  const faixas = tabelaPlr(referencia); return valorNoAno > 0 ? emReais(pelaTabela(valorNoAno, faixas)) : 0;
  ```
- **calcIRRF(bruto: number, dependentes = 0, referencia: Referencia, outrasDeducoes = 0, inssDescontado?: number)** — `supabase/functions/_shared/irrf.ts`
  ```
  if (!Number.isFinite(bruto) || bruto <= 0) return 0; const { simplificado, dependente } = tabelaIrrf(referencia); const inss = inssDescontado ?? calcularINSS(bruto, referencia); const baseLegal = bruto - inss - dependentes * dependente - outrasDeducoes; return impostoSobreBase(Math.max(0, Math.min(baseLegal, bruto - simplificado)), bruto, referencia);
  ```
- **arredondarAtrasoHoras(atrasoHoras: number)** — `supabase/functions/_shared/janelaPontoOffline.ts`
  ```
  return Math.round(atrasoHoras * 100) / 100;
  ```
- **shouldLog(level: LogLevel)** — `supabase/functions/_shared/logger.ts`
  ```
  return LEVEL_RANK[level] >= LEVEL_RANK[MIN_LEVEL];
  ```
- **roundCents(valorReais: number)** — `supabase/functions/_shared/money.ts`
  ```
  if (!Number.isFinite(valorReais)) return 0; return centavos(valorReais) / 100;
  ```
- **parcelaSeguroDesemprego(salarioMedio: number, data: Referencia)** — `supabase/functions/_shared/seguroDesemprego.ts`
  ```
  try { const { valor: t, provisoria } = consultar(SEGURO_DESEMPREGO, 'seguro-desemprego', data); if (provisoria) return null; // Contas em milésimos de centavo: em float, 2.166,655 virava 2.166,65. const cents = (v: number) => Math.round(v * 100); const media = cents(salarioMedio); let milesimos: number; if (media <= cents(t.faixa1Limite)) milesimos = media * (t.faixa1Mult * 1000); else if (media <= cents(t.faixa2Limite)) { milesimos = cents(t.faixa2Base) * 1000 + (media - cents(t.faixa1Limite)) …
  ```
- **mascararValor(valor: unknown, profundidade = 0)** — `supabase/functions/_shared/sentry-mascara.ts`
  ```
  if (typeof valor === 'string') return mascararTexto(valor); if (valor === null || typeof valor !== 'object') return valor; if (profundidade >= PROFUNDIDADE_MAXIMA) return '[cortado]'; if (Array.isArray(valor)) return valor.map((item) => mascararValor(item, profundidade + 1)); if (valor instanceof Error) return { name: valor.name, message: mascararTexto(valor.message) }; const saida: Record<string, unknown> = {}; for (const [chave, item] of Object.entries(valor as Record<string, unknown>)) { said …
  ```
- **gerarParVapid()** — `supabase/functions/_shared/webPush.ts`
  ```
  publicKey: string; privateKey: string
  ```
- **iguaisEmTempoConstante(a: string, b: string)** — `supabase/functions/_shared/promo-tarefas/assinatura.ts`
  ```
  if (a.length !== b.length) return false; let diferenca = 0; for (let i = 0; i < a.length; i++) diferenca |= a.charCodeAt(i) ^ b.charCodeAt(i); return diferenca === 0;
  ```
- **validarContrato(tipo: string, versao: number, payload: unknown)** — `supabase/functions/_shared/promo-tarefas/contrato.ts`
  ```
  const esquema = ESQUEMAS[chaveDoContrato(tipo, versao)] as Esquema | undefined; if (!esquema) throw new Error(`contrato_nao_registrado: ${tipo} v${versao}`); const erros: string[] = []; conferir(esquema, payload, 'payload', erros); return { ok: erros.length === 0, erros };
  ```
- **validarAllowlist(entrada: EntradaAllowlist, config: ConfigAllowlist)** — `supabase/functions/_shared/trainingImages/allowlist.ts`
  ```
  const empresaPermitida = normalizar(config.empresaId); const conteudoPermitido = normalizar(config.contentId); if (!isUuid(empresaPermitida) || !isUuid(conteudoPermitido)) { return { ok: false, status: 503, motivo: 'allowlist_nao_configurada', detalhe: `${ALLOWLIST_EMPRESA_ENV} e ${ALLOWLIST_CONTENT_ENV} são obrigatórios e devem ser UUIDs válidos quando a geração está habilitada.`, }; } const empresaSolicitada = normalizar(entrada.empresaId); const conteudoSolicitado = normalizar(entrada.content …
  ```
- **validarImagemGerada(bytes: Uint8Array)** — `supabase/functions/_shared/trainingImages/imageValidation.ts`
  ```
  if (bytes.length < MINIMO_BYTES_IMAGEM) { throw new TrainingImageProviderError('imagem menor que o mínimo aceitável', { code: 'imagem_muito_pequena', retryable: false, }); } if (bytes.length > LIMITE_BYTES_IMAGEM) { throw new TrainingImageProviderError('imagem acima do limite de 5 MB', { code: 'imagem_muito_grande', retryable: false, }); } const mimeType = detectarMimeImagem(bytes); if (!mimeType) { throw new TrainingImageProviderError('formato de imagem não suportado', { code: 'formato_invalido …
  ```
- **generate(request: TrainingImageRequest)** — `supabase/functions/_shared/trainingImages/openaiProvider.ts`
  ```
  if (!apiKey) { throw new TrainingImageProviderError('OPENAI_API_KEY ausente no ambiente da função', { code: 'sem_chave', retryable: false, }); } const controller = new AbortController(); const timer = setTimeout(() => controller.abort(), timeoutMs); let resposta: Response; try { resposta = await fetchImpl(endpoint, { method: 'POST', headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', 'X-Client-Request-Id': request.operationId, }, body: JSON.stringify({ model, prompt …
  ```
- **gerarCapaDeTreinamento(entrada: EntradaGeracaoCapa, deps: DepsPipelineCapa)** — `supabase/functions/_shared/trainingImages/pipeline.ts`
  ```
  if (!entrada.empresaId || !entrada.contentId || !TRAINING_CONTENT_TYPES.includes(entrada.contentType)) { return { gerado: false, motivo: 'conteudo_inexistente' }; } const conteudo = await deps.carregarConteudo(entrada); if (!conteudo) return { gerado: false, motivo: 'conteudo_inexistente' }; // Defesa extra: o registro carregado tem de ser da empresa pedida. if (conteudo.empresaId !== entrada.empresaId) return { gerado: false, motivo: 'conteudo_inexistente' }; const briefing = montarBriefingVisu …
  ```
- **generate(request: TrainingImageRequest)** — `supabase/functions/_shared/trainingImages/simulatedProvider.ts`
  ```
  chamadas += 1; ultimoPedido = request; if (options.atrasoMs) { await new Promise((resolve) => setTimeout(resolve, options.atrasoMs)); } if (options.falha === 'timeout') { throw new TrainingImageProviderError('tempo limite na geração da imagem', { code: 'timeout', retryable: true, }); } if (options.falha === 'rate_limit') { throw new TrainingImageProviderError('limite de uso da API atingido', { code: 'rate_limit', retryable: true, status: 429, }); } if (options.falha === 'http_permanente') { thro …
  ```
- **validarCaminhoDaEmpresa(caminho: unknown, empresaId: unknown)** — `supabase/functions/_shared/trainingImages/storagePath.ts`
  ```
  if (typeof caminho !== 'string' || typeof empresaId !== 'string') return false; if (!segmentoSeguro(empresaId)) return false; if (caminho.includes('..') || caminho.includes('//') || caminho.startsWith('/')) return false; return caminho.split('/')[0] === empresaId;
  ```
- **calcularLimiteCentavos(salarioCentavos: bigint, pctMax: number)** — `supabase/functions/adiantamento-salarial/limite.ts`
  ```
  return (salarioCentavos * BigInt(Math.round(pctMax * 100))) / 10_000n;
  ```
- **validarVinculo(userId: string, sub: string, cpf: string, db: GovbrLookups,)** — `supabase/functions/auth-gov-br/govbrIdentity.ts`
  ```
  const outros = unicos(await db.profilesPorGovbrUid(sub)).filter((id) => id !== userId); if (outros.length > 0) { return { ok: false, status: 409, erro: 'Esta conta gov.br já está vinculada a outro usuário.' }; } const hashes = unicos(await db.cpfHashesDoUsuario(userId)); if (hashes.length > 0 && !hashes.includes(await sha256Hex(cpf))) { return { ok: false, status: 403, erro: 'O CPF do gov.br não confere com o CPF do seu cadastro.' }; } return { ok: true, userId };
  ```
- **validarIdTokenGovBr(idToken: unknown, opcoes: OpcoesValidacaoIdToken,)** — `supabase/functions/auth-gov-br/idToken.ts`
  ```
  if (typeof idToken !== 'string' || !idToken) return { ok: false, erro: 'id_token ausente' }; const partes = idToken.split('.'); if (partes.length !== 3) return { ok: false, erro: 'id_token malformado' }; const header = b64urlToJson(partes[0]); const claims = b64urlToJson(partes[1]); if (!header || !claims) return { ok: false, erro: 'id_token malformado' }; const alg = typeof header.alg === 'string' ? header.alg : ''; if (!ALGORITMOS.has(alg)) return { ok: false, erro: `algoritmo nao suportado ($ …
  ```
- **reaisToCents(v: number)** — `supabase/functions/calcular-13-salario/index.ts`
  ```
  return BigInt(Math.round(v * 100));
  ```
- **round2(n: number)** — `supabase/functions/calcular-ferias/index.ts`
  ```
  Math.round((n + Number.EPSILON) * 100) / 100;
  ```
- **descontosVariavei(s)** — `supabase/functions/calcular-folha/index.ts`
  ```
  codigo: string; descricao: string; tipo: 'desconto'; valor: number
  ```
- **reaisToCents(v: number)** — `supabase/functions/calcular-provisoes/index.ts`
  ```
  return BigInt(Math.round(v * 100));
  ```
- **calcularRescisaoMotor(p: RescisaoMotorParams)** — `supabase/functions/calcular-rescisao/motor.ts`
  ```
  const { salarioBase, dataAdmissao, dataDesligamento } = p; if (!(salarioBase > 0)) throw new Error('Salário deve ser maior que zero'); const adm = new Date(dataAdmissao + 'T00:00:00'); const desl = new Date(dataDesligamento + 'T00:00:00'); if (isNaN(adm.getTime()) || isNaN(desl.getTime())) throw new Error('Datas inválidas'); if (desl < adm) throw new Error('Data de desligamento não pode ser anterior à admissão'); const tipo = normalizarTipoRescisao(p.tipo); const terminoIniciativa = p.terminoIni …
  ```
- **segredosValidos(bruto: string | undefined | null)** — `supabase/functions/calendario-api/logica.ts`
  ```
  return (bruto ?? '').split(',').map((s) => s.trim()).filter((s) => s.length >= SEGREDO_MIN);
  ```
- **timestampValido(cabecalho: string | null, agoraMs: number)** — `supabase/functions/calendario-api/logica.ts`
  ```
  if (!cabecalho || !/^\d{9,11}$/.test(cabecalho)) return false; return Math.abs(agoraMs / 1000 - Number(cabecalho)) <= JANELA_TIMESTAMP_S;
  ```
- **iguaisTempoConstante(a: string, b: string)** — `supabase/functions/calendario-api/logica.ts`
  ```
  if (a.length !== b.length) return false; let diff = 0; for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i); return diff === 0;
  ```
- **competenciaValida(comp: string)** — `supabase/functions/dctfweb/index.ts`
  ```
  ok: boolean; msg?: string
  ```
- **podeReivindicar(linha: LinhaClaimavel, agora: Date, minutos: number = LEASE_MINUTOS,)** — `supabase/functions/distribuir-holerites/claim.ts`
  ```
  if (linha.status !== 'enfileirado') return false; const limite = limiteLease(agora, minutos); if (!linha.updated_at) return true; const t = Date.parse(linha.updated_at); if (Number.isNaN(t)) return true; return new Date(t).toISOString() < limite;
  ```
- **primeiroValido(...vals: Array<string | null | undefined>)** — `supabase/functions/distribuir-holerites/index.ts`
  ```
  for (const v of vals) { const t = (v ?? '').trim(); if (t) return t; } return null;
  ```
- **calcularParcelaPrice(principalCentavos: bigint, taxaMensal: number, n: number)** — `supabase/functions/emprestimo-consignado/index.ts`
  ```
  if (taxaMensal === 0) { return (principalCentavos + BigInt(n) - 1n) / BigInt(n); } // pmt = P * i / (1 - (1+i)^-n) — usar float p/ fator, depois arredondar const i = taxaMensal / 100; const fator = i / (1 - Math.pow(1 + i, -n)); const pmtFloat = Number(principalCentavos) * fator; return BigInt(Math.round(pmtFloat));
  ```
- **hasValidReportDispatchSecret(provided: string, configured: string,)** — `supabase/functions/enviar-relatorio/internalDispatch.ts`
  ```
  if (!provided || !configured) return false; const encoder = new TextEncoder(); const key = await crypto.subtle.importKey( "raw", encoder.encode(HMAC_COMPARISON_KEY), { name: "HMAC", hash: "SHA-256" }, false, ["sign"], ); const [providedSignature, configuredSignature] = await Promise.all([ crypto.subtle.sign("HMAC", key, encoder.encode(provided)), crypto.subtle.sign("HMAC", key, encoder.encode(configured)), ]); const actual = new Uint8Array(providedSignature); const expected = new Uint8Array(conf …
  ```
- **competenciaValida(comp: string)** — `supabase/functions/fgts-digital/index.ts`
  ```
  ok: boolean; msg?: string
  ```
- **gerarArrecadacao(guia: GuiaArrecadacao)** — `supabase/functions/gerar-guias/arrecadacao.ts`
  ```
  codigoBarras: string; linhaDigitavel: string
  ```
- **reaisToCents(v: number)** — `supabase/functions/gerar-guias/index.ts`
  ```
  return BigInt(Math.round(v * 100));
  ```
- **calcularIRRFCents(brutoCents: bigint, competencia: string)** — `supabase/functions/gerar-guias/index.ts`
  ```
  return reaisToCents(calcIRRF(centsToReais(brutoCents), 0, competencia));
  ```
- **calcularVencimento(competencia: string, dia: number)** — `supabase/functions/gerar-guias/index.ts`
  ```
  data: string; alertaDiaUtil: boolean
  ```
- **arredondar2(valor: number)** — `supabase/functions/gerar-holerite/montar.ts`
  ```
  return Number(valor.toFixed(2));
  ```
- **generateOSPdf(input: z.infer<typeof OSSchema>, empresaNome: string)** — `supabase/functions/gerar-ltcat-os/index.ts`
  ```
  const pdf = await PDFDocument.create(); const font = await pdf.embedFont(StandardFonts.Helvetica); const bold = await pdf.embedFont(StandardFonts.HelveticaBold); let page = pdf.addPage([595, 842]); let y = 800; const write = (txt: string, opts: { size?: number; font?: any; color?: any } = {}) => { if (y < 60) { page = pdf.addPage([595, 842]); y = 800; } page.drawText(txt, { x: 50, y, size: opts.size ?? 10, font: opts.font ?? font, color: opts.color ?? rgb(0, 0, 0) }); y -= (opts.size ?? 10) + 4; …
  ```
- **generateLTCATPdf(input: z.infer<typeof LTCATSchema>, empresaNome: string)** — `supabase/functions/gerar-ltcat-os/index.ts`
  ```
  const pdf = await PDFDocument.create(); const font = await pdf.embedFont(StandardFonts.Helvetica); const bold = await pdf.embedFont(StandardFonts.HelveticaBold); let page = pdf.addPage([595, 842]); let y = 800; const write = (txt: string, opts: { size?: number; font?: any } = {}) => { if (y < 60) { page = pdf.addPage([595, 842]); y = 800; } page.drawText(txt, { x: 50, y, size: opts.size ?? 10, font: opts.font ?? font }); y -= (opts.size ?? 10) + 4; }; write("LAUDO TÉCNICO DAS CONDIÇÕES AMBIENTAI …
  ```
- **gerarPdfPgr(empresa: Empresa, riscos: Risco[], meta: { versao: number; responsavel_tecnico: string; registro_profissional: string },)** — `supabase/functions/gerar-pgr/index.ts`
  ```
  const pdf = await PDFDocument.create(); const font = await pdf.embedFont(StandardFonts.Helvetica); const fontBold = await pdf.embedFont(StandardFonts.HelveticaBold); const marginX = 50; const width = 595; // A4 const height = 842; let page = pdf.addPage([width, height]); let y = height - 60; const write = (text: string, opts: { bold?: boolean; size?: number; color?: [number, number, number] } = {}) => { const size = opts.size ?? 11; const useFont = opts.bold ? fontBold : font; const clean = text …
  ```
- **podeReconciliar(versaoColetor: string, corpo: unknown, chave: 'feriados' | 'horarios',)** — `supabase/functions/ingest-ponto-rep/logica.ts`
  ```
  return compararVersao(versaoColetor, '1.0.1') >= 0 && trazCatalogo(corpo, chave);
  ```
- **calculateErrorRate(errorCount: number, totalQueryCount: number)** — `supabase/functions/metrics/metricsMath.ts`
  ```
  if (!Number.isFinite(errorCount) || !Number.isFinite(totalQueryCount) || errorCount < 0 || totalQueryCount < 0) { throw new TypeError('Contagens de telemetria devem ser números finitos não negativos'); } if (totalQueryCount === 0) return 0; return Math.min(errorCount / totalQueryCount, 1);
  ```
- **calculateOverallHealthStatus(databaseOk: boolean, telemetryOk: boolean, bridgeHealthCheckOk: boolean,)** — `supabase/functions/metrics/metricsMath.ts`
  ```
  return databaseOk && telemetryOk && bridgeHealthCheckOk ? 1 : 0;
  ```
- **calculateMetricsHttpStatus(overallHealthStatus: number, telemetryCollectionStatus: number,)** — `supabase/functions/metrics/metricsMath.ts`
  ```
  return overallHealthStatus === 1 && telemetryCollectionStatus === 1 ? 200 : 503;
  ```
- **validaChavePix(tipo: string, chave: string)** — `supabase/functions/pix-lote/index.ts`
  ```
  const c = chave.trim(); switch (tipo) { case 'cpf': return CPF_RE.test(c.replace(/\D/g, '')); case 'cnpj': return CNPJ_RE.test(c.replace(/\D/g, '')); case 'email': return EMAIL_RE.test(c) && c.length <= 77; case 'telefone': return E164_RE.test(c); case 'evp': case 'aleatoria': return EVP_RE.test(c); default: return false; }
  ```
- **shouldRunSchedule(schedule: ReportSchedule, now: Date)** — `supabase/functions/processar-agendamentos/scheduleContract.ts`
  ```
  return scheduleOccurrenceInWindow(schedule, now) !== null;
  ```
- **computeExpectedHash(payload: { colaborador_id: string; empresa_id: string; timestamp: string; tipo: string; dispositivoId: string; })** — `supabase/functions/processar-ponto-offline/index.ts`
  ```
  const secret = Deno.env.get("PONTO_HASH_SECRET") ?? ""; const canonical = `${payload.empresa_id}|${payload.colaborador_id}|${payload.timestamp}|${payload.tipo}|${payload.dispositivoId}`; if (!secret) return sha256Hex(canonical); const key = await crypto.subtle.importKey( "raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"], ); const sig = await crypto.subtle.sign( "HMAC", key, new TextEncoder().encode(canonical), ); return Array.from(new Uint8Array(sig)).ma …
  ```
- **podeDecidir(colaboradorId: string, empresaId: string)** — `supabase/functions/processar-ponto-offline/index.ts`
  ```
  if (!decide.has(colaboradorId)) { const { data, error } = await userClient.rpc("pode_decidir_ajuste_ponto", { _empresa_id: empresaId, _colaborador_id: colaboradorId, }); if (error) throw error; decide.set(colaboradorId, data === true); } return decide.get(colaboradorId)!;
  ```
- **validateWindow(dataInicio: string, dataFim: string)** — `supabase/functions/relatorio/index.ts`
  ```
  const ini = new Date(dataInicio + 'T00:00:00Z').getTime(); const fim = new Date(dataFim + 'T00:00:00Z').getTime(); if (!Number.isFinite(ini) || !Number.isFinite(fim)) { return createErrorResponse('Datas inválidas', 422, 'INVALID_DATES'); } if (fim < ini) { return createErrorResponse('dataFim < dataInicio', 422, 'INVALID_WINDOW'); } const days = (fim - ini) / 86_400_000; if (days > MAX_WINDOW_DAYS) { return createErrorResponse( `Janela máxima ${MAX_WINDOW_DAYS} dias`, 422, 'WINDOW_TOO_LARGE', ); …
  ```
- **iguaisEmTempoConstante(a: string, b: string)** — `supabase/functions/training-image-dispatch/index.ts`
  ```
  const enc = new TextEncoder(); const chave = await crypto.subtle.importKey( 'raw', enc.encode('dp-training-image-dispatch-comparison'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'] ); const assinaturaA = new Uint8Array(await crypto.subtle.sign('HMAC', chave, enc.encode(a))); const assinaturaB = new Uint8Array(await crypto.subtle.sign('HMAC', chave, enc.encode(b))); let diff = 0; for (let i = 0; i < assinaturaA.length; i += 1) diff |= assinaturaA[i] ^ assinaturaB[i]; return diff === 0;
  ```
- **generateSignature(payload: string, secret: string)** — `supabase/functions/webhook/webhook_test.ts`
  ```
  const encoder = new TextEncoder(); const key = await crypto.subtle.importKey( "raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"] ); const signature = await crypto.subtle.sign( "HMAC", key, encoder.encode(payload) ); return "sha256=" + Array.from(new Uint8Array(signature)) .map(b => b.toString(16).padStart(2, "0")) .join("");
  ```

### G.4 Percentuais e multiplicadores no código

| Trecho | Arquivo |
|---|---|
| `* - adicional de 20%, salvo percentual diferente em convenção coletiva.` | `src/calculators/adicionalNoturno.ts` |
| `const beneficio = mediaSalarial * 0.91;` | `src/calculators/beneficios.ts` |
| `const desconto = Math.round(Math.min(valorMensal * percentualMaximo, salarioBase * 0.2) * 100) / 100;` | `src/calculators/beneficios.ts` |
| `const limiteDesconto = salarioBase * 0.06;` | `src/calculators/beneficios.ts` |
| `return Math.round(salarioBase * 0.3 * 100) / 100;` | `src/calculators/beneficios.ts` |
| `// multa FGTS 40%/20%, aviso indenizado e multa do art. 477 -> `calcularRescisao`` | `src/calculators/rescisao.ts` |
| `const inssPatronal = Math.trunc(salarioBase * 0.2 * 100) / 100;` | `src/calculators/rescisao.ts` |
| `export const VA_VR_MAX_DESCONTO_PAT = 0.2; // 20% do valor do benefício se for PAT` | `src/calculators/tabelas.ts` |
| `* @param parcela 1 para primeira parcela (50%, sem descontos), 2 para segunda ou integral` | `src/calculators/trabalhista-base.ts` |
| `// 1ª Parcela é sempre 50% do valor de direito, sem descontos de INSS/IRRF` | `src/calculators/trabalhista-base.ts` |
| `transition={{ duration: 1, repeat: Infinity, delay: i * 0.2 }}` | `src/components/ProtectedRoute.tsx` |
| `* sobreviver a HMR/refresh curto. Alerta via toast quando failRate > 20%` | `src/components/admin/HealthTrendCard.tsx` |
| `* (112/13). O anel mantém a espessura relativa na mesma ordem (~11,6% do` | `src/components/admissoes/AdmissoesDashboard.tsx` |
| `* O donut tem 112px de diâmetro e anel de 13px: 9,7% menor que os 124px/14px` | `src/components/admissoes/AdmissoesDashboard.tsx` |
| `* que este card usava antes e 12,5% menor que os 128px/14px do` | `src/components/admissoes/AdmissoesDashboard.tsx` |
| `142 76% 40% no escuro). Contraste medido no browser: 5,4:1` | `src/components/admissoes/AdmissoesDashboard.tsx` |
| `delay: index * 0.05,` | `src/components/admissoes/AdmissoesDashboard.tsx` |
| `direito deste retângulo, que cresce de 0 a 100% da largura —` | `src/components/admissoes/AdmissoesDashboard.tsx` |
| `token `--success` já existente (142 71% 38% no claro /` | `src/components/admissoes/AdmissoesDashboard.tsx` |
| `{/* Coluna esquerda: largura fixa do donut, ~10% menor que os` | `src/components/admissoes/AdmissoesDashboard.tsx` |
| `A faixa OCUPA 100% da largura útil: cada chip cresce por igual` | `src/components/admissoes/AuditoriaAdmissoesContent.tsx` |
| `// concluído = (nós concluídos − 1). Em 0% → 0 (nenhum trecho verde).` | `src/components/admissoes/DetalhesAdmissaoDialog.tsx` |
| `* 0.94]`), importada de `dashboard/MetricCard.tsx`.` | `src/components/admissoes/GestaoCandidatos.tsx` |
| `* LARGURA: a faixa ocupa 100% da coluna e os chips a dividem` | `src/components/admissoes/GestaoCandidatos.tsx` |
| `* colorir a superfície. A base é `bg-card/85` (navy/charcoal de `--card` a 85%` | `src/components/admissoes/GestaoCandidatos.tsx` |
| `* no tablet (`sm`) e 3 no desktop LARGO (`xl`), ocupando 100% da largura do` | `src/components/admissoes/GestaoCandidatos.tsx` |
| `* terceira faixa na horizontal a altura cai para ≈180px a 1920px (≈30% mais` | `src/components/admissoes/GestaoCandidatos.tsx` |
| ``text-primary-foreground` (240 20% 6%, quase preto) — MESMA` | `src/components/admissoes/GestaoCandidatos.tsx` |
| `* filete a 25%. Escolhidos por serem DISTINTOS tanto no tema claro quanto no escuro` | `src/components/admissoes/GestaoKits.tsx` |
| `* pelo resto da área. Convenção idêntica à dos chips: tint a 15% + tinta cheia +` | `src/components/admissoes/GestaoKits.tsx` |
| `* ENTRADA 100% CSS (ver o bloco `KANBAN … ENTRADA DAS COLUNAS` no `src/index.css`):` | `src/components/admissoes/KanbanColumn.tsx` |
| `* `kanban-coluna-concluida` depois que as keyframes terminam (altura 100% estável e` | `src/components/admissoes/KanbanColumn.tsx` |
| `* vibrante, no mesmo padrão dos chips da área (tint a 15% + tinta cheia).` | `src/components/admissoes/onboardingComum.ts` |
| `* (`MARCOS_ONBOARDING`), quem monta o texto é a tela. Com 100% devolve o ÚLTIMO` | `src/components/admissoes/onboardingDerivacoes.ts` |
| `* 1. `concluido` — 100% das tarefas concluídas;` | `src/components/admissoes/onboardingDerivacoes.ts` |
| `* tarefa e 100% dela está concluída. Derivada (não há coluna de status), como` | `src/components/admissoes/onboardingDerivacoes.ts` |
| `/** Data da última conclusão registrada (para o estado 100% concluído). */` | `src/components/admissoes/onboardingDerivacoes.ts` |
| `transition={{ delay: i * 0.05 }}` | `src/components/afastamentos/AfastamentoStats.tsx` |
| `* a contagem ficou parada em 0% e só apareceu o valor final. Nada do` | `src/components/avaliacao/AnaliticosDesempenho.tsx` |
| `// 'aguardando' → gatilho ainda não partiu: nada desenhado, percentual 0% e` | `src/components/avaliacao/AnaliticosDesempenho.tsx` |
| `{/* Percentual central sincronizado com o desenho: 0% antes do` | `src/components/avaliacao/AnaliticosDesempenho.tsx` |
| `* Composição em três regiões (≈30% / ≈38% / ≈32% no desktop):` | `src/components/avaliacao/CicloAtivoPanel.tsx` |
| `{/* Painel horizontal compacto: ≈30% / ≈38% / ≈32%, as três regiões` | `src/components/avaliacao/CicloAtivoPanel.tsx` |
| `transition={{ duration: 0.7, delay: 0.15 + i * 0.12, ease: 'easeOut' }}` | `src/components/avaliacao/FeedbacksResumo.tsx` |
| `* medição ANTERIOR (ex.: 51% → 63% = `+12`), nunca variação relativa. O valor é` | `src/components/avaliacao/IndicadorEvolucao.tsx` |
| `* ordenação e paginação são 100% client-side — nenhuma consulta nova e` | `src/components/avaliacao/MetasOKRsTab.tsx` |
| `estreita no `xl`, onde ela ocupa ~28% da grade). */` | `src/components/avaliacao/NineBoxLateral.tsx` |
| `* `delayChildren` igual ao atraso do próprio card (`indice * 0.08`, com o teto` | `src/components/avaliacao/NineBoxMatriz.tsx` |
| `// Atraso do próprio card (`entradaCard`: `indice * 0.08`, com teto). Toda a` | `src/components/avaliacao/NineBoxMatriz.tsx` |
| `const atraso = Math.min(Math.max(indice, 0), MAX_ENTRADA_INDEX) * 0.08;` | `src/components/avaliacao/NineBoxMatriz.tsx` |
| `* a leitura diz "Progresso não acompanhado", nunca 0%. O status jamais é` | `src/components/avaliacao/PdiCard.tsx` |
| `* ordenação e paginação são 100% client-side: nenhuma consulta nova, nenhuma` | `src/components/avaliacao/PdiTab.tsx` |
| `* A cor vem do STATUS, não de faixas de percentual: um ciclo concluído com 40%` | `src/components/avaliacao/TodosCiclosTable.tsx` |
| `* segue verde de sucesso e um ciclo em andamento com 90% segue âmbar — a cor` | `src/components/avaliacao/TodosCiclosTable.tsx` |
| `* especificado: a 100 % o card está inteiro e o canto do recorte (16 px) é MAIOR` | `src/components/avaliacao/animacaoFeedbacks.ts` |
| `* real (UUID) para o conjunto ser REAL. Só conjuntos 100% `mock-*`/`demo-*`` | `src/components/avaliacao/aprovacaoGestor.ts` |
| `* — sem largura alguma a barra ocuparia 100%.` | `src/components/avaliacao/barraProgressoAnim.ts` |
| `* (fundo 10 %, borda 25 %, texto cheio), com uma família de cor do sistema por` | `src/components/avaliacao/feedbacksComum.ts` |
| `* Pele por TIPO de meta — DISCRETA de propósito (fundo a 10 %, borda a 25 %,` | `src/components/avaliacao/metasComum.ts` |
| `* etiqueta de SITUAÇÃO, um degrau acima em intensidade (fundo a 20 %, borda a` | `src/components/avaliacao/metasComum.ts` |
| `* MOTIVO — nunca uma classificação aproximada e nunca redistribuindo os 60%.` | `src/components/avaliacao/motorAvaliacao360.ts` |
| `* disponível, normalizados para totalizar 100%.` | `src/components/avaliacao/motorAvaliacao360.ts` |
| `* não há classificação — e os 60% NÃO são redistribuídos para as outras` | `src/components/avaliacao/motorAvaliacao360.ts` |
| `* • POTENCIAL = 100% gestor, com VALIDAÇÃO OBRIGATÓRIA do RH vinculada à versão` | `src/components/avaliacao/motorAvaliacao360.ts` |
| `/** Pesos oficiais: Gestor 60% · Pares 25% · Autoavaliação 10% · Subordinados 5%. */` | `src/components/avaliacao/motorAvaliacao360.ts` |
| `/** Potencial informado pelo gestor (100% do eixo horizontal). */` | `src/components/avaliacao/motorAvaliacao360.ts` |
| `* ausência é de ACOMPANHAMENTO, não um 0% de execução.` | `src/components/avaliacao/pdiComum.ts` |
| `* o card nunca converte status em percentual nem mostra 0% no lugar do vazio.` | `src/components/avaliacao/pdiComum.ts` |
| `* • 0–39 % → âmbar (`from-warning/60 to-warning`)` | `src/components/avaliacao/pdiProgressoMock.ts` |
| `* • 40–79 % → lima (`from-primary/70 to-primary`)` | `src/components/avaliacao/pdiProgressoMock.ts` |
| `* • 80–100% → verde (`from-success to-primary`)` | `src/components/avaliacao/pdiProgressoMock.ts` |
| `// Secundário coerente com a faixa: em 100% "andamento" não faz sentido.` | `src/components/avaliacao/pdiProgressoMock.ts` |
| `* Proporção da faixa: o protagonista leva ~28% da largura e divide a linha com` | `src/components/banco-horas/BancoHorasKpis.tsx` |
| `* │ ↑ +12% vs. anterior │ └──────────────┘ └──────────────┘` | `src/components/banco-horas/BancoHorasKpis.tsx` |
| `* │ ↑ +20% vs. anterior │ ← leitura auxiliar` | `src/components/banco-horas/BancoHorasKpis.tsx` |
| `* 10% + borda 50% + texto lime), o mesmo dos chips compactos` | `src/components/banco-horas/CabecalhoBancoHoras.tsx` |
| `da tabela resolver em 100% da faixa.` | `src/components/banco-horas/ExtratoBancoHoras.tsx` |
| `* (`CLASSE_MAIS_FILTROS_ATIVO`): borda lime 50%, tinta 10%,` | `src/components/banco-horas/FiltrosCabecalhoBancoHoras.tsx` |
| `* 2. HOVER ..... borda lime + véu lime 5% + `shadow-glow` (ver` | `src/components/banco-horas/FiltrosCabecalhoBancoHoras.tsx` |
| `* `FilterChip` (`ui/filter-chip.tsx`, ramo `compacto`): borda lime a 50%, tinta` | `src/components/banco-horas/FiltrosCabecalhoBancoHoras.tsx` |
| `* lime a 10% e texto/ícone no lime. É o mesmo desenho que marca filtro ativo` | `src/components/banco-horas/FiltrosCabecalhoBancoHoras.tsx` |
| `* • `hover:bg-primary/5` — véu de lime a 5% (destaque sem virar botão cheio);` | `src/components/banco-horas/FiltrosCabecalhoBancoHoras.tsx` |
| `* │ │ 8 │ ● Negativos 2 25% │` | `src/components/banco-horas/SituacaoSaldosCard.tsx` |
| `* │ │ Total │ ● Zerados 1 12% │` | `src/components/banco-horas/SituacaoSaldosCard.tsx` |
| `* │ ╭───────╮ ● Positivos 5 63% │` | `src/components/banco-horas/SituacaoSaldosCard.tsx` |
| `* ocupa 100% e o outro fica proporcional. Escalas independentes (cada barra` | `src/components/banco-horas/bancoHorasComum.ts` |
| `O custo total de benefícios representa aproximadamente 12% da folha bruta total. Considere revisar o plano` | `src/components/beneficios/BeneficiosDashboard.tsx` |
| `transition={{ delay: i * 0.05 }}` | `src/components/beneficios/BeneficiosDashboard.tsx` |
| `* `bg-muted/10`, que soma só ~2% de luminosidade ao card. Resultado: os subcards` | `src/components/calculadoraRescisao/ResultadoRescisao.tsx` |
| `// e último marcador a 84% do traço, medido com `justify-between`.` | `src/components/colaborador-detalhes/TrabalhoHierarquiaTab.tsx` |
| `transition: { delay: i * 0.18, duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94] as const },` | `src/components/colaborador-detalhes/TrabalhoHierarquiaTab.tsx` |
| `transition={{ duration: BARRA_PROGRESSO_DURACAO_S, delay: 0.15 + index * 0.1, ease: BARRA_PROGRESSO_EASE }}` | `src/components/colaborador-detalhes/desenvolvimento/DesenvolvimentoProfissionalCard.tsx` |
| `transition={{ delay: index * 0.05 }}` | `src/components/colaboradores/ColaboradorHistory.tsx` |
| `* damping 30 → ζ ≈ 0,86: passa ~1% do alvo (um "respiro" de 0,4 px,` | `src/components/colaboradores/ColaboradorViewSwitcher.tsx` |
| `transition={{ delay: 0.5 + i * 0.05 }}` | `src/components/dashboard/BarChartWidget.tsx` |
| `transition={{ duration: 0.6, delay: i * 0.08, ease: [0.25, 0.46, 0.45, 0.94] }}` | `src/components/dashboard/BarChartWidget.tsx` |
| `delay: movimentoReduzido ? 0 : 0.5 + i * 0.15,` | `src/components/dashboard/DepartmentsCard.tsx` |
| `transition={{ delay: i * 0.08 }}` | `src/components/dashboard/EventTimeline.tsx` |
| `100% da largura — revelando o desenho da esquerda pra` | `src/components/dashboard/HeadcountOverviewCard.tsx` |
| `* [ícone 36] Título [ +20% ]` | `src/components/dashboard/MetricCard.tsx` |
| `// linha de apoio caber em UMA linha ("150% vs. período` | `src/components/dashboard/MetricCard.tsx` |
| `transition={{ delay: 0.5 + i * 0.06 }}` | `src/components/dashboard/QuickActionsGrid.tsx` |
| `// — não mais uma barra em posição absoluta calculada sobre "50% da` | `src/components/dashboard/ResumoOperacionalCard.tsx` |
| `* 100% visível — 1,8 s por segmento, 0,2 s de atraso inicial, 0,15 s entre` | `src/components/dashboard/TipoVinculoCard.tsx` |
| `const absenteismoScore = Math.max(0, 100 - absenteismo * 10); // 0% = 100, 10% = 0` | `src/components/dashboard/WorkforceHealthScore.tsx` |
| `const arcLength = (compositeScore / 100) * circumference * 0.75; // 270 degree arc` | `src/components/dashboard/WorkforceHealthScore.tsx` |
| `const turnoverScore = Math.max(0, 100 - turnover * 5); // 0% = 100, 20% = 0` | `src/components/dashboard/WorkforceHealthScore.tsx` |
| `strokeDasharray={`${circumference * 0.75} ${circumference * 0.25}`}` | `src/components/dashboard/WorkforceHealthScore.tsx` |
| `transition={{ delay: 0.8 + i * 0.1 }}` | `src/components/dashboard/WorkforceHealthScore.tsx` |
| `turnoverScore * 0.3 + absenteismoScore * 0.25 + cadastroScore * 0.2 + feriasScore * 0.15 - passivoPenalty` | `src/components/dashboard/WorkforceHealthScore.tsx` |
| `// dele no anel — começando no topo (`+ circunferência * 0.25`).` | `src/components/dashboard/anelDonut.tsx` |
| `deslocamento: -acumulado + circunferencia * 0.25,` | `src/components/dashboard/anelDonut.tsx` |
| `* → o card seguinte parte com o anterior a ~23% do percurso:` | `src/components/dashboard/entradaDashboard.ts` |
| `* 125% (20 px) = 120 px — com a caixa maior que o desenho, o centro do` | `src/components/dashboard/analytics/ComplianceESocialCard.tsx` |
| `* fica em 0% em vez de inventar aceitação.` | `src/components/dashboard/analytics/ComplianceESocialCard.tsx` |
| `// Trunca em vez de arredondar: 148/150 = 98,67% deve exibir 98% (o card nunca promete` | `src/components/dashboard/analytics/ComplianceESocialCard.tsx` |
| `transition={{ duration: 0.2, delay: idx * 0.05 }}` | `src/components/dashboard/analytics/PendenciasDetailDialog.tsx` |
| `98% Aceitação` | `src/components/dashboard/analytics/widgets.tsx` |
| `if (value >= maxValue * 0.5) return 'from-primary-glow to-primary';` | `src/components/dashboard/analytics/widgets.tsx` |
| `if (value >= maxValue * 0.8) return 'from-destructive to-destructive/70';` | `src/components/dashboard/analytics/widgets.tsx` |
| `transition={{ delay: i * 0.05 }}` | `src/components/dashboard/analytics/widgets.tsx` |
| `transition={{ delay: index * 0.1 }}` | `src/components/dashboard/analytics/widgets.tsx` |
| `Colaboradores acima de 30% de desconto` | `src/components/descontos/FinancialSummaryCards.tsx` |
| `* Era 0.35 e virou 0.30: 35% é a margem TOTAL da Lei 10.820 art. 1º §1º, da` | `src/components/descontos/MargemConsignavelPainel.tsx` |
| `* empréstimo é 30%, que é o que esta tela sempre aplicou. Os 35% seguem` | `src/components/descontos/MargemConsignavelPainel.tsx` |
| `* qual 5% são exclusivos do cartão de crédito consignado. A faixa do` | `src/components/descontos/MargemConsignavelPainel.tsx` |
| `* Era 0.35 e virou 0.30: 35% é a margem TOTAL da Lei 10.820 art. 1º §1º, da` | `src/components/descontos/NewLoanDialog.tsx` |
| `* empréstimo é 30%, que é o que esta tela sempre aplicou. Os 35% seguem` | `src/components/descontos/NewLoanDialog.tsx` |
| `* qual 5% são exclusivos do cartão de crédito consignado. A faixa do` | `src/components/descontos/NewLoanDialog.tsx` |
| `// (`rescisaoCalc.ts:320-323`): 40% na dispensa sem justa causa e no término` | `src/components/desligamentos/DesligamentoDetailSheet.tsx` |
| `// antecipado pelo empregador (acompanha o art. 479), 20% no acordo mútuo e na` | `src/components/desligamentos/DesligamentoDetailSheet.tsx` |
| `transition={{ delay: atraso - ANDAMENTO_GAP * 0.5, duration: ANDAMENTO_GAP, ease: 'easeInOut' }}` | `src/components/desligamentos/DesligamentoDetailSheet.tsx` |
| `transition={{ delay: i * 0.06, type: 'spring', stiffness: 300, damping: 24 }}` | `src/components/desligamentos/DesligamentoKPIs.tsx` |
| `// Ocupa 100% da largura do card "Processos" logo abaixo (mesmo pai). Em telas` | `src/components/desligamentos/GestaoDesligamentos.tsx` |
| `direita NÃO existe: a linha ocupa 100% da largura útil (`w-full`) e o` | `src/components/desligamentos/TrilhaAuditoriaDesligamentos.tsx` |
| `/** Cor do pontinho (`bg-*`) — a MESMA tinta, só sem os 15% de alfa. */` | `src/components/desligamentos/trilhaComum.ts` |
| `transition={{ delay: i * 0.02 }}` | `src/components/epis/EpiCatalogoTable.tsx` |
| `transition={{ delay: i * 0.03 }}` | `src/components/epis/EpiCatalogoTable.tsx` |
| `delay: 0.2 + i * 0.08,` | `src/components/epis/EpiCategoryChart.tsx` |
| `transition={{ delay: i * 0.02 }}` | `src/components/epis/EpiEntregasTable.tsx` |
| `transition={{ delay: i * 0.03 }}` | `src/components/epis/EpiEntregasTable.tsx` |
| `transition={{ delay: i * 0.05, duration: 0.3 }}` | `src/components/epis/EpiKPIs.tsx` |
| `// Sem eventos não há o que checar: não exibir score 100%/nota A nem "tudo conforme".` | `src/components/esocial/ESocialAuditDialog.tsx` |
| `transition={{ delay: i * 0.1 }}` | `src/components/esocial/ESocialPendenciasCard.tsx` |
| `transition={{ delay: i * 0.05 }}` | `src/components/esocial/ESocialTimeline.tsx` |
| `transition={{ delay: i * 0.05, duration: 0.3 }}` | `src/components/exames/ExameKPIs.tsx` |
| `transition={{ delay: i * 0.02 }}` | `src/components/exames/ExameTable.tsx` |
| `transition={{ delay: i * 0.03 }}` | `src/components/exames/ExameTable.tsx` |
| `delay: 0.2 + i * 0.08,` | `src/components/exames/ExameTipoChart.tsx` |
| `if (stats.abonoPecuniario > stats.total * 0.4 && stats.total > 0) {` | `src/components/ferias/FeriasInsights.tsx` |
| `transition={{ delay: i * 0.1 }}` | `src/components/ferias/FeriasInsights.tsx` |
| `transition={{ delay: i * 0.05, duration: 0.4 }}` | `src/components/ferias/FeriasKPIs.tsx` |
| `* KPIs de SLA e alerta visual quando o SLA cai abaixo de 80%.` | `src/components/ferias/FeriasReconciliacaoHistoricoCard.tsx` |
| `transition={{ delay: i * 0.02 }}` | `src/components/ferias/FeriasTable.tsx` |
| `transition={{ delay: idx * 0.05 }}` | `src/components/folha/FolhaAuditTimeline.tsx` |
| `transition={{ delay: i * 0.08 }}` | `src/components/folha/FolhaComposicao.tsx` |
| `transition={{ duration: BARRA_PROGRESSO_DURACAO_S, delay: 0.3 + i * 0.08 }}` | `src/components/folha/FolhaComposicao.tsx` |
| `transition={{ delay: i * 0.1 }}` | `src/components/folha/FolhaESocialSync.tsx` |
| `transition={{ delay: index * 0.06 }}` | `src/components/folha/FolhaKPIs.tsx` |
| `transition={{ delay: index * 0.08 }}` | `src/components/folha/FolhaPipeline.tsx` |
| `if (resumo.totalDescontos > resumo.totalProventos * 0.4) {` | `src/components/folha/FolhaValidationAlerts.tsx` |
| `transition={{ delay: i * 0.05 }}` | `src/components/folha/FolhaValidationAlerts.tsx` |
| `* `border-primary/45` e fundo `bg-primary/10` (10% de alfa, a faixa pedida de` | `src/components/horas-extras/AprovacoesPendentes.tsx` |
| `* vai a 40%, um passo acima dos 30% do botão: a faixa é larga e o contorno` | `src/components/horas-extras/AprovacoesPendentes.tsx` |
| `* │ ⏳ 8 Pend. │ │ ✓ 20h30 Aprov│ │ 📄 20 Total │ │ ✓ 86% Taxa │` | `src/components/horas-extras/HorasExtrasKpis.tsx` |
| `* `kanban-coluna-concluida`: altura final estável (100% responsivo) e cards` | `src/components/kanban/entradaKanban.ts` |
| `* por `kanban-coluna-concluida` (altura 100% estável; cards novos/movidos não` | `src/components/kanban/entradaKanban.ts` |
| `transition={{ delay: i * 0.05 }}` | `src/components/layout/MobileQuickActions.tsx` |
| `transition={{ delay: i * 0.03 }}` | `src/components/medidas-disciplinares/MedidaWorkflowTimeline.tsx` |
| `delay: 0.2 + i * 0.1,` | `src/components/medidas-disciplinares/MedidasGravityScale.tsx` |
| `transition={{ delay: i * 0.05, duration: 0.3 }}` | `src/components/medidas-disciplinares/MedidasKPIs.tsx` |
| `transition={{ delay: i * 0.02 }}` | `src/components/medidas-disciplinares/MedidasTable.tsx` |
| `transition={{ delay: i * 0.03 }}` | `src/components/medidas-disciplinares/MedidasTable.tsx` |
| `transition={{ delay: i * 0.04 }}` | `src/components/medidas-disciplinares/MedidasTimeline.tsx` |
| `transition={{ delay: i * 0.05 }}` | `src/components/obrigacoes/ObrigacoesKPIs.tsx` |
| `* 100ms entre um item e o seguinte, contra os 50ms (`index * 0.05`) da` | `src/components/organograma/organogramaCascade.ts` |
| `* • `delay: index * 0.1`: o atraso cresce com a posição do item na árvore` | `src/components/organograma/organogramaCascade.ts` |
| `* Quanto do FIM de um passo o passo seguinte pode atropelar, em segundos: 30% da` | `src/components/organograma/organogramaReveal.ts` |
| `* `y1 = y2 = 1`, logo o progresso é sempre ≤ 100%: sem overshoot (nada de mola).` | `src/components/organograma/organogramaReveal.ts` |
| `* progresso nunca passa de 100%: não estufa e não volta (aqui não existe` | `src/components/organograma/organogramaReveal.ts` |
| `export const REVEAL_STAGE_OVERLAP = REVEAL_CLOSE_DURATION * 0.3;` | `src/components/organograma/organogramaReveal.ts` |
| `O P50 vem da pesquisa salarial mais recente de cada cargo da grade (aba Mercado). Tolerância de ±5%.` | `src/components/pcs/PcsGradesTab.tsx` |
| `ele fica inteiro fora da área visível (trilha vazia), em 100%` | `src/components/pesquisas/CardPesquisa.tsx` |
| `lados) e ganhou `ml-3` = 0,75rem = 15px nesta base de 125%` | `src/components/pesquisas/CardPesquisa.tsx` |
| `* barra de 48% terminaria no verde) e mudaria o degradê aprovado.` | `src/components/pesquisas/barraAdesaoAnim.ts` |
| `* `chipFiltroComum`). Fundo em tint de 10%, borda em 35% e texto na cor cheia` | `src/components/pesquisas/pesquisasComum.ts` |
| `* 2. grade de duas colunas (~69% / ~31% a partir de `xl`):` | `src/components/ponto/AuditoriaPonto.tsx` |
| `{/* ── DUAS COLUNAS (~69% / ~31% a partir de `xl`) ───────────────────` | `src/components/ponto/AuditoriaPonto.tsx` |
| `// QUATRO COLUNAS dentro da coluna esquerda (que é ~70% da tela): os KPIs` | `src/components/ponto/CentralAjustesKpis.tsx` |
| `* PAINEL DE DETALHES DA CENTRAL DE AJUSTES — coluna direita (~30% no desktop).` | `src/components/ponto/CentralAjustesPainel.tsx` |
| `* (142 76% 40% ≈ #18B361 e 0 63% 35% ≈ #912121) não são estes verdes/vermelhos` | `src/components/ponto/CentralAuditoriaDetalhes.tsx` |
| `* A barra mora na coluna esquerda (~69% do grid da Central), não na largura da` | `src/components/ponto/CentralAuditoriaFiltros.tsx` |
| `* Na Central de Auditoria estes quatro cards vivem na coluna de ~69% — cada um` | `src/components/ponto/CentralAuditoriaKpis.tsx` |
| `{/* Título + selo numa linha que PODE quebrar: na coluna de ~69% o` | `src/components/ponto/CentralAuditoriaKpis.tsx` |
| `podem gerar horas extras a 100%.` | `src/components/ponto/GestaoPontoAnalytics.tsx` |
| `// 1860) — na prática entre 27% e 30% da largura útil, com piso de 320px. O` | `src/components/ponto/PontoAdjustmentRequests.tsx` |
| `// com conteúdo real: a coluna acompanha os ~30% (414px de 1380 e 500px de` | `src/components/ponto/PontoAdjustmentRequests.tsx` |
| `transition={{ delay: idx * 0.05 }}` | `src/components/ponto/PontoAuditTimeline.tsx` |
| `é escuro, então 40% de alfa sumiria por completo na tela.` | `src/components/ponto/PontoBancoHorasCard.tsx` |
| `// 100% independente do resultado (achado da auditoria — "teatro").` | `src/components/ponto/PontoClockRegister.tsx` |
| `// até 60% — os 40% restantes refletem trabalho assíncrono REAL` | `src/components/ponto/PontoClockRegister.tsx` |
| `transition={{ duration: 1, delay: i * 0.05 }}` | `src/components/ponto/PontoClockRegister.tsx` |
| `(14% no tema claro, 22% no escuro). */}` | `src/components/ponto/PontoEquipeStatusCard.tsx` |
| `if (dx <= w * 0.7 && dy <= h * 0.7) return z;` | `src/components/ponto/PontoGeoAnalytics.tsx` |
| `() => [topo, Math.round(topo * 0.75), Math.round(topo * 0.5), Math.round(topo * 0.25), 0],` | `src/components/ponto/PontoGeoDistancia.tsx` |
| `* borda de 1,5 px na cor cheia e fundo da mesma cor a 20%. A última posição é a` | `src/components/ponto/PontoGeoDistancia.tsx` |
| `* cheia do token + preenchimento da MESMA cor a 20% — o par `stroke`/` | `src/components/ponto/PontoGeoDistancia.tsx` |
| `* saltar aos olhos. No hover o preenchimento sobe para 30% — sem sombra, sem` | `src/components/ponto/PontoGeoDistancia.tsx` |
| `* Zoom que faz o diâmetro do perímetro caber em ~62% da altura do mapa — assim` | `src/components/ponto/PontoGeoMapa.tsx` |
| `const metrosPorPixel = (2 * raio) / (altura * 0.62);` | `src/components/ponto/PontoGeoMapa.tsx` |
| `125% rende ~45px) e com o mesmo respiro horizontal (`px-3.5`).` | `src/components/ponto/PontoGeofencingPainel.tsx` |
| `* Acabamento das colunas — os MESMOS números do simulador: 20% de preenchimento` | `src/components/ponto/PontoHorasSemanaCard.tsx` |
| `* preenchimento sobe para 34% e o contorno para 2,5px, sem trocar de cor.` | `src/components/ponto/PontoHorasSemanaCard.tsx` |
| `* `hover:text-primary-glow` = `--primary-glow` (68 100% 58% no claro, 60% no` | `src/components/ponto/acoesCardsPonto.ts` |
| `* `text-primary` = `--primary` (68 100% 48% — o mesmo valor nos dois temas).` | `src/components/ponto/acoesCardsPonto.ts` |
| `* escala de 125% do `<html>` só os converte em 30px / 15px / 12,5px / 15px na` | `src/components/ponto/acoesCardsPonto.ts` |
| `* `tom` é o par fundo + tinta 10% (chip) — mantido para quem quiser o ícone` | `src/components/ponto/centralAjustes.ts` |
| `transition={{ delay: i * 0.05 }}` | `src/components/portal/PortalFinanceiroTab.tsx` |
| `transition={{ delay: 0.25 + i * 0.04 }}` | `src/components/portal/PortalOverviewTab.tsx` |
| `* · Sem payout (0 colaboradores, 0% de bônus ou 0% de meta) não existe ROI:` | `src/components/premiacoes/RewardsSimulator.tsx` |
| `* custo de reposição = salário médio × 3 × colaboradores × 15%` | `src/components/premiacoes/simuladorRoiComum.ts` |
| `* · O custo de reposição assume 3 salários por desligamento e 15% de turnover` | `src/components/premiacoes/simuladorRoiComum.ts` |
| `Regras: permanência &gt; 21 dias, vaga parada &gt; 15 dias e conversão &lt; 60%.` | `src/components/recrutamento/AnalyticsAtencao.tsx` |
| `// seria 0% sobre denominador vazio — mostramos a ausência, não um número.` | `src/components/recrutamento/AnalyticsFunil.tsx` |
| `// Somar percentuais JÁ arredondados fechava 100,1%: o top-3 sai dos totais.` | `src/components/recrutamento/AnalyticsOrigens.tsx` |
| `limite de altura; ocupa 100% da largura útil do modal. */}` | `src/components/recrutamento/CandidatoDetalhesDialog.tsx` |
| `do card) + percentual com a cor semântica. O piso de 6%` | `src/components/recrutamento/DesempenhoVagasDialog.tsx` |
| `* (`useDroppable` com o id da etapa). O card de origem fica em 30% e o` | `src/components/recrutamento/PipelineBoard.tsx` |
| `// quando ALGUÉM chegou à etapa seguinte — 0% por amostra vazia não é alerta.` | `src/components/recrutamento/analyticsComum.ts` |
| `* 20% do card visível — `FRACAO_VISIVEL_PARA_INICIAR`). Depois do primeiro` | `src/components/recrutamento/analyticsFunilAnimacao.ts` |
| `* Fração do card que precisa estar visível para a sequência partir (20%,` | `src/components/recrutamento/analyticsFunilAnimacao.ts` |
| `/** Escala inicial da Triagem: cresce de 65% até o tamanho final (centro a centro). */` | `src/components/recrutamento/analyticsFunilAnimacao.ts` |
| `* `hover:bg-primary/5` ........... o véu de 5% que acompanha a onda;` | `src/components/recrutamento/analyticsVisual.ts` |
| `* before:rounded-[100%]` com `before:transition-transform` | `src/components/recrutamento/analyticsVisual.ts` |
| `* vaga (`TRILHA_BARRA_VAGA`). Com 6px de projeto a barra de 20% virava um traço` | `src/components/recrutamento/analyticsVisual.ts` |
| `* • altura `h-[35px]` — 35px de projeto = 43,75px reais na base de 125%,` | `src/components/recrutamento/analyticsVisual.ts` |
| `transition={{ delay: i * 0.05 }}` | `src/components/relatorios/RelatoriosAgendadosTab.tsx` |
| `transition={{ delay: i * 0.05 }}` | `src/components/relatorios/RelatoriosAnalyticsTab.tsx` |
| `{ mes: 'Fev', custo: (analytics?.custoTotal \|\| 0) * 0.97 },` | `src/components/relatorios/RelatoriosAnalyticsTab.tsx` |
| `{ mes: 'Jan', custo: (analytics?.custoTotal \|\| 0) * 0.95 },` | `src/components/relatorios/RelatoriosAnalyticsTab.tsx` |
| `{ mes: 'Mar', custo: (analytics?.custoTotal \|\| 0) * 0.98 },` | `src/components/relatorios/RelatoriosAnalyticsTab.tsx` |
| `transition={{ delay: i * 0.06 }}` | `src/components/relatorios/RelatoriosExportTab.tsx` |
| `// DD-32 / RD:8 — o percentual padrao e 4% e mora em parametros_sistema. Cargo e pessoa` | `src/components/settings/ComissaoConfigTab.tsx` |
| `Percentual aplicado sobre a hora noturna (22h–05h) no cálculo da folha. A CLT fixa 20%; use este campo` | `src/components/settings/ConfiguracoesGeraisTab.tsx` |
| `quando a convenção coletiva da categoria previr 30%, 40% ou mais.` | `src/components/settings/ConfiguracoesGeraisTab.tsx` |
| `transition={{ delay: i * 0.04 }}` | `src/components/sst/SSTEPIsTab.tsx` |
| `transition={{ delay: i * 0.05 }}` | `src/components/sst/SSTIncidentesTab.tsx` |
| `transition={{ delay: i * 0.05, type: 'spring', stiffness: 100 }}` | `src/components/sst/SSTKPIs.tsx` |
| `transition={{ delay: i * 0.05 }}` | `src/components/sst/SSTNRsTab.tsx` |
| `transition={{ delay: i * 0.06 }}` | `src/components/sst/SSTProgramasTab.tsx` |
| `transition={{ delay: i * 0.06 }}` | `src/components/sst/SSTRiscosTab.tsx` |
| `* 0%–49% → `--warning` (mais profundo no início) → `--coins` (âmbar → amarelo)` | `src/components/treinamentos/InscricoesPainel.tsx` |
| `* 100% → `--success` → `--primary` (verde → lime)` | `src/components/treinamentos/InscricoesPainel.tsx` |
| `* 50%–99% → `--info` (mais profundo no início) → `--aqua` (azul → ciano)` | `src/components/treinamentos/InscricoesPainel.tsx` |
| `* Intensidades: fundo 10–12%, borda 25%, texto na cor cheia — exceto o violeta,` | `src/components/treinamentos/TreinamentoBadges.tsx` |
| `* em `CATEGORIAS`), em intensidade controlada: fundo 10–12%, borda 25% e` | `src/components/treinamentos/TreinamentoBadges.tsx` |
| `* para “Não informado”. Fundos em 8% e bordas em 20%.` | `src/components/treinamentos/TreinamentoBadges.tsx` |
| `* 0.08 s por índice). O objeto é IMPORTADO da referência (não é uma cópia), então` | `src/components/treinamentos/TrilhaCard.tsx` |
| `* ("—") em vez de 0%, que seria uma afirmação falsa.` | `src/components/treinamentos/treinamentosDerivacoes.ts` |
| `temas; 80% do texto principal mantém a hierarquia (horário` | `src/components/turnos/CalendarioSemanal.tsx` |
| `// terminou (o arco precisa desenhar 100% visível) e com dados na mão.` | `src/components/turnos/ColunaLateralTurnos.tsx` |
| `* TURNOS & ESCALAS — SELETOR DE COR DO TURNO (100% dark, sem UI nativa).` | `src/components/turnos/SeletorCor.tsx` |
| `* semeada). Sem permissão, a tela continua 100% navegável: calendário, mês,` | `src/components/turnos/TurnosConteudo.tsx` |
| `* `px-3 py-2.5` + `gap-1` + ícone `h-6` — o mesmo desenho, ~24% mais baixo` | `src/components/turnos/TurnosKpiCards.tsx` |
| `// (22% da abertura). Com movimento normal é imperceptível — nesse instante` | `src/components/ui/cascade-motion.ts` |
| `// ela ainda tem 16% do tamanho e está crescendo. Com movimento REDUZIDO é` | `src/components/ui/cascade-motion.ts` |
| `// saída ele só cai depois da 1ª fase — quando a caixa já está com 16% da` | `src/components/ui/cascade-motion.ts` |
| ``select.tsx`, não uma cópia. Content acima continua 100% Radix` | `src/components/ui/dropdown-menu.tsx` |
| `* ~23% do percurso: sobreposição clara, cascata percebida card a card, e uma` | `src/components/ui/entradaGlobal.ts` |
| `* + pílula do contador a 15%; selecionado = a MESMA família um` | `src/components/ui/filter-chip.tsx` |
| `* A variante `brilho` acende em VIDRO (tinta de 20% + halo) porque nas telas` | `src/components/ui/filter-chip.tsx` |
| `* degrau acima (borda 55–60%, tinta 20%, texto cheio) + o HALO` | `src/components/ui/filter-chip.tsx` |
| `* nos DOIS estados — repouso = borda 25% + tinta 10% + texto 90%` | `src/components/ui/filter-chip.tsx` |
| `* repouso borda 25% + tinta 10% + texto 90% + pílula do contador a 15%` | `src/components/ui/filter-chip.tsx` |
| `* selecionado borda 55–60% + tinta 20% + texto cheio + halo `shadow-glow*`` | `src/components/ui/filter-chip.tsx` |
| `/** Fundo no repouso: tinta de 10% da família. */` | `src/components/ui/filter-chip.tsx` |
| `/** Fundo no selecionado: tinta de 20% (vidro, nunca preenchimento opaco). */` | `src/components/ui/filter-chip.tsx` |
| `/** Pílula do contador no repouso (tinta 15% + número na cor da família). */` | `src/components/ui/filter-chip.tsx` |
| `/** Pílula do contador no selecionado (tinta 25% + número na cor cheia). */` | `src/components/ui/filter-chip.tsx` |
| `// 20%, borda 55–60%, texto cheio) + o HALO do tema. Quem destaca é` | `src/components/ui/filter-chip.tsx` |
| `// botão. O número mora na pílula translúcida da família (tinta 15% no` | `src/components/ui/filter-chip.tsx` |
| `// repouso, 25% no aceso) na cor do status — a MESMA leitura dos chips` | `src/components/ui/filter-chip.tsx` |
| `: // INATIVO BRILHO = casulo COLORIDO da mesma família (borda 25%,` | `src/components/ui/filter-chip.tsx` |
| `* deslocado 150% + escalado 2.5x) e desliza para o centro no hover,` | `src/components/ui/flow-hover-button.tsx` |
| `before:rounded-[100%] before:transition-transform before:duration-700 before:content-['']` | `src/components/ui/flow-hover-button.tsx` |
| `* A COR: `--background` (216 48% 8% no tema escuro) é o token mais ESCURO do` | `src/components/ui/linha-tabela-hover.ts` |
| `* cai para ~216 40% 10%: a linha afunda discretamente sem competir com o` | `src/components/ui/linha-tabela-hover.ts` |
| `* conteúdo. `--muted`/`--secondary`/`--accent` (14% de luz) clareariam — o` | `src/components/ui/linha-tabela-hover.ts` |
| `* pedido é o oposto. No tema claro o mesmo par se repete (card 100% →` | `src/components/ui/linha-tabela-hover.ts` |
| `* sistema e já fica ABAIXO de `--card` (214 42% 12%, a superfície das tabelas) —` | `src/components/ui/linha-tabela-hover.ts` |
| `* é o único jeito de escurecer usando o design system. A 60% de alfa o composto` | `src/components/ui/linha-tabela-hover.ts` |
| `transition={{ delay: index * 0.05 }}` | `src/components/ui/module-skeleton.tsx` |
| `transition={{ delay: index * 0.1 }}` | `src/components/ui/module-skeleton.tsx` |
| `transition={{ delay: i * 0.03 }}` | `src/components/ui/notification-center.tsx` |
| `* O valor que chega aqui é o dado real (27,8% de participação, 33,3% de` | `src/components/ui/progressMotion.ts` |
| `* delay: 0.15 + i * 0.1, ease: 'easeOut' }}` | `src/components/ui/progressMotion.ts` |
| `* Um `<clipPath>` cujo `<rect>` cresce de 0 a 100% da largura do desenho:` | `src/components/ui/revelacaoGrafico.tsx` |
| `* em 100% (`initial={false}`), sem espera e sem varredura.` | `src/components/ui/revelacaoGrafico.tsx` |
| `// Radix em si fica intocado (ref/seleção/teclado/Collection 100% originais)` | `src/components/ui/select.tsx` |
| `100% Radix (posicionamento/Popper/scroll/collision, intocados).` | `src/components/ui/select.tsx` |
| … +173 linhas — lista completa em `context.json` | |

## H. Parâmetros de negócio (constantes, prazos, limites)

### H.1 Constantes

| Constante | Valor | Arquivo |
|---|---|---|
| `CACHE_VERSION` | `'v5'` | `public/sw-custom.js` |
| `HORA_NOTURNA_INICIO_MIN` | `22` | `src/calculators/adicionalNoturno.ts` |
| `HORA_NOTURNA_FIM_MIN` | `5` | `src/calculators/adicionalNoturno.ts` |
| `FATOR_HORA_REDUZIDA` | `60` | `src/calculators/adicionalNoturno.ts` |
| `DIAS_FERIAS_POR_AVO` | `2.5` | `src/calculators/passivoTrabalhista.ts` |
| `TERCO` | `1` | `src/calculators/passivoTrabalhista.ts` |
| `ALIQ_FGTS` | `0.08` | `src/calculators/passivoTrabalhista.ts` |
| `MULTA_FGTS` | `0.4` | `src/calculators/passivoTrabalhista.ts` |
| `ALIQ_INSS` | `0.2` | `src/calculators/passivoTrabalhista.ts` |
| `ALIQUOTA_FGTS` | `0.08` | `src/calculators/tabelas.ts` |
| `VA_VR_MAX_DESCONTO_PAT` | `0.2` | `src/calculators/tabelas.ts` |
| `BACKUP_RUNS_LIMIT` | `5` | `src/components/admin/BackupHealthSection.tsx` |
| `KEEP` | `20` | `src/components/admin/HealthTrendCard.tsx` |
| `AUDIT_UNIFIED_LIMIT` | `100` | `src/components/admin/UnifiedAuditSection.tsx` |
| `JANELA_PADRAO_DIAS` | `30` | `src/components/admin/janelaAuditoria.ts` |
| `DIA_MS` | `24` | `src/components/admissoes/AdmissoesDashboard.tsx` |
| `ALTURA_WIDGET` | `'h-[256px]'` | `src/components/admissoes/AdmissoesDashboard.tsx` |
| `ALTURA_LISTA_WIDGET` | `'h-[136px]'` | `src/components/admissoes/AdmissoesDashboard.tsx` |
| `HOVER_LINHA_WIDGET` | `'hover:bg-background/70'` | `src/components/admissoes/AdmissoesDashboard.tsx` |
| `LEGENDA_AREA` | `'text-caption leading-tight'` | `src/components/admissoes/AdmissoesDashboard.tsx` |
| `BUCKET` | `'documentos'` | `src/components/admissoes/ArquivosAdmissaoLista.tsx` |
| `MAX_BYTES` | `10` | `src/components/admissoes/ArquivosAdmissaoLista.tsx` |
| `VALOR_TODOS` | `'__todos__'` | `src/components/admissoes/AuditoriaAdmissoesContent.tsx` |
| `ROTA_LOGS_GLOBAIS` | `'/auditoria'` | `src/components/admissoes/AuditoriaAdmissoesContent.tsx` |
| `BLOCOS_CASCATA_EVENTO` | `3` | `src/components/admissoes/AuditoriaAdmissoesContent.tsx` |
| `FUNDO_PROGRESSO` | `'bg-background/60'` | `src/components/admissoes/DetalhesAdmissaoDialog.tsx` |
| `MIOLO_STEPPER_OPACO` | `'bg-card'` | `src/components/admissoes/DetalhesAdmissaoDialog.tsx` |
| `LIMITE_DESCRICAO` | `120` | `src/components/admissoes/DetalhesAdmissaoDialog.tsx` |
| `ACOES_HEADER` | `'shrink-0 pr-9'` | `src/components/admissoes/DetalhesAdmissaoDialog.tsx` |
| `ACOES_HEADER_EIXO` | `'-mt-2'` | `src/components/admissoes/DetalhesAdmissaoDialog.tsx` |
| `BLOCOS_CASCATA` | `3` | `src/components/admissoes/DetalhesAdmissaoDialog.tsx` |
| `DESTAQUE_MS` | `1000` | `src/components/admissoes/DetalhesAdmissaoDialog.tsx` |
| `RECUO_SCROLL` | `12` | `src/components/admissoes/DetalhesAdmissaoDialog.tsx` |
| `DESTAQUE_DESTINO` | `'border-primary/40 bg-primary/5'` | `src/components/admissoes/DetalhesAdmissaoDialog.tsx` |
| `MAX_STAGGER` | `5` | `src/components/admissoes/GestaoCandidatos.tsx` |
| `INICIO_FILTROS` | `0.05` | `src/components/admissoes/GestaoCandidatos.tsx` |
| `PASSO_FILTROS` | `0.028` | `src/components/admissoes/GestaoCandidatos.tsx` |
| `INICIO_CHIPS` | `0.18` | `src/components/admissoes/GestaoCandidatos.tsx` |
| `PASSO_CHIPS` | `0.022` | `src/components/admissoes/GestaoCandidatos.tsx` |
| `INICIO_CARD` | `0.38` | `src/components/admissoes/GestaoCandidatos.tsx` |
| `PASSO_CARD_VARIANTS` | `0.08` | `src/components/admissoes/GestaoCandidatos.tsx` |
| `MAX_STAGGER_INDEX` | `5` | `src/components/admissoes/GestaoKits.tsx` |
| `CARTOES_ESQUELETO` | `3` | `src/components/admissoes/GestaoKits.tsx` |
| `TODOS_DEPARTAMENTOS` | `'todos'` | `src/components/admissoes/GestaoKits.tsx` |
| `BLOCOS_CASCATA` | `3` | `src/components/admissoes/KitOnboardingDialog.tsx` |
| `BLOCOS_CASCATA` | `3` | `src/components/admissoes/NovaAdmissaoDialog.tsx` |
| `BLOCOS_CASCATA` | `3` | `src/components/admissoes/OnboardingDetalheDialog.tsx` |
| `DIA_MS` | `24` | `src/components/admissoes/admissoesDerivacoes.ts` |
| `ACAO_PROCESSO_CRIADO` | `'Processo de admissão criado'` | `src/components/admissoes/auditoriaComum.ts` |
| `QUICK_FILTER_PADRAO` | `'todos'` | `src/components/admissoes/auditoriaDerivacoes.ts` |
| `PRAZO_DIAS_PADRAO` | `5` | `src/components/admissoes/onboardingDerivacoes.ts` |
| `MARCOS` | `4` | `src/components/admissoes/onboardingDerivacoes.ts` |
| `JANELA_RISCO_DIAS` | `3` | `src/components/admissoes/onboardingDerivacoes.ts` |
| `ORDEM_ONBOARDING_PADRAO` | `'criticos'` | `src/components/admissoes/onboardingDerivacoes.ts` |
| `MAX_FILE_SIZE` | `10` | `src/components/afastamentos/AfastamentoDocumentManager.tsx` |
| `CONTADORES` | `'grid grid-cols-2 gap-3 sm:grid-cols-4'` | `src/components/auditoria/AtividadeUsuarioPanel.tsx` |
| `LIMITE_ATIVIDADE_USUARIO` | `300` | `src/components/auditoria/atividadeUsuario.ts` |
| `DONUT_PX` | `140` | `src/components/avaliacao/AnaliticosDesempenho.tsx` |
| `ANIM_DONUT_MS` | `1400` | `src/components/avaliacao/AnaliticosDesempenho.tsx` |
| `ANIM_LEGENDA_MS` | `550` | `src/components/avaliacao/AnaliticosDesempenho.tsx` |
| `ANIM_LEGENDA_DESLOCAMENTO_PX` | `-12` | `src/components/avaliacao/AnaliticosDesempenho.tsx` |
| `ANIM_ENTRADA_MS` | `400` | `src/components/avaliacao/AnaliticosDesempenho.tsx` |
| `ANIM_ENTRADA_POR_INDICE_MS` | `80` | `src/components/avaliacao/AnaliticosDesempenho.tsx` |
| `COLUNA_XL` | `'hidden xl:flex'` | `src/components/avaliacao/AuditoriaEvento.tsx` |
| `TODOS` | `'__todos'` | `src/components/avaliacao/AuditoriaFiltros.tsx` |
| `MOCK_VISUAL_ETAPA_ATUAL` | `2` | `src/components/avaliacao/CicloAtivoPanel.tsx` |
| `ETAPAS_REVEAL_GAP` | `0.45` | `src/components/avaliacao/CicloAtivoPanel.tsx` |
| `TODOS` | `'__todos'` | `src/components/avaliacao/FeedbacksFiltros.tsx` |
| `TAM` | `112` | `src/components/avaliacao/FeedbacksResumo.tsx` |
| `ESP` | `14` | `src/components/avaliacao/FeedbacksResumo.tsx` |
| `ALTURA_MARCO_MES` | `18` | `src/components/avaliacao/FeedbacksTimeline.tsx` |
| `VAO_MARCO_CARDS` | `12` | `src/components/avaliacao/FeedbacksTimeline.tsx` |
| `FRACAO_PARA_INICIAR` | `0.08` | `src/components/avaliacao/FeedbacksTimeline.tsx` |
| `TODOS` | `'__todos'` | `src/components/avaliacao/MetasFiltros.tsx` |
| `POR_PAGINA_PADRAO` | `6` | `src/components/avaliacao/MetasOKRsTab.tsx` |
| `TODOS` | `'__todos'` | `src/components/avaliacao/NineBoxFiltros.tsx` |
| `BLOCOS_CASCATA` | `3` | `src/components/avaliacao/NovaMetaDialog.tsx` |
| `VAZIO` | `'__vazio'` | `src/components/avaliacao/NovaMetaDialog.tsx` |
| `BLOCOS_CASCATA` | `3` | `src/components/avaliacao/NovoCicloDialog.tsx` |
| `BLOCOS_CASCATA` | `4` | `src/components/avaliacao/NovoFeedbackDialog.tsx` |
| `BLOCOS_CASCATA` | `3` | `src/components/avaliacao/NovoPdiDialog.tsx` |
| `BLOCOS_CASCATA` | `2` | `src/components/avaliacao/PdiDetalheDialog.tsx` |
| `TODOS` | `'__todos'` | `src/components/avaliacao/PdiFiltros.tsx` |
| `POR_PAGINA_PADRAO` | `6` | `src/components/avaliacao/PdiTab.tsx` |
| `DURACAO_CABECALHO` | `0.35` | `src/components/avaliacao/PerformanceAuditTimeline.tsx` |
| `DURACAO_EVENTO` | `0.45` | `src/components/avaliacao/PerformanceAuditTimeline.tsx` |
| `INTERVALO_EVENTO` | `0.18` | `src/components/avaliacao/PerformanceAuditTimeline.tsx` |
| `EASE_CASCATA` | `'easeOut'` | `src/components/avaliacao/PerformanceAuditTimeline.tsx` |
| `MARGEM_REDE_SEGURANCA` | `2` | `src/components/avaliacao/PerformanceAuditTimeline.tsx` |
| `DURACAO_RECOLHER` | `0.25` | `src/components/avaliacao/PerformanceAuditTimeline.tsx` |
| `DURACAO_MINIMA_SAIDA` | `0.35` | `src/components/avaliacao/PerformanceAuditTimeline.tsx` |
| `TAMANHO` | `84` | `src/components/avaliacao/ProgressoDonut.tsx` |
| `RAIO` | `35` | `src/components/avaliacao/ProgressoDonut.tsx` |
| `PERIMETRO` | `2` | `src/components/avaliacao/ProgressoDonut.tsx` |
| `ANIM_MS` | `1400` | `src/components/avaliacao/ProgressoDonut.tsx` |
| `ESPESSURA` | `8` | `src/components/avaliacao/ProgressoDonut.tsx` |
| `EXPANSAO_DURACAO_S` | `0.9` | `src/components/avaliacao/animacaoFeedbacks.ts` |
| `EXPANSAO_ESCALA_INICIAL` | `0.78` | `src/components/avaliacao/animacaoFeedbacks.ts` |
| `EXPANSAO_CLIP_INICIAL` | `'inset(35% 25% round 16px)'` | `src/components/avaliacao/animacaoFeedbacks.ts` |
| `EXPANSAO_CLIP_FINAL` | `'inset(0% 0% round 16px)'` | `src/components/avaliacao/animacaoFeedbacks.ts` |
| `CASCATA_DURACAO_S` | `0.6` | `src/components/avaliacao/animacaoFeedbacks.ts` |
| `CASCATA_Y_INICIAL` | `-48` | `src/components/avaliacao/animacaoFeedbacks.ts` |
| `CASCATA_PASSO_S` | `0.2` | `src/components/avaliacao/animacaoFeedbacks.ts` |
| `MIN_CARACTERES_JUSTIFICATIVA_DEVOLUCAO` | `10` | `src/components/avaliacao/aprovacaoGestor.ts` |
| `BARRA_ATRASO_S` | `0.15` | `src/components/avaliacao/barraProgressoAnim.ts` |
| `BARRA_ATRASO_POR_INDICE_S` | `0.1` | `src/components/avaliacao/barraProgressoAnim.ts` |
| `BARRA_EASE` | `'easeOut'` | `src/components/avaliacao/barraProgressoAnim.ts` |
| `DEGRADE_ALTO` | `'bg-gradient-to-r from-success to-primary'` | `src/components/avaliacao/desempenhoComum.ts` |
| `DEGRADE_MEDIO` | `'bg-gradient-to-r from-primary/70 to-primary'` | `src/components/avaliacao/desempenhoComum.ts` |
| `DEGRADE_BAIXO` | `'bg-gradient-to-r from-warning/60 to-warning'` | `src/components/avaliacao/desempenhoComum.ts` |
| `DEGRADE_CRITICO` | `'bg-gradient-to-r from-destructive/60 to-destructive-vivid'` | `src/components/avaliacao/desempenhoComum.ts` |
| `CHAVE_REGISTROS_DEMO` | `'dp-desempenho-demo-registros'` | `src/components/avaliacao/desempenhoDemoStore.ts` |
| `TEXTO_NAO_INFORMADO` | `'Não informado'` | `src/components/avaliacao/feedbackCanonico.ts` |
| `TEXTO_NAO_APLICAVEL` | `'Não aplicável'` | `src/components/avaliacao/feedbackCanonico.ts` |
| `DIA_MS` | `86` | `src/components/avaliacao/metasComum.ts` |
| `ESTRATEGIA_ATIVA` | `'mais_recente'` | `src/components/avaliacao/nineBoxConsolidacao.ts` |
| `CICLO_ATUAL` | `'mock-ciclo-3'` | `src/components/avaliacao/nineBoxMock.ts` |
| `CICLO_ANTERIOR` | `'mock-ciclo-2'` | `src/components/avaliacao/nineBoxMock.ts` |
| `TEXTO_PROGRESSO_AUSENTE` | `'Progresso não acompanhado'` | `src/components/avaliacao/pdiComum.ts` |
| `DETALHE_PROGRESSO_AUSENTE` | `'O plano ainda não teve percentual de execução informado.'` | `src/components/avaliacao/pdiComum.ts` |
| `MIN_CARACTERES_MOTIVO` | `3` | `src/components/avaliacao/statusFeedback.ts` |
| `MIN_CARACTERES_JUSTIFICATIVA` | `10` | `src/components/avaliacao/statusFeedback.ts` |
| `CHAVE_HISTORICO_FEEDBACK` | `'historico_feedback'` | `src/components/avaliacao/useHistoricoFeedback.ts` |
| `LIMITE_VISIVEL` | `3` | `src/components/banco-horas/AlertaSaldoNegativoCard.tsx` |
| `CARTAO` | `'min-w-0 overflow-hidden rounded-[11px] border-border bg-card'` | `src/components/banco-horas/BancoHorasKpis.tsx` |
| `LINHA_CARTAO` | `'flex items-center gap-[10px] border p-[13px]'` | `src/components/banco-horas/BancoHorasKpis.tsx` |
| `COLUNA_TEXTO` | `'flex min-w-0 flex-1 flex-col items-start gap-[3px]'` | `src/components/banco-horas/BancoHorasKpis.tsx` |
| `VALOR_CARTAO` | `'min-w-0 max-w-full truncate text-data'` | `src/components/banco-horas/BancoHorasKpis.tsx` |
| `POR_PAGINA_PADRAO` | `8` | `src/components/banco-horas/ExtratoBancoHoras.tsx` |
| `COLAPSO_SALDO_ANTES` | `'max-2xl:invisible max-2xl:overflow-hidden max-2xl:p-0'` | `src/components/banco-horas/ExtratoBancoHoras.tsx` |
| `COLAPSO_SALDO_ATUAL` | `'max-md:invisible max-md:overflow-hidden max-md:p-0'` | `src/components/banco-horas/ExtratoBancoHoras.tsx` |
| `COLAPSO_MOTIVO` | `'max-lg:invisible max-lg:overflow-hidden max-lg:p-0'` | `src/components/banco-horas/ExtratoBancoHoras.tsx` |
| `PRAZO_PADRAO_MESES` | `6` | `src/components/banco-horas/bancoHorasComum.ts` |
| `ABAS_HIGHLIGHT` | `'rounded-lg bg-primary shadow-sm'` | `src/components/calculadoraRescisao/ResultadoRescisao.tsx` |
| `DIAS_HISTORICO` | `365` | `src/components/colaborador-detalhes/AfastamentosTab.tsx` |
| `BUCKET` | `'documentos'` | `src/components/colaborador-detalhes/ColaboradorDocuments.tsx` |
| `DIAS_ALERTA_VALIDADE` | `60` | `src/components/colaborador-detalhes/DocumentosComplianceResumoTab.tsx` |
| `BUCKET` | `'documentos-colaboradores'` | `src/components/colaborador-detalhes/DocumentosPessoaisTab.tsx` |
| `BUCKET` | `'documentos'` | `src/components/colaborador-detalhes/documentos/DocumentosDigitaisCard.tsx` |
| `BUCKET` | `'documentos-colaboradores'` | `src/components/colaborador-detalhes/documentos/DocumentosPessoaisCard.tsx` |
| `DEFAULT_ACCEPT` | `'.pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx,.csv'` | `src/components/colaborador-detalhes/documentos/FileUploadField.tsx` |
| `DEFAULT_MAX_SIZE_MB` | `10` | `src/components/colaborador-detalhes/documentos/FileUploadField.tsx` |
| `DIAS_ALERTA_VALIDADE` | `60` | `src/components/colaborador-detalhes/documentos/PrazosAlertasCard.tsx` |
| `ROW_STAGGER` | `0.12` | `src/components/colaborador-detalhes/historico/HistoryEventRow.tsx` |
| `SUB_STEP` | `0.14` | `src/components/colaborador-detalhes/historico/HistoryEventRow.tsx` |
| `DIRECTORY_MAX_STAGGER_INDEX` | `5` | `src/components/colaboradores/ColaboradorDirectoryGrid.tsx` |
| `ROW_DURATION` | `0.28` | `src/components/colaboradores/ColaboradorTable.tsx` |
| `ROW_MAX_STAGGER_INDEX` | `7` | `src/components/colaboradores/ColaboradorTable.tsx` |
| `ROW_STAGGER_STEP` | `0.05` | `src/components/colaboradores/ColaboradorTable.tsx` |
| `CAMPO_AMOSTRA` | `'amostra'` | `src/components/conferencia-cadastro/camposCadastro.ts` |
| `SEM_CONVENIO` | `'__sem_convenio__'` | `src/components/convenios/ConsignadosPanel.tsx` |
| `GAP_PADRAO` | `3` | `src/components/dashboard/anelDonut.tsx` |
| `INDICE_ENTRADA_KPI` | `0` | `src/components/dashboard/entradaDashboard.ts` |
| `ESCOPO_ENTRADA_DASHBOARD` | `'dashboard-principal'` | `src/components/dashboard/entradaDashboard.ts` |
| `ATTR_CARD_CASCATA` | `'data-entrada-cascata'` | `src/components/dashboard/entradaDashboard.ts` |
| `ATTR_GRUPO_ENTRADA` | `'data-entrada-grupo'` | `src/components/dashboard/entradaDashboard.ts` |
| `GRUPO_ENTRADA_KPI` | `'kpi'` | `src/components/dashboard/entradaDashboard.ts` |
| `GRUPO_ENTRADA_CONTEUDO` | `'conteudo'` | `src/components/dashboard/entradaDashboard.ts` |
| `ATTR_CARD_JA_ANIMADO` | `'data-entrada-aplicada'` | `src/components/dashboard/entradaDashboard.ts` |
| `ATTR_STAGGER_GLOBAL` | `'data-stagger-applied'` | `src/components/dashboard/entradaDashboard.ts` |
| `TOLERANCIA_LINHA_PX` | `12` | `src/components/dashboard/entradaDashboard.ts` |
| `CURVA_CSS` | `'cubic-bezier(0, 0, 0.58, 1)'` | `src/components/dashboard/entradaDashboard.ts` |
| `LADO_ANEL_PX` | `96` | `src/components/dashboard/analytics/ComplianceESocialCard.tsx` |
| `RAIO` | `40` | `src/components/dashboard/analytics/ComplianceESocialCard.tsx` |
| `CIRCUNFERENCIA` | `2` | `src/components/dashboard/analytics/ComplianceESocialCard.tsx` |
| `MARGEM_CONSIGNAVEL_TELA` | `0.3` | `src/components/descontos/MargemConsignavelPainel.tsx` |
| `MARGEM_CONSIGNAVEL_BANCO` | `0.3` | `src/components/descontos/MargemConsignavelPainel.tsx` |
| `MARGEM_CONSIGNAVEL_TELA` | `0.3` | `src/components/descontos/NewLoanDialog.tsx` |
| `MARGEM_CONSIGNAVEL_BANCO` | `0.3` | `src/components/descontos/NewLoanDialog.tsx` |
| `BASE_CONTEUDO_ABA` | `4` | `src/components/desligamentos/DesligamentoDetailSheet.tsx` |
| `ANDAMENTO_GAP` | `0.22` | `src/components/desligamentos/DesligamentoDetailSheet.tsx` |
| `ANDAMENTO_INICIO` | `0.6` | `src/components/desligamentos/DesligamentoDetailSheet.tsx` |
| `COLUNAS_RELATORIO` | `'grid grid-cols-2 gap-x-4 gap-y-3 '` | `src/components/desligamentos/TrilhaAuditoriaDesligamentos.tsx` |
| `SUPERFICIE_LINHA` | `'rounded-lg border border-border bg-background/40 '` | `src/components/desligamentos/TrilhaAuditoriaDesligamentos.tsx` |
| `PAGINA_TRILHA` | `500` | `src/components/desligamentos/TrilhaAuditoriaDesligamentos.tsx` |
| `PAGINAS_TRILHA` | `4` | `src/components/desligamentos/TrilhaAuditoriaDesligamentos.tsx` |
| `COR_TOTAL` | `'hsl(var(--chart-1))'` | `src/components/desligamentos/TurnoverChart.tsx` |
| `DURACAO_S` | `1.8` | `src/components/desligamentos/TurnoverChart.tsx` |
| `DASH_OCULTO` | `'999999'` | `src/components/desligamentos/TurnoverChart.tsx` |
| `AMOSTRAS` | `64` | `src/components/desligamentos/TurnoverChart.tsx` |
| `DIA_MS` | `24` | `src/components/desligamentos/desligamentosDerivacoes.ts` |
| `PRAZO_RESCISAO_DIAS` | `10` | `src/components/desligamentos/desligamentosDerivacoes.ts` |
| `TRILHA_EVENTO_DURACAO` | `0.7` | `src/components/desligamentos/trilhaReveal.ts` |
| `TRILHA_EVENTO_PASSO` | `0.15` | `src/components/desligamentos/trilhaReveal.ts` |
| `TRILHA_PASSOS_MAX` | `8` | `src/components/desligamentos/trilhaReveal.ts` |
| `TRILHA_SAIDA_DURACAO` | `0.25` | `src/components/desligamentos/trilhaReveal.ts` |
| `BUCKET` | `'documentos'` | `src/components/documents/DocumentoPreview.tsx` |
| `LOTE_CALENDARIO` | `200` | `src/components/ferias/CalendarioFerias.tsx` |
| `LIMITE_CALENDARIO` | `10` | `src/components/ferias/CalendarioFerias.tsx` |
| `SLA_ALERT_THRESHOLD` | `80` | `src/components/ferias/FeriasReconciliacaoHistoricoCard.tsx` |
| `TIPO_PENDENCIA_FOLHA` | `'lancamento_folha_pendente'` | `src/components/folha/descontosDisciplinares.ts` |
| `LIMITE_VARIACAO_PROVENTOS` | `0.3` | `src/components/folha/variacaoProventos.ts` |
| `COMPETENCIAS_COMPARADAS` | `3` | `src/components/folha/variacaoProventos.ts` |
| `LIMITE_CARTOES` | `3` | `src/components/horas-extras/AprovacoesPendentes.tsx` |
| `POR_PAGINA_PADRAO` | `10` | `src/components/horas-extras/HistoricoSolicitacoes.tsx` |
| `GRADE` | `'grid grid-cols-1 gap-[13px] sm:grid-cols-2 xl:grid-cols-4'` | `src/components/horas-extras/HorasExtrasKpis.tsx` |
| `VALOR` | `'shrink-0 text-data'` | `src/components/horas-extras/HorasExtrasKpis.tsx` |
| `BLOCOS_CASCATA` | `2` | `src/components/horas-extras/NovaSolicitacaoDialog.tsx` |
| `BLOCOS_CASCATA` | `5` | `src/components/horas-extras/SolicitacaoDetalhesDialog.tsx` |
| `MEDIDA_SELECT_PERIODO` | `'sm:min-w-[138px]'` | `src/components/horas-extras/horasExtrasComum.ts` |
| `MEDIDA_FILTRO_DEPARTAMENTO` | `'sm:min-w-[150px]'` | `src/components/horas-extras/horasExtrasComum.ts` |
| `MEDIDA_FILTRO_STATUS` | `'sm:min-w-[194px] sm:max-w-[260px]'` | `src/components/horas-extras/horasExtrasComum.ts` |
| `MEDIDA_FILTRO_ORDEM` | `'sm:min-w-[170px] sm:max-w-[240px]'` | `src/components/horas-extras/horasExtrasComum.ts` |
| `TODOS_DEPARTAMENTOS` | `'todos'` | `src/components/horas-extras/horasExtrasComum.ts` |
| `HORAS_MAXIMAS_POR_DIA` | `24` | `src/components/horas-extras/validacaoHoras.ts` |
| `PASSO_COLUNA_MS` | `180` | `src/components/kanban/entradaKanban.ts` |
| `MAX_CARDS_ESCALONADOS` | `8` | `src/components/kanban/entradaKanban.ts` |
| `PASSO_COLUNA_REDUZIDO_MS` | `80` | `src/components/kanban/entradaKanban.ts` |
| `TODOS` | `'__todos__'` | `src/components/lgpd/TrilhaAcessoPiiTab.tsx` |
| `DIAS_MAXIMO` | `3650` | `src/components/lgpd/retencaoRegra.ts` |
| `ROTULO_NAO_TRANSMITIDA` | `'Calculada (não transmitida)'` | `src/components/obrigacoes/FgtsDigitalTable.tsx` |
| `CASCADE_STEP` | `0.1` | `src/components/organograma/organogramaCascade.ts` |
| `CASCADE_DURATION` | `0.7` | `src/components/organograma/organogramaCascade.ts` |
| `CASCADE_EXIT_DURATION` | `0.22` | `src/components/organograma/organogramaCascade.ts` |
| `CASCADE_EXIT_OFFSET_Y` | `-4` | `src/components/organograma/organogramaCascade.ts` |
| `CASCADE_EXIT_STEP` | `0.03` | `src/components/organograma/organogramaCascade.ts` |
| `CASCADE_EXIT_MAX_WINDOW` | `0.28` | `src/components/organograma/organogramaCascade.ts` |
| `CASCADE_ENTER_MAX_WINDOW` | `1.6` | `src/components/organograma/organogramaCascade.ts` |
| `REVEAL_OPEN_DURATION` | `0.4` | `src/components/organograma/organogramaReveal.ts` |
| `REVEAL_CLOSE_DURATION` | `0.3` | `src/components/organograma/organogramaReveal.ts` |
| `REVEAL_OFFSET_Y` | `-4` | `src/components/organograma/organogramaReveal.ts` |
| `REVEAL_WAVE_STEP` | `0.09` | `src/components/organograma/organogramaReveal.ts` |
| `REVEAL_MAX_STAGGERED_BLOCKS` | `8` | `src/components/organograma/organogramaReveal.ts` |
| `REVEAL_CLOSE_WAVE_STEP` | `0.05` | `src/components/organograma/organogramaReveal.ts` |
| `REVEAL_MAX_STAGGERED_CLOSE_BLOCKS` | `3` | `src/components/organograma/organogramaReveal.ts` |
| `LIMITE_EVENTOS` | `500` | `src/components/ponto/AuditoriaPonto.tsx` |
| `TITULO_SECAO` | `'text-overline text-muted-foreground'` | `src/components/ponto/CentralAjustesBuscaFiltros.tsx` |
| `TITULO_SECAO` | `'flex items-center gap-1 text-overline leading-tight'` | `src/components/ponto/CentralAjustesPainel.tsx` |
| `CARTAO` | `'rounded-[10px] border px-2.5 py-2.5'` | `src/components/ponto/CentralAjustesPainel.tsx` |
| `VALOR` | `'text-caption leading-tight font-semibold'` | `src/components/ponto/CentralAjustesPainel.tsx` |
| `CELULA` | `'px-2 py-[5px] align-middle'` | `src/components/ponto/CentralAjustesTabela.tsx` |
| `LINHA_HOVER` | `'transition-colors duration-200 hover:bg-muted/70'` | `src/components/ponto/CentralAjustesTabela.tsx` |
| `ROTULO_CAMPO` | `'block text-overline font-medium text-muted-foreground'` | `src/components/ponto/CentralAuditoriaCabecalho.tsx` |
| `TITULO_SECAO` | `'flex items-center gap-1 text-overline text-muted-foreground'` | `src/components/ponto/CentralAuditoriaDetalhes.tsx` |
| `RECENTES` | `10` | `src/components/ponto/MeusAjustesCard.tsx` |
| `SLOT_ENTRADA_CARD` | `6` | `src/components/ponto/PontoEquipeStatusCard.tsx` |
| `ENTRADA_INDICADOR_ESCALA` | `0.9` | `src/components/ponto/PontoEquipeStatusCard.tsx` |
| `ENTRADA_INDICADOR_INTERVALO_S` | `0.1` | `src/components/ponto/PontoEquipeStatusCard.tsx` |
| `SLOT_ENTRADA_CARD` | `9` | `src/components/ponto/PontoFechamentoCard.tsx` |
| `TILE` | `256` | `src/components/ponto/PontoGeoAnalytics.tsx` |
| `FOLGA` | `6` | `src/components/ponto/PontoGeoDistancia.tsx` |
| `MINIMO_PONTOS_CALOR` | `5` | `src/components/ponto/PontoGeofencingPainel.tsx` |
| `SLOT_ENTRADA_CARD` | `10` | `src/components/ponto/PontoHorasSemanaCard.tsx` |
| `BARRA_PREENCHIMENTO` | `0.2` | `src/components/ponto/PontoHorasSemanaCard.tsx` |
| `BARRA_CONTORNO` | `1.5` | `src/components/ponto/PontoHorasSemanaCard.tsx` |
| `BARRA_DESTAQUE_PREENCHIMENTO` | `0.34` | `src/components/ponto/PontoHorasSemanaCard.tsx` |
| `BARRA_DESTAQUE_CONTORNO` | `2.5` | `src/components/ponto/PontoHorasSemanaCard.tsx` |
| `MINUTOS_JORNADA_CHEIA` | `8` | `src/components/ponto/PontoHorasSemanaCard.tsx` |
| `TOPO` | `5` | `src/components/ponto/PontoLeaderboard.tsx` |
| `TAMANHO_PAGINA_AJUSTES` | `6` | `src/components/ponto/centralAjustes.ts` |
| `DISPOSITIVO_WEB_DIGEST` | `'web'` | `src/components/ponto/centralAuditoria.ts` |
| `DISPOSITIVO_WEB_COLUNA` | `'web-browser'` | `src/components/ponto/centralAuditoria.ts` |
| `SISTEMA` | `'Sistema (automático)'` | `src/components/ponto/centralAuditoria.ts` |
| `TAMANHO_PAGINA_AUDITORIA` | `5` | `src/components/ponto/centralAuditoria.ts` |
| `DIAS_NA_SEMANA` | `7` | `src/components/ponto/indicadoresPonto.ts` |
| `MOTIVO_MINIMO` | `10` | `src/components/ponto/pedidoAjuste.ts` |
| `VERMELHO_TEXTO` | `'text-[#FF4545]'` | `src/components/ponto/vermelhoVibrante.ts` |
| `VERMELHO_TRACO` | `'stroke-[#EF4444]'` | `src/components/ponto/vermelhoVibrante.ts` |
| `VERMELHO_SOLIDO` | `'bg-[#EF4444]'` | `src/components/ponto/vermelhoVibrante.ts` |
| `VERMELHO_FUNDO` | `'bg-[rgba(239,68,68,0.14)]'` | `src/components/ponto/vermelhoVibrante.ts` |
| `VERMELHO_BORDA` | `'border-[rgba(239,68,68,0.55)]'` | `src/components/ponto/vermelhoVibrante.ts` |
| `VERMELHO_BORDA_SUAVE` | `'border-[rgba(239,68,68,0.32)]'` | `src/components/ponto/vermelhoVibrante.ts` |
| `SEM_EFEITO` | `'sem_efeito'` | `src/components/ponto/relogio/JustificativasRelogioTab.tsx` |
| `MAX_CAMPO` | `60` | `src/components/ponto/relogio/RelogiosPanel.tsx` |
| `ONLINE_MS` | `30` | `src/components/ponto/relogio/statusColetor.ts` |
| `BUCKET` | `'documentos'` | `src/components/portal/PortalDocumentosTab.tsx` |
| `LIMITE_ACOES` | `3` | `src/components/premiacoes/CampanhaLateral.tsx` |
| `LARGURA_MINIMA_GRADE` | `'min-w-[906px]'` | `src/components/premiacoes/CampanhaTabela.tsx` |
| `PAD_LATERAL` | `'px-2'` | `src/components/premiacoes/CampanhaTabela.tsx` |
| `POR_PAGINA` | `6` | `src/components/premiacoes/PagamentosTab.tsx` |
| `TOM_STATUS_PADRAO` | `'bg-muted/60 text-muted-foreground'` | `src/components/premiacoes/PagamentosTabela.tsx` |
| `PONTO_STATUS_PADRAO` | `'bg-muted-foreground'` | `src/components/premiacoes/PagamentosTabela.tsx` |
| `TOM_BOTAO_CONCILIAR` | `'border-xp/40 bg-xp/10 text-xp hover:bg-xp/20 hover:text-xp'` | `src/components/premiacoes/PagamentosTabela.tsx` |
| `PAD_CELULA_X` | `'px-2'` | `src/components/premiacoes/PagamentosTabela.tsx` |
| `LARGURA_MINIMA_GRADE` | `'min-w-[893px]'` | `src/components/premiacoes/PagamentosTabela.tsx` |
| `PAD_CELULA` | `'py-2'` | `src/components/premiacoes/PagamentosTabela.tsx` |
| `COR_LINHA_PAYOUT` | `'hsl(var(--warning))'` | `src/components/premiacoes/RewardsSimulator.tsx` |
| `COR_LINHA_ECONOMIA` | `'hsl(var(--success))'` | `src/components/premiacoes/RewardsSimulator.tsx` |
| `AUDITORIA_ENTRADA_DURACAO` | `0.55` | `src/components/premiacoes/auditoriaEntrada.ts` |
| `AUDITORIA_ENTRADA_PASSO` | `0.11` | `src/components/premiacoes/auditoriaEntrada.ts` |
| `AUDITORIA_ENTRADA_ATRASO` | `0.08` | `src/components/premiacoes/auditoriaEntrada.ts` |
| `AUDITORIA_ENTRADA_MAX_PASSO` | `9` | `src/components/premiacoes/auditoriaEntrada.ts` |
| `ETAPA_FORA_DO_FLUXO` | `'fora'` | `src/components/premiacoes/pagamentosComum.ts` |
| `ETAPA_PENDENTES` | `'pendentes'` | `src/components/premiacoes/pagamentosComum.ts` |
| `STATUS_REINICIO_PAGAMENTO` | `'calculado'` | `src/components/premiacoes/pagamentosComum.ts` |
| `ENTRADA_HUB_DURACAO` | `0.42` | `src/components/premiacoes/premiacoesEntrada.ts` |
| `ENTRADA_HUB_PASSO` | `0.1` | `src/components/premiacoes/premiacoesEntrada.ts` |
| `ENTRADA_HUB_ATRASO_INICIAL` | `0.06` | `src/components/premiacoes/premiacoesEntrada.ts` |
| `LINHA_HUB_INICIO` | `0.46` | `src/components/premiacoes/premiacoesEntrada.ts` |
| `LINHA_HUB_PASSO` | `0.08` | `src/components/premiacoes/premiacoesEntrada.ts` |
| `LINHA_HUB_DURACAO` | `0.8` | `src/components/premiacoes/premiacoesEntrada.ts` |
| `ENTRADA_SIMULADOR_DURACAO` | `0.35` | `src/components/premiacoes/simuladorEntrada.ts` |
| `ENTRADA_SIMULADOR_PASSO` | `0.06` | `src/components/premiacoes/simuladorEntrada.ts` |
| `VAGAS_VISIVEIS` | `4` | `src/components/recrutamento/AnalyticsVagas.tsx` |
| `BLOCOS_CASCATA` | `5` | `src/components/recrutamento/CandidatoDetalhesDialog.tsx` |
| `BLOCOS_CASCATA` | `5` | `src/components/recrutamento/DesempenhoVagasDialog.tsx` |
| `CELULA_NUMERO` | `'px-2 py-2.5 text-right align-middle text-[12px] tabular-nums'` | `src/components/recrutamento/DesempenhoVagasDialog.tsx` |
| `BLOCOS_CASCATA` | `4` | `src/components/recrutamento/NovaVagaDialog.tsx` |
| `DEPARTAMENTO_OUTRO` | `'__outro__'` | `src/components/recrutamento/NovaVagaDialog.tsx` |
| `JANELA_COMPARACAO_DIAS` | `45` | `src/components/recrutamento/analyticsComum.ts` |
| … +511 linhas — lista completa em `context.json` | | |

### H.2 Prazos, expirações e janelas de tempo

| Trecho | Arquivo |
|---|---|
| `expect: { timeout: 8_000 },` | `playwright.config.ts` |
| `timeout: 120_000,` | `playwright.config.ts` |
| `timeout: 45_000,` | `playwright.config.ts` |
| `const inicioPeriodo = fim ? addDays(fim, 1) : admissao;` | `src/calculators/passivoTrabalhista.ts` |
| `const vencimento = addMonths(inicioPeriodo, 12);` | `src/calculators/passivoTrabalhista.ts` |
| `: 6 * 60 * 60 * 1000;` | `src/components/admin/telemetry/TelemetryCharts.tsx` |
| `? 30 * 60 * 1000` | `src/components/admin/telemetry/TelemetryCharts.tsx` |
| `? 5 * 60 * 1000` | `src/components/admin/telemetry/TelemetryCharts.tsx` |
| `? 60 * 60 * 1000` | `src/components/admin/telemetry/TelemetryCharts.tsx` |
| `const DIA_MS = 24 * 60 * 60 * 1000;` | `src/components/admissoes/AdmissoesDashboard.tsx` |
| `export const DIA_MS = 24 * 60 * 60 * 1000;` | `src/components/admissoes/admissoesDerivacoes.ts` |
| `setTimeout(() => setCopiedId(null), 2000);` | `src/components/afastamentos/AfastamentoTable.tsx` |
| `return Math.round((fim.getTime() - inicio.getTime()) / (1000 * 60 * 60 * 24));` | `src/components/afastamentos/ProrrogacaoDialog.tsx` |
| `window.setTimeout(() => setCopiado(false), 1500);` | `src/components/avaliacao/AuditoriaDetalheDialog.tsx` |
| `* quem está olhando a tela), então `subMonths(hoje, 12)` devolve 12 meses reais` | `src/components/banco-horas/FiltrosCabecalhoBancoHoras.tsx` |
| `const inicio = preset === '12m' ? subMonths(hoje, 12) : subDays(hoje, (DIAS_POR_PRESET[preset] ?? 1) - 1);` | `src/components/banco-horas/FiltrosCabecalhoBancoHoras.tsx` |
| `Math.round((dataLocalDoEvento(validade).getTime() - hoje.getTime()) / (1000 * 60 * 60 * 24));` | `src/components/colaborador-detalhes/DocumentosComplianceResumoTab.tsx` |
| `eventos.push({ data: addDays(fim, 1), titulo: 'Retorno ao trabalho', sub: 'Retorno previsto', tone: 'info' });` | `src/components/colaborador-detalhes/FeriasResumoTab.tsx` |
| `if (fim) marcarIntervalo(addDays(fim, 1), addDays(fim, 1), 'retorno');` | `src/components/colaborador-detalhes/FeriasResumoTab.tsx` |
| `onClick={() => setMesAtual((m) => addMonths(m, 1))}` | `src/components/colaborador-detalhes/FeriasResumoTab.tsx` |
| `onClick={() => setMesAtual((m) => subMonths(m, 1))}` | `src/components/colaborador-detalhes/FeriasResumoTab.tsx` |
| `const dias = Math.round((dataValidade.getTime() - hoje.getTime()) / (1000 * 60 * 60 * 24));` | `src/components/colaborador-detalhes/documentos/PrazosAlertasCard.tsx` |
| `const em7Dias = format(new Date(hoje.getTime() + 7 * 24 * 60 * 60 * 1000), 'yyyy-MM-dd');` | `src/components/dashboard/useMorningBriefing.ts` |
| `staleTime: 5 * 60 * 1000,` | `src/components/dashboard/useMorningBriefing.ts` |
| `staleTime: 5 * 60 * 1000,` | `src/components/dashboard/analytics/widgets.tsx` |
| `export const DIA_MS = 24 * 60 * 60 * 1000;` | `src/components/desligamentos/desligamentosDerivacoes.ts` |
| `const isProximo = vencimento && !isVencido && isBefore(vencimento, addMonths(new Date(), 1));` | `src/components/epis/EpiEntregasTable.tsx` |
| `return !isBefore(val, now) && isBefore(val, addMonths(now, 1));` | `src/components/exames/ExameKPIs.tsx` |
| `const nextMonth = () => setCurrentDate(addMonths(currentDate, 1));` | `src/components/ferias/CalendarioFerias.tsx` |
| `const prevMonth = () => setCurrentDate(subMonths(currentDate, 1));` | `src/components/ferias/CalendarioFerias.tsx` |
| `start: subMonths(new Date(), 5),` | `src/components/ferias/FeriasDashboard.tsx` |
| `const sixMonthsAgo = subMonths(now, 6);` | `src/components/ferias/FeriasRelatorioDialog.tsx` |
| `staleTime: 2 * 60 * 1000,` | `src/components/folha/FolhaDashboard.tsx` |
| `window.setTimeout(() => setCopiado(false), 2000);` | `src/components/medidas-disciplinares/GerarLinkCienciaDialog.tsx` |
| `const timer = setTimeout(() => setActive(true), 2000);` | `src/components/onboarding/GuidedTour.tsx` |
| `setTimeout(() => { close(); }, 2000);` | `src/components/onboarding/GuidedTour.tsx` |
| `if (periodo === '30d') return subDays(hoje, 30);` | `src/components/pesquisas/pesquisasComum.ts` |
| `if (periodo === '90d') return subDays(hoje, 90);` | `src/components/pesquisas/pesquisasComum.ts` |
| `const timer = window.setTimeout(() => setCopiado(false), 2000);` | `src/components/ponto/CentralAuditoriaDetalhes.tsx` |
| `const diffHours = (inTime.getTime() - outTime.getTime()) / (1000 * 60 * 60);` | `src/components/ponto/GestaoPontoAnalytics.tsx` |
| `setTimeout(() => setShowConfetti(false), 5000);` | `src/components/ponto/PontoClockRegister.tsx` |
| `const diffHoras = (agora.getTime() - dataBatida.getTime()) / (1000 * 60 * 60);` | `src/components/ponto/PontoInconsistencyPanel.tsx` |
| `export const ONLINE_MS = 30 * 60 * 1000;` | `src/components/ponto/relogio/statusColetor.ts` |
| `const timer = window.setTimeout(limparBloqueioClique, 1500);` | `src/components/recrutamento/PipelineBoard.tsx` |
| `timerBloqueio.current = window.setTimeout(() => setBloqueioInicial(false), 1200);` | `src/components/recrutamento/PipelineCard.tsx` |
| `const DIA_MS = 24 * 60 * 60 * 1000;` | `src/components/recrutamento/analyticsComum.ts` |
| `const DIA_MS = 24 * 60 * 60 * 1000;` | `src/components/recrutamento/analyticsFiltros.ts` |
| `staleTime: 5 * 60 * 1000,` | `src/components/seguranca/PolicyAuditPanel.tsx` |
| `staleTime: 5 * 60 * 1000,` | `src/components/seguranca/SaudeSistemaPanel.tsx` |
| `staleTime: 5 * 60 * 1000,` | `src/components/seguranca/SelosIntegridadePanel.tsx` |
| `return Math.max(0, ms / (1000 * 60 * 60 * 24 * 30.4));` | `src/components/sst/SSTEPIsTab.tsx` |
| `const em30dias = new Date(hoje.getTime() + 30 * 24 * 60 * 60 * 1000);` | `src/components/sst/SSTExamesTab.tsx` |
| `onClick={() => setMes((atual) => addMonths(atual, 1))}` | `src/components/treinamentos/CalendarioTurmasDialog.tsx` |
| `onClick={() => setMes((atual) => subMonths(atual, 1))}` | `src/components/treinamentos/CalendarioTurmasDialog.tsx` |
| `timer.current = window.setTimeout(() => setCopiado(false), 1800);` | `src/components/treinamentos/CertificadoCard.tsx` |
| `timer.current = window.setTimeout(() => setCopiado(false), 1800);` | `src/components/treinamentos/CertificadoDetalheDialog.tsx` |
| `const timer = window.setTimeout(() => setAnimar(false), 1600);` | `src/components/treinamentos/InscricoesPainel.tsx` |
| `const timer = window.setTimeout(() => setAnimar(false), 1400);` | `src/components/treinamentos/TreinamentosTabela.tsx` |
| `const fim = new Date(agora.getTime() + DIAS_PROXIMAS_ESCALAS * 24 * 60 * 60 * 1000);` | `src/components/turnos/TurnosConteudo.tsx` |
| `const amanha = chaveData(addDays(referencia, 1));` | `src/components/turnos/turnosCalendario.ts` |
| `const fimDate = modo === 'semana' ? addDays(inicioDate, 6) : endOfMonth(ancora);` | `src/components/turnos/turnosCalendario.ts` |
| `return modo === 'semana' ? addDays(ancora, 7 * passo) : addMonths(ancora, passo);` | `src/components/turnos/turnosCalendario.ts` |
| `const fimProximas = chaveData(new Date(agora + DIAS_PROXIMAS_ESCALAS * 24 * 60 * 60 * 1000));` | `src/components/turnos/useTurnosEscalas.ts` |
| `const LOCAL_LOCKOUT_MS = 5 * 60 * 1000; // 5 minutos` | `src/hooks/useBruteForceProtection.ts` |
| `setTimeout(() => setProgressoLote(null), 3000);` | `src/hooks/useCalculoFolha.ts` |
| `staleTime: 5 * 60 * 1000,` | `src/hooks/useColaboradorVinculo.ts` |
| `const PAPEIS_STALE_MS = 5 * 60 * 1000;` | `src/hooks/useDataCatalog.ts` |
| `gcTime: 30 * 60 * 1000,` | `src/hooks/useEmpresas.ts` |
| `staleTime: 5 * 60 * 1000,` | `src/hooks/useEmpresas.ts` |
| `const mesAnterior = format(subMonths(hoje, 1), 'yyyy-MM');` | `src/hooks/useExecutiveDashboard.ts` |
| `staleTime: 5 * 60 * 1000,` | `src/hooks/useExecutiveDashboard.ts` |
| `gcTime: 30 * 60 * 1000,` | `src/hooks/useGrupo.ts` |
| `staleTime: 5 * 60 * 1000,` | `src/hooks/useGrupo.ts` |
| `staleTime: 5 * 60 * 1000,` | `src/hooks/useIndicadoresPessoal.ts` |
| `staleTime: 5 * 60 * 1000,` | `src/hooks/useMedidasAnalytics.ts` |
| `staleTime: 5 * 60 * 1000,` | `src/hooks/useNineboxHomologacao.ts` |
| `const dataFimConcessivo = addMonths(parseISO(periodo.data_fim), 12);` | `src/hooks/useNotificacoes.ts` |
| `gcTime: 10 * 60 * 1000,` | `src/hooks/useNotificacoes.ts` |
| `staleTime: 2 * 60 * 1000,` | `src/hooks/useNotificacoes.ts` |
| `staleTime: 5 * 60 * 1000,` | `src/hooks/useObservabilidadeDp.ts` |
| `const PERMISSOES_STALE_MS = 5 * 60 * 1000;` | `src/hooks/usePermissions.ts` |
| `staleTime: 5 * 60 * 1000,` | `src/hooks/useResumoComplianceESocial.ts` |
| `const INACTIVITY_LIMIT_MS = 30 * 60 * 1000; // 30 minutes` | `src/hooks/useSessionTimeout.ts` |
| `staleTime: 30 * 60 * 1000,` | `src/hooks/useSignedUrl.ts` |
| `gcTime: 30 * 60 * 1000,` | `src/hooks/ferias/useReconciliacaoLogs.ts` |
| `staleTime: 5 * 60 * 1000,` | `src/hooks/ferias/useReconciliacaoLogs.ts` |
| `const RASCUNHO_VALIDADE_MS = 60 * 60 * 1000;` | `src/integrations/supabase/client.ts` |
| `const TIMEOUT = 2000;` | `src/integrations/supabase/previewAuthStorage.ts` |
| `window.setTimeout(() => verificar(true), 5000);` | `src/lib/detectorReactDuplicado.ts` |
| `export const JANELA_DO_TETO_MS = 60 * 60 * 1000;` | `src/lib/sentryPrivacidade.ts` |
| `const em30Dias = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString();` | `src/pages/DashboardPage.tsx` |
| `gcTime: 15 * 60 * 1000,` | `src/pages/DashboardPage.tsx` |
| `staleTime: 5 * 60 * 1000,` | `src/pages/DashboardPage.tsx` |
| `return isBefore(venc, addMonths(now, 1)) && !isBefore(venc, now);` | `src/pages/EPIsPage.tsx` |
| `staleTime: 2 * 60 * 1000,` | `src/pages/FolhaPagamentoPage.tsx` |
| `staleTime: 5 * 60 * 1000,` | `src/pages/FolhaPagamentoPage.tsx` |
| `(dataLocal(s.prazo_legal).getTime() - now) / (1000 * 60 * 60 * 24) <= 5;` | `src/pages/LGPDPage.tsx` |
| `? `${format(addMonths(new Date(ultFim), 1), 'MMM/yy', { locale: ptBR })} → ${format(vencimento, 'MMM/yy', { locale: ptBR })}`` | `src/pages/PassivoTrabalhistaPage.tsx` |
| `const vencimento = addMonths(periodoInicio, 12);` | `src/pages/PassivoTrabalhistaPage.tsx` |
| `setTimeout(() => { setStep('pin'); setPin(''); setPinSeguranca(''); setSelectedColab(null); }, 3000);` | `src/pages/PontoKioskPage.tsx` |
| `{ enableHighAccuracy: true, timeout: 8000 }` | `src/pages/PontoKioskPage.tsx` |
| `setTimeout(() => setGeoStatus('idle'), 3000);` | `src/pages/PontoPage.tsx` |
| `{ enableHighAccuracy: true, timeout: 8000 }` | `src/pages/PontoPage.tsx` |
| `staleTime: 3 * 60 * 1000,` | `src/pages/PortalPage.tsx` |
| `const em30dias = new Date(hoje.getTime() + 30 * 24 * 60 * 60 * 1000);` | `src/pages/SSTPage.tsx` |
| `timerEntradaTrilhas.current = window.setTimeout(() => { setAnimarTrilhas(false); setEntradaTrilhasPendente(false); }, 1400);` | `src/pages/TreinamentosPage.tsx` |
| `const diffHours = (now - created.getTime()) / (1000 * 60 * 60);` | `src/pages/WorkflowsPage.tsx` |
| `const horasDecorridas = Math.round((now - new Date(e.created_at).getTime()) / (1000 * 60 * 60));` | `src/pages/WorkflowsPage.tsx` |
| `if (houveObito) d.setTime(d.getTime() + 24 * 60 * 60 * 1000);` | `src/pages/adminCatEdicao.ts` |
| `const days = Math.ceil(diffMs / (1000 * 60 * 60 * 24)) + 1;` | `src/services/afastamentoService.ts` |
| `const staleBefore = new Date(Date.now() - 10 * 60 * 1000).toISOString();` | `src/services/cnabService.ts` |
| `flushTimeout = setTimeout(() => { void this.flush(); }, 10000);` | `src/services/loggerService.ts` |
| `async obterSignedUrl(path: string, expiresIn = 3600): Promise<string> {` | `src/services/medidasDisciplinaresService.ts` |
| `async signedUrlAnexoContestacao(path: string, expiresIn = 3600): Promise<string> {` | `src/services/medidasDisciplinaresService.ts` |
| `const limiteMs = RETENCAO_MAX_DIAS * 24 * 60 * 60 * 1000;` | `src/services/pontoOfflineService.ts` |
| `const deadlineMs = new Date(started).getTime() + slaHoras * 60 * 60 * 1000;` | `src/services/workflowService.ts` |
| `const hoursRemaining = (deadlineMs - nowMs) / (60 * 60 * 1000);` | `src/services/workflowService.ts` |
| `export const TRAINING_IMAGES_GC_MS = 30 * 60 * 1000;` | `src/services/trainingImages/config.ts` |
| `export const TRAINING_IMAGES_STALE_MS = 15 * 60 * 1000;` | `src/services/trainingImages/config.ts` |
| `const dataLimite = subDays(dataLocal(coletiva.data_inicio), 15);` | `src/utils/comunicadoFeriasColetivasPDF.ts` |
| `const DIA_MS = 1000 * 60 * 60 * 24;` | `src/utils/rescisaoCalc.ts` |
| `SET idle_in_transaction_session_timeout = 0;` | `supabase/baseline/20260831_canonical/canonical_auth_schema.sql` |
| `SET lock_timeout = 0;` | `supabase/baseline/20260831_canonical/canonical_auth_schema.sql` |
| `SET statement_timeout = 0;` | `supabase/baseline/20260831_canonical/canonical_auth_schema.sql` |
| `SET idle_in_transaction_session_timeout = 0;` | `supabase/baseline/20260831_canonical/canonical_cron_data.sql` |
| `SET lock_timeout = 0;` | `supabase/baseline/20260831_canonical/canonical_cron_data.sql` |
| `SET statement_timeout = 0;` | `supabase/baseline/20260831_canonical/canonical_cron_data.sql` |
| `SET transaction_timeout = 0;` | `supabase/baseline/20260831_canonical/canonical_cron_data.sql` |
| `SET idle_in_transaction_session_timeout = 0;` | `supabase/baseline/20260831_canonical/canonical_cron_schema.sql` |
| `SET lock_timeout = 0;` | `supabase/baseline/20260831_canonical/canonical_cron_schema.sql` |
| `SET statement_timeout = 0;` | `supabase/baseline/20260831_canonical/canonical_cron_schema.sql` |
| `SET idle_in_transaction_session_timeout = 0;` | `supabase/baseline/20260831_canonical/canonical_storage_schema.sql` |
| `SET lock_timeout = 0;` | `supabase/baseline/20260831_canonical/canonical_storage_schema.sql` |
| `SET statement_timeout = 0;` | `supabase/baseline/20260831_canonical/canonical_storage_schema.sql` |
| `const DEFAULT_TTL_MS = 5 * 60 * 1000; // 5 min` | `supabase/functions/_shared/cache.ts` |
| `const IN_PROGRESS_TTL_MS = 5 * 60 * 1000;` | `supabase/functions/_shared/idempotency.ts` |
| `export const STALE_AFTER_MS = 10 * 60 * 1000;` | `supabase/functions/_shared/trainingImages/quotas.ts` |
| `const MES_MS = 1000 * 60 * 60 * 24 * 30;` | `supabase/functions/alertas-dp/index.ts` |
| `const em7dias = new Date(hoje.getTime() + 7 * 24 * 60 * 60 * 1000)` | `supabase/functions/alertas-dp/index.ts` |
| `const em83dias = new Date(hoje.getTime() - 83 * 24 * 60 * 60 * 1000)` | `supabase/functions/alertas-dp/index.ts` |
| `const em90dias = new Date(hoje.getTime() - 90 * 24 * 60 * 60 * 1000)` | `supabase/functions/alertas-dp/index.ts` |
| `const diasAdmitido = (hoje.getTime() - admissao.getTime()) / (24 * 60 * 60 * 1000);` | `supabase/functions/alertas-preditivos/index.ts` |
| `const doisMesesAtras = new Date(hoje.getTime() - 60 * 24 * 60 * 60 * 1000);` | `supabase/functions/alertas-preditivos/index.ts` |
| `const tresMesesAtras = new Date(hoje.getTime() - 90 * 24 * 60 * 60 * 1000);` | `supabase/functions/alertas-preditivos/index.ts` |
| `const trintaDiasAtras = new Date(hoje.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];` | `supabase/functions/alertas-preditivos/index.ts` |
| `expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString(), // 10min TTL` | `supabase/functions/auth-gov-br/index.ts` |
| `timeout: 30000,` | `supabase/functions/backup-automatico/config.ts` |
| `timeout: 30000,` | `supabase/functions/calcular-13-salario/config.ts` |
| `const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();` | `supabase/functions/calcular-13-salario/index.ts` |
| `timeout: 30000,` | `supabase/functions/calcular-ferias/config.ts` |
| `timeout: 30000,` | `supabase/functions/calcular-folha/config.ts` |
| `timeout: 30000,` | `supabase/functions/calcular-rescisao/config.ts` |
| `const DIA_MS = 1000 * 60 * 60 * 24;` | `supabase/functions/calcular-rescisao/motor.ts` |
| `const CEP_CACHE_TTL_MS = 24 * 60 * 60 * 1000;` | `supabase/functions/consultarCEP/index.ts` |
| `const CNPJ_CACHE_TTL_MS = 24 * 60 * 60 * 1000;` | `supabase/functions/consultarCNPJ/index.ts` |
| `timeout: 30000,` | `supabase/functions/enviar-esocial/config.ts` |
| `timeout: 30000,` | `supabase/functions/enviar-relatorio/config.ts` |
| `const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();` | `supabase/functions/folha-metrics/index.ts` |
| `timeout: 30000,` | `supabase/functions/gerar-guias/config.ts` |
| `timeout: 30000,` | `supabase/functions/gerar-holerite/config.ts` |
| `const DUE_WINDOW_MS = 30 * 60 * 1000;` | `supabase/functions/processar-agendamentos/scheduleContract.ts` |
| `const MAX_CATCH_UP_DELAY_MS = 24 * 60 * 60 * 1000;` | `supabase/functions/processar-agendamentos/scheduleContract.ts` |
| `target = { ...addDays(target, 1), ...time };` | `supabase/functions/processar-agendamentos/scheduleContract.ts` |
| `timeout: 30000,` | `supabase/functions/processar-ponto/config.ts` |
| `timeout: 30000,` | `supabase/functions/sincronizar-bitrix/config.ts` |
| `const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutos` | `supabase/functions/tabelas-dominio/index.ts` |
| `data_expiracao TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT (now() + interval '7 days'),` | `supabase/migrations/20251220151012_8b801cd7-7ca6-4978-807f-9d741b8ca4ea.sql` |
| `expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '5 minutes'),` | `supabase/migrations/20251231124528_43e243cd-475a-4405-b4d9-77b4bfde5fdf.sql` |
| `SELECT (m + interval '1 month')::date` | `supabase/migrations/20260509122342_03e1533f-b165-4618-be38-8eb25a1da535.sql` |
| `expires_at TIMESTAMP WITH TIME ZONE DEFAULT (now() + interval '10 minutes')` | `supabase/migrations/20260509133327_2e3e0571-201c-4a43-bf9c-6248c7f090bd.sql` |
| `('a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 'JOAO-2026', 'joao.silva@exemplo.com', now() + interval '7 days'),` | `supabase/migrations/20260509152204_b3bfb6df-c0bf-41a8-bd66-4769fa3a96c1.sql` |
| `('c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a33', 'PEDRO-SALE', 'pedro.santos@exemplo.com', now() + interval '7 days')` | `supabase/migrations/20260509152204_b3bfb6df-c0bf-41a8-bd66-4769fa3a96c1.sql` |
| `DELETE FROM public.logs_sistema WHERE created_at < now() - interval '30 days';` | `supabase/migrations/20260513191548_9b11aa2c-8ca9-4607-8430-e6831327b858.sql` |
| `(data_adm + ((anos_completos + 1) * interval '1 year') - interval '1 day')::DATE;` | `supabase/migrations/20260513192749_b5058fc2-d067-4afe-a3d1-95ef70138970.sql` |
| `(data_adm + (anos_completos * interval '1 year'))::DATE,` | `supabase/migrations/20260513192749_b5058fc2-d067-4afe-a3d1-95ef70138970.sql` |
| `CASE WHEN _validade_meses > 0 THEN (CURRENT_DATE + (_validade_meses * interval '1 month'))::DATE ELSE NULL END` | `supabase/migrations/20260513193156_bc992237-d9ae-4c9a-aebb-fcf110a1ff73.sql` |
| `DELETE FROM public.login_rate_limits WHERE created_at < now() - interval '24 hours';` | `supabase/migrations/20260515183054_5d2a76a6-0367-4d14-933f-7f345ddb3dde.sql` |
| `expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '24 hours'),` | `supabase/migrations/20260712184140_0536e2cb-6844-417e-86f6-23fe7e74656a.sql` |
| `/ NULLIF(COUNT(*) FILTER (WHERE created_at > now() - interval '24 hours'), 0),` | `supabase/migrations/20260712202725_b309f560-f8b7-4061-866d-e8fb64779274.sql` |
| `100.0 * COUNT(*) FILTER (WHERE status = 'failed' AND created_at > now() - interval '24 hours')` | `supabase/migrations/20260712202725_b309f560-f8b7-4061-866d-e8fb64779274.sql` |
| `COUNT(*) FILTER (WHERE created_at > now() - interval '24 hours') AS total_24h,` | `supabase/migrations/20260712202725_b309f560-f8b7-4061-866d-e8fb64779274.sql` |
| `COUNT(*) FILTER (WHERE created_at > now() - interval '7 days') AS total_7d,` | `supabase/migrations/20260712202725_b309f560-f8b7-4061-866d-e8fb64779274.sql` |
| `COUNT(*) FILTER (WHERE response_status = 409 AND created_at > now() - interval '24 hours') AS conflict_24h,` | `supabase/migrations/20260712202725_b309f560-f8b7-4061-866d-e8fb64779274.sql` |
| `COUNT(*) FILTER (WHERE status = 'completed' AND created_at > now() - interval '24 hours') AS completed_24h,` | `supabase/migrations/20260712202725_b309f560-f8b7-4061-866d-e8fb64779274.sql` |
| `COUNT(*) FILTER (WHERE status = 'failed' AND created_at > now() - interval '24 hours') AS failed_24h,` | `supabase/migrations/20260712202725_b309f560-f8b7-4061-866d-e8fb64779274.sql` |
| `COUNT(*) FILTER (WHERE status = 'pending' AND created_at > now() - interval '24 hours') AS pending_24h,` | `supabase/migrations/20260712202725_b309f560-f8b7-4061-866d-e8fb64779274.sql` |
| `AND created_at < now() - interval '10 minutes'` | `supabase/migrations/20260712203121_8562a409-33b5-4785-ace8-f055d7993a92.sql` |
| `AND created_at > now() - interval '1 hour'` | `supabase/migrations/20260712203121_8562a409-33b5-4785-ace8-f055d7993a92.sql` |
| `DELETE FROM public.folha_lock_conflicts WHERE created_at < now() - interval '90 days';` | `supabase/migrations/20260712215808_8c16ff4b-eb80-4fbb-a8c6-c15c62ed93c7.sql` |
| `DELETE FROM public.geo_blocked_attempts WHERE created_at < now() - interval '90 days';` | `supabase/migrations/20260712215808_8c16ff4b-eb80-4fbb-a8c6-c15c62ed93c7.sql` |
| `WHERE start_time > now() - interval '24 hours'` | `supabase/migrations/20260712222252_1d964bbd-0cff-41f7-9bcb-496036476e63.sql` |
| `AND created_at >= now() - interval '10 minutes'` | `supabase/migrations/20260713124926_a1152a5e-9744-4462-9fc2-f423c57445bb.sql` |
| `_window constant interval := interval '5 minutes';` | `supabase/migrations/20260713124926_a1152a5e-9744-4462-9fc2-f423c57445bb.sql` |
| `AND created_at >= now() - interval '10 minutes'` | `supabase/migrations/20260715154911_30dca9dd-27bf-46ba-a1c7-e1cb3923bf92.sql` |
| `_cooldown_interval constant interval := interval '1 hour';` | `supabase/migrations/20260715154911_30dca9dd-27bf-46ba-a1c7-e1cb3923bf92.sql` |
| `AND created_at >= now() - interval '90 days'` | `supabase/migrations/20260715173728_392ca7e2-2bbc-474b-8158-ccbc730c890b.sql` |
| `WHERE created_at >= now() - interval '30 days'` | `supabase/migrations/20260715173728_392ca7e2-2bbc-474b-8158-ccbc730c890b.sql` |
| `v_fim := (v_inicio + interval '1 month' - interval '1 day')::date;` | `supabase/migrations/20260717182238_3ecc597a-1b95-4f4e-904d-48f5edd204cc.sql` |
| `v_periodo_fim := (v_periodo_inicio + interval '1 month' - interval '1 day')::date;` | `supabase/migrations/20260717182238_3ecc597a-1b95-4f4e-904d-48f5edd204cc.sql` |
| `AND n.created_at > now() - interval '7 days'` | `supabase/migrations/20260717205116_801fb7ef-21a5-4601-8da0-9f68d2854166.sql` |
| `OR cg.alerta_vencimento_enviado_em < now() - interval '3 days')` | `supabase/migrations/20260723145602_c2a61f2e-7f49-48f4-9c44-b2fec580f43f.sql` |
| `(t.reminders_enviados = 0 AND t.created_at <= now() - interval '2 days')` | `supabase/migrations/20260723150213_fc3a2a61-bdf1-4e5f-ad3b-b1da5024d07a.sql` |
| `AND (t.ultimo_reminder_at IS NULL OR t.ultimo_reminder_at <= now() - interval '12 hours')` | `supabase/migrations/20260723150213_fc3a2a61-bdf1-4e5f-ad3b-b1da5024d07a.sql` |
| `CASE WHEN r.expira_em <= now() + interval '1 day' THEN 'alta' ELSE 'media' END,` | `supabase/migrations/20260723150213_fc3a2a61-bdf1-4e5f-ad3b-b1da5024d07a.sql` |
| `OR (t.reminders_enviados <= 2 AND t.expira_em <= now() + interval '1 day')` | `supabase/migrations/20260723150213_fc3a2a61-bdf1-4e5f-ad3b-b1da5024d07a.sql` |
| `OR (t.reminders_enviados = 1 AND t.created_at <= now() - interval '5 days')` | `supabase/migrations/20260723150213_fc3a2a61-bdf1-4e5f-ad3b-b1da5024d07a.sql` |
| `'expira_em', (now() + interval '10 minutes')` | `supabase/migrations/20260723152056_ad490897-6464-4f4c-86d0-e92a52a658f9.sql` |
| `AND created_at > now() - interval '10 minutes';` | `supabase/migrations/20260723152450_a21491db-9371-4ffd-b928-f6ea93569f2e.sql` |
| `AND created_at > now() - interval '10 minutes';` | `supabase/migrations/20260723152556_1aca4f77-6c8d-4406-b589-a247d41458e3.sql` |
| `AND (t.ultimo_reminder_at IS NULL OR t.ultimo_reminder_at < now() - interval '20 hours')` | `supabase/migrations/20260723153630_589ecf53-494d-4834-9e63-d6f4fa1c7822.sql` |
| `AND t.expira_em <= now() + interval '3 days'` | `supabase/migrations/20260723153630_589ecf53-494d-4834-9e63-d6f4fa1c7822.sql` |
| `AND (t.ultimo_reminder_at IS NULL OR t.ultimo_reminder_at < now() - interval '20 hours')` | `supabase/migrations/20260723180000_fix_bugs_bot_migs_b1_b2_b3_b7.sql` |
| `AND created_at > now() - interval '10 minutes';` | `supabase/migrations/20260723180000_fix_bugs_bot_migs_b1_b2_b3_b7.sql` |
| `AND t.expira_em <= now() + interval '3 days'` | `supabase/migrations/20260723180000_fix_bugs_bot_migs_b1_b2_b3_b7.sql` |
| `AND created_at > now() - interval '10 minutes';` | `supabase/migrations/20260723210000_fix_verif_auth_v2_ip_inet.sql` |
| `v_window interval := interval '15 minutes';` | `supabase/migrations/20260728180022_cb954a0b-8458-4bf3-ac52-8bb9a44f65ea.sql` |
| `'expires_at', now() + interval '7 days',` | `supabase/migrations/20260728205814_184878ad-cf8c-4222-b6a5-c39e35e48b30.sql` |
| `expires_at timestamptz DEFAULT (now() + interval '7 days') NOT NULL,` | `supabase/migrations/20260728205814_184878ad-cf8c-4222-b6a5-c39e35e48b30.sql` |
| `v_fim := (v_inicio + interval '1 month' - interval '1 day')::date;` | `supabase/migrations/20260728220146_f687c8e6-2691-473e-ab7e-d2a2fd9aafb9.sql` |
| `WHERE created_at > now() - interval '24 hours'` | `supabase/migrations/20260830000002_plano100_e036_pii_access_logs.sql` |
| `v_window interval := interval '15 minutes';` | `supabase/migrations/20260911191000_p0_auth_lockout_contract.sql` |
| `v_mes := (v_mes + interval '1 month')::date;` | `supabase/migrations/20260912141000_versiona_orfas_dp_tabelas_views.sql` |
| `v_nome, v_mes, (v_mes + interval '1 month')::date` | `supabase/migrations/20260912141000_versiona_orfas_dp_tabelas_views.sql` |
| `v_window interval := interval '15 minutes';` | `supabase/migrations/20260912142506_p0_auth_lockout_contract.sql` |
| `OR ra.dispatch_claimed_at < p_now - interval '5 minutes'` | `supabase/migrations/20260912192000_p0_report_schedule_claims.sql` |
| `WHERE scan_at < now() - interval '180 days';` | `supabase/migrations/20260912203000_p1_security_cron_contract.sql` |
| `AND event_claimed_at > now() - interval '5 minutes' THEN` | `supabase/migrations/20260912204000_p1_admission_esocial_claim.sql` |
| `AND a.created_at > now() - interval '1 hour'` | `supabase/migrations/20260912207000_p1_idempotency_monitoring_contract.sql` |
| `AND k.created_at < now() - interval '5 minutes'` | `supabase/migrations/20260912207000_p1_idempotency_monitoring_contract.sql` |
| `WHERE empresa_id IS NOT NULL AND created_at >= now() - interval '1 hour'` | `supabase/migrations/20260912209000_p1_tenant_telemetry_contract.sql` |
| `WHERE empresa_id IS NOT NULL AND created_at >= now() - interval '90 days'` | `supabase/migrations/20260912209000_p1_tenant_telemetry_contract.sql` |
| `locked_until = CASE WHEN failed_attempts + 1 >= 5 THEN now() + interval '5 minutes' ELSE NULL END` | `supabase/migrations/20260924160000_e50_33_pin_quiosque_ponto.sql` |
| `locked_until = CASE WHEN failed_attempts + 1 >= 5 THEN now() + interval '5 minutes' ELSE NULL END` | `supabase/migrations/20260924190000_p0_fix_search_path_pin_quiosque.sql` |
| `v_fim := (v_inicio + interval '1 month' - interval '1 day')::date;` | `supabase/migrations/20260924220000_p0_secdef_authz_remediation.sql` |
| `AND created_at > now() - interval '10 minutes';` | `supabase/migrations/20261005160000_wave7_audit_fixes.sql` |
| `AND created_at > now() - interval '10 minutes';` | `supabase/migrations/20261006100000_fix_wave7_contrato_rpcs_regression.sql` |
| `DELETE FROM public.logs_sistema WHERE created_at < now() - interval '30 days';` | `supabase/migrations/20261013130000_fix_broken_cron_jobs.sql` |
| `v_mes := (v_mes + interval '1 month')::date;` | `supabase/migrations/20261019235900_versiona_ddl_orfao_dp.sql` |
| `v_nome, v_mes, (v_mes + interval '1 month')::date` | `supabase/migrations/20261019235900_versiona_ddl_orfao_dp.sql` |
| `v_fim := (v_inicio + interval '1 month' - interval '1 day')::date;` | `supabase/migrations/20261022000000_qa5_db_fixes.sql` |
| `p_stale_after interval DEFAULT interval '10 minutes'` | `supabase/migrations/20261023120000_training_images_infrastructure.sql` |
| `AND r.started_at < now() - interval '30 minutes'` | `supabase/migrations/20261023130000_training_image_autoqueue.sql` |
| `WHERE scan_at < now() - interval '180 days';` | `supabase/migrations/20261024000000_qa_r4_fixes.sql` |
| `CASE WHEN _validade_meses > 0 THEN (CURRENT_DATE + (_validade_meses * interval '1 month'))::DATE ELSE NULL END` | `supabase/migrations/20261114000300_fn_certificado_treinamento_sem_metadata.sql` |
| `AND coalesce(d.ultimo_contato_em, d.created_at) < p_agora - interval '30 minutes'` | `supabase/migrations/20261121223000_ponto_rep_alerta_coletor_parado.sql` |
| `CASE WHEN 1 >= 5 THEN now() + interval '5 minutes' ELSE NULL END` | `supabase/migrations/20261203320000_pin_quiosque_escopo_e_auditoria_nao_silenciosa.sql` |
| `THEN now() + interval '5 minutes' ELSE NULL END` | `supabase/migrations/20261203320000_pin_quiosque_escopo_e_auditoria_nao_silenciosa.sql` |
| `THEN now() + interval '5 minutes' ELSE NULL END,` | `supabase/migrations/20261203320000_pin_quiosque_escopo_e_auditoria_nao_silenciosa.sql` |
| `FROM generate_series(p_de, p_ate, interval '1 day') AS g` | `supabase/migrations/20261207120000_calendario_dias_e_horas_uteis.sql` |
| `else now() + least(power(2, greatest(e.tentativas, 1))::int, 64) * interval '1 minute' end,` | `supabase/migrations/20261207130000_promo_eventos_kit.sql` |
| `or (e.status = 'enviando' and e.reservado_em < now() - interval '5 minutes')` | `supabase/migrations/20261207130000_promo_eventos_kit.sql` |
| `WHERE executado_em < now() - interval '90 days';` | `supabase/migrations/20261209200000_versiona_funcoes_orfas.sql` |
| `IF _antes IS NULL OR _antes > now() - interval '24 hours' THEN` | `supabase/migrations/20261210040000_telemetria_rpc_admin.sql` |
| `OR (e.status = 'enviando' AND e.reservado_em < now() - interval '5 minutes'))` | `supabase/migrations/20261215110000_promo_eventos_kit_0155.sql` |
| `else now() + least(power(2, greatest(e.tentativas, 1) - 1)::int, 32) * interval '1 minute' end,` | `supabase/migrations/20261215110000_promo_eventos_kit_0155.sql` |
| `or (e.status = 'enviando' and e.reservado_em < now() - interval '5 minutes')` | `supabase/migrations/20261215110000_promo_eventos_kit_0155.sql` |
| `where created_at >= now() - interval '3 years'` | `supabase/migrations/20261217043000_cron_dashboard_mvs_funcao_certa.verify.sql` |
| `where created_at >= now() - interval '3 years')` | `supabase/migrations/20261217043000_cron_dashboard_mvs_funcao_certa.verify.sql` |
| `else now() + least(power(2, greatest(e.tentativas, 1) - 1)::int, 32) * interval '1 minute' end,` | `supabase/migrations/20261224200000_promo_eventos_kit_0201.sql` |
| `or (e.status = 'enviando' and e.reservado_em < now() - interval '5 minutes')` | `supabase/migrations/20261224200000_promo_eventos_kit_0201.sql` |
| `v_definido := GREATEST(clock_timestamp(), v_definido + interval '1 microsecond');` | `supabase/migrations/20261227110000_comissao_percentual_definido_evento.sql` |
| `IF _antes IS NULL OR _antes > now() - interval '24 hours' THEN` | `supabase/migrations/20261227130000_guardar_tudo_expurgos_recusam.sql` |
| `WHERE executado_em < now() - interval '90 days';` | `supabase/migrations/20261227130000_guardar_tudo_expurgos_recusam.sql` |
| `v_definido := GREATEST(clock_timestamp(), v_definido + interval '1 microsecond');` | `supabase/migrations/20261227140000_comissao_cargo_na_data.sql` |
| `AND (u.started_at IS NULL OR u.started_at < now() - interval '24 hours')` | `supabase/migrations/20261227150000_avisos_exame_backup_ip_e_cargos.sql` |
| `AND b.status IN ('success', 'partial') AND b.started_at >= now() - interval '24 hours')` | `supabase/migrations/20261227150000_avisos_exame_backup_ip_e_cargos.verify.sql` |
| `(t.reminders_enviados = 0 AND t.created_at <= now() - interval '2 days')` | `supabase/migrations/20261227160000_gravacoes_que_falhavam.sql` |
| `AND (t.ultimo_reminder_at IS NULL OR t.ultimo_reminder_at < now() - interval '20 hours')` | `supabase/migrations/20261227160000_gravacoes_que_falhavam.sql` |
| `AND (t.ultimo_reminder_at IS NULL OR t.ultimo_reminder_at <= now() - interval '12 hours')` | `supabase/migrations/20261227160000_gravacoes_que_falhavam.sql` |
| `AND t.expira_em <= now() + interval '3 days'` | `supabase/migrations/20261227160000_gravacoes_que_falhavam.sql` |
| `IF v_data IS NULL OR v_hora IS NULL OR (v_data + v_hora) > (now() AT TIME ZONE 'America/Sao_Paulo') + interval '5 minutes' THEN` | `supabase/migrations/20261227160000_gravacoes_que_falhavam.sql` |
| `OR (t.reminders_enviados <= 2 AND t.expira_em <= now() + interval '1 day')` | `supabase/migrations/20261227160000_gravacoes_que_falhavam.sql` |
| `OR (t.reminders_enviados = 1 AND t.created_at <= now() - interval '5 days')` | `supabase/migrations/20261227160000_gravacoes_que_falhavam.sql` |
| `OR cg.alerta_vencimento_enviado_em < now() - interval '3 days')` | `supabase/migrations/20261227160000_gravacoes_que_falhavam.sql` |
| `v_fim := (v_inicio + interval '1 month' - interval '1 day')::date;` | `supabase/migrations/20261227160000_gravacoes_que_falhavam.sql` |
| `WHERE LEAST((m + interval '1 month')::date, v_ferias.data_inicio)` | `supabase/migrations/20261228091000_adiantamento_13_ferias_metade_do_salario.sql` |
| `interval '1 month') AS m` | `supabase/migrations/20261228091000_adiantamento_13_ferias_metade_do_salario.sql` |
| `AND n.entidade_id = r.empresa_id AND n.created_at > now() - interval '6 days');` | `supabase/migrations/20261228100000_estrutura_por_cargo.sql` |
| `IF v_data IS NULL OR v_hora IS NULL OR (v_data + v_hora) > (now() AT TIME ZONE 'America/Sao_Paulo') + interval '5 minutes' THEN` | `supabase/migrations/20261228110000_relogio_com_lancamento_no_dia.sql` |
| `(data_adm + ((anos_completos + 1) * interval '1 year') - interval '1 day')::DATE;` | `supabase/migrations/20261228120000_funcoes_que_falhavam_ao_ler.sql` |
| `(data_adm + (anos_completos * interval '1 year'))::DATE,` | `supabase/migrations/20261228120000_funcoes_que_falhavam_ao_ler.sql` |
| `AND n.created_at > now() - interval '7 days'` | `supabase/migrations/20261228120000_funcoes_que_falhavam_ao_ler.sql` |
| `WHERE l.ip_address = v_ip AND l.rpc_name = 'contrato_cpf_errado' AND l.created_at > now() - interval '1 hour') >= 20 THEN` | `supabase/migrations/20261228125000_contrato_limite_de_tentativas.sql` |
| `AND n.entidade_id = r.empresa_id AND n.created_at > now() - interval '6 days');` | `supabase/migrations/20261228130000_calendario_por_unidade.sql` |
| `FROM generate_series(p_de, p_ate, interval '1 day') AS g` | `supabase/migrations/20261228130000_calendario_por_unidade.sql` |
| `v_fim date := (date_trunc('month', v_hoje) + interval '2 months' - interval '1 day')::date;` | `supabase/migrations/20261228150000_aviso_ferias_sem_aprovacao.sql` |
| `AND n.entidade_id = r.empresa_id AND n.created_at > now() - interval '6 days');` | `supabase/migrations/20261228172000_usa_sistema_e_email_corporativo.sql` |
| `WHERE colaborador_id = _colaborador_id AND conferido_por = auth.uid() AND conferido_em > now() - interval '2 minutes';` | `supabase/migrations/20261229122000_gestor_so_pela_porta_da_equipe.sql` |
| `else now() + least(power(2, greatest(e.tentativas, 1) - 1)::int, 32) * interval '1 minute' end,` | `supabase/promo-tarefas/promo_eventos_modelo.sql` |
| `or (e.status = 'enviando' and e.reservado_em < now() - interval '5 minutes')` | `supabase/promo-tarefas/promo_eventos_modelo.sql` |
| `and (t.status not in ('done', 'cancelled') or t.updated_at > now() - interval '30 days')` | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `c_abre constant interval := interval '8 hours'; -- 08:00` | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `c_fecha constant interval := interval '18 hours'; -- 18:00` | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `from (select d::date as dia from generate_series(v_ini::date, v_fim::date, interval '1 day') as d) g` | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `from generate_series((t.prazo at time zone c_fuso)::date, v_hoje, interval '1 day') as d` | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `return (v_desde + (v_resta * interval '1 hour')) at time zone c_fuso;` | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `return p_inicio + (p_horas * interval '1 hour');` | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `v_espera interval[] := array[interval '30 seconds', interval '1 minute', interval '2 minutes', interval '4 minutes'];` | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `v_resta := p_horas * interval '1 hour';` | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `v_fim := (v_inicio + interval '1 month' - interval '1 day')::date;` | `supabase/rebaseline/20260902_secdef_authz_remediation.sql` |
| … +11 linhas — lista completa em `context.json` | |

### H.3 Limites de paginação

| Limite | Arquivo |
|---|---|
| 1 | `src/components/admissoes/DetalhesAdmissaoDialog.tsx` |
| 10 | `src/components/dashboard/EventTimeline.tsx` |
| 100 | `src/components/ferias/FeriasColetivasTab.tsx` |
| 1 | `src/components/folha/CalculoFolhaWizard.tsx` |
| 20 | `src/components/folha/FolhaAuditTimeline.tsx` |
| 6 | `src/components/folha/FolhaDashboard.tsx` |
| 500 | `src/components/pcs/PcsAvaliacaoTab.tsx` |
| 1 | `src/components/pesquisas/ResponderPesquisaDialog.tsx` |
| 1 | `src/components/ponto/PontoClockRegister.tsx` |
| 1 | `src/components/portal/PortalDocumentosTab.tsx` |
| 1 | `src/components/portal/PortalRegimentoCard.tsx` |
| 20 | `src/components/relatorios/RelatoriosAgendadosTab.tsx` |
| 12 | `src/components/settings/ComissaoConfigTab.tsx` |
| 50 | `src/components/settings/InlineTabs.tsx` |
| 100 | `src/components/settings/LogsIntegracoesTab.tsx` |
| 10 | `src/components/sst/GerarPgrButton.tsx` |
| 5 | `src/components/ui/command-palette.tsx` |
| 10 | `src/contexts/AuthContext.tsx` |
| 50 | `src/contexts/AuthContext.tsx` |
| 200 | `src/hooks/useContratoTokenTimeline.ts` |
| 200 | `src/hooks/useContratosAssinaturaKPI.ts` |
| 500 | `src/hooks/useContratosVencendo.ts` |
| 1 | `src/hooks/useEnvironments.ts` |
| 1 | `src/hooks/useExecutiveDashboard.ts` |
| 50 | `src/hooks/useNotificacoes.ts` |
| 1 | `src/hooks/useSystemHealth.ts` |
| 1 | `src/hooks/useSystemHealthHistory.ts` |
| 500 | `src/hooks/ferias/useAlertasCriticosFerias.ts` |
| 500 | `src/hooks/ferias/useAlertasPagamentoD2.ts` |
| 2000 | `src/hooks/ferias/useElegibilidadeAdiantamento13.ts` |
| 500 | `src/hooks/ferias/useProgramacaoFerias.ts` |
| 500 | `src/hooks/ferias/useReconciliacaoFolha.ts` |
| 500 | `src/pages/AdminAgendamentoExamesPage.tsx` |
| 500 | `src/pages/AdminAsoWorkflowPage.tsx` |
| 500 | `src/pages/AdminCatPage.tsx` |
| 500 | `src/pages/AdminClinicasPartnersPage.tsx` |
| 1 | `src/pages/AdminDiagnosticoMigracaoPage.tsx` |
| 200 | `src/pages/AdminEpisFichasPage.tsx` |
| 500 | `src/pages/AdminExtintoresPage.tsx` |
| 500 | `src/pages/AdminPontoDivergenciasPage.tsx` |
| 50 | `src/pages/AdminRegimentoInternoPage.tsx` |
| 200 | `src/pages/AdminSecurityPage.tsx` |
| 10 | `src/pages/CalculadoraRescisaoPage.tsx` |
| 500 | `src/pages/ContratosGeradosPage.tsx` |
| 1 | `src/pages/DashboardPage.tsx` |
| 500 | `src/pages/FolhaCompliancePage.tsx` |
| 1 | `src/pages/MovimentacoesPage.tsx` |
| 100 | `src/pages/NotificacoesPage.tsx` |
| 1 | `src/pages/PassivoTrabalhistaPage.tsx` |
| 500 | `src/pages/PensoesPage.tsx` |
| 1 | `src/pages/PortalPage.tsx` |
| 3 | `src/pages/PortalPage.tsx` |
| 5 | `src/pages/PortalPage.tsx` |
| 6 | `src/pages/PortalPage.tsx` |
| 8 | `src/pages/PortalPage.tsx` |
| 10 | `src/pages/ProvisoesPage.tsx` |
| 6 | `src/pages/ProvisoesPage.tsx` |
| 50 | `src/pages/SSTPage.tsx` |
| 10 | `src/pages/SegurancaPage.tsx` |
| 1 | `src/pages/ValesPage.tsx` |
| 100 | `src/pages/ValesPage.tsx` |
| 10 | `src/services/afastamentoService.ts` |
| 50 | `src/services/auditoriaService.ts` |
| 200 | `src/services/canalContabilidadeService.ts` |
| 1 | `src/services/cnabService.ts` |
| 200 | `src/services/contratoTemplateService.ts` |
| 50 | `src/services/esocialService.ts` |
| 1 | `src/services/integracaoService.ts` |
| 50 | `src/services/integracaoService.ts` |
| 1 | `src/services/onboardingJornadaService.ts` |
| 100 | `src/services/pcsService.ts` |
| 1 | `src/services/premiacoesService.ts` |
| 100 | `src/services/securityService.ts` |
| 500 | `src/services/securityService.ts` |
| 1 | `src/services/turnoService.ts` |
| 1000 | `src/services/turnoService.ts` |
| 5000 | `src/services/turnoService.ts` |
| 1 | `src/services/vinculoService.ts` |
| 50 | `src/services/webhookService.ts` |
| 1 | `src/services/workflowService.ts` |
| 100 | `src/services/tabelas/adminService.ts` |
| 1 | `src/services/tabelas/rhService.ts` |
| 1 | `src/utils/quemDecide.ts` |
| 1 | `supabase/functions/adiantamento-salarial/index.ts` |
| 100 | `supabase/functions/admin-usuarios/index.ts` |
| 100 | `supabase/functions/alertas-dp/index.ts` |
| 20 | `supabase/functions/alertas-dp/index.ts` |
| 100 | `supabase/functions/assinaturaDigital/index.ts` |
| 10 | `supabase/functions/auditoria/index.ts` |
| 5 | `supabase/functions/auth-gov-br/index.ts` |
| 1 | `supabase/functions/backup-automatico/index.ts` |
| 50 | `supabase/functions/backup-automatico/index.ts` |
| 1 | `supabase/functions/calcular-13-salario/index.ts` |
| 1 | `supabase/functions/calcular-ferias/index.ts` |
| 1 | `supabase/functions/dctfweb/index.ts` |
| 1 | `supabase/functions/fechar-folha/index.ts` |
| 1 | `supabase/functions/fgts-digital/index.ts` |
| 1 | `supabase/functions/gerar-guias/index.ts` |
| 1 | `supabase/functions/gerar-pgr/index.ts` |
| 20000 | `supabase/functions/ingest-ponto-rep/index.ts` |
| 50 | `supabase/functions/integracao/index.ts` |
| 1 | `supabase/functions/limpeza/rotina-desligada.ts` |
| 100 | `supabase/functions/manutencao-observabilidade/index.ts` |
| 1 | `supabase/functions/metricas/index.ts` |
| 2 | `supabase/functions/metricas/index.ts` |
| 200 | `supabase/functions/metricas/index.ts` |
| 10 | `supabase/functions/metrics/index.ts` |
| 50 | `supabase/functions/notificacao/index.ts` |
| 10 | `supabase/functions/processar-agendamentos/filaNotificacoes.ts` |
| 1 | `supabase/functions/processar-ponto/index.ts` |
| 1 | `supabase/functions/processar-ponto-offline/index.ts` |
| 1 | `supabase/functions/reabrir-folha/index.ts` |
| 1 | `supabase/functions/upload-certificado/duplicata.ts` |
| 1 | `supabase/functions/whatsapp-send/index.ts` |

## I. Regras implícitas em mensagens de erro/validação

| Mensagem | Arquivo |
|---|---|
| VITE_REACT_COMPILER=1 exige o pacote oxc-transform-react: npm i -D oxc-transform-react | `vite.config.ts` |
| Desafio TOTP não completou — a página não saiu de /login. | `e2e/auth.setup.ts` |
| E2E_TOTP_SECRET não é base32 válido | `e2e/auth.setup.ts` |
| Login caiu no desafio TOTP mas E2E_TOTP_SECRET não está configurado. | `e2e/auth.setup.ts` |
| Login não saiu de /login e o desafio TOTP não apareceu. | `e2e/auth.setup.ts` |
| MFA verify do E2E falhou: ${JSON.stringify(verified)} | `e2e/auth.setup.ts` |
| Payload too large | `public/sw-custom.js` |
| informe o caminho do JSON de quadros | `scripts/_tmp-analisar-quadros.mjs` |
| servidor Vite não ficou pronto | `scripts/_tmp-auditar-tipografia.mjs` |
| falha simulada de animação | `scripts/_tmp-cascata-validacao.mjs` |
| servidor Vite não ficou pronto | `scripts/_tmp-checar-pagamentos-reduzido.mjs` |
| servidor Vite não ficou pronto | `scripts/_tmp-medir-donut-resumo.mjs` |
| vite não subiu em 90s | `scripts/_tmp-prova-visual-premiacoes.mjs` |
| aprovação não gravada (aviso: ${aviso}) | `scripts/_tmp-roteiro-demo.mjs` |
| avaliação de par não gravada (aviso: ${aviso}) | `scripts/_tmp-roteiro-demo.mjs` |
| avaliação não gravada (aviso: ${aviso}) | `scripts/_tmp-roteiro-demo.mjs` |
| ciclo não apareceu no seletor (${opcoes.length} opções) | `scripts/_tmp-roteiro-demo.mjs` |
| ciclo não gravado localmente (aviso: ${aviso}) | `scripts/_tmp-roteiro-demo.mjs` |
| colaborador aprovado desapareceu da fila | `scripts/_tmp-roteiro-demo.mjs` |
| devolução não gravada (aviso: ${aviso}) | `scripts/_tmp-roteiro-demo.mjs` |
| linha devolvida não oferece  | `scripts/_tmp-roteiro-demo.mjs` |
| nenhum card ofereceu  | `scripts/_tmp-roteiro-demo.mjs` |
| nenhuma avaliação aguardando gestor na vitrine | `scripts/_tmp-roteiro-demo.mjs` |
| nenhuma avaliação aguardando gestor para reaprovar | `scripts/_tmp-roteiro-demo.mjs` |
| nenhuma avaliação decidida para reabrir | `scripts/_tmp-roteiro-demo.mjs` |
| nenhuma avaliação disponível para devolução | `scripts/_tmp-roteiro-demo.mjs` |
| nenhuma linha aprovada aguardando o RH | `scripts/_tmp-roteiro-demo.mjs` |
| salvar desabilitado — escolhas: ${JSON.stringify(escolhas)} | `scripts/_tmp-roteiro-demo.mjs` |
| salvar desabilitado — escolhas: ${JSON.stringify(escolhas)} \| botoes: ${JSON.stringify(botoes)} \| combos: ${JSON.stringify(combos)} | `scripts/_tmp-roteiro-demo.mjs` |
| select  | `scripts/_tmp-roteiro-demo.mjs` |
| selo inesperado: ${linha.selo} | `scripts/_tmp-roteiro-demo.mjs` |
| status não gravado localmente (aviso: ${aviso}) | `scripts/_tmp-roteiro-demo.mjs` |
| servidor Vite não ficou pronto | `scripts/_tmp-validar-entrada-pagamentos.mjs` |
| servidor Vite não ficou pronto | `scripts/_tmp-validar-entrada-premiacoes.mjs` |
| janela Pendências não encontrada | `scripts/_tmp-validar-janelas-premiacoes.mjs` |
| nenhuma linha conciliável | `scripts/_tmp-validar-janelas-premiacoes.mjs` |
| servidor Vite não ficou pronto | `scripts/_tmp-validar-janelas-premiacoes.mjs` |
| sessão não autenticada | `scripts/_tmp-validar-modal-auditoria.mjs` |
| servidor Vite não ficou pronto | `scripts/_tmp-validar-pagamentos-tab.mjs` |
| nenhum colaborador com pendências | `scripts/_tmp-validar-referencia-pendencias.mjs` |
| servidor Vite não ficou pronto | `scripts/_tmp-verificar-filtros-paginacao.mjs` |
| servidor Vite não ficou pronto | `scripts/_tmp-verificar-painel-premiacoes.mjs` |
| servidor Vite não ficou pronto | `scripts/_tmp-visual-premiacoes.mjs` |
| esperava 2 inputs de data no diálogo, achei ${qtdDatas} | `scripts/_tmp-write-ciclo-ui.mjs` |
| servidor Vite não ficou pronto em 60s | `scripts/_visual-preview-ninebox.mjs` |
| Não foi possível localizar ${name} | `scripts/audit-bridge-frontend-contract.mjs` |
| TypeScript não carregou ${file} | `scripts/audit-edge-syntax.mjs` |
| Bloco  | `scripts/audit-migrations-ledger.mjs` |
| falha fixture | `scripts/automation.unit.mjs` |
| A migração gerada não contém a role dp_mcp_role — o prelude não foi incluído. | `scripts/build-rebaseline.mjs` |
| A migração gerada não contém nenhum CREATE TABLE — o dump pode estar vazio ou corrompido. | `scripts/build-rebaseline.mjs` |
| A migração gerada tem apenas ${result.length} bytes — esperado > 50 kB para um dump completo. | `scripts/build-rebaseline.mjs` |
| A migração não pode conter metacomandos exclusivos do psql. | `scripts/build-rebaseline.mjs` |
| A migração não pode recriar o schema public gerenciado. | `scripts/build-rebaseline.mjs` |
| A migração squash não pode conter dados de Auth ou negócio. | `scripts/build-rebaseline.mjs` |
| ${email} já existe no projeto — usar conta dedicada de teste ou E2E_ALLOW_EXISTING_ACCOUNT=1 para sobrescrever senha/roles | `scripts/provision-e2e-users.mjs` |
| esperado um objeto { diretório: número } | `scripts/ratchet-any-tests.mjs` |
| esperado um objeto { diretório: número } | `scripts/ratchet-any.mjs` |
| esperado um objeto { regra: número } | `scripts/ratchet-lint-warnings.mjs` |
| esperado um objeto { diretório: número } | `scripts/ratchet-weak-assertions.mjs` |
| GitHub API ${res.status}: ${url} | `scripts/report-workflows.mjs` |
| GitHub API inacessível (rede): ${err.message} | `scripts/report-workflows.mjs` |
| SUPABASE_DB_URL ausente | `scripts/validate-canonical-db-url.mjs` |
| SUPABASE_DB_URL deve apontar para o database postgres | `scripts/validate-canonical-db-url.mjs` |
| SUPABASE_DB_URL deve exigir TLS com sslmode=require, verify-ca ou verify-full | `scripts/validate-canonical-db-url.mjs` |
| SUPABASE_DB_URL deve ter autoridade ([REDACTED]host:porta/postgres) | `scripts/validate-canonical-db-url.mjs` |
| SUPABASE_DB_URL deve usar postgresql:// | `scripts/validate-canonical-db-url.mjs` |
| SUPABASE_DB_URL não contém senha | `scripts/validate-canonical-db-url.mjs` |
| SUPABASE_DB_URL não pertence ao projeto canônico | `scripts/validate-canonical-db-url.mjs` |
| SUPABASE_DB_URL não pode sobrescrever host, porta, database, usuário ou sslmode na query string | `scripts/validate-canonical-db-url.mjs` |
| SUPABASE_DB_URL não é uma URI válida | `scripts/validate-canonical-db-url.mjs` |
| SUPABASE_DB_URL tem caractere sem escape na autoridade: o psql leria outro host. Use %40 no lugar de @, %3A no lugar de : e %2F no lugar de / dentro da senha | `scripts/validate-canonical-db-url.mjs` |
| ${msg}: esperado ${JSON.stringify(b)} obtido ${JSON.stringify(a)} | `scripts/ai-context/cenarios.mjs` |
| eslint falhou (exit ${r.code}):\n${(r.stderr \|\| r.stdout).slice(0, 2000)} | `scripts/autofix/lib.mjs` |
| eslint não devolveu JSON (exit ${r.code}):\n${(r.stderr \|\| r.stdout).slice(0, 2000)} | `scripts/autofix/lib.mjs` |
| prettier --list-different falhou (exit ${r.code}):\n${r.stderr \|\| r.stdout} | `scripts/autofix/lib.mjs` |
| prettier falhou:\n${r.stderr \|\| r.stdout} | `scripts/autofix/lib.mjs` |
| ${wt} existe mas não é um worktree do autofix (branch  | `scripts/autofix/run.mjs` |
| ${wt} tem alterações não commitadas; resolva antes (git -C ${wt} status) | `scripts/autofix/run.mjs` |
| eslint --fix restrito falhou (exit ${r.code}): ${(r.stderr \|\| r.stdout).slice(0, 500)} | `scripts/autofix/run.mjs` |
| outra execução do autofix está ativa (${LOCK}) | `scripts/autofix/run.mjs` |
| tsc quebrou na linha de base:\n${baseTsc.raw.slice(0, 1500)} | `scripts/autofix/run.mjs` |
| ${metodo} ${caminho} -> ${r.status} | `scripts/ci/actions-kpi.mjs` |
| DATABASE_URL ausente: o banco não foi conferido | `scripts/ci/banco-pendente.mjs` |
| a lista oficial está vazia | `scripts/ci/banco-pendente.mjs` |
| bloco  | `scripts/ci/banco-pendente.mjs` |
| não achei quando ${arquivo} entrou na main | `scripts/ci/banco-pendente.mjs` |
| não consegui ler o registro de migrations do banco | `scripts/ci/banco-pendente.mjs` |
| o registro de migrations veio vazio | `scripts/ci/banco-pendente.mjs` |
| network disabled in fixture | `scripts/ci/branch-hygiene-runtime.unit.mjs` |
| PR sem headRefName | `scripts/ci/branch-podaveis.mjs` |
| a lista de PRs abertas não é um array | `scripts/ci/branch-podaveis.mjs` |
| a lista de PRs abertas veio cheia (${dados.length} >= limite ${limite}); pode haver PR que não veio | `scripts/ci/branch-podaveis.mjs` |
| argumento inválido: ${chave} | `scripts/ci/branch-podaveis.mjs` |
| falta --${obrigatorio} | `scripts/ci/branch-podaveis.mjs` |
| GitHub API ${method} ${path} → ${res.status}: ${text} | `scripts/ci/github-settings-guard.mjs` |
| gh mock não coberto: ${method} ${path} | `scripts/ci/issue-rotativa.unit.mjs` |
| loop sem teto: mock abortou após 150 chamadas | `scripts/ci/issue-rotativa.unit.mjs` |
|  } },   });   const r = avaliarSla([     postura(268,  | `scripts/ci/sla-code-scanning.unit.mjs` |
| Argumento inválido: ${key ??  | `scripts/db/classify-migration-drift.mjs` |
| --max-pending inválido: ${args.get( | `scripts/db/derive-pending-migrations.mjs` |
| Argumento inválido: ${key ??  | `scripts/db/derive-pending-migrations.mjs` |
| --entrada exige o caminho do arquivo com as respostas do banco.sql | `scripts/inventario/gerar-banco.mjs` |
| CANONICAL_SUPABASE_REF=${ref} nao e o projeto canonico (${PROJETO_CANONICO}). | `scripts/inventario/gerar-banco.mjs` |
| DATABASE_URL deve usar postgresql:// | `scripts/inventario/gerar-banco.mjs` |
| DATABASE_URL nao aponta para o projeto canonico (${ref}). | `scripts/inventario/gerar-banco.mjs` |
| DATABASE_URL nao e uma URI valida | `scripts/inventario/gerar-banco.mjs` |
| Management API /functions respondeu HTTP ${res.status} | `scripts/inventario/gerar-banco.mjs` |
| a resposta nao parece ser do banco canonico: ${comuns} de ${esperadas.size} tabelas do  | `scripts/inventario/gerar-banco.mjs` |
| a resposta nao parece ser do banco canonico: ledger com ${registros} registros e maior versao ${max};  | `scripts/inventario/gerar-banco.mjs` |
| a resposta nao parece ser do banco canonico: ledger com ${registros} registros para ${versoesRepo.length}  | `scripts/inventario/gerar-banco.mjs` |
| a saida tem algo com cara de credencial; nada foi gravado. Revise banco.sql. | `scripts/inventario/gerar-banco.mjs` |
| entrada sem tabelas | `scripts/inventario/gerar-banco.mjs` |
| secao obrigatoria  | `scripts/inventario/gerar-banco.mjs` |
| sem --entrada e sem DATABASE_URL: nada para ler (veja o cabecalho do script). | `scripts/inventario/gerar-banco.mjs` |
| failed | `scripts/maintenance/lib.mjs` |
| missing_dependencies | `scripts/maintenance/lib.mjs` |
| skipped_busy | `scripts/maintenance/lib.mjs` |
| formatter fixture failed | `scripts/maintenance/maintenance.unit.mjs` |
| blocked_network_sandbox | `scripts/maintenance/run.mjs` |
| pending_patch | `scripts/maintenance/run.mjs` |
| Bearer ausente no header Authorization | `scripts/regras_negocio/test_generate.py` |
| chave obrigatória {secret_key} | `scripts/regras_negocio/test_generate.py` |
| header inválido: Bearer {bearer} | `scripts/regras_negocio/test_generate.py` |
| token obrigatório {access_token} | `scripts/regras_negocio/test_generate.py` |
| tsRequire: caminho deve ser absoluto (recebido:  | `scripts/simulacao/_lib/ts-require.cjs` |
| cron.job filtrado pelo RLS do pg_cron para este papel (sem BYPASSRLS): lista de jobs não verificável | `scripts/supabase_snapshot/snapshot.py` |
| O teste offline não permite consultas ao banco | `scripts/supabase_snapshot/test_snapshot.py` |
| banco indisponível na fixture | `scripts/supabase_snapshot/test_snapshot.py` |
| catálogo indisponível na fixture | `scripts/supabase_snapshot/test_snapshot.py` |
| permission denied for schema auth | `scripts/supabase_snapshot/test_snapshot.py` |
| permission denied for schema pgmq | `scripts/supabase_snapshot/test_snapshot.py` |
| permission denied for schema storage | `scripts/supabase_snapshot/test_snapshot.py` |
| relation  | `scripts/supabase_snapshot/test_snapshot.py` |
| statement timeout simulado | `scripts/supabase_snapshot/test_snapshot.py` |
| view removida depois da consulta ao catálogo | `scripts/supabase_snapshot/test_snapshot.py` |
| view sem permissão na fixture | `scripts/supabase_snapshot/test_snapshot.py` |
| No Windows, defina DENO_BIN com o caminho do executável do deno — o fallback por npx não roda sem shell. | `scripts/training-images-local/edge-http-test.mjs` |
| storage local indisponível | `scripts/training-images-local/pipeline-e2e.ts` |
| );   banner.style.cssText =      | `src/main.tsx` |
| [BOOT] Variáveis Supabase ausentes — inicialização abortada. | `src/main.tsx` |
| Horário inválido: ${hora} | `src/calculators/adicionalNoturno.ts` |
| Bridge instável | `src/components/admin/HealthTrendCard.tsx` |
|  className= | `src/components/admin/UnifiedAuditSection.tsx` |
| Período inválido. | `src/components/admin/UnifiedAuditSection.tsx` |
| Empresa ativa não carregada. | `src/components/admissoes/AdmissoesKanban.tsx` |
| Arquivo maior que 10 MB. | `src/components/admissoes/ArquivosAdmissaoLista.tsx` |
| Formato não aceito (pdf, jpg, png, webp). | `src/components/admissoes/ArquivosAdmissaoLista.tsx` |
| Não foi possível anexar o documento. | `src/components/admissoes/ArquivosAdmissaoLista.tsx` |
| Não foi possível copiar o protocolo. | `src/components/admissoes/AuditoriaAdmissoesContent.tsx` |
| Candidato sem e-mail cadastrado e sem link de portal vigente. | `src/components/admissoes/DetalhesAdmissaoDialog.tsx` |
|              className= | `src/components/admissoes/GestaoKits.tsx` |
| Erro de Segurança | `src/components/afastamentos/AfastamentoDocumentManager.tsx` |
| Erro no Upload | `src/components/afastamentos/AfastamentoDocumentManager.tsx` |
| Não foi possível excluir o documento agora. | `src/components/afastamentos/AfastamentoDocumentManager.tsx` |
| O arquivo está vazio ou corrompido. | `src/components/afastamentos/AfastamentoDocumentManager.tsx` |
| O arquivo é muito grande. O limite é de 10MB. | `src/components/afastamentos/AfastamentoDocumentManager.tsx` |
| Tipo de arquivo não suportado. Use PDF, JPG ou PNG. | `src/components/afastamentos/AfastamentoDocumentManager.tsx` |
| useHighlight must be used within a HighlightProvider | `src/components/animate-ui/primitives/effects/highlight.tsx` |
| A avaliação ainda não reúne os dados mínimos para ser concluída. | `src/components/avaliacao/FeedbackAcoesRodape.tsx` |
| A justificativa deve ter ao menos ${MIN_CARACTERES_JUSTIFICATIVA} caracteres. | `src/components/avaliacao/FeedbackAcoesRodape.tsx` |
| Decisão NÃO registrada: ${mensagemDeErro(erro)} | `src/components/avaliacao/FeedbackAcoesRodape.tsx` |
| Não foi possível atualizar a avaliação: ${mensagemDeErro(erro)} | `src/components/avaliacao/FeedbackAcoesRodape.tsx` |
| O motivo do cancelamento deve ter ao menos ${MIN_CARACTERES_MOTIVO} caracteres. | `src/components/avaliacao/FeedbackAcoesRodape.tsx` |
| Potencial não validado: ${mensagemDeErro(erro)} | `src/components/avaliacao/FeedbackAcoesRodape.tsx` |
| Não foi possível exportar a trilha agora. | `src/components/avaliacao/PerformanceAuditTimeline.tsx` |
| A operação não foi confirmada: o status retornado (${status \|\|  | `src/components/avaliacao/execucaoFeedback.ts` |
| O Potencial só pode ser validado com a avaliação do Gestor (obrigatória) concluída para este ciclo. | `src/components/avaliacao/servicoDemo.ts` |
| O armazenamento demonstrativo não confirmou a alteração. | `src/components/avaliacao/servicoDemo.ts` |
| justificativa_obrigatoria | `src/components/avaliacao/servicoDemo.ts` |
| perfil_nao_autorizado | `src/components/avaliacao/servicoDemo.ts` |
| transicao_invalida | `src/components/avaliacao/servicoDemo.ts` |
| Não foi possível copiar o lançamento | `src/components/banco-horas/ExtratoBancoHoras.tsx` |
| Nenhum lançamento para exportar neste recorte | `src/components/banco-horas/exportarBancoHoras.ts` |
| Nada foi alterado: sem permissão de escrita nesta adesão. | `src/components/beneficios/AdesoesBeneficioDialog.tsx` |
| Nada foi apagado: sem permissão de escrita nesta adesão. | `src/components/beneficios/AdesoesBeneficioDialog.tsx` |
| Nenhum benefício selecionado. | `src/components/beneficios/AdesoesBeneficioDialog.tsx` |
|  className= | `src/components/calculadoraRescisao/ResultadoRescisao.tsx` |
| Já existe uma faixa deste dia começando nesse horário. | `src/components/clinicas/ClinicaServicosHorariosDialog.tsx` |
| Nada foi alterado: sem permissão de escrita nos horários desta clínica. | `src/components/clinicas/ClinicaServicosHorariosDialog.tsx` |
| Nada foi alterado: sem permissão de escrita nos serviços desta clínica. | `src/components/clinicas/ClinicaServicosHorariosDialog.tsx` |
| Nada foi removido: sem permissão de escrita nos horários desta clínica. | `src/components/clinicas/ClinicaServicosHorariosDialog.tsx` |
| Nada foi removido: sem permissão de escrita nos serviços desta clínica. | `src/components/clinicas/ClinicaServicosHorariosDialog.tsx` |
| Nenhuma clínica selecionada. | `src/components/clinicas/ClinicaServicosHorariosDialog.tsx` |
| Data do exame é obrigatória | `src/components/colaborador-detalhes/ASOTab.tsx` |
| Erro ao registrar ASO | `src/components/colaborador-detalhes/ASOTab.tsx` |
| Tipo é obrigatório | `src/components/colaborador-detalhes/ASOTab.tsx` |
| Erro ao adicionar anotação | `src/components/colaborador-detalhes/AnotacoesTab.tsx` |
| Título é obrigatório | `src/components/colaborador-detalhes/AnotacoesTab.tsx` |
| >             {erroSalvar}           </p>         )}         {carregando ? (           <Spinner />         ) : falhou ? (           <FalhaConsulta o= | `src/components/colaborador-detalhes/CamposCustomizadosTab.tsx` |
| Arquivo não encontrado. | `src/components/colaborador-detalhes/ColaboradorDocuments.tsx` |
| Nome do documento é obrigatório | `src/components/colaborador-detalhes/ColaboradorDocuments.tsx` |
| Selecione uma empresa antes de enviar o arquivo. | `src/components/colaborador-detalhes/ColaboradorDocuments.tsx` |
| Agência é obrigatória | `src/components/colaborador-detalhes/ContasBancariasTab.tsx` |
| Conta é obrigatória | `src/components/colaborador-detalhes/ContasBancariasTab.tsx` |
| Nome do banco é obrigatório | `src/components/colaborador-detalhes/ContasBancariasTab.tsx` |
| Erro ao adicionar dependente | `src/components/colaborador-detalhes/DependentesTab.tsx` |
| Nome é obrigatório | `src/components/colaborador-detalhes/DependentesTab.tsx` |
| Parentesco é obrigatório | `src/components/colaborador-detalhes/DependentesTab.tsx` |
| Arquivo não encontrado. | `src/components/colaborador-detalhes/DocumentosPessoaisTab.tsx` |
| Selecione uma empresa antes de enviar o arquivo. | `src/components/colaborador-detalhes/DocumentosPessoaisTab.tsx` |
| Tipo de documento é obrigatório | `src/components/colaborador-detalhes/DocumentosPessoaisTab.tsx` |
|  className= | `src/components/colaborador-detalhes/EditarJornadaDialog.tsx` |
| Apenas administradores e RH podem editar contatos de emergência (contêm telefone e e-mail). | `src/components/colaborador-detalhes/EmergenciaTab.tsx` |
| Informe pelo menos um telefone | `src/components/colaborador-detalhes/EmergenciaTab.tsx` |
| Nome é obrigatório | `src/components/colaborador-detalhes/EmergenciaTab.tsx` |
| Erro ao salvar | `src/components/colaborador-detalhes/EstagiarioTab.tsx` |
| Instituição de ensino é obrigatória | `src/components/colaborador-detalhes/EstagiarioTab.tsx` |
| Erro ao salvar | `src/components/colaborador-detalhes/EstrangeiroTab.tsx` |
| País de origem é obrigatório | `src/components/colaborador-detalhes/EstrangeiroTab.tsx` |
| Contrato de experiência não pode passar de 90 dias (art. 445 da CLT). | `src/components/colaborador-detalhes/ExperienciaTab.tsx` |
| Data de início é obrigatória | `src/components/colaborador-detalhes/ExperienciaTab.tsx` |
| Erro ao gerar PDF do holerite. | `src/components/colaborador-detalhes/FinanceiroResumoCards.tsx` |
| Escolaridade é obrigatória | `src/components/colaborador-detalhes/FormacaoTab.tsx` |
| Data e motivo são obrigatórios | `src/components/colaborador-detalhes/HistoricoContratosTab.tsx` |
| Data de vigência é obrigatória | `src/components/colaborador-detalhes/HistoricoSalarialTab.tsx` |
| Erro ao registrar alteração | `src/components/colaborador-detalhes/HistoricoSalarialTab.tsx` |
| Motivo é obrigatório | `src/components/colaborador-detalhes/HistoricoSalarialTab.tsx` |
| Salário deve ser maior que zero | `src/components/colaborador-detalhes/HistoricoSalarialTab.tsx` |
| Erro ao salvar | `src/components/colaborador-detalhes/PCDTab.tsx` |
| Tipo de deficiência é obrigatório | `src/components/colaborador-detalhes/PCDTab.tsx` |
| Erro ao adicionar formação | `src/components/colaborador-detalhes/desenvolvimento/FormacaoQualificacoesCard.tsx` |
| Escolaridade é obrigatória | `src/components/colaborador-detalhes/desenvolvimento/FormacaoQualificacoesCard.tsx` |
| Erro ao inscrever em treinamento | `src/components/colaborador-detalhes/desenvolvimento/TreinamentosCard.tsx` |
| Erro ao adicionar anotação | `src/components/colaborador-detalhes/documentos/AnotacoesInternasCard.tsx` |
| Título é obrigatório | `src/components/colaborador-detalhes/documentos/AnotacoesInternasCard.tsx` |
| Arquivo não encontrado. | `src/components/colaborador-detalhes/documentos/DocumentosDigitaisCard.tsx` |
| Empresa não identificada. | `src/components/colaborador-detalhes/documentos/DocumentosDigitaisCard.tsx` |
| Nome do documento é obrigatório | `src/components/colaborador-detalhes/documentos/DocumentosDigitaisCard.tsx` |
| Arquivo não encontrado. | `src/components/colaborador-detalhes/documentos/DocumentosPessoaisCard.tsx` |
| Empresa não identificada. | `src/components/colaborador-detalhes/documentos/DocumentosPessoaisCard.tsx` |
| Tipo de documento é obrigatório | `src/components/colaborador-detalhes/documentos/DocumentosPessoaisCard.tsx` |
| ; import { useHistoricoColaborador } from  | `src/components/colaborador-detalhes/historico/HistoricoColaborador.tsx` |
| Data e motivo são obrigatórios | `src/components/colaborador-detalhes/historico/HistoryCreateContractDialog.tsx` |
| Data de vigência é obrigatória | `src/components/colaborador-detalhes/historico/HistoryCreateSalaryDialog.tsx` |
| Erro ao registrar alteração | `src/components/colaborador-detalhes/historico/HistoryCreateSalaryDialog.tsx` |
| Motivo é obrigatório | `src/components/colaborador-detalhes/historico/HistoryCreateSalaryDialog.tsx` |
| Salário deve ser maior que zero | `src/components/colaborador-detalhes/historico/HistoryCreateSalaryDialog.tsx` |
|  className= | `src/components/colaboradores/CadastrosPendentesCard.tsx` |
|  className= | `src/components/comissoes/ComissaoRegrasCard.tsx` |
| A regra não pode começar antes do primeiro dia deste mês. | `src/components/comissoes/ComissaoRegrasCard.tsx` |
| Informe o início da vigência. | `src/components/comissoes/ComissaoRegrasCard.tsx` |
| Informe um percentual entre 0 e 100. | `src/components/comissoes/ComissaoRegrasCard.tsx` |
| Nenhuma empresa selecionada | `src/components/comissoes/ComissaoRegrasCard.tsx` |
|  className= | `src/components/conferencia-cadastro/DiferencasDaPessoa.tsx` |
| A taxa mensal deve ficar entre 0% e 15%. | `src/components/convenios/ConsignadosPanel.tsx` |
| Escolha o colaborador. | `src/components/convenios/ConsignadosPanel.tsx` |
| Informe a instituição financeira. | `src/components/convenios/ConsignadosPanel.tsx` |
| Informe o valor emprestado. | `src/components/convenios/ConsignadosPanel.tsx` |
| O prazo deve ser de 1 a 84 meses. | `src/components/convenios/ConsignadosPanel.tsx` |
|  className= | `src/components/dashboard/EventTimeline.tsx` |
| O provedor de e-mail recusou os alertas. | `src/components/dashboard/MorningBriefing.tsx` |
| O provedor não confirmou a entrega dos alertas. | `src/components/dashboard/MorningBriefing.tsx` |
| Selecione uma empresa antes de disparar alertas. | `src/components/dashboard/MorningBriefing.tsx` |
| Selecione uma empresa antes de disparar alertas. | `src/components/dashboard/SystemStatusCard.tsx` |
| Selecione uma empresa para carregar o briefing. | `src/components/dashboard/useMorningBriefing.ts` |
| ; import { Skeleton } from  | `src/components/dashboard/analytics/AlertasPreditivosWidget.tsx` |
| Não foi possível gerar o CSV. Tente de novo. | `src/components/dashboard/analytics/PendenciasDetailDialog.tsx` |
| Não foi possível gerar o PDF. Tente de novo. | `src/components/dashboard/analytics/PendenciasDetailDialog.tsx` |
| Informe o nome do departamento | `src/components/departamentos/NovoDepartamentoDialog.tsx` |
| Não é possível inativar  | `src/components/departamentos/NovoDepartamentoDialog.tsx` |
| A assinatura não foi registrada pelo servidor. | `src/components/desligamentos/AssinaturaRescisao.tsx` |
|  className= | `src/components/desligamentos/DesligamentoDetailSheet.tsx` |
| Informe quanto do 13º de ${anoSaida} já foi pago antes de calcular | `src/components/desligamentos/DesligamentoDetailSheet.tsx` |
| Salário base e data de desligamento são obrigatórios para o cálculo | `src/components/desligamentos/DesligamentoDetailSheet.tsx` |
| Selecione o colaborador e a data de desligamento | `src/components/desligamentos/NovoDesligamentoDialog.tsx` |
| Não foi possível copiar os dados do evento. | `src/components/desligamentos/TrilhaAuditoriaDesligamentos.tsx` |
|  className= | `src/components/ferias/CalendarioFerias.tsx` |
| Informe o nome do sindicato | `src/components/ferias/FeriasColetivasTab.tsx` |
| Não foi possível baixar: ${e instanceof Error ? e.message : String(e)} | `src/components/ferias/FeriasColetivasTab.tsx` |
|  className= | `src/components/ferias/FeriasForm.tsx` |
| ; import { History, CheckCircle2, AlertTriangle, ShieldAlert } from  | `src/components/ferias/FeriasReconciliacaoHistoricoCard.tsx` |
| A configuração da empresa atual ainda não foi carregada. | `src/components/folha/CNABDialog.tsx` |
| Esta folha já tem remessa CNAB 240 enviada neste banco: o sistema devolveu aquele arquivo, não um 400. Gere o 400 antes do 240 ou use outro banco. | `src/components/folha/CNABDialog.tsx` |
| Existem ${rubricasInvalidas.length} rubricas com divergências eSocial. Corrija-as antes de calcular. | `src/components/folha/CalculoFolhaWizard.tsx` |
| Feche a folha antes de distribuir: o colaborador só consegue abrir o holerite depois do fechamento. | `src/components/folha/DistribuirHoleritesButton.tsx` |
| Folha não encontrada para essa competência | `src/components/folha/DistribuirHoleritesButton.tsx` |
| Selecione ao menos um canal | `src/components/folha/DistribuirHoleritesButton.tsx` |
| ; import { supabase } from  | `src/components/folha/FeriasSemAprovacaoAviso.tsx` |
| ; import { supabase } from  | `src/components/folha/ForaDaFolhaAviso.tsx` |
| Colaborador, rubrica e valor positivo são obrigatórios. | `src/components/folha/LancamentosDialog.tsx` |
| Referência deve ser numérica (ex.: 10 para 10 horas). | `src/components/folha/LancamentosDialog.tsx` |
| ; import { Button } from  | `src/components/folha/LiquidoNegativoCard.tsx` |
| ; import { Badge } from  | `src/components/folha/RecalculoProvisorioCard.tsx` |
| Apenas administradores podem exportar o relatório contábil (contém CPF integral). | `src/components/folha/RelatorioContabilDialog.tsx` |
| Nenhum dado encontrado para esta folha. | `src/components/folha/RelatorioContabilDialog.tsx` |
| Divergência eSocial: ${errorMsg} | `src/components/folha/RubricasDialog.tsx` |
| Nenhuma rubrica foi alterada. Verifique se você tem permissão para editar esta rubrica. | `src/components/folha/RubricasDialog.tsx` |
|  className= | `src/components/forms/FormField.tsx` |
| Arquivo de remessa ainda não disponível | `src/components/integracoes/ConfigPanels.tsx` |
| Erro ao salvar configuração | `src/components/integracoes/ConfigPanels.tsx` |
| Preencha código do banco, agência, conta, dígito da conta e convênio. | `src/components/integracoes/ConfigPanels.tsx` |
| Sincronizacao parcial: ${r.falhas.slice(0, 2).join( | `src/components/integracoes/ConfigPanels.tsx` |
|  className= | `src/components/lgpd/RetencaoLogsPanel.tsx` |
| Nada para exportar neste filtro. | `src/components/lgpd/TrilhaAcessoPiiTab.tsx` |
| ; import { Copy, Check, ShieldCheck, Loader2 } from  | `src/components/medidas-disciplinares/GerarLinkCienciaDialog.tsx` |
| Não foi possível copiar automaticamente. Selecione e copie o link. | `src/components/medidas-disciplinares/GerarLinkCienciaDialog.tsx` |
| Não foi possível gerar o link. | `src/components/medidas-disciplinares/GerarLinkCienciaDialog.tsx` |
| ; import { Badge } from  | `src/components/medidas-disciplinares/MedidaContestacaoDialog.tsx` |
| ; import { Badge } from  | `src/components/medidas-disciplinares/MedidaFormFields.tsx` |
| … +959 linhas — lista completa em `context.json` | |

## J. Controle de acesso no código (checagens de perfil/permissão)

| Valor comparado | Arquivo |
|---|---|
| `gestor` | `src/components/avaliacao/CompetenciasTab.tsx` |
| `rh` | `src/components/avaliacao/CompetenciasTab.tsx` |
| `admin` | `src/components/avaliacao/FeedbackAcoesRodape.tsx` |
| `gestor` | `src/components/avaliacao/FeedbackAcoesRodape.tsx` |
| `user` | `src/components/avaliacao/FeedbackAcoesRodape.tsx` |
| `rh` | `src/components/dashboard/analytics/AlertasPreditivosWidget.tsx` |
| `rh` | `src/components/ferias/FeriasActions.tsx` |
| `rh` | `src/components/ferias/FeriasTable.tsx` |
| `rh` | `src/components/ferias/GerenciamentoPeriodos.tsx` |
| `rh` | `src/components/integracoes/ConfigPanels.tsx` |
| `rh` | `src/components/layout/MobileQuickActions.tsx` |
| `gestor` | `src/components/ponto/GestaoRegistrosPonto.tsx` |
| `rh` | `src/components/ponto/GestaoRegistrosPonto.tsx` |
| `pendente` | `src/components/ponto/PontoClockRegister.tsx` |
| `gestor` | `src/components/ponto/PontoInconsistencyPanel.tsx` |
| `rh` | `src/components/ponto/PontoInconsistencyPanel.tsx` |
| `coordenador` | `src/components/settings/InlineTabs.tsx` |
| `supervisor` | `src/components/settings/InlineTabs.tsx` |
| `admin` | `src/components/settings/UserRolesTab.tsx` |
| `admin` | `src/contexts/AuthContext.tsx` |
| `role` | `src/contexts/AuthContext.tsx` |
| `valores` | `src/hooks/useDpUserRoles.ts` |
| `admin` | `src/hooks/usePiiMask.ts` |
| `rh` | `src/hooks/usePiiMask.ts` |
| `gestor` | `src/hooks/usePontoDashboard.ts` |
| `rh` | `src/hooks/usePontoDashboard.ts` |
| `assistant` | `src/pages/AssistenteIAPage.tsx` |
| `user` | `src/pages/AssistenteIAPage.tsx` |
| `admin` | `src/pages/AvaliacaoPage.tsx` |
| `gestor` | `src/pages/AvaliacaoPage.tsx` |
| `rh` | `src/pages/AvaliacaoPage.tsx` |
| `user` | `src/pages/AvaliacaoPage.tsx` |
| `rh` | `src/pages/CanalEticaPage.tsx` |
| `rh` | `src/pages/ComunicacaoInternaPage.tsx` |
| `rh` | `src/pages/ConveniosPage.tsx` |
| `rh` | `src/pages/DepartamentosPage.tsx` |
| `rh` | `src/pages/FeriasPage.tsx` |
| `admin` | `src/pages/FeriasProgramacaoPage.tsx` |
| `rh` | `src/pages/FeriasProgramacaoPage.tsx` |
| `admin` | `src/pages/MedidasAnalyticsPage.tsx` |
| `gestor` | `src/pages/MedidasAnalyticsPage.tsx` |
| `rh` | `src/pages/MedidasAnalyticsPage.tsx` |
| `rh` | `src/pages/PensoesPage.tsx` |
| `admin` | `src/pages/PremiacoesPage.tsx` |
| `rh` | `src/pages/PremiacoesPage.tsx` |
| `rh` | `src/pages/SSTPage.tsx` |
| `rh` | `src/pages/SegurosVidaPage.tsx` |
| `PAPEL_ADMINISTRADOR` | `src/schemas/papeisAcesso.ts` |
| `papel` | `src/schemas/papeisAcesso.ts` |
| `granted` | `src/services/pushNotificationService.ts` |
| `null` | `supabase/functions/_shared/webPush.ts` |
| `service_role` | `supabase/functions/external-db-bridge/access.ts` |
| `supabase_admin` | `supabase/functions/external-db-bridge/access.ts` |
| `admin` | `supabase/functions/external-db-bridge/validation.ts` |
| `true` | `supabase/functions/notificacao/index.ts` |
| `true` | `supabase/functions/reabrir-folha/index.ts` |
| `admin` | `supabase/migrations/20260619205621_3a99bd41-5d32-4b65-ac90-6f6610ad707b.sql` |
| `admin` | `supabase/migrations/20260712222525_efdf4704-8024-4e4a-8fd4-414856e9b4fe.sql` |
| `admin` | `supabase/migrations/20260723100640_4128fdf3-5b37-4921-a5e6-9b7b981028e1.sql` |
| `rh` | `supabase/migrations/20260723100640_4128fdf3-5b37-4921-a5e6-9b7b981028e1.sql` |
| `admin` | `supabase/migrations/20260723112647_68130105-b66a-48de-b25a-5c3558e72745.sql` |
| `rh` | `supabase/migrations/20260723112647_68130105-b66a-48de-b25a-5c3558e72745.sql` |
| `admin` | `supabase/migrations/20260723120853_5f0b855d-6703-4cda-836a-d929e4729ee7.sql` |
| `admin` | `supabase/migrations/20260723150455_b5f5d45f-981e-4a16-987d-15a9eaf72c51.sql` |
| `rh` | `supabase/migrations/20260723150455_b5f5d45f-981e-4a16-987d-15a9eaf72c51.sql` |
| `admin` | `supabase/migrations/20260729152613_6aa8737b-f56d-4327-b3fe-a5364b28ea97.sql` |
| `gestor` | `supabase/migrations/20260729152613_6aa8737b-f56d-4327-b3fe-a5364b28ea97.sql` |
| `rh` | `supabase/migrations/20260729152613_6aa8737b-f56d-4327-b3fe-a5364b28ea97.sql` |
| `admin` | `supabase/migrations/20260830000001_plano100_e028_storage_buckets_privados.sql` |
| `gestor` | `supabase/migrations/20260830000001_plano100_e028_storage_buckets_privados.sql` |
| `rh` | `supabase/migrations/20260830000001_plano100_e028_storage_buckets_privados.sql` |
| `gestor` | `supabase/migrations/20260912190000_p0_identity_rls_authz.sql` |
| `rh` | `supabase/migrations/20260912190000_p0_identity_rls_authz.sql` |
| `gestor` | `supabase/migrations/20261113000000_remediate_rv04_missing_rpcs.sql` |
| `rh` | `supabase/migrations/20261113000000_remediate_rv04_missing_rpcs.sql` |
| `admin` | `supabase/migrations/20261121220000_ponto_rep_coletores_admin.sql` |
| `admin` | `supabase/migrations/20261206050000_admin_list_pii_access.sql` |
| `admin` | `supabase/migrations/20261210060000_medidas_analytics_reincidencia_tenant_scope.sql` |
| `rh` | `supabase/migrations/20261210060000_medidas_analytics_reincidencia_tenant_scope.sql` |
| `admin` | `supabase/migrations/20261217040000_admin_list_pii_alerts.sql` |
| `admin` | `supabase/migrations/20261227160000_gravacoes_que_falhavam.sql` |
| `rh` | `supabase/migrations/20261227160000_gravacoes_que_falhavam.sql` |
| `admin` | `supabase/rebaseline/20260831_storage_remediation.sql` |
| `gestor` | `supabase/rebaseline/20260831_storage_remediation.sql` |
| `rh` | `supabase/rebaseline/20260831_storage_remediation.sql` |
| `admin` | `supabase/rollback/20261228091000_adiantamento_13_ferias_metade_do_salario_rollback.sql` |

## K. Testes como especificação (13500 testes em 1224 arquivos — nomes completos em `context.json`)

| Arquivo | Testes | Exemplos do que o sistema DEVE fazer |
|---|---|---|
| `src/hooks/__tests__/useColaboradorDetalhes.test.ts` | 80 | useDependentes · calls listarDependentes with colaboradorId · returns dependentes from service · is disabled when colaboradorId is empty … |
| `src/schemas/esocial/__tests__/periodicosValidators.test.ts` | 80 | validarS1000 · returns valid=true for complete correct data · returns error when tpInsc is missing · returns error when tpInsc is invalid enum … |
| `src/services/__tests__/colaboradorDetalhesService.test.ts` | 80 | listarDependentes · returns dependentes for colaborador · returns empty array when data is null · throws on DB error … |
| `src/services/__tests__/tabelasReferenciaService.test.ts` | 80 | listarNacionalidades · returns records · queries nacionalidades table · returns empty array when data is null … |
| `src/utils/__tests__/rescisaoCalc.test.ts` | 80 | calcINSS — Tabela Progressiva 2026 · edge cases · salary = 0 → INSS = 0 · salary = -100 → INSS = 0 … |
| `src/components/__tests__/FeedbackAcoesRodape.test.tsx` | 76 | modo demonstração — experiência atual preservada · registro FICTÍCIO (mock-*) não renderiza NENHUM controle e não chama o serviço · registro REAL mostra as ações da etapa mesmo com a flag de modo real DESLIGADA · ações visíveis por STATUS — etapa  … |
| `src/services/__tests__/esocialService.test.ts` | 76 | getEventoDescricao · returns known event description for S-1000 · returns description for S-2200 · returns description for S-1200 … |
| `supabase/functions/_shared/promo-tarefas/contrato.test.ts` | 75 | o registro tem os 64 contratos da espinha e dos acrescimos · cada contrato diz quem e o dono e para quem vai · tipo ou versao sem contrato registrado levanta erro (nunca passa calado) · pedido.criado com todos os ids e aprovado … |
| `src/services/__tests__/workflowService.test.ts` | 72 | workflowService.listarDefinicoes · returns definitions without empresa filter · returns empty array when data is null · applies empresa_id filter when provided … |
| `src/lib/__tests__/masks.test.ts` | 71 | formatarCpfDigitacao · formats 11 digits as 000.000.000-00 · strips non-digits before formatting · slices at 14 characters … |
| `src/components/__tests__/AprovacaoGestor.test.ts` | 64 | situacaoAprovacao — espelho da função SQL · sem versão da avaliação do gestor ⇒ em_preparacao · com versão e SEM decisão ⇒ aguardando_gestor · decisão de OUTRA versão ⇒ volta a aguardar o gestor (aprovação INVALIDADA) … |
| `src/services/__tests__/afastamentoService.test.ts` | 62 | afastamentoService.listar · returns data and total from supabase · returns empty data when supabase returns null · filters by empresa_id from options.empresaId … |
| `src/components/__tests__/trilhaDerivacoes.test.ts` | 61 | normalizarEvento · lê a linha crua do audit_log (payload achatado) · lê o registro do RPC com o payload aninhado · não quebra com linha vazia e recusa payload que não é objeto … |
| `src/calculators/__tests__/beneficios.test.ts` | 57 | calcularDecimo13 · parcela 1 returns half the proportional value with no deductions · parcela 2 deducts INSS and IRRF · proportional: 6 months = 50% of salary … |
| `src/services/__tests__/avaliacaoService.test.ts` | 57 | avaliacaoService.listarCiclos · returns ciclos without empresa filter · filters by empresa_id when provided · returns empty array when data is null … |
| `src/services/__tests__/cnabService.test.ts` | 57 | cnabService.getConfig · returns config when found · returns null when config not found · throws on DB error … |
| `src/calculators/__tests__/scenarios.test.ts` | 55 | Simulação — INSS (progressivo 2026, teto R$ 8.475,55) · zero e negativos retornam 0 · NaN não propaga (robustez) · piso (salário mínimo 1518) => 113,85 … |
| `src/services/__tests__/premiacoesService.test.ts` | 55 | premiacoesService.listarCampanhas · returns campanhas without empresa filter · returns empty array when data is null · filters by empresa_id when provided … |
| `src/hooks/__tests__/useTabelasReferencia.test.ts` | 54 | useNacionalidades · calls listarNacionalidades · useTiposDesligamento · calls listarTiposDesligamento and returns data … |
| `src/services/__tests__/feriasService.test.ts` | 54 | feriasService.listSolicitacoes · returns data and count from supabase · returns empty data when supabase returns null · filters by empresa_id when provided … |
| `src/components/__tests__/InlineTabs.test.tsx` | 49 | PreferenciasTab · renders Preferências de Interface title · renders Modo Escuro switch label · renders Salvar Alterações button … |
| `src/components/__tests__/NineBoxConsolidacao.test.tsx` | 48 | consolidação — escala e validação das notas · aceita apenas notas dentro da escala 1–5 e isola o resto · nota fora da escala não classifica e é contada como problema de dado · consolidação — cenários de avaliação por colaborador … |
| `src/components/__tests__/OrganogramaNode.test.tsx` | 48 | OrganogramaNode · renders department name · shows colaborador count · pluralizes colaborador count correctly … |
| `src/components/horas-extras/__tests__/horasExtrasComum.test.ts` | 45 | horasExtrasComum — horas · formata horas decimais como h/min (2.5 → 2h30) · aceita string com vírgula (o formulário digita 3,5) · devolve travessão para valor ausente ou inválido … |
| `src/services/__tests__/colaboradorService.test.ts` | 45 | colaboradorService.listar · returns data and total from supabase · returns empty data with total 0 when supabase returns null · adds or() filter when search is provided … |
| `src/calculators/__tests__/tabelas.test.ts` | 44 | tabelas 2026 — integridade dos dados · salário mínimo · SALARIO_MINIMO_2026 é positivo · SALARIO_MINIMO_2026 vale R$ 1.621,00 … |
| `src/services/__tests__/catalogoCursoService.test.ts` | 44 | catalogoCursoService.listarCursos · returns cursos without empresa filter · returns empty array when data is null · filters by empresa_id when provided … |
| `src/services/__tests__/medidasDisciplinaresService.test.ts` | 42 | medidasDisciplinaresService.listar · returns all medidas without empresa filter · returns empty array when data is null · filters by empresa_id when provided … |
| `src/services/__tests__/turnoService.test.ts` | 42 | turnoService.listarTurnos · returns all turnos without empresa filter · returns empty array when data is null · filters by empresa_id when provided … |
| `src/services/__tests__/recrutamentoService.test.ts` | 41 | recrutamentoService.listarVagas · returns vagas without empresa filter · returns empty array when data is null · filters by empresa_id when provided … |
| `src/services/__tests__/contratoTemplateService.test.ts` | 40 | contratoTemplateService.listar · returns templates list · returns empty array when data is null · throws on DB error … |
| `src/components/__tests__/BancoHorasComum.test.ts` | 39 | leitura de um lançamento · trata  · converte o interval textual e aplica o sinal do tipo · distingue valor AUSENTE de valor ZERO … |
| `src/components/__tests__/DashboardEntrada.test.ts` | 39 | entrada dos cards dos dashboards · começa 14px abaixo e transparente, termina exatamente na posição original · 520ms por card, 120ms entre cards e ease-out (cubic-bezier(0,0,.58,1)) · o card seguinte parte com o anterior a ~23% do percurso — cascata sobreposta, não exagerada … |
| `src/components/__tests__/PdiDerivacoes.test.tsx` | 39 | pdiComum — categoria de status · mapeia os status reais do banco · trata o status como texto livre (caixa/espaços/acento) · status vazio conta como pendente e desconhecido cai em andamento … |
| `src/schemas/esocial/__tests__/helpers.test.ts` | 39 | required · adds no error for a non-empty string · adds error for empty string · adds error for null … |
| `src/schemas/esocial/__tests__/naoPeriodicosValidators.test.ts` | 39 | validarS2190 · returns valid for complete data · errors when cpfTrab is missing · errors when dtAdm is missing … |
| `src/services/trainingImages/__tests__/trainingImages.test.ts` | 39 | caminhos do bucket training-images · monta o caminho canônico por tipos de conteúdo · recusa identificadores que quebrariam o escopo do tenant · valida o caminho contra a empresa (isolamento multiempresa) … |
| `src/hooks/__tests__/useMedidaIntegracoes.test.ts` | 38 | teto do Art. 474 da CLT · recusa suspensão acima de 30 dias citando o artigo · aceita exatamente o teto e recusa dias ausentes ou não inteiros · não interfere em tipo que não é suspensão … |
| `src/lib/__tests__/organogramaTree.test.ts` | 37 | normalizeText · lowercases and strips accents · countTree · counts departamentos and colaboradores recursively … |
| `src/services/__tests__/bancoHorasService.test.ts` | 37 | bancoHorasService · listarPorColaborador · queries banco_horas for the given colaboradorId · returns data from supabase … |
| `src/services/__tests__/lgpdService.test.ts` | 37 | lgpdService.listarConsentimentos · returns consentimentos without empresa filter · returns empty array when data is null · filters by empresa_id when provided … |
| `src/services/__tests__/despesaService.test.ts` | 36 | despesaService — escritas e storage · cancelarPropria chama a função do banco e repassa o motivo da recusa · criar: aplica defaults de status/tipo e retorna o registro · criar: lança quando insert não retorna registro … |
| `src/components/__tests__/AprovacaoLocal.test.ts` | 35 | chaveLocal / estado vazio · normaliza ids nulos e monta a chave colaborador x ciclo · estadoLocalVazio nao traz decisao nem historico · ler/gravar/limpar … |
| `src/components/__tests__/Motor360.test.tsx` | 35 | 360 · pesos aprovados · são exatamente Gestor 60 · Pares 25 · Auto 10 · Subordinados 5 · somam 100% e estão centralizados (nenhum número solto no motor) · 360 · cálculo ponderado … |
| `src/components/turnos/__tests__/turnosMetricas.test.ts` | 35 | turnosMetricas · horários · converte HH:MM em minutos e rejeita valor inválido · faz o turno virar o dia quando a saída é menor que a entrada · desconta o intervalo da duração líquida … |
| `src/services/__tests__/beneficioService.test.ts` | 35 | beneficioService.listar · returns data and total without filters · returns empty data when null · applies empresa_id filter when provided in filters … |
| `src/services/__tests__/canalContabilidadeService.test.ts` | 35 | canalContabilidadeService.listContatos · returns contacts ordered by nome · returns empty array when data is null · throws on DB error … |
| `src/components/__tests__/PremiacoesComum.test.ts` | 33 | métricas por campanha · soma orçamento comprometido pelo aprovado e cai no calculado quando falta · conta participantes distintos e ignora repetição do mesmo colaborador · devolve percentuais nulos (sem divisão inválida) quando não há orçamento nem cálculo … |
| `src/components/__tests__/StatusFeedback.test.tsx` | 33 | status — estados e leitura · reconhece os três estados e isola qualquer outro valor · a coluna é texto livre: o código não assume o valor do banco · status — transições permitidas e proibidas … |
| `src/services/__tests__/integracaoService.test.ts` | 33 | cnabService.getConfig · returns config when found · returns null when no config exists · queries cnab_configuracoes with limit 1 … |
| `src/services/trainingImages/__tests__/migration.test.ts` | 33 | migration — bucket e Storage · cria o bucket privado com limite e MIME allowlist · leitura de objeto exige vínculo com a empresa do caminho · escrita de objeto exige admin E vínculo com a empresa … |
| `src/utils/importacao/__tests__/validators.test.ts` | 33 | validarCPF · returns true for valid CPF · returns false for CPFs with all same digits · returns false for CPF with wrong check digits … |
| `src/components/__tests__/AcoesFeedback.test.ts` | 32 | perfilOperador (app_role real: admin\|gestor\|rh\|user) · mapeia os papéis administrativos e operacionais · papel ausente/desconhecido não vira permissão · podeValidarPotencial — exclusivo do RH … |
| `src/components/__tests__/PagamentosComum.test.ts` | 32 | mapa status → etapa do fluxo · coloca cada status real em NO MÁXIMO uma das cinco etapas · mapeia a cadeia de aprovação como o quadro antigo (e deixa auditoria fora) · conta as etapas e fecha o total com o que está fora do fluxo … |
| `src/components/__tests__/centralAuditoria.test.ts` | 32 | normalização · lê a linha legada (colunas no topo) · lê a linha nova (payload aninhado) · descarta linha sem id ou sem data … |
| `src/components/recrutamento/__tests__/novaVagaRascunho.test.ts` | 32 | validarEtapa · aceita um rascunho completo na etapa 1 · exige título, departamento, contratação, senioridade e modalidade · cobra o mínimo de 3 caracteres no título … |
| `src/pages/__tests__/OnboardingParidade.test.tsx` | 32 | PARIDADE — progresso, conclusão e contadores (mesma fixture) · percentual: a regra nova é idêntica à antiga em TODOS os registros · contadores do topo batem com o cálculo antigo da aba de Admissões · a divisão das abas (em andamento) bate com a régua antiga da Jornada … |
| `src/services/__tests__/whatsappService.test.ts` | 32 | whatsappService · getConfig · returns config data when found, sem a api_key · chave_configurada e false quando a empresa ainda nao tem chave … |
| `supabase/functions/external-db-bridge/validation.test.ts` | 32 | tabela: injeção rejeitada · tabela: nomes legítimos aceitos · denylist: tabelas sensíveis presentes · colunas: injeção/subquery rejeitada … |
| `src/components/__tests__/AuditoriaAdmissoesContent.test.tsx` | 31 | AuditoriaAdmissoesContent · renderiza os 4 KPI Cards no MESMO padrão do Dashboard de Admissões · coloca o tom semântico no ÍCONE e mantém o valor principal neutro · renderiza os 8 chips rápidos com a contagem real … |
| `src/components/__tests__/FeedbacksDerivacoes.test.tsx` | 31 | feedbacksComum — tipo do feedback (texto livre) · normaliza os quatro tipos reais, aceitando caixa e rótulo por extenso · cai em gestor sem valor utilizável (nunca inventa categoria) · agrupa subordinado no chip de Gestor … |
| `src/components/__tests__/centralAjustes.test.ts` | 31 | statusAjuste · traduz os nomes gravados no banco para os três estados da tela · trata valores sem decisão como pendente · riscoDoAjuste … |
| `src/lib/cursor.test.ts` | 31 | encodeCursor · encode/decodes string values correctly · encode/decodes numeric values correctly · encode/decodes null values correctly … |
| `src/lib/sentryPrivacidade.test.ts` | 31 | mascararTexto · troca e-mail, CPF, telefone e token por marcadores · esconde o valor da chave em erro do Postgres, qualquer que seja a coluna · bateria de cenários: dado de pessoa nunca passa … |
| `src/services/__tests__/auditoriaService.test.ts` | 31 | auditoriaService.listarTrilha · usa a RPC unificada com tenant e filtros explícitos · aceita escopo global apenas como pedido explícito para a RPC autoritativa · rejeita limites fora do contrato antes de consultar o banco … |
| `src/services/__tests__/edgeFunctionsService.test.ts` | 31 | edgeFunctionsService.dispararAlertasDP · calls invoke with  · uses genericBreaker · edgeFunctionsService.enviarRelatorioEmail … |
| `src/components/__tests__/forms.test.tsx` | 30 | FormField · renders label when provided · renders input · renders error message … |
| `src/components/treinamentos/__tests__/treinamentosDerivacoes.test.ts` | 30 | texto, datas e horas · normaliza acentos e caixa · formata YYYY-MM-DD sem recuo de fuso · devolve — para data ausente ou inválida … |
| `src/schemas/__tests__/manutencaoObservabilidade.test.ts` | 30 | catálogo de rotinas de manutenção · não oferece rotina que apaga histórico · toda rotina traz o texto de confirmação dizendo o que vai acontecer · não reconhece rotina fora do catálogo … |
| `src/services/__tests__/comunicacaoService.test.ts` | 30 | comunicacaoService.listarComunicados · returns all comunicados without empresa filter · returns empty array when data is null · filters by empresa_id when provided … |
| `src/services/__tests__/rescisaoService.test.ts` | 30 | rescisaoService · validarTransicao · should block jumping more than one stage · bloqueia a homologação quando a etapa anterior não foi concluída … |
| `src/utils/__tests__/folhaCalc.test.ts` | 30 | Motor de Cálculo de Folha (folhaCalc) · deve processar uma folha simples corretamente · deve incluir horas extras e DSR no cálculo · deve calcular 13º salário quando solicitado … |
| `supabase/functions/_shared/promo-tarefas/horasUteis.test.ts` | 30 | somarDiasUteis / subtrairDiasUteis: fim de semana não conta: sexta + 1 = segunda; sábado + 1 = segunda · somarDiasUteis / subtrairDiasUteis: feriado no meio da semana é pulado · somarDiasUteis / subtrairDiasUteis: feriado na sexta + na segunda: quinta + 1 = terça · somarDiasUteis / subtrairDiasUteis: virada de ano: 31/12 + 1 = 02/01 com 01/01 feriado … |
| `src/components/__tests__/GestaoCandidatos.test.tsx` | 29 | GestaoCandidatos · renderiza os quatro KPIs sem mini gráfico lateral · abre na visão de TABELA (padrão) com o cabeçalho completo · lista os candidatos com nome, cargo e o selo de etapa … |
| `src/hooks/__tests__/useNovasTabelas.test.ts` | 29 | useFaltasColaborador · calls faltasService.buscarPorColaborador with colaboradorId · is disabled when no colaboradorId · useMedidasDisciplinaresColaborador … |
| `src/services/__tests__/pesquisaService.test.ts` | 29 | pesquisaService.listar · returns pesquisas without empresa filter · returns empty array when data is null · filters by empresa_id when provided … |
| `src/services/__tests__/pushNotificationService.test.ts` | 29 | pushNotificationService.isSupported · returns false when serviceWorker is absent · returns false when PushManager is absent · pushNotificationService.getSubscription … |
| `src/components/__tests__/PontoGeoEstrutura.test.ts` | 27 | Geofencing · mapa · desenha o perímetro com o raio REAL da unidade e borda tracejada · mantém as três visualizações reais (mapa, satélite e calor) · não usa o renderer de canvas do Leaflet (intercepta o ponteiro) … |
| `src/hooks/__tests__/useBackupRunbook.test.tsx` | 27 | fases do runbook · a dezena do step_number define a fase · passo em faixa desconhecida cai na fase de captura, sem desaparecer da tela · agrupa em ordem de execução e esconde fase vazia … |
| `src/pages/__tests__/OnboardingJornada.test.tsx` | 27 | Jornada de Onboarding — card e estado (cobertura herdada) · shows loading spinner while fetching · shows empty state when no onboarding data · renders the collaborator header (name + cargo • departamento + % progress) … |
| `src/schemas/esocial/__tests__/sstValidators.test.ts` | 27 | validarS2210 · returns valid for complete data · errors when cpfTrab is missing · errors for invalid CPF … |
| `src/services/__tests__/admissaoService.test.ts` | 27 | admissaoService.listarAdmissoes · always scopes query by empresa_id (multi-tenant) · returns empty array when supabase returns null · filters by empresa_id when provided … |
| `src/services/__tests__/episService.test.ts` | 27 | episService.listar · returns EPIs without empresa filter · returns empty array when data is null · filters by empresa_id when provided … |
| `src/services/__tests__/pontoOfflineService.test.ts` | 27 | pontoOfflineService.generateIntegrityHash · returns a non-empty string · is deterministic for the same input · differs for different inputs … |
| `src/services/__tests__/securityService.test.ts` | 27 | securityService.getBlockedIps · returns blocked IPs ordered by created_at desc · returns empty array when data is null · throws and logs error on DB failure … |
| `src/utils/__tests__/format.test.ts` | 27 | format — resiliência a entradas inválidas · formatDate(%p) → fallback · formatCurrency(%p) → fallback · respeita fallback customizado … |
| `supabase/functions/calcular-rescisao/motor.test.ts` | 27 | sem justa causa: multa FGTS fora do líquido (GRRF) · aviso proporcional Lei 12.506: 6 anos → 48 dias · termino_contrato empregador → indenização art. 479 (50% dos dias restantes) · termino_contrato empregado → indenização art. 480 nos descontos, sem multa … |
| `src/components/__tests__/FeedbackCanonico.test.ts` | 26 | campo — ausente ≠ não aplicável ≠ preenchido · distingue os três estados · texto de exibição usa o rótulo padronizado, sem inventar conteúdo · statusCanonico — nomenclaturas históricas … |
| `src/components/__tests__/MetasOKRsDerivacoes.test.tsx` | 26 | metasComum — situação derivada (nunca uma coluna do banco) · status encerrado → concluída · prazo vencido e não concluída → atrasada (mesma regra do módulo) · progresso abaixo do ritmo decorrido → em risco … |
| `src/components/__tests__/NineBox360.test.tsx` | 26 | fase E · consolidação 360 dos feedbacks persistidos · agrupa por categoria e aplica os pesos aprovados (4,26) · mapeia os tipos para as quatro categorias (inclui variações) · sem gestor não classifica, mesmo com as demais categorias presentes … |
| `src/components/__tests__/NineBoxDerivacoes.test.tsx` | 26 | nineBoxComum — classificação (regra original preservada) · mantém os limiares do componente anterior · a tolerância a valor vazio saiu daqui: quem valida é  · nomeia os nove quadrantes com a leitura de posição … |
| `src/services/__tests__/horaExtraService.test.ts` | 26 | horaExtraService.listar · returns records without empresa filter · returns empty array when data is null · applies empresa_id filter when provided … |
| `src/services/__tests__/pontoService.test.ts` | 26 | pontoService.getSettings · returns settings for empresa · returns null when no settings found · throws on DB error … |
| `src/utils/__tests__/safeError.test.ts` | 26 | safeErrorMessage · returns fallback for null/undefined error · returns custom fallback when specified · returns user-friendly message for duplicate key error … |
| `src/calculators/__tests__/verbas-oficiais.test.ts` | 25 | INSS 2026 — Portaria MPS/MF 13/2026, cortando os centavos em cada faixa (MOS eSocial S-1.3, 2.13) · R$ %f → R$ %f · teto de 2025 é R$ 951,62 (Portaria MPS/MF 6/2025) · IRRF 2026 — tabela da Receita com a parcela a deduzir publicada … |
| `src/components/__tests__/CNABDialog.test.tsx` | 25 | CNABDialog · renders Exportar Bancário trigger button · renders Pagamento de Salários dialog title · renders Código do Banco label … |
| `src/components/__tests__/CriacaoFeedbackIntegracao.test.ts` | 25 | textoOuNulo · apara e converte vazio em nulo · assinaturaFeedback (identifica a TENTATIVA) · é estável e ignora a ordem das chaves … |
| `src/components/__tests__/PontoDashboardCards.test.tsx` | 25 | PontoEquipeStatusCard · conta jornada pela última batida do colaborador · avisa quando não há colaborador ativo vinculado · PontoBancoHorasCard … |
| `src/components/pesquisas/__tests__/CardPesquisa.test.tsx` | 25 | CardPesquisa — barra de adesão em degradê lime → verde · pinta o preenchimento com  · não voltou ao degradê chapado lime → lime ( · fecha o degradê no próprio raio da pílula ( … |
| `src/services/__tests__/batidasPontoService.test.ts` | 25 | batidasPontoService.listar · returns batidas for colaborador · returns empty array when data is null · filters by colaborador_id … |
| `src/services/__tests__/contratoService.test.ts` | 25 | contratoService.listar · returns all contratos without empresa filter · returns empty array when data is null · filters by empresa_id when provided … |
| `src/services/folha/__tests__/calculoLoteService.test.ts` | 25 | calculoLoteService.processarLote · solicitacao de hora extra aprovada entra na base da folha (ponto-jorn-0021) · usa somente relações existentes e lê jornada do colaborador canônico · aplica eventos variáveis da competência via rubrica e dependentes de IRRF … |
| `supabase/functions/_shared/promo-tarefas/envelope.test.ts` | 25 | lerChaves: vazio nao devolve chave nenhuma (fail-closed) · lerChaves: formato v1 (texto e virgula) continua valendo · lerChaves: JSON com nomes · lerChaves: JSON por sistema vira sistema.nome … |
| `src/calculators/__tests__/calculatorExtra.test.ts` | 24 | calcularProRata · full month (30 days) equals salarioBase · half month (15 days) = salarioBase / 2 · single day = salarioBase / 30 … |
| `src/components/__tests__/PortalDocumentosTab.test.tsx` | 24 | PortalDocumentosTab · renders Gestão de Documentos title · renders Enviar Novo button · shows loading spinner when loading … |
| `src/components/treinamentos/__tests__/trilhasDerivacoes.test.ts` | 24 | título, nível e status · lê titulo ou nome (as duas colunas existentes) · traduz os três níveis reais e nunca inventa · distingue ativo=false de ativo ausente … |
| `src/hooks/__tests__/validators.test.ts` | 24 | required · rejeita null, undefined e string vazia · aceita valores presentes, incluindo 0 e false · isValidEmail … |
| `src/services/__tests__/avaliacaoCriacaoSegura.test.ts` | 24 | flag do Nine-Box desligada NÃO bloqueia a escrita de UUID real · criarFeedbackSeguro chama a RPC com IDs reais · finalizarFeedback chama a RPC com feedback real · finalizarFeedback sem auditoria NÃO é aceito como persistência confirmada … |
| `src/services/__tests__/vinculoService.test.ts` | 24 | vinculoService.contarPassagensPorColaboradores · retorna objeto vazio sem chamar o supabase quando não há ids · faz UMA única query .in() para N colaboradores (sem N+1) · 1 vínculo => quantidadePassagens 1, quantidadeRecontratacoes 0 … |
| `src/utils/__tests__/esocialXmlGenerator.test.ts` | 24 | gerarXmlESocial · returns valid XML declaration · wraps output in eSocial root element · uses testing environment by default (tpAmb=2) … |
| `src/components/__tests__/AdmissoesDashboard.test.tsx` | 23 | AdmissoesDashboard · renders Total Iniciadas KPI · renders Em Andamento KPI · renders Finalizadas KPI … |
| `src/components/__tests__/AuditoriaDerivacoes.test.tsx` | 23 | auditoria · normalização tolerante · aceita registro sem os campos opcionais · ignora data inválida sem quebrar · auditoria · títulos legíveis por módulo e ação … |
| `src/components/__tests__/CalculoFolhaWizard.test.tsx` | 23 | CalculoFolhaWizard · renders Assistente de Cálculo trigger button · renders Assistente de Folha dialog title · renders competencia in dialog header … |
| `src/components/__tests__/CardProgramacao.test.tsx` | 23 | CardProgramacao · renders colaborador name · renders dias previstos · renders status badge for rascunho … |
| `src/components/__tests__/NineBoxElegibilidade.test.tsx` | 23 | etapa 1 · identificação de suspeita (isolada) · a PRIMEIRA ocorrência nunca é sinalizada; as repetições são · não muta a lista recebida (função pura) · avaliadores diferentes com as MESMAS notas não se sinalizam … |
| `src/components/banco-horas/__tests__/bancoHoras.regra.test.ts` | 23 | somarMeses · soma meses simples · vira o ano · usa o último dia do mês quando o dia não existe (31/01 + 1 mês = 28/02) … |
| `src/hooks/__tests__/useEmpresas.test.ts` | 23 | useEmpresas · returns expected shape · returns loadingEmpresas=true initially · loads todasEmpresas when isAdmin=true … |
| `src/utils/importacao/__tests__/columnMap.test.ts` | 23 | normalizeHeader · lowercases the header · trims surrounding whitespace · strips diacritics … |
| `src/calculators/__tests__/faixasDoBanco.test.ts` | 22 | vigências · %s: sem buraco nem sobreposição, com norma e link em cada valor · usa a tabela da competência, não a de hoje · IRRF de 2025 troca em maio (Lei 15.191/2025) e a redução só começa em 2026 … |
| `src/components/__tests__/AuditoriaPonto.test.tsx` | 22 | AuditoriaPonto — cabeçalho e KPIs · mostra o título, o subtítulo e as duas ações do cabeçalho · deriva os quatro KPIs das linhas do período · AuditoriaPonto — timeline e painel … |
| `src/components/__tests__/PontoClockRegister.test.tsx` | 22 | PontoClockRegister · renders Registrar Ponto title · renders Entrada button · renders Saída Almoço button … |
| `src/hooks/__tests__/useBruteForceProtection.test.ts` | 22 | useBruteForceProtection · estado inicial · começa destravado e sem tentativas · superfície de rede … |
| `src/hooks/__tests__/useExecutiveDashboard.test.ts` | 22 | useExecutiveKPIs · is disabled when no empresaId · returns data when empresaId provided · returns totalAtivos=0 when no employees … |
| `src/hooks/ferias/__tests__/useProgramacaoFerias.test.ts` | 22 | useProgramacaoFerias · uses ferias-programacao queryKey with ano and filters · is enabled when empresaId is present · returns data from query … |
| `src/schemas/__tests__/validate.test.ts` | 22 | validateInput · rejeita payload vazio · aceita payload parcial válido (update) · rejeita valor fora de domínio mesmo em payload parcial … |
| `src/services/__tests__/auditoriaAdmissoesService.test.ts` | 22 | statusDoEvento · eSocial recusado é falha, porque exige ação · admissão cancelada é falha · etapa concluída é sucesso … |
| `src/services/__tests__/faltasService.test.ts` | 22 | faltasService.listar · returns all faltas without empresa filter · returns empty array when data is null · filters by empresa_id when provided … |
| `src/services/trainingImages/__tests__/pipeline.test.ts` | 22 | fluxo completo (provedor simulado) · gera, valida, sobe e marca succeeded · envia ao provedor o briefing reconstruído no servidor e os identificadores · concorrência e idempotência … |
| `src/utils/__tests__/safeUrl.test.ts` | 22 | isAllowedUrl · allows known supabase host · blocks non-canonical Supabase hosts · allows lovable.app subdomain … |
| `src/utils/__tests__/uploadValidation.test.ts` | 22 | validateUploadFile · accepts a valid PDF file · accepts a valid JPEG image · throws when file exceeds size limit … |
| `scripts/autofix/regras/dados.test.mjs` | 21 | tokenizador: comentário de bloco aninhado e dollar-quote aninhado · tokenizador: em E · CREATE POLICY  · DO que só VERIFICA (cita pg_class e  … |
| `src/components/__tests__/DesligamentoDetailSheetCalculo.test.tsx` | 21 | DesligamentoDetailSheet — parâmetros do cálculo da rescisão · a tela oferece os parâmetros que o motor aceita · manda ao motor os parâmetros escolhidos na tela, não defaults fixos · não calcula quando %s sobre o 13º já pago … |
| `src/components/__tests__/FeriasForm.test.tsx` | 21 | FeriasForm · mostra a estimativa do c\u00e1lculo em tempo real com o mesmo motor do envio · sem sal\u00e1rio base cadastrado n\u00e3o exibe estimativa · não renderiza quando fechado … |
| `src/components/integracoes/__tests__/ConfigPanels.test.tsx` | 21 | CnabConfigPanel · Salvar Configurações grava os dados editados e invalida a configuração · não salva sem os campos obrigatórios · Salvar Configurações fica desabilitado enquanto a config carrega … |
| `src/components/recrutamento/__tests__/desempenhoVagasModal.test.tsx` | 21 | filtros da tabela de desempenho · busca por vaga, departamento e situação, sem acento e sem caixa · recorta por situação e ordena pelas quatro opções · só considera filtro ativo o que sai do padrão … |
| `src/components/treinamentos/__tests__/turmasDerivacoes.test.ts` | 21 | turmasDerivacoes — datas · lê YYYY-MM-DD no fuso local sem recuar um dia · expõe horário apenas quando o timestamp tem hora · inicia a semana na segunda-feira e formata o intervalo … |
| `src/contexts/__tests__/AuthContext.test.tsx` | 21 | useAuth · throws when used outside AuthProvider · provides initial user=null · loading is false after initialization completes … |
| `src/pages/__tests__/OrganogramaPage.test.tsx` | 21 | OrganogramaPage · shows a loading spinner while data is loading · shows the sync error state and allows retry · shows the empty state when there is no structure … |
| `src/schemas/esocial/__tests__/crossFieldValidators.test.ts` | 21 | cronologia de datas · S-2200 rejeita admissão anterior ao nascimento · S-2230 rejeita término de afastamento anterior ao início · S-2299 rejeita desligamento anterior à admissão … |
| `src/services/__tests__/contratacaoService.test.ts` | 21 | contratacaoService.validarDocumento · updates admissao document status and logs audit · sets document flag false when status is rejeitado · preserva as chaves existentes do metadata ao gravar observacao … |
| `src/services/__tests__/desligamentoService.test.ts` | 21 | desligamentoService · listar · should call select with colaborador join · should order and read by page … |
| `src/services/__tests__/notificacoesService.test.ts` | 21 | criarNotificacao · calls supabase.auth.getUser to get current user · inserts notification with provided fields · uses current user id when payload.user_id is not provided … |
| `src/services/__tests__/onboardingJornadaService.test.ts` | 21 | listarKits · filtra por empresa_id e por ativo quando não inclui inativos · mantém o recorte de empresa e dispensa o filtro de ativo no modo gerenciador · normaliza  … |
| `scripts/tests/inventario-banco.test.mjs` | 20 | banco.sql tem as secoes esperadas e cada uma devolve a coluna j · banco.sql so le: nenhum comando de escrita e nada do command do cron · banco.sql: nome de tabela entra escapado na regex de citada_no_banco · banco.sql: count(*) exato so sem RLS no caminho (tabela sem RLS ou papel que ignora RLS) … |
| `src/calculators/__tests__/impostos.test.ts` | 20 | calcularINSS · returns 0 for salary of 0 · returns 0 for negative salary · returns 0 for NaN … |
| `src/components/__tests__/GestaoRegistrosPonto.test.tsx` | 20 | GestaoRegistrosPonto · renders Controle de Ponto title · renders Filtros Avançados button · renders search input … |
| `src/components/__tests__/MFASetup.test.tsx` | 20 | MFASetup · shows loading spinner when loading · renders 2FA title · shows Desativado badge when no factors … |
| `src/components/__tests__/MetricCard.test.tsx` | 20 | MetricCard · renders title · renders string value directly · renders AnimatedNumber when rawValue is provided … |
| `src/components/__tests__/PdiCard.test.tsx` | 20 | PdiCard — identificação (região A) · mostra título, colaborador, cargo · departamento e competência · usa a FOTO real do colaborador quando existe · sem foto, cai nas iniciais (nada de imagem quebrada) … |
| `src/components/horas-extras/__tests__/AprovacoesPendentes.test.tsx` | 20 | AprovacoesPendentes — selo  · pinta TODOS os selos com o âmbar de atenção do sistema · mantém a geometria do selo: 21 px de altura, mesmo respiro e fonte · os cards revelados pelo  … |
| `src/components/pesquisas/__tests__/pesquisasComum.test.ts` | 20 | pesquisasComum · período e atualização em pt-BR · formata o período no padrão da referência · usa  · formata updated_at (timestamptz) sem recuar um dia … |
| `src/components/recrutamento/__tests__/analyticsFunilAnimacao.test.ts` | 20 | analyticsFunilAnimacao — Triagem (expansão do centro) · começa em 65% com opacidade 0 e chega ao tamanho real com opacidade 1 · leva 450 ms e começa no primeiro frame da sequência · analyticsFunilAnimacao — etapas 2 a 5 (deslize da esquerda) … |
| `src/components/recrutamento/__tests__/candidatosComum.test.ts` | 20 | candidatosComum — situações e contagens · classifica status finais e em processo sem confundir etapa com situação · conta todas as situações sobre o escopo recebido (não só a página) · badge de etapa usa o status final quando existir e a etapa real nos demais … |
| `src/hooks/__tests__/useGenericCrud.test.tsx` | 20 | useGenericCrud · initial state has correct defaults · respects custom initialPageSize · loads items from service after query resolves … |
| `src/integrations/supabase/__tests__/clientBridge.test.ts` | 20 | client.ts — callBridge via query builder · select serializa action/table/filters/order/limit no body do bridge · filtro com valor  · filtro  … |
| `src/services/__tests__/jornadaHorariosService.test.ts` | 20 | jornadaHorariosService.listar · returns horarios for jornada · returns empty array when data is null · filters by jornada_id … |
| `src/services/trainingImages/__tests__/guardrails.test.ts` | 20 | nenhuma conexão com a OpenAI nesta fase · não há endpoint, SDK ou chave da OpenAI no código do frontend · não há chamada de rede no módulo de provedor nem no serviço de solicitação · .env.example expõe apenas a flag de LEITURA, nunca uma chave de cliente … |
| `src/services/trainingImages/__tests__/openaiProvider.test.ts` | 20 | configuração e chave · sem chave não se declara configurado e não chama fetch · recusa parâmetros fora do contrato antes de qualquer chamada · requisição e resposta … |
| `src/utils/__tests__/pontoGeofencing.test.ts` | 20 | pontoGeofencing · distância e situação · mede a distância com a mesma fórmula do registro de ponto · descarta registros sem coordenada válida e recalcula a situação pelo raio atual · normaliza hora, iniciais e origem para os rótulos da tela … |
| `supabase/functions/_shared/promo-tarefas/chaveNegocio.test.ts` | 20 | todo formato declarado no registro é legível por este módulo · os 4 formatos do plano estão declarados nos tipos certos · formato mal escrito é recusado, não compilado em silêncio · {ciclo} e {k} só aceitam número; {id} aceita uuid e código … |
| `supabase/functions/ingest-ponto-rep/logica.test.ts` | 20 | vincula por CPF mesmo com formatação diferente · CPF sem zero à esquerda casa com CPF completo · sem CPF cai para PIS e depois matrícula · mesma matrícula com CPF ou PIS diferente é outra pessoa … |
| `src/components/__tests__/PendenciasAprovacao.test.tsx` | 19 | fila de aprovação — controles padronizados por vínculo · registro REAL com vínculo provado: Ver, Devolver e Aprovar habilitados (nesta ordem) · registro REAL SEM o vínculo: os controles continuam VISÍVEIS, porém desabilitados · registro REAL com vínculo não avaliável ( … |
| `src/components/horas-extras/__tests__/HistoricoSolicitacoes.test.tsx` | 19 | AprovacoesPendentes · mostra quem pediu, o que pediu e o selo de status · conta as solicitações no cabeçalho da fila · mostra o PERÍODO no cabeçalho da seção e devolve a escolha à página … |
| `src/components/recrutamento/__tests__/analyticsComum.test.ts` | 19 | analyticsComum · usa a movimentação mais recente da base como referência · monta o funil com volume e retenção sobre a entrada · calcula a conversão entre etapas consecutivas … |
| `src/components/treinamentos/__tests__/TrainingCover.test.tsx` | 19 | TrainingCover — imagem real · exibe a URL válida com enquadramento cover e overlays de CSS · URL indisponível cai no fallback e não deixa a capa vazia · não usa URL externa quando não recebe imagem … |
| `src/hooks/__tests__/useServerValidation.test.ts` | 19 | useServerValidation · returns handleServerError function · shows generic toast for unknown error · handles VALIDATION_ERROR with field errors … |
| `src/pages/__tests__/AdminManutencaoObservabilidadePage.test.tsx` | 19 | AdminManutencaoObservabilidadePage — observabilidade · mostra advisor com severidade e o que fazer · o gatilho rls_auto_enable é apresentado pelo efeito, não como botão · mostra as consultas lentas com média e cache … |
| `src/services/__tests__/contabilidadeService.test.ts` | 19 | contabilidadeService.listLancamentos · returns lancamentos ordered by data_lancamento desc · returns empty array when data is null · throws on DB error … |
| `src/services/__tests__/exportService.test.ts` | 19 | validateExportData · returns true for valid data with required fields · throws when data is empty array · throws when data is null/undefined … |
| `src/services/tabelas/__tests__/rhService.test.ts` | 19 | onboardingService · listarTemplates queries onboarding_templates · listarTarefas queries onboarding_tarefas by onboardingId · onboardingService — writes e listagens restantes … |
| `src/utils/__tests__/piiMask.test.ts` | 19 | maskCpfDisplay · returns empty string for null · returns empty string for undefined · masks 11-digit CPF showing only last 2 digits … |
| `src/utils/folha/__tests__/validadorFolha.test.ts` | 19 | validadorFolha.validarFolha · returns empty array when supabase returns null itens · returns empty array on DB error · returns no alerts for a healthy payroll item … |
| `scripts/tests/contexto-indice.test.mjs` | 18 | fonte recente sem erro continua disponível como ok · fonte recente com ${key} fica parcial · erros do snapshot são lidos mesmo sem manifest de saúde · relatório do snapshot sem erros não torna a fonte parcial … |
| `src/calculators/__tests__/auditHelper.test.ts` | 18 | signCalculation · returns a hex string · returns the same hash for identical data · returns different hashes for different data … |
| `src/components/__tests__/ESocialNaoPeriodicos.test.tsx` | 18 | S2200Admissao · renders trabalhador name · renders Identificação do Trabalhador label · renders Dados da Admissão label … |
| `src/components/treinamentos/__tests__/certificadosDerivacoes.test.ts` | 18 | classificação de validade · preserva a regra atual: data nula = vitalício · não presume vitalício para data inválida · usa a janela de 30 dias já adotada pelo sistema … |
| `src/components/turnos/__tests__/turnosCalendario.test.ts` | 18 | turnosCalendario · período · monta a semana de segunda a domingo a partir de qualquer dia dela · monta o mês inteiro (28 a 31 dias) · desloca a âncora por semana ou por mês … |
| `src/constants/__tests__/regimes.test.ts` | 18 | REGIMES_TRIBUTARIOS · defines all 4 regime types · each regime has required fields · simples_nacional does NOT collect INSS patronal … |
| `src/hooks/__tests__/useNotificacoes.test.ts` | 18 | useNotificacoes · returns empty notificacoes initially · naoLidas count is 0 when all notificacoes are read · naoLidas counts unread notificacoes … |
| `src/services/__tests__/backupService.test.ts` | 18 | exportarBackupCSV · returns blob, fileName and stats when data is present · fileName includes date from formatDateLocalISO · inclui linhas globais (empresa_id nulo) em vez de descarta-las … |
| `src/services/__tests__/baseService.test.ts` | 18 | BaseService.listar · returns data and total from supabase · returns empty data with total 0 when supabase returns null · queries page 2 with correct range offset … |
| `src/services/__tests__/documentUploadService.test.ts` | 18 | documentUploadService · uploadDocumentFile · valida, envia o arquivo pro bucket e devolve o storage_path/meta · o primeiro segmento do path é sempre a empresa … |
| `src/services/tabelas/__tests__/viewsService.test.ts` | 18 | viewsService · alertasRH queries vw_alertas_rh and returns array · alertasRH distinguishes schema failure from an empty result · kpiTurnover queries vw_kpi_turnover … |
| `src/services/trainingImages/__tests__/briefing.test.ts` | 18 | briefing por assunto · panificação → padaria, fermentação e pães · segurança do trabalho → proteção e ambiente sinalizado · programação/tecnologia → software e ambiente técnico … |
| `src/utils/__tests__/pontoDuracao.test.ts` | 18 | pontoDuracao · minutosDeDuracao · converte HH:MM em minutos · ignora os segundos de HH:MM:SS (formato gravado pela edge function) … |
| `src/components/__tests__/ESocialAlteracaoComponents.test.tsx` | 17 | S2205AlteracaoCadastral · renders trabalhador name · renders CPF · renders data de alteração … |
| `src/components/__tests__/RubricasDialog.test.tsx` | 17 | RubricasDialog · renders Rubricas trigger button · renders Gestão de Rubricas dialog title · renders Nova Rubrica button … |
| `src/components/__tests__/desligamentosDerivacoes.test.ts` | 17 | construirSerieMensal — tipos do enum real · cada tipo do enum cai na própria faixa; só falecimento e desconhecido vão para Outros · as chaves inventadas pela branch antiga caem em Outros, não em faixa nomeada · agrupa pela competência da data, inclusive no dia 1º (sem day-shift de UTC) … |
| `src/components/treinamentos/__tests__/catalogoDerivacoes.test.ts` | 17 | modalidade · mapeia valores reais para o rótulo do sistema · não inventa modalidade ausente e preserva texto desconhecido · filtros do catálogo … |
| `src/hooks/__tests__/useDesenvolvimentoColaborador.test.ts` | 17 | useMetasColaborador · calls avaliacaoService.listarMetas with empresaId and colaboradorId · is disabled when no colaboradorId · usePDIsColaborador … |
| `src/hooks/__tests__/useDpUserRoles.test.ts` | 17 | useDpUserRoles · lista usuários com os papéis vigentes e ignora papel vencido ou revogado · avisa quando a tabela de papéis está vazia · seletor de papel do usuário corrente: vigente sim, vencido não … |
| `src/hooks/__tests__/useMedidasAnalytics.test.ts` | 17 | janela e período · a janela padrão são os últimos 12 meses até hoje · recusa período invertido e aceita período de um único dia · enumera os meses do período atravessando a virada de ano … |
| `src/hooks/__tests__/useMoreGenericCrudHooks.test.ts` | 17 | useWebhooksAvancados · exposes webhooks as alias for items · passes webhookService to useGenericCrud with empresa_id filter · useWebhookLogs … |
| `src/hooks/__tests__/usePcs.test.ts` | 17 | usePcsPlanos · lista planos da empresa atual · criar semeia os fatores da metodologia padrão no plano novo · atualizar delega ao service e toasta sucesso … |
| `src/lib/__tests__/money.test.ts` | 17 | money — centavos inteiros · não perde o centavo no binário · tributo trunca e verba de pagamento arredonda · soma em centavos não acumula drift (0,10 + 0,20) … |
| `src/pages/__tests__/adminCatEdicao.test.ts` | 17 | podeEditarCat · permite editar CAT pendente sem protocolo nem envio · bloqueia status %s · bloqueia quando já há protocolo ou data de envio … |
| `src/services/__tests__/automacaoService.test.ts` | 17 | automacaoService.notificarAniversariantes · does nothing when no aniversariantes found · creates notification for each aniversariante · sends WhatsApp message when colaborador has telefone … |
| `src/services/__tests__/avaliacaoAprovacaoService.test.ts` | 17 | avaliação — RPCs reais de aprovação do gestor · enviar: chama  · enviar: recusa identificador fictício ANTES da rede · aprovar: envia decisão + justificativa + idempotência para a RPC … |
| `src/services/__tests__/espelhosAssinadosService.test.ts` | 17 | espelhosAssinadosService · lista os espelhos da empresa, mais recentes primeiro · propaga erro de leitura em vez de devolver lista vazia · busca revogações só dos espelhos informados … |
| `src/services/tabelas/__tests__/adminService.test.ts` | 17 | logEnvioRelatoriosService · listar queries log_envio_relatorios · listar with empresaId filters via relatorios_agendados first · listar with empresaId returns [] when the empresa has no agendamentos … |
| `src/services/tabelas/__tests__/documentosService.test.ts` | 17 | documentoTemplatesService · listar queries documento_templates · listar returns [] when data is null · criar calls insert on documento_templates … |
| `src/utils/__tests__/dateLocal.test.ts` | 17 | dateLocal · formata YYYY-MM-DD com zero-padding no fuso local · não sofre shift de UTC quando a hora local é próxima da meia-noite · retorna string vazia para entrada inválida (contrato defensivo) … |
| `src/utils/__tests__/pontoEquipe.test.ts` | 17 | pontoEquipe · resumirEquipeDoDia · devolve zeros quando não há batidas nem colaboradores · separa quem está em intervalo de almoço (subconjunto de emJornada) … |
| `src/utils/importacao/__tests__/parser.test.ts` | 17 | validators · valida CPFs corretos e rejeita inválidos · normalizarCPF remove máscara e preenche zeros · parseDate lida com dd/mm/yyyy, ISO e serial Excel … |
| `src/calculators/__tests__/trabalhista-base.test.ts` | 16 | calcularHorasExtras (trabalhista-base) · returns 0 for 0 hours · returns 0 for negative hours · 50% adicional: 1 hour = (salary/jornada) * 1.5 … |
| `src/components/__tests__/AfastamentoForm.test.tsx` | 16 | AfastamentoForm · renders Colaborador label · renders Motivo do Afastamento label · renders Data de Início label … |
| `src/components/__tests__/TooltipGraficoRegua.test.tsx` | 16 | tooltip dos gráficos — posição direta, entrada só por opacidade · o componente compartilhado desliga a animação de posição do Recharts · as props do gráfico continuam chegando ao Recharts (nada é engolido) · conteúdo próprio do gráfico continua sendo usado, sem troca silenciosa … |
| `src/components/colaborador-detalhes/__tests__/EditarJornadaDialog.test.tsx` | 16 | EditarJornadaDialog — escala do dia · não renderiza a seção de escala sem colaboradorId · mostra carregando antes da escala do dia chegar · em falha de consulta mostra erro honesto, não  … |
| `src/components/colaboradores/__tests__/RecontratarColaboradorDialog.test.tsx` | 16 | RecontratarColaboradorDialog · mostra skeleton enquanto o resumo de vínculos carrega · não inventa  · mostra estado vazio honesto quando não há vínculo anterior … |
| `src/components/folha/__tests__/descontosDisciplinares.test.tsx` | 16 | pendenciasDaCompetencia · mantém só a fila de folha pendente até a competência escolhida · consolidarPendencias · libera a aplicação quando existe holerite mensal e o papel permite … |
| `src/components/lgpd/__tests__/RetencaoLogsPanel.test.tsx` | 16 | formatarPrazo · traduz o prazo para a unidade que o negócio usa · validarRegraRetencao · recusa prazo zerado ou negativo … |
| `src/components/lgpd/__tests__/TrilhaAcessoPiiTab.test.tsx` | 16 | TrilhaAcessoPiiTab · mostra o evento com operador, ação em PT-BR, tabela e IP · lê a trilha da empresa selecionada dentro de um período · não afirma  … |
| `src/hooks/__tests__/useGenericCrudHooks.test.ts` | 16 | useCargos · passes cargoService to useGenericCrud · exposes cargos as alias for items · criar injects empresa_id from empresaAtual … |
| `src/hooks/__tests__/useToast.test.ts` | 16 | useToast reducer · ADD_TOAST · adds a toast to an empty state · prepends the newest toast (newest first) … |
| `src/lib/detectorReactDuplicado.test.ts` | 16 | nomeDoModuloReact · reconhece os arquivos servidos pelo Vite para React e ReactDOM · funciona sem query string (URL limpa) · ignora URLs que não são módulos do React … |
| `src/pages/__tests__/AmbientesDrPage.test.tsx` | 16 | AmbientesDrPage — ambientes e RPO · lista os ambientes com RTO/RPO e o selo de CI · ambiente com RPO estourado aparece em alerta · erro de leitura mostra estado de erro, não lista vazia … |
| `src/pages/__tests__/VerificarCienciaPage.test.tsx` | 16 | hashCienciaValido · aceita 64 hexadecimais · aceita maiúsculas e espaços nas bordas · recusa comprimento errado … |
| `src/schemas/esocial/__tests__/rubricaValidator.test.ts` | 16 | validarRubricaESocial · returns valid for unknown codigo with correct required fields · errors when codigo is missing · errors when descricao is missing … |
| `src/services/__tests__/empresaService.test.ts` | 16 | empresaService.listar · returns data and total from supabase · returns empty data with total 0 when supabase returns null · adds or() filter when search is provided … |
| `src/services/__tests__/folhaService.test.ts` | 16 | folhaService.list · returns folhas from supabase · returns empty array when data is null · filters by empresa_id when provided … |
| `src/services/__tests__/intervaloService.test.ts` | 16 | intervaloService.listar · returns intervalos without empresa filter · returns empty array when data is null · filters by empresa_id when provided … |
| `src/services/tabelas/__tests__/beneficiosService.test.ts` | 16 | beneficiariosPlanoService · listar queries beneficiarios_plano · listar returns [] when data is null · criar calls insert … |
| `src/services/tabelas/__tests__/folhaService.test.ts` | 16 | esocialLotesService · listar queries esocial_lotes · listar returns [] when data is null · criar calls insert on esocial_lotes … |
| `src/utils/__tests__/passwordPolicy.test.ts` | 16 | validatePassword · returns valid for a strong password · rejects passwords shorter than 8 chars · rejects passwords longer than 128 chars … |
| `scripts/tests/audit-rls-tenant-open.test.mjs` | 15 | claim app_metadata.empresa_id correlaciona com o solicitante · forma literal do template JWT tambem correla · claim user_metadata continua reprovada (editavel pelo usuario) · predicados que nao isolam continuam reprovados … |
| `src/components/__tests__/BancoHorasCards.test.tsx` | 15 | BancoHorasKpis · mostra o protagonista e os quatro secundários com número e leitura auxiliar · diz  · avisa quando não existe base no período anterior … |
| `src/components/__tests__/DetalhesAdmissaoDialog.test.tsx` | 15 | DetalhesAdmissaoDialog · returns null when admissao is null · renders colaborador name in dialog title · renders etapa badge … |
| `src/components/__tests__/ESocialEventComponents.test.tsx` | 15 | S2200Admissao (NaoPeriodicos) · renders trabalhador name · renders CPF · renders admissao date … |
| `src/components/__tests__/EstruturaCards.cicloDeVida.test.tsx` | 15 | MapaEstruturaCard — ciclo de vida (entrada do card → conteúdo) · registra o fim da entrada (onAnimationComplete) e não monta o conteúdo antes · concluída a entrada, monta as 5 estatísticas do zero (montagem = gatilho) · entrada concluída + isLoading: NADA animado (sem animação vazia) … |
| `src/components/__tests__/LoginPageAjustesVisuais.test.ts` | 15 | Login — campos começam vazios e usam placeholder · estado inicial do e-mail e da senha é string vazia · nenhum valor estático é passado para os inputs · o exemplo virou placeholder real nos dois campos … |
| `src/components/__tests__/NewLoanDialog.test.tsx` | 15 | NewLoanDialog · renders Novo Empréstimo trigger button · renders Registrar Empréstimo Consignado title · renders Compliance L10.820 badge … |
| `src/components/__tests__/TrilhaAuditoriaDesligamentos.test.tsx` | 15 | TrilhaAuditoriaDesligamentos — coluna de ações uniforme · renderiza um  · usa um único container horizontal (flex-nowrap, items-center, justify-end) em TODOS os eventos · coloca o selo  … |
| `src/components/recrutamento/__tests__/CandidatosPainel.test.tsx` | 15 | CandidatosPainel — indicadores e tabela · mostra as cinco contagens reais e oito linhas na primeira página · usa os indicadores como filtros e não perde a sincronização · mostra avatar (iniciais), origem, vaga, etapa, experiência, pretensão e avaliação reais … |
| `src/components/treinamentos/__tests__/inscricoesDerivacoes.test.ts` | 15 | montarInscricoes · faz join de colaborador, curso e certificado sem inventar dados · preserva o status original e não exibe underscore no rótulo · usa Não informado quando datas não existem e nunca transforma status em progresso … |
| `src/hooks/__tests__/useGrupo.test.tsx` | 15 | useGrupo · initial state: isLoading=true, empty arrays · returns all empresas after query resolves · empresasAtivas only includes ativa=true entries … |
| `src/lib/__tests__/documentos.test.ts` | 15 | validarCPF (Etapa 139) · aceita CPF com dígitos verificadores corretos, com e sem máscara · rejeita CPF com todos os dígitos iguais · rejeita CPF com dígito verificador errado e com tamanho diferente de 11 … |
| `src/lib/__tests__/queryClient.test.ts` | 15 | queryClient · is a QueryClient instance · has staleTime of 5 minutes · has gcTime of 30 minutes … |
| `src/lib/__tests__/zappWeb.test.ts` | 15 | zappBaseUrl · cai no endereço de produção sem VITE_ZAPP_URL · normalizarTelefoneZapp · celular de 11 dígitos ganha o 55 … |
| `src/pages/__tests__/CalculadoraRescisaoImportar.test.tsx` | 15 | CalculadoraRescisaoPage — importar colaborador · o seletor é um combobox com busca, não uma lista de rolagem · a busca filtra a lista pelo nome digitado · a busca aceita a matrícula e separa homônimos … |
| `src/services/__tests__/consignadoService.test.ts` | 15 | consignadoService · lista os consignados da empresa com o nome do colaborador · colaborador sem nome não esconde o contrato · propaga erro de leitura em vez de devolver lista vazia … |
| `src/services/__tests__/documentosTecnicosService.test.ts` | 15 | documentosTecnicosService · lista OS da empresa, mais recentes primeiro · lista LTCAT da empresa · propaga erro de leitura em vez de devolver lista vazia … |
| `src/utils/__tests__/sanitizeHtml.test.ts` | 15 | sanitizeHtml — baseline hardened profile · strips <script> entirely · preserves safe anchors (http, mailto, tel, hash) · forces rel= … |
| `src/components/__tests__/AlertasPreditivosWidget.test.tsx` | 14 | AlertasPreditivosWidget · nega a análise para quem não é RH nem admin · libera para admin mesmo sem o papel de rh · pede uma empresa específica quando está no modo consolidado … |
| `src/components/__tests__/BancoHorasCabecalho.test.tsx` | 14 | cabeçalho de Banco de Horas — Exportar neutro · não é preenchido: borda, fundo transparente e texto do tema · hover escurece o fundo; pressão reduz 2% e o foco usa o anel do DS · continua chamando a exportação da página … |
| `src/components/__tests__/CampaignWizard.test.tsx` | 14 | CampaignWizard · renders dialog title · renders dialog description · renders Nome da Campanha label on step 1 … |
| `src/components/__tests__/ContasBancariasTab.test.tsx` | 14 | ContasBancariasTab · shows spinner when loading · renders Contas Bancárias title · renders Adicionar button … |
| `src/components/__tests__/DashboardWidgets.test.tsx` | 14 | QuickActionsGrid · renders Ações Rápidas title · renders Novo Colaborador action · renders Calcular Folha action … |
| `src/components/__tests__/ESocialDesligamentoCDP.test.tsx` | 14 | S2299Desligamento · renders CPF do trabalhador · renders data do desligamento · renders motivo do desligamento … |
| `src/components/__tests__/EmprestimosTable.test.tsx` | 14 | EmprestimosTable · shows empty state when no emprestimos · renders Colaborador header · renders Instituição header … |
| `src/components/__tests__/ExecucaoFeedback.test.ts` | 14 | resolverDestinoAcao — escolha POR REGISTRO · UUID real usa o serviço real mesmo com serviço demonstrativo disponível · %s usa o serviço demonstrativo · registro demonstrativo sem serviço local fica indisponível (não cai na RPC) … |
| `src/components/__tests__/FeedbackEdicao.test.tsx` | 14 | filtros normais — somente Editar feedback · o card tem a ação de edição e NENHUM controle de aprovação · cancelado NÃO pode ser editado: ação desabilitada e clique não abre o formulário · cancelado exibe no card o motivo e o responsável vindos do histórico … |
| `src/components/__tests__/MobileBottomNav.test.tsx` | 14 | MobileBottomNav · renders nav with aria-label · renders Home link · renders Equipe link … |
| `src/components/__tests__/MobileQuickActions.test.tsx` | 14 | MobileQuickActions · renders nothing when open=false · renders Ações Rápidas heading when open=true · renders all 10 quick action labels … |
| `src/components/__tests__/NovaAdmissaoDialog.test.tsx` | 14 | NovaAdmissaoDialog · renders Nova Admissão trigger button by default · renders Nova Admissão dialog title · renders Nome completo label … |
| `src/components/__tests__/OrganogramaToolbar.test.tsx` | 14 | OrganogramaToolbar · destaca  · mantém os ícones e os rótulos das duas ações · dispara as ações de expandir e recolher … |
| `src/components/__tests__/PontoCardsMotion.test.tsx` | 14 | crescimento das barras verticais (referência:  · os números são os mesmos do simulador (900 ms / 100 ms / ease-in-out senoidal) · a curva é senoidal, limitada a 0–1 e termina exatamente em 1 · a cascata soma uma barra por intervalo (7 dias = 1,5 s) … |
| `src/components/__tests__/destinosDossie.test.ts` | 14 | destinoPendencia · ajuste de ponto vai para Jornada > Ponto · onboarding atrasado vai para Profissional > Desenvolvimento, não Trabalho · ASO vencido fica no dossiê, em Profissional > ASO … |
| `src/components/__tests__/trilhaReveal.test.ts` | 14 | trilhaReveal — preset do Organograma · reusa curva e deslocamento do Organograma (só o ritmo é local) · usa a calibração local de ritmo (700ms por bloco, 150ms de passo) · o passo é menor que a duração: há SOBREPOSIÇÃO entre os eventos … |
| `src/components/auditoria/__tests__/AtividadeUsuarioPanel.test.tsx` | 14 | atividadeUsuario — regras puras · colapsa o mesmo fato gravado em mais de uma tabela de log · mantém separados fatos com data, registro ou ação diferentes · conta ações e entidades distintas já consolidadas … |
| `src/components/colaborador-detalhes/__tests__/SSTResumoTab.test.tsx` | 14 | SSTResumoTab · mostra skeleton enquanto qualquer consulta carrega, sem estado vazio · sem nenhum registro mostra o vazio honesto, não conformidade · consulta ainda não resolvida (hook desabilitado) não vira  … |
| `src/components/folha/__tests__/alertaCalculoFolha.test.tsx` | 14 | parseAlertaCalculo · lê o jsonb gravado pelo gatilho trigger_alerta_divergencia · aceita números em texto, como o jsonb de numeric costuma chegar · devolve null para ausência de alerta, tipos errados e objeto sem tipo nem mensagem … |
| `src/components/recrutamento/__tests__/CandidatoDetalhesDialog.test.tsx` | 14 | CandidatoDetalhesDialog · mostra identificação, cargo, departamento e etapa atual · destaca SOMENTE a etapa efetiva do candidato no indicador · não inventa contato ausente (nem  … |
| `src/components/recrutamento/__tests__/CandidatoFormDialog.test.tsx` | 14 | validarCandidato · exige nome · recusa e-mail inválido · exige 11 dígitos no CPF … |
| `src/components/recrutamento/__tests__/vagasComum.test.ts` | 14 | vagasComum — contadores, identidade e datas · conta todas/abertas/fechadas pelos status reais · resolve a identidade por departamento e especialidade de dados · preserva YYYY-MM-DD no fuso local e retorna null para data inválida … |
| `src/hooks/__tests__/useESocial.test.ts` | 14 | useESocial · returns empty eventos initially · returns default stats when empty · calls listarEventos … |
| `src/lib/__tests__/circuitBreaker.test.ts` | 14 | CircuitBreaker · starts in CLOSED state · executes fn and returns its result when CLOSED · propagates errors thrown by fn when CLOSED … |
| `src/lib/__tests__/retry.test.ts` | 14 | retryWithIdempotency · retorna na primeira tentativa sem retry · repassa idempotencyKey no resultado · faz retry em erro 5xx e devolve o sucesso seguinte … |
| `src/services/__tests__/documentoService.test.ts` | 14 | documentoService.listarDocumentos · returns documents without filters · returns empty array when data is null · filters by empresa_id when provided … |
| `src/services/__tests__/timelineService.test.ts` | 14 | listarHistoricoCargoTimeline · queries historico_cargo by colaborador_id only, ordered by data_alteracao · propaga o erro do PostgREST em vez de devolver lista vazia · devolve [] quando data vem nulo … |
| `src/services/__tests__/trilhaAcessoPiiService.test.ts` | 14 | trilhaAcessoPiiService · lê a trilha pela RPC dedicada, com empresa e teto de linhas · traduz o período para o intervalo fechado do dia · aplica ação, tabela e operador quando informados … |
| `src/services/trainingImages/__tests__/allowlist.test.ts` | 14 | allowlist temporária de geração de imagem · aceita empresa e curso exatamente autorizados · aceita o UUID de seed do curso (sem bits de variante RFC) · normaliza espaços e caixa … |
| `src/utils/__tests__/calculoFerias.test.ts` | 14 | calculoFerias · deve calcular férias simples (30 dias) sem abono · deve calcular férias com abono pecuniário (20 dias férias + 10 dias abono) · deve limitar o abono pecuniário a no máximo 10 dias … |
| `src/utils/__tests__/comunicadoFeriasColetivasPDF.test.ts` | 14 | gerarComunicadoMTE · returns a Blob · returns Uint8Array bytes · returns a hash string … |
| `src/utils/folha/__tests__/pontoIntegracaoUtils.test.ts` | 14 | pontoIntegracaoUtils.intervalToDecimal · returns 0 for null · returns 0 for undefined · returns 0 for empty string … |
| `supabase/functions/_shared/originSecurity.test.ts` | 14 | origin gate permite somente a origem canônica explícita · origin gate bloqueia prefixo/sufixo malicioso e aceita server-to-server · CORS ecoa a origem canônica e nega preflight legado · CSRF permite origem canônica e bloqueia domínio legado/preview … |
| `src/components/__tests__/ArquivosAdmissaoLista.test.tsx` | 13 | ArquivosAdmissaoLista · avisa quando o candidato ainda não enviou nada · lista o anexo com rótulo humano e nome do arquivo · abre o anexo em aba criada no clique, com URL assinada … |
| `src/components/__tests__/AuditoriaComum.test.ts` | 13 | auditoriaComum — normalização fiel aos dados · resolve valor anterior/posterior, entidade, colaborador e responsável · lida com data/entidade/valor ausentes sem inventar informação · mostra a justificativa da conciliação gravada pelo gatilho, não  … |
| `src/components/__tests__/AuditoriaFeedback.test.tsx` | 13 | auditoria — diff de campos · detecta somente os campos que mudaram · ignora campos de ruído (updated_at) e ordena o resultado · campo criado do zero também aparece … |
| `src/components/__tests__/ColaboradorTable.test.tsx` | 13 | ColaboradorTable — máscara de PII · sem permissão de ver PII, não imprime o e-mail real · sem permissão de ver PII, não imprime o CPF real · com permissão, mostra e-mail e CPF completos … |
| `src/components/__tests__/DeclaracoesTable.test.tsx` | 13 | DctfTable · renders table headers · shows empty state when no data · renders competencias … |
| `src/components/__tests__/DesligamentoBadges.test.tsx` | 13 | StatusBadge · renders Pendente for pendente status · renders Em Andamento for em_andamento · renders Concluído for concluido … |
| `src/components/__tests__/ESocialPeriodicos.test.tsx` | 13 | S1200Remuneracao · renders Trabalhador label · renders Período Apuração label · renders perApur value … |
| `src/components/__tests__/ESocialSSTandTSVTermino.test.tsx` | 13 | S2210SST · renders CPF do trabalhador · renders nome do trabalhador · renders data do acidente … |
| `src/components/__tests__/ESocialTSVComponents.test.tsx` | 13 | S2300TSVInicio · renders trabalhador name · renders CPF · renders data de início … |
| `src/components/__tests__/EntityPageContainer.test.tsx` | 13 | EntityPageContainer · renders page title and description · shows TableSkeleton when isLoading=true · shows SyncErrorState when error is present … |
| `src/components/__tests__/MedidaIntegracoesCard.test.tsx` | 13 | MedidaIntegracoesCard — estado da integração · mostra afastamento gerado, desconto enfileirado e o evento com lote · mostra o erro que o trigger gravou e oferece reprocessar folha e ponto · advertência informa que não gera integração nenhuma … |
| `src/components/__tests__/MetasEtiquetas.test.tsx` | 13 | metasComum — tom do TIPO da meta · mapeia cada tipo real para o tom da sua família de cor · trata o tipo como texto livre: caixa/espaços não mudam o tom · joga o composto  … |
| `src/components/__tests__/PontoAdjustmentRequests.test.tsx` | 13 | Central de Ajustes (PontoAdjustmentRequests) · renderiza o cabeçalho, a busca e o seletor de período · mostra os quatro KPIs do período · lista as solicitações na tabela com as colunas da referência … |
| `src/components/__tests__/TrabalhoHierarquiaTab.test.tsx` | 13 | TrabalhoHierarquiaTab · shows cargo from the cargos join when cargo_id is set · falls back to the plain text cargo column when cargo_id is not set · does not invent a gestor direto when supervisor_id is not set … |
| `src/components/__tests__/desligamento-badges.test.tsx` | 13 | StatusBadge · renders  · renders  · renders  … |
| `src/components/admin/__tests__/UnifiedAuditSection.test.tsx` | 13 | UnifiedAuditSection — integração · não dispara a RPC no mount (lazy loading — evita custo por default) · ao clicar em Buscar sem filtro, chama RPC com _source_table=null e _limit=100 · propaga filtro por tabela para a RPC (_source_table) … |
| `src/components/recrutamento/__tests__/PipelineBoard.test.tsx` | 13 | PipelineBoard — cinco etapas e cards ricos · renderiza as cinco colunas com a contagem e o card completo · abre o dossiê pelo card e pelo menu de ações · move a etapa pelo menu do card sem perder as opções … |
| `src/components/seguranca/__tests__/SelosIntegridadePanel.test.tsx` | 13 | resumirSelos · soma selados e divergentes de todas as tabelas · devolve zeros para lista vazia · ordenarSelos … |
| `src/components/treinamentos/__tests__/AgendaSemanal.test.tsx` | 13 | AgendaSemanal — minicards · renderiza o evento da semana como minicard com horário e local · mostra os dias sem turma com texto discreto e não cria navegação fictícia · abre o calendário no mês correspondente ao evento da semana exibida … |
| `src/hooks/__tests__/useProximosEventos.test.ts` | 13 | useProximosEventos · returns an empty list when nothing is upcoming · includes a future ASO expiration and a future document expiration, sorted by date · ignores expired/past dates … |
| `src/hooks/ferias/__tests__/useElegibilidadeAdiantamento13.test.ts` | 13 | elegibilidadeAdiantamento13 · permite quando dentro do prazo, sem duplicidade e sem solicitação · bloqueia quando já enviado à contabilidade, antes de olhar a view · bloqueia quando a view ainda não respondeu … |
| `src/pages/__tests__/AdministracaoPapeisPage.test.tsx` | 13 | AdministracaoPapeisPage · lista usuários com os papéis vigentes e o histórico de quem concedeu · avisa que ninguém vê governança quando a tabela de papéis está vazia · em modo leitura não oferece conceder, revogar nem reativar … |
| `src/pages/__tests__/ConferenciaCadastroPage.test.tsx` | 13 | Conferência de Cadastro · a rota pede a permissão do RH e o segundo fator · mostra o valor de cada origem, por pessoa, e registra quem abriu · grava as escolhas da pessoa de uma vez, inclusive um valor digitado … |
| `src/pages/__tests__/folhaResumo.test.ts` | 13 | buildFolhaResumo · aggregates only the item rows attached to the selected payroll header · keeps the selected header identity and state when it has no item rows · buildFolhaResumo — custo patronal pelo cadastro da empresa … |
| `src/services/__tests__/historicoContratoService.test.ts` | 13 | historicoContratoService.listar · returns historico for given colaboradorId · returns empty array when data is null · filters by colaborador_id … |
| … +924 linhas — lista completa em `context.json` | | |

## L. Eventos de webhook tratados (contratos com sistemas externos)

| Evento | Arquivo |
|---|---|
| `close` | `public/sw-custom.js` |
| `assinar` | `supabase/functions/assinaturaDigital/index.ts` |
| `verificar` | `supabase/functions/assinaturaDigital/index.ts` |
| `alertas_pii` | `supabase/functions/auditoria/index.ts` |
| `listar` | `supabase/functions/auditoria/index.ts` |
| `registrar` | `supabase/functions/auditoria/index.ts` |
| `callback` | `supabase/functions/auth-gov-br/index.ts` |
| `get_auth_url` | `supabase/functions/auth-gov-br/index.ts` |
| `ping` | `supabase/functions/integracao/index.ts` |
| `status` | `supabase/functions/integracao/index.ts` |
| `status` | `supabase/functions/integracao/sync_093_test.ts` |
| `criar` | `supabase/functions/pix-lote/index.ts` |
| `status` | `supabase/functions/whatsapp-config/index.ts` |

## M. Efeitos colaterais (e-mail, SMS, cobrança, fila — não são idempotentes por padrão)

| Chamada | Arquivo |
|---|---|
| `invoke(` | `src/components/folha/DistribuirHoleritesButton.tsx` |
| `invoke(` | `src/components/folha/MetricasFolhaDashboard.tsx` |
| `invoke(` | `src/components/ponto/GerarAEJDialog.tsx` |
| `invoke(` | `src/components/ponto/GerarAFDDialog.tsx` |
| `invoke(` | `src/components/ponto/ImportarAFDTDialog.tsx` |
| `invoke(` | `src/components/sst/GerarLtcatOsButton.tsx` |
| `invoke(` | `src/components/sst/GerarPgrButton.tsx` |
| `invoke(` | `src/components/ui/cep-input.tsx` |
| `invoke(` | `src/components/ui/cnpj-input.tsx` |
| `invoke(` | `src/hooks/useCalcular13Salario.ts` |
| `invoke(` | `src/hooks/useDocumentOCR.ts` |
| `invoke(` | `src/hooks/useExportacaoDados.ts` |
| `invoke(` | `src/hooks/useSystemHealth.ts` |
| `invoke(` | `src/lib/functionsUrl.ts` |
| `invoke(` | `src/lib/retry.ts` |
| `notify_admins` | `src/mocks/gestaoMock/esquema.ts` |
| `notify_user_on_approval` | `src/mocks/gestaoMock/esquema.ts` |
| `notify_user_on_rejection` | `src/mocks/gestaoMock/esquema.ts` |
| `invoke(` | `src/pages/AdminDiagnosticoMigracaoPage.tsx` |
| `invoke(` | `src/pages/AuthCallbackPage.tsx` |
| `invoke(` | `src/pages/LoginPage.tsx` |
| `notify_admins` | `src/schemas/tableColumns.ts` |
| `notify_user_on_approval` | `src/schemas/tableColumns.ts` |
| `notify_user_on_rejection` | `src/schemas/tableColumns.ts` |
| `invoke(` | `src/services/contratacaoService.ts` |
| `invoke(` | `src/services/contratoTemplateService.ts` |
| `invoke(` | `src/services/dominioService.ts` |
| `invoke(` | `src/services/edgeFunctionsService.ts` |
| `invoke(` | `src/services/esocialService.ts` |
| `invoke(` | `src/services/folhaPagamentoService.ts` |
| `invoke(` | `src/services/pontoOfflineService.ts` |
| `invoke(` | `src/services/pushNotificationService.ts` |
| `invoke(` | `src/services/rescisaoService.ts` |
| `invoke(` | `src/services/whatsappService.ts` |
| `sendWhatsappEvolution` | `supabase/functions/_shared/canalWhatsapp.ts` |
| `sendEmail` | `supabase/functions/_shared/outboundDelivery.ts` |
| `sendWhatsappEvolution` | `supabase/functions/_shared/outboundDelivery.ts` |
| `sendEmail` | `supabase/functions/distribuir-holerites/index.ts` |
| `sendEmail` | `supabase/functions/enviar-email-admissao/index.ts` |
| `sendEmail` | `supabase/functions/processar-agendamentos/filaNotificacoes.ts` |
| `notify_admins` | `supabase/migrations/20251231131249_a44794d3-9ff9-45af-bdf9-68bc1af6d101.sql` |
| `notify_user_on_approval` | `supabase/migrations/20251231131249_a44794d3-9ff9-45af-bdf9-68bc1af6d101.sql` |
| `notify_user_on_rejection` | `supabase/migrations/20251231131249_a44794d3-9ff9-45af-bdf9-68bc1af6d101.sql` |
| `notify` | `supabase/migrations/20261027090000_ninebox_reconciliacao_incremental.sql` |
| `notify` | `supabase/migrations/20261126163000_indicadores_pessoal_rpc.sql` |
| `notify` | `supabase/rollback/20261027090000_ninebox_reconciliacao_incremental_rollback.sql` |

## N. Regras citadas em comentários do código

| Comentário | Arquivo |
|---|---|
| true apenas em DEV | `capacitor.config.ts` |
| apenas para src/**. `lint:edge` roda com --max-warnings=0 sobre | `eslint.config.js` |
| separada); sem este override, ligar a regra globalmente reprovaria | `eslint.config.js` |
| `no-explicit-any`; manter a regra aqui importaria ~108 + ~23 warnings | `eslint.config.js` |
| sincronizam altura/medidas com ResizeObserver); a regra de primeira | `eslint.config.js` |
| VITE_DEV_PORT         — porta do Vite local (default 4173; deve coincidir | `playwright.config.ts` |
| Origin/Referer para o deployment Vercel canônico da allowlist (somente | `vite.config.ts` |
| caminho MainLayout → Input: 1182 KB no CI de 29/12 (limite 908). | `vite.config.ts` |
| no limite de 908 KB por chunk. | `vite.config.ts` |
| nada: os `thresholds` são o piso real e a regra é ratchet — só sobem, | `vitest.config.ts` |
| Se ambos falharem retorna null → quem chamou deve handlear. | `public/sw-custom.js` |
| // A navegação NÃO pode ser stale-while-revalidate: o HTML servido do cache | `public/sw-custom.js` |
| responde antes dela. A regra `no-store` do vercel.json vale para | `public/sw-custom.js` |
| Gzipbomb-safe fetch wrapper: lê apenas os primeiros 4MB antes de entregar ao SW. | `public/sw-custom.js` |
| intocada quando está dentro do limite — nunca reconstrói um novo Response | `public/sw-custom.js` |
| cacheada — o SW apenas observa a resposta passar. | `public/sw-custom.js` |
| `auditoria.read` e a permissao que so admin, gestor e rh tem (mesmo | `src/App.tsx` |
| Primeira rota por PERMISSAO, nao por papel: a matriz | `src/App.tsx` |
| por mês somando todos os sistemas e não tem limite de taxa por projeto. | `src/main.tsx` |
| Observabilidade indisponível não pode impedir o app de abrir. | `src/main.tsx` |
| Clickjacking defense-in-depth: só quebra o frame em produção e apenas | `src/main.tsx` |
| PWA Service Worker Registration — produção apenas. Um SW ativo em dev | `src/main.tsx` |
| guarda de diagnóstico: falhar aqui não pode impedir o app de abrir */ | `src/main.tsx` |
| `undefined` e o modo cai no padrão sem aviso). A regra é: usou → declarou. | `src/vite-env.d.ts` |
| * 'true' somente se o provider Google estiver habilitado no Supabase Auth. */ | `src/vite-env.d.ts` |
| * Antes a regra vivia só dentro de `utils/folhaCalc.ts` e da edge | `src/calculators/adicionalNoturno.ts` |
| * Regra (CLT art. 73): | `src/calculators/adicionalNoturno.ts` |
| // QA 186: saíram daqui as cópias de regra sem consumidor. Onde cada uma roda: | `src/calculators/beneficios.ts` |
| * CLT art. 192: incide sobre o salário mínimo da competência, não sobre o contratual. */ | `src/calculators/beneficios.ts` |
| Item beneficios-0156: sem limite, um percentual digitado errado (1100 ou | `src/calculators/beneficios.ts` |
| // QA 185: as cópias de regra de rescisão saíram daqui — quem roda de verdade: | `src/calculators/rescisao.ts` |
| multa FGTS 40%/20%, aviso indenizado e multa do art. 477 -> `calcularRescisao` | `src/calculators/rescisao.ts` |
| // Os números legais (salário mínimo, INSS, IRRF, salário-família, PLR, | `src/calculators/tabelas.ts` |
| * Mínimo por ano, para quem precisa do último conhecido (piso do cadastro). */ | `src/calculators/tabelas.ts` |
| apenas o FGTS. Exceção do Anexo IV (art. 18, §5º-C): CPP e RAT/FAP são | `src/calculators/tabelas.ts` |
| (edge não pode importar de src/). | `src/calculators/tabelas.ts` |
| 'pending-challenge' = enrolled but aal1 session — must complete TOTP before access | `src/components/MfaGate.tsx` |
| * Negativa de acesso: a verificacao CONCLUIU e a permissao nao esta concedida. */ | `src/components/MfaGate.tsx` |
| permissao. Aqui a tela diz que nao foi possivel verificar e oferece recarregar. | `src/components/MfaGate.tsx` |
| * Nao imprime id, e-mail nem as linhas da matriz: diagnostico de permissao em | `src/components/MfaGate.tsx` |
| * Portao de MFA. Renderiza `children` somente com a sessao em `aal2`. */ | `src/components/MfaGate.tsx` |
| Must complete TOTP challenge — do NOT grant access until aal2 is reached. | `src/components/MfaGate.tsx` |
| * Guarda de rota por PERMISSAO — irma do `AdminRoute`. | `src/components/PermissionRoute.tsx` |
| * REGRA: AUTENTICADO + (admin OU permissao na matriz `public.permissions`) + MFA. | `src/components/PermissionRoute.tsx` |
| nada: quem nao tem a permissao continua vendo "Acesso Restrito", quem nao | `src/components/PermissionRoute.tsx` |
| papel `admin` — bloquearia gestor e RH que JA tem a permissao concedida. | `src/components/PermissionRoute.tsx` |
| * Permissao exigida no formato `'<resource>.<action>'` — ex.: `'auditoria.read'`. | `src/components/PermissionRoute.tsx` |
| * `false` so checa a permissao, sem pedir o segundo fator. Para telas do dia | `src/components/PermissionRoute.tsx` |
| libera, nem nega (sem piscar "Acesso Restrito" para quem TEM a permissao). | `src/components/PermissionRoute.tsx` |
| que perdeu permissao. | `src/components/PermissionRoute.tsx` |
| 4) Negativa REAL — a verificacao concluiu e a permissao nao esta concedida. | `src/components/PermissionRoute.tsx` |
| 'pending-challenge' = enrolled TOTP but session still at aal1 — TOTP required | `src/components/ProtectedRoute.tsx` |
| * Tokens semânticos apenas — cores de status ficam confinadas ao sparkline | `src/components/admin/HealthTrendCard.tsx` |
| Limite máximo de eventos por chamada (espelha o teto da RPC search_audit_unified). | `src/components/admin/UnifiedAuditSection.tsx` |
| janela é inválida — quem chama não deve consultar nesse caso. | `src/components/admin/janelaAuditoria.ts` |
| Regra única de "S-2200 já transmitido" — a mesma que o board do Kanban usa. | `src/components/admissoes/AdmissoesDashboard.tsx` |
| * Registro mínimo que este dashboard lê (admissão real ou fictícia). */ | `src/components/admissoes/AdmissoesDashboard.tsx` |
| regra: `status_esocial = 'enviado'`, protocolo ou data de transmissão) — aqui | `src/components/admissoes/AdmissoesDashboard.tsx` |
| * Mesma régua de prazo que o card usa: `atrasada` quando a data prevista já | `src/components/admissoes/AdmissoesDashboard.tsx` |
| (232px de card para 112px de donut + 6 nomes completos): é um limite físico | `src/components/admissoes/AdmissoesDashboard.tsx` |
| que ficam a validação do documento e o reenvio do link de contratação. O ASO | `src/components/admissoes/AdmissoesDashboard.tsx` |
| Partição exata de `emAndamento` pela régua de prazo: todo processo cai em | `src/components/admissoes/AdmissoesDashboard.tsx` |
| disso deve existir no board antes do primeiro clique. | `src/components/admissoes/AdmissoesKanban.tsx` |
| Mesma regra da coluna: a badge NUNCA quebra em duas linhas. */} | `src/components/admissoes/AuditoriaAdmissoesContent.tsx` |
| no máximo um fica aceso por vez (nunca Status + Etapa juntos). | `src/components/admissoes/AuditoriaAdmissoesContent.tsx` |
| * REGRA DE IDENTIDADE: só permanecem fiéis ao sistema as CORES (tokens de | `src/components/admissoes/DetalhesAdmissaoDialog.tsx` |
| * Texto curto de prazo a partir de `data_prevista` (usa a mesma régua `diasAteHoje`). */ | `src/components/admissoes/DetalhesAdmissaoDialog.tsx` |
| * A tabela real (`workflows_historico`) guarda apenas `usuario_id` — um UUID — e | `src/components/admissoes/DetalhesAdmissaoDialog.tsx` |
| glow. O destaque deve vir do CONTEÚDO, não do fundo. | `src/components/admissoes/DetalhesAdmissaoDialog.tsx` |
| • documentos / validacao / pendente — coleta, conferência e destrave do | `src/components/admissoes/DetalhesAdmissaoDialog.tsx` |
| O timer do destaque não pode sobreviver ao modal (ele desmonta ao fechar). | `src/components/admissoes/DetalhesAdmissaoDialog.tsx` |
| ao checklist, e é isso que habilita a validação do documento enviado. Ao | `src/components/admissoes/DetalhesAdmissaoDialog.tsx` |
| * REGRA DE IDENTIDADE: só permanecem fiéis ao sistema as CORES (tokens de | `src/components/admissoes/GestaoCandidatos.tsx` |
| * Toda a matemática (prazo, progresso, iniciais) vem de `admissoesDerivacoes.ts` | `src/components/admissoes/GestaoCandidatos.tsx` |
| quebrava no espaço ("Docs Pendentes", "Em Validação", "Aguardando Exame", | `src/components/admissoes/GestaoCandidatos.tsx` |
| * Prazo com o texto auxiliar do estado. Estados críticos ganham destaque: | `src/components/admissoes/GestaoCandidatos.tsx` |
| atraso na variante vibrante da área, vencimento em <= 7 dias em âmbar. | `src/components/admissoes/GestaoCandidatos.tsx` |
| então a última pílula termina no limite direito da área útil. | `src/components/admissoes/GestaoCandidatos.tsx` |
| Estado VISUAL (só do indicador): muda na hora e dirige apenas o `transform`. | `src/components/admissoes/GestaoCandidatos.tsx` |
| busca/filtro/ordenação e um resumo com contagens reais — nenhuma regra de | `src/components/admissoes/GestaoKits.tsx` |
| negócio nova, nenhuma navegação falsa e NENHUM dado inventado. | `src/components/admissoes/GestaoKits.tsx` |
| * LIMITE HONESTO (sem tocar em backend/banco): o registro real | `src/components/admissoes/GestaoKits.tsx` |
| (`public.onboarding_kits`) tem apenas `nome`, `itens`, `ativo` e `created_at`. | `src/components/admissoes/GestaoKits.tsx` |
| O serviço LANÇA em falha de query/permissão justamente para `isError` chegar | `src/components/admissoes/GestaoKits.tsx` |
| dos `itens`. É determinístico (mesmo kit → mesmo ícone E mesma cor), usa apenas | `src/components/admissoes/GestaoKits.tsx` |
| usando apenas dados reais (nome do kit + departamentos reais da empresa). | `src/components/admissoes/GestaoKits.tsx` |
| inferido pelo nome (mesma regra do filtro) ou, na falta dele, a data real de | `src/components/admissoes/GestaoKits.tsx` |
| Subtítulo: SOMENTE dado real (departamento inferido pelo nome ou data de | `src/components/admissoes/GestaoKits.tsx` |
| 6. prazo                       (data_prevista, no canto direito do rodapé) | `src/components/admissoes/KanbanCard.tsx` |
| RODAPÉ — responsável (esquerda) + prazo (direita) */} | `src/components/admissoes/KanbanCard.tsx` |
| o CRUD mínimo sobre a tabela EXISTENTE (nenhuma tabela nova): | `src/components/admissoes/KitOnboardingDialog.tsx` |
| (mesmo service/regra da criação — nada de um segundo caminho de escrita). | `src/components/admissoes/NovaAdmissaoDialog.tsx` |
| tarefa como legenda e o prazo + responsável numa faixa de | `src/components/admissoes/OnboardingCard.tsx` |
| números via `onboardingDerivacoes.ts` — nenhuma regra de negócio é duplicada. | `src/components/admissoes/OnboardingCard.tsx` |
| prazo da próxima tarefa, contadores). Nenhum texto é inventado. | `src/components/admissoes/OnboardingCard.tsx` |
| METADADOS LATERAIS — prazo e responsável desceram para uma linha | `src/components/admissoes/OnboardingCard.tsx` |
| * Formulário de tarefa nova (título obrigatório; descrição e prazo opcionais). */ | `src/components/admissoes/OnboardingDetalheDialog.tsx` |
| * Classificação de prazo de uma admissão em andamento (mesma régua do card). */ | `src/components/admissoes/admissoesDashboardModais.tsx` |
| * Rótulo, selo e tinta de cada classificação de prazo. */ | `src/components/admissoes/admissoesDashboardModais.tsx` |
| prazo/pendências (o que cobrar), "Próximas Admissões" quer o progresso, e | `src/components/admissoes/admissoesDashboardModais.tsx` |
| "SLA & Alertas" quer a classificação de prazo e a próxima ação. | `src/components/admissoes/admissoesDashboardModais.tsx` |
| prioritário, qual é a gravidade, qual é o prazo de referência, em que etapa | `src/components/admissoes/admissoesDashboardModais.tsx` |
| (quantidade, motivo, gravidade, prazo, etapa, responsável, ação recomendada e | `src/components/admissoes/admissoesDashboardModais.tsx` |
| e somente quando — existe destino real no sistema. | `src/components/admissoes/admissoesDashboardModais.tsx` |
| todos os processos de cada grupo com etapa, prazo, tempo restante/atraso, | `src/components/admissoes/admissoesDashboardModais.tsx` |
| (aba "Dashboard"): prazo, progresso e iniciais do avatar. A aba "Gestão de | `src/components/admissoes/admissoesDerivacoes.ts` |
| * Registro mínimo que as telas do módulo leem (admissão real ou fictícia). */ | `src/components/admissoes/admissoesDerivacoes.ts` |
| Admissões). Só rótulo, ícone e classe — nada de regra de negócio (essa fica em | `src/components/admissoes/auditoriaComum.ts` |
| * REGRA DE OURO: nenhum token de cor novo e nenhuma segunda cópia de rótulo. | `src/components/admissoes/auditoriaComum.ts` |
| "Em Validação" — a mesma que a referência da tela mostra) e | `src/components/admissoes/auditoriaComum.ts` |
| admissionAL (prazo, checklist de documentos, progresso por etapa, risco); | `src/components/admissoes/auditoriaDerivacoes.ts` |
| módulo inteiro usa, inclusive a regra de "hoje" (timestamp no início do dia, | `src/components/admissoes/auditoriaDerivacoes.ts` |
| exclusiva por construção: no máximo UM chip casa com o `quickFilter`. | `src/components/admissoes/auditoriaDerivacoes.ts` |
| "eSocial" depois de "Falha" não pode deixar `status: 'falha'` preso. | `src/components/admissoes/auditoriaDerivacoes.ts` |
| então mudá-los não pode mexer em nenhuma outra. | `src/components/admissoes/kanbanComum.ts` |
| (Validação) e `violet` (Exame) saem de `--chart-2`/`--chart-4`; `aqua` | `src/components/admissoes/kanbanComum.ts` |
| `teal` (Validação) e `violet` (Exame) saem de `--chart-2`/`--chart-4`; `aqua` | `src/components/admissoes/kanbanComum.ts` |
| `--chart-2` = ciano/teal (pedido da referência para "Validação"). | `src/components/admissoes/kanbanComum.ts` |
| Validação, Exame, Contrato), depois as demais do fluxo real e os dois estados | `src/components/admissoes/kanbanComum.ts` |
| * Coluna de uma etapa — `undefined` para etapa fora do board (não deve ocorrer). */ | `src/components/admissoes/kanbanComum.ts` |
| (texto de marco, classe de cor, tint de prazo). A matemática fica em | `src/components/admissoes/onboardingComum.ts` |
| reordena não deve repintar os avatares). | `src/components/admissoes/onboardingComum.ts` |
| * Tinta do rótulo de prazo por tom (`TomPrazo`). */ | `src/components/admissoes/onboardingComum.ts` |
| * Fundo do selo de prazo por tom (véu translúcido curto). */ | `src/components/admissoes/onboardingComum.ts` |
| admissionAL (prazo da admissão, checklist de documentos, progresso por etapa). | `src/components/admissoes/onboardingDerivacoes.ts` |
| mede risco por prazo de tarefa. Misturar as duas réguas num arquivo só | `src/components/admissoes/onboardingDerivacoes.ts` |
| * Dias corridos somados ao `created_at` para achar o prazo da tarefa. */ | `src/components/admissoes/onboardingDerivacoes.ts` |
| * Prazo de uma tarefa = `created_at` + `prazo_dias`. Devolve `null` quando a | `src/components/admissoes/onboardingDerivacoes.ts` |
| *   1. PRAZO (`created_at + prazo_dias`) mais próximo primeiro; | `src/components/admissoes/onboardingDerivacoes.ts` |
| 2. tarefa sem prazo calculável vai para o FIM; | `src/components/admissoes/onboardingDerivacoes.ts` |
| uma segunda regra em outro lugar. Não usa `Array.sort` mutável (copia). | `src/components/admissoes/onboardingDerivacoes.ts` |
| determinística: sempre a de prazo mais próximo. | `src/components/admissoes/onboardingDerivacoes.ts` |
| * Pendentes com prazo já vencido — o "em risco/atrasada" dos status pills. */ | `src/components/admissoes/onboardingDerivacoes.ts` |
| * Rótulo humano do prazo: `Atrasado 3d` / `Hoje, 16:00` / `Amanhã, 09:00` / | `src/components/admissoes/onboardingDerivacoes.ts` |
| "hoje/amanhã"). `null` quando não há prazo calculável. | `src/components/admissoes/onboardingDerivacoes.ts` |
| 3. `atrasado`           — o prazo da PRÓXIMA ação já venceu (= há pendência | `src/components/admissoes/onboardingDerivacoes.ts` |
| vencida; como a próxima ação é a de prazo mais | `src/components/admissoes/onboardingDerivacoes.ts` |
| * Antecedência (em dias) que caracteriza "em risco" antes do vencimento. */ | `src/components/admissoes/onboardingDerivacoes.ts` |
| REGRA EXPLÍCITA (PENDÊNCIA 5): admissão cancelada = jornada ENCERRADA sem | `src/components/admissoes/onboardingDerivacoes.ts` |
| 1. Validação de Tamanho | `src/components/afastamentos/AfastamentoDocumentManager.tsx` |
| 2. Validação de Tipo MIME | `src/components/afastamentos/AfastamentoDocumentManager.tsx` |
| Atenção: Mesma doença (CID) em 60 dias soma-se para o limite de 15 dias. | `src/components/afastamentos/AfastamentoForm.tsx` |
| rolável esse desconto é somado DE NOVO pelo scroll nativo (o | `src/components/animate-ui/primitives/effects/highlight.tsx` |
| se encaixa recebe ERRO de permissão, não lista vazia — e o painel separa os | `src/components/auditoria/AtividadeUsuarioPanel.tsx` |
| dois casos, porque "nenhuma atividade" e "você não pode ver isso" não podem | `src/components/auditoria/AtividadeUsuarioPanel.tsx` |
| * Teto de linhas pedidas à RPC (a RPC aplica LIMIT antes da deduplicação). */ | `src/components/auditoria/atividadeUsuario.ts` |
| (metas/PDIs com prazo vencido e ainda não concluídos, ou feedbacks com | `src/components/avaliacao/AlertasDesempenho.tsx` |
| `AnimatedNumber` é alterado: este card apenas não delega mais o disparo. | `src/components/avaliacao/AnaliticosDesempenho.tsx` |
| fica só o glifo, na cor da sua família (`corIcone` é apenas a cor agora) e um | `src/components/avaliacao/AnaliticosDesempenho.tsx` |
| espera apenas o que FALTA desse tempo: se o card já entrou muito antes de | `src/components/avaliacao/AnaliticosDesempenho.tsx` |
| * É aqui (e somente aqui) que o conteúdo técnico aparece: payload anterior/novo | `src/components/avaliacao/AuditoriaDetalheDialog.tsx` |
| timeline mostra apenas texto legível — nenhum JSON bruto nas linhas. | `src/components/avaliacao/AuditoriaDetalheDialog.tsx` |
| desabilitadas com o motivo quando a regra não permite). | `src/components/avaliacao/CartaoFeedbackCanonico.tsx` |
| * REGRA ABSOLUTA: nenhum controle desaparece por causa do ciclo, do status ou | `src/components/avaliacao/CartaoFeedbackCanonico.tsx` |
| * Mostra a prévia dos textos (somente na fila e para a avaliação do gestor). */ | `src/components/avaliacao/CartaoFeedbackCanonico.tsx` |
| alteram nenhuma regra de negócio: são só os três estados que o componente já | `src/components/avaliacao/CicloAtivoPanel.tsx` |
| listagem. Em vez de duplicar texto, validação e animação em cada superfície, | `src/components/avaliacao/DialogoDevolucao.tsx` |
| * A validação local (mínimo de caracteres) é a mesma da RPC; a gravação é | `src/components/avaliacao/DialogoDevolucao.tsx` |
| * Mensagem REAL do erro (RPC/validação/rede) para o aviso ao usuário. */ | `src/components/avaliacao/FeedbackAcoesRodape.tsx` |
| * Contrato mínimo do serviço usado pelo rodapé (o serviço real satisfaz por | `src/components/avaliacao/FeedbackAcoesRodape.tsx` |
| • `aguardando_gestor` — fila de aprovação: SOMENTE Aprovar/Devolver, para o | `src/components/avaliacao/FeedbackAcoesRodape.tsx` |
| • `rh`                — etapa de validação: SOMENTE "Validar Potencial" | `src/components/avaliacao/FeedbackAcoesRodape.tsx` |
| * Validação de Potencial é EXCLUSIVA do RH (nem o admin valida). */ | `src/components/avaliacao/FeedbackAcoesRodape.tsx` |
| ─── APROVAÇÃO FORMAL — a MESMA regra/instância derivada pela fila ─────── */ | `src/components/avaliacao/FeedbackAcoesRodape.tsx` |
| Controle legado visível apenas na etapa em que ele existia (aprovada). | `src/components/avaliacao/FeedbackAcoesRodape.tsx` |
| Inicialização preguiçosa no formato que a regra `react-hooks/refs` aceita | `src/components/avaliacao/FeedbackAcoesRodape.tsx` |
| * DECISÃO — a MESMA regra do servidor: | `src/components/avaliacao/FeedbackAcoesRodape.tsx` |
| VITRINE: a validação local entra no MESMO estado que a fila/Nine-Box leem. | `src/components/avaliacao/FeedbackAcoesRodape.tsx` |
| ── REGRA ÚNICA DE AÇÕES POR ETAPA (nunca todas ao mesmo tempo) ────────── | `src/components/avaliacao/FeedbackAcoesRodape.tsx` |
| Ações do STATUS — SOMENTE na etapa `avaliacoes` e SOMENTE as que a | `src/components/avaliacao/FeedbackAcoesRodape.tsx` |
| DECISÃO DA APROVAÇÃO — devolução exige justificativa (mesmo mínimo da | `src/components/avaliacao/FeedbackAcoesRodape.tsx` |
| * Modelo canônico (caminho normal da aba) OU registro apenas derivado | `src/components/avaliacao/FeedbackDetalheDialog.tsx` |
| * SOMENTE PRÉVIA LOCAL (DEV): serviço e papel simulados repassados ao rodapé. | `src/components/avaliacao/FeedbackDetalheDialog.tsx` |
| registro apenas derivado (chamadores antigos/testes). O diálogo normaliza | `src/components/avaliacao/FeedbackDetalheDialog.tsx` |
| * Existe filtro fora do padrão? Derivado SOMENTE dos props — a ORDENAÇÃO e o | `src/components/avaliacao/FeedbacksFiltros.tsx` |
| concluídos no ciclo selecionado e o prazo é a leitura de `ciclo.data_fim`. | `src/components/avaliacao/FeedbacksFocoBanner.tsx` |
| * Leitura do prazo do ciclo ("Próximo prazo em 3 dias."). */ | `src/components/avaliacao/FeedbacksFocoBanner.tsx` |
| * Ação real: liga o filtro "somente pendentes" da própria aba. */ | `src/components/avaliacao/FeedbacksFocoBanner.tsx` |
| "Novo Feedback" lista SOMENTE IDs reais — nunca `mock-*` (que a guarda de | `src/components/avaliacao/FeedbacksTab.tsx` |
| `admin` não anula `gestor` (envio × decisão × validação do Potencial). | `src/components/avaliacao/FeedbacksTab.tsx` |
| (armazenamento local da vitrine). Muda apenas o TEXTO do aviso do rodapé — | `src/components/avaliacao/FeedbacksTab.tsx` |
| * ETAPA do modal aberto — decide o CONJUNTO de ações do rodapé (regra única): | `src/components/avaliacao/FeedbacksTab.tsx` |
| como padding superior da coluna lateral (apenas no layout de duas colunas — | `src/components/avaliacao/FeedbacksTimeline.tsx` |
| para o novo recorte. NÃO deve vir dos ids do resultado. | `src/components/avaliacao/FeedbacksTimeline.tsx` |
| Mostra somente eventos existentes, em ordem cronológica crescente. | `src/components/avaliacao/HistoricoFeedbackDialog.tsx` |
| progresso, imediatamente ABAIXO do painel de prazo e à DIREITA do donut). | `src/components/avaliacao/IndicadorEvolucao.tsx` |
| aumentar a altura do card — a distância até o painel de prazo (8 px) é do | `src/components/avaliacao/IndicadorEvolucao.tsx` |
| subpainel de PRAZO (calendário + leitura contextual + data) e, quando o | `src/components/avaliacao/MetaCard.tsx` |
| ── Região C: donut do percentual real + subpainel de prazo ──────── */} | `src/components/avaliacao/MetaCard.tsx` |
| Subpainel do prazo: superfície interna própria (mais escura que o | `src/components/avaliacao/MetaCard.tsx` |
| * Existe filtro fora do padrão? Derivado SOMENTE dos props já recebidos — | `src/components/avaliacao/MetasFiltros.tsx` |
| da meta (a relação `colaborador` da consulta de metas traz apenas o nome). | `src/components/avaliacao/MetasOKRsTab.tsx` |
| * Situação/prazo/responsável/departamento derivados UMA vez por carga. */ | `src/components/avaliacao/MetasOKRsTab.tsx` |
| página usa devolve apenas `id, nome_completo, cpf, email, status, | `src/components/avaliacao/NineBoxFiltros.tsx` |
| potencial) entra apenas como AVISO, porque é ausência de dado, não risco. | `src/components/avaliacao/NineBoxFocoBanner.tsx` |
| * Aprovados pelo gestor aguardando a validação do Potencial pelo RH. */ | `src/components/avaliacao/NineBoxFocoBanner.tsx` |
| O rótulo "Potencial" já tem `x/y/rotate` no `style` — o `animate` não pode | `src/components/avaliacao/NineBoxMatriz.tsx` |
| * A regra de classificação e as decisões de integridade estão documentadas em | `src/components/avaliacao/NineBoxTab.tsx` |
| (`desempenho_aprovado`/`potencial_aprovado`) é a fonte oficial; a validação | `src/components/avaliacao/NineBoxTab.tsx` |
| gestor + validação do Potencial vigentes, o colaborador não é classificado. | `src/components/avaliacao/NineBoxTab.tsx` |
| podem ser classificados antes de aprovação + validação; as fixtures | `src/components/avaliacao/NineBoxTab.tsx` |
| isolamento por `empresa_id`). O diálogo apenas coleta os campos reais da | `src/components/avaliacao/NovoCicloDialog.tsx` |
| IDENTIFICAÇÃO TEMPORÁRIA DE ORIGEM — SOMENTE HOMOLOGAÇÃO LOCAL. | `src/components/avaliacao/OrigemHomologacao.tsx` |
| D · prazo          — data + dias restantes/em atraso; | `src/components/avaliacao/PdiCard.tsx` |
| E · status         — badge do status REAL do plano + situação do prazo | `src/components/avaliacao/PdiCard.tsx` |
| prazo — o card não vira uma superfície de alerta inteira. | `src/components/avaliacao/PdiCard.tsx` |
| * Faixa lateral: cor semântica da situação do prazo, em intensidade discreta. */ | `src/components/avaliacao/PdiCard.tsx` |
| Faixa lateral esquerda — semântica do prazo, discreta. */} | `src/components/avaliacao/PdiCard.tsx` |
| ── D · Prazo ────────────────────────────────────────────────── */} | `src/components/avaliacao/PdiCard.tsx` |
| ── E · Status (do plano) + situação do prazo (complementar) ─── */} | `src/components/avaliacao/PdiCard.tsx` |
| colaborador, competência foco, ação de desenvolvimento, prazo, status, | `src/components/avaliacao/PdiDetalheDialog.tsx` |
| (prazo) + "Limpar filtros" (contextual) + "Ordenar por"; | `src/components/avaliacao/PdiFiltros.tsx` |
| Guarda o recorte de PRAZO (vencido / dentro do prazo), calculado pela regra | `src/components/avaliacao/PdiFiltros.tsx` |
| "Mais filtros" — recorte de prazo, o único adicional que os campos | `src/components/avaliacao/PdiFiltros.tsx` |
| usa apenas duas regras comprováveis: | `src/components/avaliacao/PdiFocoBanner.tsx` |
| • prazo vencido e plano não concluído (`estaAtrasado`, a MESMA regra que o | `src/components/avaliacao/PdiFocoBanner.tsx` |
| não tem regra de estagnação aprovada). Sem nenhum PDI em atenção o componente | `src/components/avaliacao/PdiFocoBanner.tsx` |
| * Quantos estão com prazo vencido. */ | `src/components/avaliacao/PdiFocoBanner.tsx` |
| * Quantos estão com status pendente (e prazo não vencido). */ | `src/components/avaliacao/PdiFocoBanner.tsx` |
| do dono do plano — a consulta de PDIs traz apenas o nome). Busca, filtros, | `src/components/avaliacao/PdiTab.tsx` |
| escrita, nenhuma mudança de permissão ou de isolamento por empresa. | `src/components/avaliacao/PdiTab.tsx` |
| * Categoria/prazo/cargo/departamento/foto derivados UMA vez por carga. */ | `src/components/avaliacao/PdiTab.tsx` |
| * Busca + Status + Competência + Colaborador + Prazo (antes da atenção). */ | `src/components/avaliacao/PdiTab.tsx` |
| * CONTROLES (regra ÚNICA em `getFeedbackActions`, nunca duplicada aqui): | `src/components/avaliacao/PendenciasAprovacao.tsx` |
| servidor). RH/admin NÃO recebem Aprovar/Devolver: a fila fica somente | `src/components/avaliacao/PendenciasAprovacao.tsx` |
| Devolução exige justificativa (mínimo de 10 caracteres, igual à RPC). | `src/components/avaliacao/PendenciasAprovacao.tsx` |
| O JSON técnico continua acessível — agora apenas no diálogo de detalhes. | `src/components/avaliacao/PerformanceAuditTimeline.tsx` |
| A consulta NÃO mudou: mesmas 5 tabelas, mesma ordenação, mesmo limite. Os | `src/components/avaliacao/PerformanceAuditTimeline.tsx` |
| * Colaboradores já carregados pela página — usados SOMENTE para resolver | `src/components/avaliacao/PerformanceAuditTimeline.tsx` |
| * A regra é uma só, aplicada dia a dia na ordem da listagem: | `src/components/avaliacao/PerformanceAuditTimeline.tsx` |
| DEPOIS do prazo de cada item (atraso + duração, gravado em | `src/components/avaliacao/PerformanceAuditTimeline.tsx` |
| `data-cascata-prazo`) antes de forçar o estado final. É o que garante que | `src/components/avaliacao/PerformanceAuditTimeline.tsx` |
| * O atraso e o PRAZO (`data-cascata-prazo`, timestamp absoluto) são capturados | `src/components/avaliacao/PerformanceAuditTimeline.tsx` |
| um cronograma novo. O prazo é o que permite à rede de segurança agir item a | `src/components/avaliacao/PerformanceAuditTimeline.tsx` |
| 1. ao desmontar, nenhum timer pendente continua vivo (o dia não pode | `src/components/avaliacao/PerformanceAuditTimeline.tsx` |
| ele volta ABERTO (mesma regra de `diasApresentados`), sem estado órfão. | `src/components/avaliacao/PerformanceAuditTimeline.tsx` |
| `data-cascata-prazo` daquele item (atraso + duração, capturados na montagem): | `src/components/avaliacao/PerformanceAuditTimeline.tsx` |
| • item antes do prazo → ignorado (a animação dele ainda vai acontecer); | `src/components/avaliacao/PerformanceAuditTimeline.tsx` |
| 1. vencido o próprio prazo (+ `MARGEM_REDE_SEGURANCA`); | `src/components/avaliacao/PerformanceAuditTimeline.tsx` |
| * Como o prazo é do próprio item, é impossível revelar algo antes da hora — o | `src/components/avaliacao/PerformanceAuditTimeline.tsx` |
| impossível algo ficar escondido. Sem `!important`, sem regra global. | `src/components/avaliacao/PerformanceAuditTimeline.tsx` |
| * Texto real com "Ver mais" quando excede o limite. Não cria conteúdo: apenas | `src/components/avaliacao/TextoExpansivel.tsx` |
| * Ação de exclusão visível apenas para quem tem autorização administrativa. */ | `src/components/avaliacao/TodosCiclosTable.tsx` |
| Agora o status é identificado APENAS pelo ponto colorido ao | `src/components/avaliacao/TodosCiclosTable.tsx` |
| 3. QUAL a situação da validação de Potencial (sem validação / validada / | `src/components/avaliacao/acoesFeedback.ts` |
| * ⚠️ `disponivel: true` NÃO é autorização: significa apenas que a interface | `src/components/avaliacao/acoesFeedback.ts` |
| papel, empresa e versão do registro. A regra de transição vem de | `src/components/avaliacao/acoesFeedback.ts` |
| * A validação de Potencial é EXCLUSIVA do RH — espelha, no front, a função | `src/components/avaliacao/acoesFeedback.ts` |
| * Vínculo mínimo de um colaborador — o que basta para provar a responsabilidade. */ | `src/components/avaliacao/acoesFeedback.ts` |
| * Por que o controle NÃO pode ser oferecido (texto da camada pura). */ | `src/components/avaliacao/acoesFeedback.ts` |
| * `admin`+`gestor` não pode virar só `admin_rh`: quem é o GESTOR RESPONSÁVEL | `src/components/avaliacao/acoesFeedback.ts` |
| * Ações do fluxo para o status atual, na ordem em que a interface deve | `src/components/avaliacao/acoesFeedback.ts` |
| * `true` somente com o vínculo comprovado (ver `ehGestorResponsavel`). */ | `src/components/avaliacao/acoesFeedback.ts` |
| ─── situação da validação de Potencial ──────────────────────────────────── */ | `src/components/avaliacao/acoesFeedback.ts` |
| * Situação da validação vigente. A VERSÃO é comparada com a canônica vinda do | `src/components/avaliacao/acoesFeedback.ts` |
| banco (`vw_feedbacks_360_versao`): se o feedback mudou depois da validação, a | `src/components/avaliacao/acoesFeedback.ts` |
| validação vira DESATUALIZADA. O `statusAtual` (opcional) reforça a mesma | `src/components/avaliacao/acoesFeedback.ts` |
| regra: registro que saiu de "concluído" — reaberto ou cancelado — NUNCA pode | `src/components/avaliacao/acoesFeedback.ts` |
| que se abre"; a escala sozinha pareceria apenas um zoom. | `src/components/avaliacao/animacaoFeedbacks.ts` |
| empresa). `disponivel: true` não é permissão; | `src/components/avaliacao/aprovacaoGestor.ts` |
| conhece os segundos; a categoria do feedback aparece somente na COLUNA de | `src/components/avaliacao/aprovacaoGestor.ts` |
| ─── Regra de situação (espelho exato de `public.situacao_aprovacao`) ────── */ | `src/components/avaliacao/aprovacaoGestor.ts` |
| a. `aprovado` + validação do RH → `concluida_validada`; | `src/components/avaliacao/aprovacaoGestor.ts` |
| • com validação vigente do RH → `concluida_validada`; | `src/components/avaliacao/aprovacaoGestor.ts` |
| * Decidir (aprovar/devolver): SOMENTE o gestor — o RH não substitui (RPC §5). */ | `src/components/avaliacao/aprovacaoGestor.ts` |
| * Mínimo de caracteres da devolução (igual ao `length(v_just) < 10` do SQL). */ | `src/components/avaliacao/aprovacaoGestor.ts` |
| * Justificativa é OBRIGATÓRIA na devolução (regra do fluxo aprovado). */ | `src/components/avaliacao/aprovacaoGestor.ts` |
| * ESCOPO ADMINISTRATIVO apenas para ENCAMINHAMENTO/CONCLUSÃO do registro. | `src/components/avaliacao/aprovacaoGestor.ts` |
| * Papéis efetivos da conta; usados apenas para autorizar a conclusão. */ | `src/components/avaliacao/aprovacaoGestor.ts` |
| regra sobre a lista já carregada — nenhuma fixture nova e nenhuma gravação. | `src/components/avaliacao/aprovacaoGestor.ts` |
| somente de LEITURA e evita que o card resuma o conjunto no último registro. | `src/components/avaliacao/aprovacaoGestor.ts` |
| * Versão da AVALIAÇÃO DO GESTOR — âncora da VALIDAÇÃO do Potencial pelo RH. | `src/components/avaliacao/aprovacaoGestor.ts` |
| do Nine-Box (`consolidarNineBox360`). Comparar a validação com a versão do | `src/components/avaliacao/aprovacaoGestor.ts` |
| * REGRA ÚNICA: o mesmo estado que a fila, o contador e o modal consomem. */ | `src/components/avaliacao/aprovacaoGestor.ts` |
| • MESMAS REGRAS do servidor: a validação do Potencial só vale depois da | `src/components/avaliacao/aprovacaoLocal.ts` |
| validação anterior. | `src/components/avaliacao/aprovacaoLocal.ts` |
| * Validação do Potencial (espelho de `feedbacks_360_validacoes_potencial`). */ | `src/components/avaliacao/aprovacaoLocal.ts` |
| * `colaboradorId::cicloId` → validação vigente do RH (na versão aprovada). */ | `src/components/avaliacao/aprovacaoLocal.ts` |
| * Limpa SOMENTE o armazenamento da vitrine (mocks permanecem intactos). */ | `src/components/avaliacao/aprovacaoLocal.ts` |
| Nova decisão invalida a validação anterior do Potencial (mesma régua do | `src/components/avaliacao/aprovacaoLocal.ts` |
| servidor: a validação vale para a versão aprovada vigente). | `src/components/avaliacao/aprovacaoLocal.ts` |
| gestor) e a validação do Potencial também — como o servidor faz quando a | `src/components/avaliacao/aprovacaoLocal.ts` |
| * RH VALIDA O POTENCIAL na vitrine — SOMENTE depois da aprovação do gestor e | `src/components/avaliacao/aprovacaoLocal.ts` |
| • `versaoValidacao` = versão da AVALIAÇÃO DO GESTOR (âncora da validação, | `src/components/avaliacao/aprovacaoLocal.ts` |
| * Versão da avaliação do GESTOR — âncora da validação do RH. */ | `src/components/avaliacao/aprovacaoLocal.ts` |
| * Regra (a mesma do motor oficial): | `src/components/avaliacao/aprovacaoLocal.ts` |
| registro novo ou reaberto passa a exigir aprovação + validação. | `src/components/avaliacao/aprovacaoLocal.ts` |
| comparação legada decisão × validação. | `src/components/avaliacao/aprovacaoLocal.ts` |
| • a escrita NÃO pode ser feita pelo app separadamente do `UPDATE` de status: | `src/components/avaliacao/auditoriaFeedback.ts` |
| * Recorta apenas os campos que mudaram — é isso que vai para a trilha. | `src/components/avaliacao/auditoriaFeedback.ts` |
| * ── IDEMPOTÊNCIA (regra do plano) ─────────────────────────────────────────── | `src/components/avaliacao/criacaoFeedback.ts` |
| ─── Validação de payload (espelho leve do formulário + da RPC) ───────────── */ | `src/components/avaliacao/criacaoFeedback.ts` |
| * Confere o MÍNIMO que a RPC exige. Não substitui a validação do formulário | `src/components/avaliacao/criacaoFeedback.ts` |
| funções leem SOMENTE campos que já existem nas tabelas reais lidas por | `src/components/avaliacao/desempenhoComum.ts` |
| * Progresso (%) de uma meta. Mesma regra da área: atual ÷ objetivo. Quando não | `src/components/avaliacao/desempenhoComum.ts` |
| * Item em atraso: tem prazo vencido e ainda não está concluído. */ | `src/components/avaliacao/desempenhoComum.ts` |
| * As faixas intermediárias apenas repetem o mesmo acabamento (par | `src/components/avaliacao/desempenhoComum.ts` |
| * Regra do módulo: TODOS os controles executam a ação que prometem, nos DOIS | `src/components/avaliacao/desempenhoDemoStore.ts` |
| arquivos de mock — as fixtures continuam intocadas e são apenas a BASE. | `src/components/avaliacao/desempenhoDemoStore.ts` |
| * Reinicializa SOMENTE o que foi alterado na vitrine (criados, patches e | `src/components/avaliacao/desempenhoDemoStore.ts` |
| … +1594 linhas — lista completa em `context.json` | |
