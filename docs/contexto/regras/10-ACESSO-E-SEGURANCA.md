# 10 · ACESSO E SEGURANÇA — quem pode o quê

> Gerado automaticamente por AI Context Sync v1.3.2 · commit `e75bcac10f` · branch `main` · 2027-01-02 14:11 UTC
> Não edite à mão — regras humanas vão em `manual/`.

## Perfis / roles identificados

`admin`, `assistant`, `auditoria`, `colaborador`, `coordenador`, `dpo`, `gestor`, `granted`, `papel`, `pendente`, `rh`, `role`, `service_role`, `supabase_admin`, `super_admin`, `supervisor`, `user`, `valores`

- Tabelas de perfil/permissão: `controle_acesso`, `dp_user_roles`, `permissao_perfis`, `permissao_recursos`, `permissions`, `role_permissions`, `user_roles`, `ninebox_permissoes_homologacao`
- Colunas de perfil: `auth.users.role` (character varying(255)), `dp_user_roles.role` ("public"."dp_user_role" NOT NULL), `permissao_perfis.is_admin` (boolean DEFAULT false), `permissions.role` ("public"."app_role" NOT NULL), `role_permissions.role` ("text" NOT NULL), `user_roles.role` (public.app_role NOT NULL DEFAULT 'user'), `comissao_percentual_historico.papel` (TEXT NOT NULL), `acesso_papeis.papel` (text not null), `tarefa_papeis_vagos.papel` (text not null)
- Claims do JWT usados em políticas/funções: `role`, `user_metadata`
- Funções usadas dentro de políticas RLS (a regra real está no corpo delas — veja `06`): `acesso_meu_colaborador_id`, `candidatura_na_minha_empresa`, `comissao_pode_ajustar`, `comissao_pode_ver`, `dp_e_gestor_ou_rh`, `dp_has_role`, `empresa_do_colaborador`, `foldername`, `folha_do_colaborador`, `get_auth_empresa_id`, `get_user_empresa_ids`, `get_user_empresas`, `get_user_scope_empresas`, `has_role`, `is_admin`, `jwt`, `pcs_pode_gerir_plano`, `pertence_a_empresa`, `pode_decidir_ajuste_ponto`, `pode_gerir_avaliacoes`, `pode_gerir_config_ponto`, `pode_gerir_pessoas`, `pode_gerir_rh`, `rls_tenant_or_admin`, `role`, `sou_o_colaborador`, `sou_ocupante_do_cargo`, `storage_path_admissao_id`, `storage_path_empresa_id`, `tarefas_meu_colaborador_id`, `tarefas_pode`, `tarefas_pode_na_tarefa`, `tarefas_pode_ver_quadro`, `tem_permissao`, `uid`, `user_belongs_to_empresa`, `user_can_manage_tenant_storage`, `user_empresa_id`

## Matriz tabela × operação → quem pode (derivada das políticas RLS)

| Tabela | RLS | SELECT | INSERT | UPDATE | DELETE |
|---|---|---|---|---|---|
| `_test_ctx` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `acesso_auditoria` | enabled | authenticated: false | — | — | — |
| `acesso_delegacao` | enabled | authenticated: para_colaborador = public.acesso_meu_colaborador_id() or de_colaborador = public.acesso_meu_colaborador_id() | — | — | — |
| `acesso_papeis` | enabled | authenticated: colaborador_id = public.acesso_meu_colaborador_id() | — | — | — |
| `acesso_usuario` | enabled | authenticated: user_id = auth.uid() or auth_user_id = auth.uid()<br>authenticated: time_id is not null and time_id = (select x.time_id from public.acesso_usuario x where x.user_id = auth.uid() or x.auth_user_ | — | authenticated: user_id = auth.uid() or auth_user_id = auth.uid() | — |
| `adiantamentos_salariais` | enabled | authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.sou_o_colaborador(colaborador_id)<br>authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id) | authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id) | authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id) | authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id) |
| `adicionais` | enabled | public: auth.uid() IS NOT NULL<br>authenticated: empresa_id = public.get_auth_empresa_id() | public: auth.uid() IS NOT NULL<br>authenticated: empresa_id = public.get_auth_empresa_id() | public: auth.uid() IS NOT NULL<br>authenticated: empresa_id = public.get_auth_empresa_id() | public: auth.uid() IS NOT NULL<br>authenticated: empresa_id = public.get_auth_empresa_id() |
| `admissao_tokens` | enabled | anon, authenticated: token_hash = encode(extensions.digest(COALESCE( (current_setting('request.headers', true)::jsonb ->> 'x-admissao-token'<br>authenticated: ("admissao_id" IN ( SELECT "admissoes"."id" FROM "public"."admissoes" WHERE ("admissoes"."empresa_id" IN ( SELECT "public"."g | authenticated: ("admissao_id" IN ( SELECT "admissoes"."id" FROM "public"."admissoes" WHERE ("admissoes"."empresa_id" IN ( SELECT "public"."g | authenticated: ("admissao_id" IN ( SELECT "admissoes"."id" FROM "public"."admissoes" WHERE ("admissoes"."empresa_id" IN ( SELECT "public"."g | authenticated: ("admissao_id" IN ( SELECT "admissoes"."id" FROM "public"."admissoes" WHERE ("admissoes"."empresa_id" IN ( SELECT "public"."g |
| `admissoes` | enabled | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: (empresa_id IS NOT NULL AND empresa_id IN (SELECT public.get_user_empresas(auth.uid()))) OR public.is_admin(auth.uid())<br>authenticated: ("empresa_id" IN ( SELECT "public"."get_user_empresas"("auth"."uid"()) AS "get_user_empresas")) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: ("empresa_id" IN ( SELECT "public"."get_user_empresas"("auth"."uid"()) AS "get_user_empresas")) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: ("empresa_id" IN ( SELECT "public"."get_user_empresas"("auth"."uid"()) AS "get_user_empresas")) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: ("empresa_id" IN ( SELECT "public"."get_user_empresas"("auth"."uid"()) AS "get_user_empresas")) |
| `aej_geracoes` | enabled | authenticated: public.has_role(auth.uid(), 'admin'::app_role) OR EXISTS ( SELECT 1 FROM public.user_empresas ue WHERE ue.user_id = auth.uid( | authenticated: public.has_role(auth.uid(), 'admin'::app_role) OR EXISTS ( SELECT 1 FROM public.user_empresas ue WHERE ue.user_id = auth.uid( | — | — |
| `afastamentos` | enabled | authenticated: public.rls_tenant_or_admin(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_pessoas(empresa_id)<br>authenticated: public.sou_o_colaborador(colaborador_id)<br>authenticated: public.pode_gerir_rh(empresa_id) OR public.pode_gerir_pessoas(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.sou_o_colaborador(colaborador_id) | authenticated: public.rls_tenant_or_admin(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id) OR public.pode_gerir_pessoas(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id) | authenticated: public.rls_tenant_or_admin(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id) OR public.pode_gerir_pessoas(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id) | authenticated: public.rls_tenant_or_admin(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id) OR public.pode_gerir_pessoas(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id) |
| `afd_geracoes` | enabled | authenticated: public.has_role(auth.uid(), 'admin'::app_role) OR EXISTS ( SELECT 1 FROM public.user_empresas ue WHERE ue.user_id = auth.uid( | authenticated: public.has_role(auth.uid(), 'admin'::app_role) OR EXISTS ( SELECT 1 FROM public.user_empresas ue WHERE ue.user_id = auth.uid( | — | — |
| `afdt_divergencias` | enabled | authenticated: empresa_id IN (SELECT ue.empresa_id FROM public.user_empresas ue WHERE ue.user_id = auth.uid()) | authenticated: empresa_id IN (SELECT ue.empresa_id FROM public.user_empresas ue WHERE ue.user_id = auth.uid()) | authenticated: empresa_id IN (SELECT ue.empresa_id FROM public.user_empresas ue WHERE ue.user_id = auth.uid()) | authenticated: empresa_id IN (SELECT ue.empresa_id FROM public.user_empresas ue WHERE ue.user_id = auth.uid()) |
| `afdt_importacoes` | enabled | authenticated: empresa_id IN (SELECT ue.empresa_id FROM public.user_empresas ue WHERE ue.user_id = auth.uid()) | authenticated: empresa_id IN (SELECT ue.empresa_id FROM public.user_empresas ue WHERE ue.user_id = auth.uid()) | authenticated: empresa_id IN (SELECT ue.empresa_id FROM public.user_empresas ue WHERE ue.user_id = auth.uid()) | authenticated: empresa_id IN (SELECT ue.empresa_id FROM public.user_empresas ue WHERE ue.user_id = auth.uid()) |
| `afdt_registros_raw` | enabled | authenticated: empresa_id IN (SELECT ue.empresa_id FROM public.user_empresas ue WHERE ue.user_id = auth.uid()) | authenticated: empresa_id IN (SELECT ue.empresa_id FROM public.user_empresas ue WHERE ue.user_id = auth.uid()) | authenticated: empresa_id IN (SELECT ue.empresa_id FROM public.user_empresas ue WHERE ue.user_id = auth.uid()) | authenticated: empresa_id IN (SELECT ue.empresa_id FROM public.user_empresas ue WHERE ue.user_id = auth.uid()) |
| `ajustes_ponto` | enabled | authenticated: colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = ajustes_ponto.colaborador_id AND c.empresa_id = public.get_auth_em<br>authenticated: colaborador_id IN (SELECT p.id FROM public.colaboradores_publicos p WHERE public.pode_gerir_pessoas(p.empresa_id)) OR public. | authenticated: colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = ajustes_ponto.colaborador_id AND c.empresa_id = public.get_auth_em<br>authenticated: colaborador_id IN (SELECT p.id FROM public.colaboradores_publicos p WHERE public.pode_gerir_pessoas(p.empresa_id)) OR public.<br>authenticated: (SELECT public.is_admin(auth.uid()) OR public.has_role(auth.uid(), 'rh'::public.app_role) OR public.has_role(auth.uid(), 'ges | authenticated: colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = ajustes_ponto.colaborador_id AND c.empresa_id = public.get_auth_em<br>authenticated: colaborador_id IN (SELECT p.id FROM public.colaboradores_publicos p WHERE public.pode_gerir_pessoas(p.empresa_id)) OR public. | authenticated: colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = ajustes_ponto.colaborador_id AND c.empresa_id = public.get_auth_em<br>authenticated: colaborador_id IN (SELECT p.id FROM public.colaboradores_publicos p WHERE public.pode_gerir_pessoas(p.empresa_id)) OR public. |
| `anotacoes_colaborador` | enabled | authenticated: public.pode_gerir_pessoas(public.empresa_do_colaborador(colaborador_id))<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = anotacoes_colaborador.colaborador_id AND (public.pode_gerir_rh(c.e<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = anotacoes_colaborador.colaborador_id AND public.pode_gerir_rh(c.em | authenticated: public.pode_gerir_pessoas(public.empresa_do_colaborador(colaborador_id))<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = anotacoes_colaborador.colaborador_id AND (public.pode_gerir_rh(c.e<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = anotacoes_colaborador.colaborador_id AND public.pode_gerir_rh(c.em | authenticated: public.pode_gerir_pessoas(public.empresa_do_colaborador(colaborador_id))<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = anotacoes_colaborador.colaborador_id AND (public.pode_gerir_rh(c.e<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = anotacoes_colaborador.colaborador_id AND public.pode_gerir_rh(c.em | authenticated: public.pode_gerir_pessoas(public.empresa_do_colaborador(colaborador_id))<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = anotacoes_colaborador.colaborador_id AND (public.pode_gerir_rh(c.e<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = anotacoes_colaborador.colaborador_id AND public.pode_gerir_rh(c.em |
| `asos` | enabled | authenticated: public.rls_tenant_or_admin(empresa_id)<br>authenticated: public.sou_o_colaborador(colaborador_id)<br>authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.sou_o_colaborador(colaborador_id) | authenticated: public.rls_tenant_or_admin(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id) | authenticated: public.rls_tenant_or_admin(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id) | authenticated: public.rls_tenant_or_admin(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id) |
| `atrasos` | enabled | public: auth.uid() IS NOT NULL<br>authenticated: empresa_id = public.get_auth_empresa_id() | public: auth.uid() IS NOT NULL<br>authenticated: empresa_id = public.get_auth_empresa_id() | public: auth.uid() IS NOT NULL<br>authenticated: empresa_id = public.get_auth_empresa_id() | public: auth.uid() IS NOT NULL<br>authenticated: empresa_id = public.get_auth_empresa_id() |
| `audit_log` | enabled | authenticated: public.rls_tenant_or_admin(empresa_id)<br>authenticated: user_id = auth.uid()<br>authenticated: user_id = auth.uid()<br>authenticated: empresa_id IS NOT NULL AND public.pode_gerir_rh(empresa_id)<br>authenticated: "public"."is_admin"("auth"."uid"()) | authenticated: user_id = auth.uid() AND ( public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'rh'::public.<br>authenticated: user_id = auth.uid() | — | — |
| `audit_log_unified` | enabled | authenticated: ( public.is_admin(auth.uid()) OR public.tem_permissao(auth.uid(), 'auditoria', 'read') ) AND empresa_id IN (SELECT public.get<br>authenticated: "public"."has_role"("auth"."uid"(), 'admin'::"public"."app_role")<br>service_role: true | service_role: true | service_role: true | service_role: true |
| `audit_log_unified_archive` | enabled | authenticated: ( public.is_admin(auth.uid()) OR public.tem_permissao(auth.uid(), 'auditoria', 'read') ) AND empresa_id IN (SELECT public.get<br>authenticated: "public"."has_role"("auth"."uid"(), 'admin'::"public"."app_role") | — | — | — |
| `audit_log_unified_falhas` | enabled | authenticated: public.has_role(auth.uid(), 'admin') | — | — | — |
| `audit_logs` | enabled | authenticated: user_id = auth.uid()<br>authenticated: empresa_id IN (SELECT get_user_empresas(auth.uid())) OR is_admin(auth.uid()) | authenticated: user_id = auth.uid()<br>authenticated: (("auth"."uid"() = "user_id") AND ("empresa_id" IN ( SELECT "public"."get_user_empresas"("auth"."uid"()) AS "get_user_empresa | authenticated: user_id = auth.uid() | authenticated: user_id = auth.uid() |
| `auditoria` | enabled | public: empresa_id = public.user_empresa_id() AND auth.jwt() ->> 'role' = 'admin'<br>authenticated: empresa_id::uuid IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: public.is_admin(auth.uid()) | authenticated: empresa_id::uuid IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated, anon: false<br>public: usuario_id = auth.uid() | — | — |
| `auditoria_acesso_bancario` | enabled | — | authenticated: user_id IS NULL OR user_id = auth.uid() | — | — |
| `auditoria_contratual` | enabled | — | — | — | — |
| `auditoria_logs` | enabled | authenticated: user_id = auth.uid() OR public.is_admin(auth.uid())<br>authenticated: "public"."has_role"("auth"."uid"(), 'admin'::"public"."app_role") | — | — | — |
| `auth._test_uid` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `auth.audit_log_entries` | enabled | — | — | — | — |
| `auth.custom_oauth_providers` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `auth.flow_state` | enabled | — | — | — | — |
| `auth.identities` | enabled | — | — | — | — |
| `auth.instances` | enabled | — | — | — | — |
| `auth.mfa_amr_claims` | enabled | — | — | — | — |
| `auth.mfa_challenges` | enabled | — | — | — | — |
| `auth.mfa_factors` | enabled | — | — | — | — |
| `auth.oauth_authorizations` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `auth.oauth_client_states` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `auth.oauth_clients` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `auth.oauth_consents` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `auth.one_time_tokens` | enabled | — | — | — | — |
| `auth.refresh_tokens` | enabled | — | — | — | — |
| `auth.saml_providers` | enabled | — | — | — | — |
| `auth.saml_relay_states` | enabled | — | — | — | — |
| `auth.schema_migrations` | enabled | — | — | — | — |
| `auth.sessions` | enabled | — | — | — | — |
| `auth.sso_domains` | enabled | — | — | — | — |
| `auth.sso_providers` | enabled | — | — | — | — |
| `auth.users` | enabled | — | — | — | — |
| `auth.webauthn_challenges` | não encontrado | public: true<br>authenticated: ("user_id" = "auth"."uid"()) | public: true<br>authenticated: ("user_id" = "auth"."uid"()) | public: true<br>authenticated: ("user_id" = "auth"."uid"()) | public: true<br>authenticated: ("user_id" = "auth"."uid"()) |
| `auth.webauthn_credentials` | não encontrado | public: auth.uid() = user_id | public: ("auth"."uid"() = "user_id") | public: auth.uid() = user_id | public: ("auth"."uid"() = "user_id") |
| `auth_gov_br_sessions` | enabled | authenticated: auth.uid() = user_id | — | — | — |
| `automacao_logs` | enabled | authenticated: public.is_admin(auth.uid())<br>public: ("auth"."uid"() IN ( SELECT "user_roles"."user_id" FROM "public"."user_roles" WHERE ("user_roles"."role" = ANY (ARRAY['admin'::"publ | — | — | — |
| `avaliacoes` | enabled | authenticated: empresa_id = public.get_auth_empresa_id() | authenticated: empresa_id = public.get_auth_empresa_id() | authenticated: empresa_id = public.get_auth_empresa_id() | authenticated: empresa_id = public.get_auth_empresa_id() |
| `backup_logs` | enabled | public: auth.uid() IS NOT NULL AND ( (auth.jwt() ->> 'role') = 'super_admin' OR ( (auth.jwt() ->> 'role') IN ('admin', 'rh') AND empresa_id  | public: auth.uid() IS NOT NULL AND (auth.jwt() ->> 'role') IN ('admin', 'super_admin') AND empresa_id = public.user_empresa_id() | — | — |
| `banco_horas` | enabled | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: public.rls_tenant_or_admin(empresa_id)<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = banco_horas.colaborador_id AND c.empresa_id = public.get_auth_empr<br>authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid())) OR public.is_admin(auth.uid())<br>authenticated: public.pode_gerir_rh(COALESCE(empresa_id, (SELECT c.empresa_id FROM public.colaboradores c WHERE c.id = banco_horas.colaborad | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: public.rls_tenant_or_admin(empresa_id)<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = banco_horas.colaborador_id AND c.empresa_id = public.get_auth_empr<br>authenticated: public.pode_gerir_rh(COALESCE(empresa_id, (SELECT c.empresa_id FROM public.colaboradores c WHERE c.id = banco_horas.colaborad | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: public.rls_tenant_or_admin(empresa_id)<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = banco_horas.colaborador_id AND c.empresa_id = public.get_auth_empr<br>authenticated: public.pode_gerir_rh(COALESCE(empresa_id, (SELECT c.empresa_id FROM public.colaboradores c WHERE c.id = banco_horas.colaborad | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: public.rls_tenant_or_admin(empresa_id)<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = banco_horas.colaborador_id AND c.empresa_id = public.get_auth_empr<br>authenticated: public.pode_gerir_rh(COALESCE(empresa_id, (SELECT c.empresa_id FROM public.colaboradores c WHERE c.id = banco_horas.colaborad |
| `banco_horas_config` | enabled | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid())) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid())) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid())) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid())) |
| `batidas_ponto` | enabled | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid())) OR public.is_admin(auth.uid())<br>authenticated: public.pode_gerir_rh(empresa_id) OR public.is_admin(auth.uid()) OR public.pode_gerir_pessoas(empresa_id) OR public.sou_o_cola | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid())) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid())) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid())) |
| `beneficiarios_plano` | enabled | authenticated: public.sou_o_colaborador(colaborador_id)<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = beneficiarios_plano.colaborador_id AND public.pode_gerir_rh(c.empr<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = beneficiarios_plano.colaborador_id AND public.pode_gerir_rh(c.empr<br>authenticated: public.sou_o_colaborador(colaborador_id) | authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = beneficiarios_plano.colaborador_id AND public.pode_gerir_rh(c.empr<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = beneficiarios_plano.colaborador_id AND public.pode_gerir_rh(c.empr | authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = beneficiarios_plano.colaborador_id AND public.pode_gerir_rh(c.empr<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = beneficiarios_plano.colaborador_id AND public.pode_gerir_rh(c.empr | authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = beneficiarios_plano.colaborador_id AND public.pode_gerir_rh(c.empr<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = beneficiarios_plano.colaborador_id AND public.pode_gerir_rh(c.empr |
| `beneficiarios_seguro` | enabled | authenticated: colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid()))) | authenticated: colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid()))) | authenticated: colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid()))) | authenticated: colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid()))) |
| `beneficio_arquivos` | enabled | authenticated: ("empresa_id" IN ( SELECT "public"."get_user_empresas"("auth"."uid"()) AS "get_user_empresas")) | authenticated: ("empresa_id" IN ( SELECT "public"."get_user_empresas"("auth"."uid"()) AS "get_user_empresas")) | authenticated: ("empresa_id" IN ( SELECT "public"."get_user_empresas"("auth"."uid"()) AS "get_user_empresas")) | authenticated: ("empresa_id" IN ( SELECT "public"."get_user_empresas"("auth"."uid"()) AS "get_user_empresas")) |
| `beneficio_movimentacoes` | enabled | public: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = beneficio_movimentacoes.colaborador_id AND public.pertence_a_empresa(c.em<br>authenticated: (EXISTS ( SELECT 1 FROM "public"."colaboradores" "c" WHERE (("c"."id" = "beneficio_movimentacoes"."colaborador_id") AND ("c". | public: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = beneficio_movimentacoes.colaborador_id AND public.pertence_a_empresa(c.em<br>authenticated: (EXISTS ( SELECT 1 FROM "public"."colaboradores" "c" WHERE (("c"."id" = "beneficio_movimentacoes"."colaborador_id") AND ("c". | public: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = beneficio_movimentacoes.colaborador_id AND public.pertence_a_empresa(c.em<br>authenticated: (EXISTS ( SELECT 1 FROM "public"."colaboradores" "c" WHERE (("c"."id" = "beneficio_movimentacoes"."colaborador_id") AND ("c". | public: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = beneficio_movimentacoes.colaborador_id AND public.pertence_a_empresa(c.em<br>authenticated: (EXISTS ( SELECT 1 FROM "public"."colaboradores" "c" WHERE (("c"."id" = "beneficio_movimentacoes"."colaborador_id") AND ("c". |
| `beneficio_regras_elegibilidade` | enabled | public: empresa_id IS NULL OR public.pertence_a_empresa(empresa_id)<br>authenticated: ("empresa_id" IN ( SELECT "public"."get_user_empresas"("auth"."uid"()) AS "get_user_empresas")) | public: empresa_id IS NULL OR public.pertence_a_empresa(empresa_id)<br>authenticated: public.is_admin(auth.uid()) OR public.pode_gerir_rh(empresa_id)<br>authenticated: ("empresa_id" IN ( SELECT "public"."get_user_empresas"("auth"."uid"()) AS "get_user_empresas")) | public: empresa_id IS NULL OR public.pertence_a_empresa(empresa_id)<br>authenticated: public.is_admin(auth.uid()) OR public.pode_gerir_rh(empresa_id)<br>authenticated: ("empresa_id" IN ( SELECT "public"."get_user_empresas"("auth"."uid"()) AS "get_user_empresas")) | public: empresa_id IS NULL OR public.pertence_a_empresa(empresa_id)<br>authenticated: public.is_admin(auth.uid()) OR public.pode_gerir_rh(empresa_id)<br>authenticated: ("empresa_id" IN ( SELECT "public"."get_user_empresas"("auth"."uid"()) AS "get_user_empresas")) |
| `beneficio_utilizacao` | enabled | public: (EXISTS ( SELECT 1 FROM ("public"."beneficios_colaborador" "bc" JOIN "public"."colaboradores" "c" ON (("bc"."colaborador_id" = "c"." | — | — | — |
| `beneficios` | enabled | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: public.rls_tenant_or_admin(empresa_id)<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = beneficios.colaborador_id AND c.empresa_id = public.get_auth_empre<br>public: ("empresa_id" IN ( SELECT "user_empresas"."empresa_id" FROM "public"."user_empresas" WHERE ("user_empresas"."user_id" = "auth"."uid" | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: public.rls_tenant_or_admin(empresa_id)<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = beneficios.colaborador_id AND c.empresa_id = public.get_auth_empre<br>public: ("empresa_id" IN ( SELECT "user_empresas"."empresa_id" FROM "public"."user_empresas" WHERE ("user_empresas"."user_id" = "auth"."uid" | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: public.rls_tenant_or_admin(empresa_id)<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = beneficios.colaborador_id AND c.empresa_id = public.get_auth_empre<br>public: ("empresa_id" IN ( SELECT "user_empresas"."empresa_id" FROM "public"."user_empresas" WHERE ("user_empresas"."user_id" = "auth"."uid" | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: public.rls_tenant_or_admin(empresa_id)<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = beneficios.colaborador_id AND c.empresa_id = public.get_auth_empre<br>public: ("empresa_id" IN ( SELECT "user_empresas"."empresa_id" FROM "public"."user_empresas" WHERE ("user_empresas"."user_id" = "auth"."uid" |
| `beneficios_colaborador` | enabled | authenticated: ("colaborador_id" IN ( SELECT "colaboradores"."id" FROM "public"."colaboradores" WHERE ("colaboradores"."empresa_id" IN ( SEL | authenticated: ("colaborador_id" IN ( SELECT "colaboradores"."id" FROM "public"."colaboradores" WHERE ("colaboradores"."empresa_id" IN ( SEL | authenticated: ("colaborador_id" IN ( SELECT "colaboradores"."id" FROM "public"."colaboradores" WHERE ("colaboradores"."empresa_id" IN ( SEL | authenticated: ("colaborador_id" IN ( SELECT "colaboradores"."id" FROM "public"."colaboradores" WHERE ("colaboradores"."empresa_id" IN ( SEL |
| `beneficios_colaboradores` | enabled | public: (EXISTS ( SELECT 1 FROM "public"."colaboradores" "c" WHERE (("c"."id" = "beneficios_colaboradores"."colaborador_id") AND ("c"."empre | public: (EXISTS ( SELECT 1 FROM "public"."colaboradores" "c" WHERE (("c"."id" = "beneficios_colaboradores"."colaborador_id") AND ("c"."empre | public: (EXISTS ( SELECT 1 FROM "public"."colaboradores" "c" WHERE (("c"."id" = "beneficios_colaboradores"."colaborador_id") AND ("c"."empre | public: (EXISTS ( SELECT 1 FROM "public"."colaboradores" "c" WHERE (("c"."id" = "beneficios_colaboradores"."colaborador_id") AND ("c"."empre |
| `beneficios_elegibilidade` | enabled | public: auth.role() = 'authenticated' | public: auth.role() = 'authenticated' | public: auth.role() = 'authenticated' | — |
| `beneficios_movimentacoes` | enabled | public: auth.role() = 'authenticated' | public: auth.role() = 'authenticated' | public: auth.role() = 'authenticated' | — |
| `bitrix24_config` | enabled | authenticated: "public"."is_admin"("auth"."uid"()) | authenticated: "public"."is_admin"("auth"."uid"()) | authenticated: "public"."is_admin"("auth"."uid"()) | authenticated: "public"."is_admin"("auth"."uid"()) |
| `bitrix24_sync_logs` | enabled | authenticated: "public"."is_admin"("auth"."uid"()) | authenticated: auth.uid() IS NOT NULL<br>authenticated: public.is_admin(auth.uid()) | — | — |
| `blocked_ips` | enabled | authenticated: "public"."is_admin"("auth"."uid"()) | authenticated: "public"."is_admin"("auth"."uid"()) | authenticated: "public"."is_admin"("auth"."uid"()) | authenticated: "public"."is_admin"("auth"."uid"()) |
| `cache_tabelas` | enabled | public: auth.role() = 'authenticated' | public: auth.role() = 'authenticated' | public: auth.role() = 'authenticated' | — |
| `campos_customizados` | enabled | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: public.rls_tenant_or_admin(empresa_id) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: public.rls_tenant_or_admin(empresa_id) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: public.rls_tenant_or_admin(empresa_id) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: public.rls_tenant_or_admin(empresa_id) |
| `canal_etica` | enabled | authenticated: public.rls_tenant_or_admin(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id) | authenticated: public.rls_tenant_or_admin(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: empresa_id IS NULL OR public.pertence_a_empresa(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id) | authenticated: public.rls_tenant_or_admin(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id) | authenticated: public.rls_tenant_or_admin(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.is_admin(auth.uid())<br>authenticated: public.pode_gerir_rh(empresa_id) |
| `candidatos` | enabled | authenticated: ("empresa_id" IN ( SELECT "public"."get_user_empresas"("auth"."uid"()) AS "get_user_empresas")) | authenticated: ("empresa_id" IN ( SELECT "public"."get_user_empresas"("auth"."uid"()) AS "get_user_empresas")) | authenticated: ("empresa_id" IN ( SELECT "public"."get_user_empresas"("auth"."uid"()) AS "get_user_empresas")) | authenticated: ("empresa_id" IN ( SELECT "public"."get_user_empresas"("auth"."uid"()) AS "get_user_empresas")) |
| `candidaturas` | enabled | authenticated: EXISTS (SELECT 1 FROM public.vagas v WHERE v.id = candidaturas.vaga_id AND v.empresa_id IN (SELECT public.get_user_empresas(a<br>authenticated: EXISTS ( SELECT 1 FROM public.vagas v WHERE v.id = candidaturas.vaga_id AND v.empresa_id = public.get_auth_empresa_id() )<br>authenticated: public.vejo_candidatos_da_vaga(vaga_id) | authenticated: EXISTS (SELECT 1 FROM public.vagas v WHERE v.id = candidaturas.vaga_id AND v.empresa_id IN (SELECT public.get_user_empresas(a<br>authenticated: EXISTS ( SELECT 1 FROM public.vagas v WHERE v.id = candidaturas.vaga_id AND v.empresa_id = public.get_auth_empresa_id() )<br>authenticated: public.vejo_candidatos_da_vaga(vaga_id) | authenticated: EXISTS (SELECT 1 FROM public.vagas v WHERE v.id = candidaturas.vaga_id AND v.empresa_id IN (SELECT public.get_user_empresas(a<br>authenticated: EXISTS ( SELECT 1 FROM public.vagas v WHERE v.id = candidaturas.vaga_id AND v.empresa_id = public.get_auth_empresa_id() )<br>authenticated: public.vejo_candidatos_da_vaga(vaga_id) | authenticated: EXISTS (SELECT 1 FROM public.vagas v WHERE v.id = candidaturas.vaga_id AND v.empresa_id IN (SELECT public.get_user_empresas(a<br>authenticated: EXISTS ( SELECT 1 FROM public.vagas v WHERE v.id = candidaturas.vaga_id AND v.empresa_id = public.get_auth_empresa_id() )<br>authenticated: public.vejo_candidatos_da_vaga(vaga_id) |
| `cargo_faixas_salariais` | enabled | public: EXISTS ( SELECT 1 FROM public.cargos cg WHERE cg.id = cargo_faixas_salariais.cargo_id AND (cg.empresa_id IS NULL OR public.pertence_<br>authenticated: (EXISTS ( SELECT 1 FROM "public"."cargos" "g" WHERE (("g"."id" = "cargo_faixas_salariais"."cargo_id") AND ("g"."empresa_id" I | public: EXISTS ( SELECT 1 FROM public.cargos cg WHERE cg.id = cargo_faixas_salariais.cargo_id AND (cg.empresa_id IS NULL OR public.pertence_<br>authenticated: (EXISTS ( SELECT 1 FROM "public"."cargos" "g" WHERE (("g"."id" = "cargo_faixas_salariais"."cargo_id") AND ("g"."empresa_id" I | public: EXISTS ( SELECT 1 FROM public.cargos cg WHERE cg.id = cargo_faixas_salariais.cargo_id AND (cg.empresa_id IS NULL OR public.pertence_<br>authenticated: (EXISTS ( SELECT 1 FROM "public"."cargos" "g" WHERE (("g"."id" = "cargo_faixas_salariais"."cargo_id") AND ("g"."empresa_id" I | public: EXISTS ( SELECT 1 FROM public.cargos cg WHERE cg.id = cargo_faixas_salariais.cargo_id AND (cg.empresa_id IS NULL OR public.pertence_<br>authenticated: (EXISTS ( SELECT 1 FROM "public"."cargos" "g" WHERE (("g"."id" = "cargo_faixas_salariais"."cargo_id") AND ("g"."empresa_id" I |
| `cargos` | enabled | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: public.rls_tenant_or_admin(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id) OR public.sou_ocupante_do_cargo(id) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: public.rls_tenant_or_admin(empresa_id) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: public.rls_tenant_or_admin(empresa_id) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: public.rls_tenant_or_admin(empresa_id) |
| `cargos_substitutos` | forced | authenticated: public.pode_gerir_pessoas(empresa_id) | authenticated: public.pode_gerir_rh(empresa_id) | authenticated: public.pode_gerir_rh(empresa_id) | authenticated: public.pode_gerir_rh(empresa_id) |
| `cas` | enabled | authenticated: empresa_id = public.get_auth_empresa_id() | authenticated: empresa_id = public.get_auth_empresa_id() | authenticated: empresa_id = public.get_auth_empresa_id() | authenticated: empresa_id = public.get_auth_empresa_id() |
| `catalogo_cursos` | enabled | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid())) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid())) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid())) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid())) |
| `catalogo_infracoes` | enabled | authenticated: empresa_id IN (SELECT get_user_empresas(auth.uid())) | authenticated: empresa_id IN (SELECT get_user_empresas(auth.uid())) | authenticated: empresa_id IN (SELECT get_user_empresas(auth.uid())) | authenticated: empresa_id IN (SELECT get_user_empresas(auth.uid())) |
| `categorias_trabalhador` | enabled | authenticated: true | — | — | — |
| `cbo` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `centros_custo` | enabled | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid())) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid())) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid())) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid())) |
| `certificados_digitais` | enabled | authenticated: public.rls_tenant_or_admin(empresa_id)<br>authenticated: ("empresa_id" IN ( SELECT "public"."get_user_empresas"("auth"."uid"()) AS "get_user_empresas")) | authenticated: public.rls_tenant_or_admin(empresa_id)<br>authenticated: ("empresa_id" IN ( SELECT "public"."get_user_empresas"("auth"."uid"()) AS "get_user_empresas")) | authenticated: public.rls_tenant_or_admin(empresa_id)<br>authenticated: ("empresa_id" IN ( SELECT "public"."get_user_empresas"("auth"."uid"()) AS "get_user_empresas")) | authenticated: public.rls_tenant_or_admin(empresa_id)<br>authenticated: ("empresa_id" IN ( SELECT "public"."get_user_empresas"("auth"."uid"()) AS "get_user_empresas")) |
| `chave_mestra_alvo` | enabled | — | — | — | — |
| `chave_mestra_registro` | enabled | — | — | — | — |
| `ciclos_avaliacao` | enabled | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid())) | authenticated: empresa_id in (select public.get_user_empresas(auth.uid())) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid())) | authenticated: empresa_id in (select public.get_user_empresas(auth.uid())) |
| `cid10` | enabled | authenticated: true<br>authenticated: true | — | — | — |
| `ciencia_rate_limits` | enabled | authenticated: "public"."has_role"("auth"."uid"(), 'admin'::"public"."app_role") | — | — | — |
| `clinicas_partners` | enabled | authenticated: EXISTS ( SELECT 1 FROM public.user_empresas ue WHERE ue.user_id = auth.uid() AND ue.empresa_id = clinicas_partners.empresa_id<br>authenticated: (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'rh'::app_role)) AND EXISTS ( SELECT 1 FROM pu | authenticated: (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'rh'::app_role)) AND EXISTS ( SELECT 1 FROM pu<br>authenticated: (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'rh'::app_role)) AND EXISTS ( SELECT 1 FROM pu | authenticated: (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'rh'::app_role)) AND EXISTS ( SELECT 1 FROM pu<br>authenticated: (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'rh'::app_role)) AND EXISTS ( SELECT 1 FROM pu | authenticated: (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'rh'::app_role)) AND EXISTS ( SELECT 1 FROM pu<br>authenticated: (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'rh'::app_role)) AND EXISTS ( SELECT 1 FROM pu |
| `clinicas_partners_horarios` | enabled | authenticated: EXISTS ( SELECT 1 FROM public.clinicas_partners c JOIN public.user_empresas ue ON ue.empresa_id = c.empresa_id WHERE c.id = c | authenticated: EXISTS ( SELECT 1 FROM public.clinicas_partners c JOIN public.user_empresas ue ON ue.empresa_id = c.empresa_id WHERE c.id = c | authenticated: EXISTS ( SELECT 1 FROM public.clinicas_partners c JOIN public.user_empresas ue ON ue.empresa_id = c.empresa_id WHERE c.id = c<br>authenticated: EXISTS (SELECT 1 FROM public.clinicas_partners c WHERE c.id = clinica_id AND public.pode_gerir_rh(c.empresa_id)) | authenticated: EXISTS ( SELECT 1 FROM public.clinicas_partners c JOIN public.user_empresas ue ON ue.empresa_id = c.empresa_id WHERE c.id = c<br>authenticated: EXISTS (SELECT 1 FROM public.clinicas_partners c WHERE c.id = clinica_id AND public.pode_gerir_rh(c.empresa_id)) |
| `clinicas_partners_servicos` | enabled | authenticated: EXISTS ( SELECT 1 FROM public.clinicas_partners c JOIN public.user_empresas ue ON ue.empresa_id = c.empresa_id WHERE c.id = c | authenticated: EXISTS ( SELECT 1 FROM public.clinicas_partners c JOIN public.user_empresas ue ON ue.empresa_id = c.empresa_id WHERE c.id = c | authenticated: EXISTS ( SELECT 1 FROM public.clinicas_partners c JOIN public.user_empresas ue ON ue.empresa_id = c.empresa_id WHERE c.id = c<br>authenticated: EXISTS (SELECT 1 FROM public.clinicas_partners c WHERE c.id = clinica_id AND public.pode_gerir_rh(c.empresa_id)) | authenticated: EXISTS ( SELECT 1 FROM public.clinicas_partners c JOIN public.user_empresas ue ON ue.empresa_id = c.empresa_id WHERE c.id = c<br>authenticated: EXISTS (SELECT 1 FROM public.clinicas_partners c WHERE c.id = clinica_id AND public.pode_gerir_rh(c.empresa_id)) |
| `cnab_configuracoes` | enabled | authenticated: ("empresa_id" IN ( SELECT "public"."get_user_empresas"("auth"."uid"()) AS "get_user_empresas")) | authenticated: ("empresa_id" IN ( SELECT "public"."get_user_empresas"("auth"."uid"()) AS "get_user_empresas")) | authenticated: ("empresa_id" IN ( SELECT "public"."get_user_empresas"("auth"."uid"()) AS "get_user_empresas")) | authenticated: ("empresa_id" IN ( SELECT "public"."get_user_empresas"("auth"."uid"()) AS "get_user_empresas")) |
| `cnab_itens` | enabled | authenticated: EXISTS (SELECT 1 FROM public.cnab_remessas r WHERE r.id = cnab_itens.remessa_id AND public.pode_gerir_rh(r.empresa_id))<br>authenticated: EXISTS (SELECT 1 FROM public.cnab_remessas r WHERE r.id = cnab_itens.remessa_id AND public.pode_gerir_rh(r.empresa_id))<br>authenticated: EXISTS ( SELECT 1 FROM public.cnab_remessas r WHERE r.id = cnab_itens.remessa_id AND public.pode_gerir_rh(r.empresa_id) )<br>authenticated: EXISTS ( SELECT 1 FROM public.cnab_remessas r WHERE r.id = cnab_itens.remessa_id AND public.pode_gerir_rh(r.empresa_id) )<br>authenticated: EXISTS ( SELECT 1 FROM public.cnab_remessas r WHERE r.id = cnab_itens.remessa_id AND public.pode_gerir_rh(r.empresa_id) ) | authenticated: EXISTS (SELECT 1 FROM public.cnab_remessas r WHERE r.id = cnab_itens.remessa_id AND public.pode_gerir_rh(r.empresa_id))<br>authenticated: EXISTS ( SELECT 1 FROM public.cnab_remessas r WHERE r.id = cnab_itens.remessa_id AND public.pode_gerir_rh(r.empresa_id) )<br>authenticated: EXISTS ( SELECT 1 FROM public.cnab_remessas r WHERE r.id = cnab_itens.remessa_id AND public.pode_gerir_rh(r.empresa_id) ) | authenticated: EXISTS (SELECT 1 FROM public.cnab_remessas r WHERE r.id = cnab_itens.remessa_id AND public.pode_gerir_rh(r.empresa_id))<br>authenticated: EXISTS ( SELECT 1 FROM public.cnab_remessas r WHERE r.id = cnab_itens.remessa_id AND public.pode_gerir_rh(r.empresa_id) )<br>authenticated: EXISTS ( SELECT 1 FROM public.cnab_remessas r WHERE r.id = cnab_itens.remessa_id AND public.pode_gerir_rh(r.empresa_id) ) | authenticated: EXISTS (SELECT 1 FROM public.cnab_remessas r WHERE r.id = cnab_itens.remessa_id AND public.pode_gerir_rh(r.empresa_id))<br>authenticated: EXISTS ( SELECT 1 FROM public.cnab_remessas r WHERE r.id = cnab_itens.remessa_id AND public.pode_gerir_rh(r.empresa_id) )<br>authenticated: EXISTS ( SELECT 1 FROM public.cnab_remessas r WHERE r.id = cnab_itens.remessa_id AND public.pode_gerir_rh(r.empresa_id) ) |
| `cnab_remessas` | enabled | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: public.pode_gerir_rh(empresa_id) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: public.pode_gerir_rh(empresa_id) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: public.pode_gerir_rh(empresa_id) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: public.pode_gerir_rh(empresa_id) |
| `cnab_sequencias` | enabled | — | — | — | — |
| `cnae` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `colaborador_beneficios` | enabled | authenticated: colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))<br>authenticated: empresa_id IN (SELECT empresa_id FROM public.user_empresas WHERE user_id = auth.uid())<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores AS c WHERE c.id = colaborador_beneficios.colaborador_id AND c.empresa_id IN (SELE | authenticated: colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))<br>authenticated: empresa_id IN (SELECT empresa_id FROM public.user_empresas WHERE user_id = auth.uid()) | authenticated: colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))<br>authenticated: empresa_id IN (SELECT empresa_id FROM public.user_empresas WHERE user_id = auth.uid()) | authenticated: colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))<br>authenticated: empresa_id IN (SELECT empresa_id FROM public.user_empresas WHERE user_id = auth.uid()) |
| `colaborador_cargos_historico` | forced | authenticated: public.pode_gerir_rh(empresa_id) OR public.sou_o_colaborador(colaborador_id) | — | — | — |
| `colaborador_lotacoes` | enabled | authenticated: public.rls_tenant_or_admin(empresa_id) | authenticated: public.rls_tenant_or_admin(empresa_id) | authenticated: public.rls_tenant_or_admin(empresa_id) | authenticated: public.rls_tenant_or_admin(empresa_id) |
| `colaboradores` | enabled | public: empresa_id = public.user_empresa_id()<br>authenticated: true<br>authenticated: public.pode_gerir_pessoas(empresa_id)<br>authenticated: user_id = auth.uid()<br>authenticated: empresa_id = public.get_auth_empresa_id()<br>authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pertence_a_empresa(empresa_id)<br>authenticated: user_id = auth.uid()<br>authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.sou_o_colaborador(id) | authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id) | authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id) | authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id) |
| `colaboradores_conferencia` | forced | authenticated: public.pode_gerir_rh(empresa_id) | — | — | — |
| `colaboradores_historico` | enabled | public: auth.role() = 'authenticated' | public: auth.role() = 'authenticated' | public: auth.role() = 'authenticated' | — |
| `colaboradores_pin` | enabled | — | — | — | — |
| `colaboradores_pin_origem` | enabled | — | — | — | — |
| `comissao_destinos` | forced | authenticated: public.pode_gerir_rh(empresa_id) | authenticated: public.pode_gerir_rh(empresa_id) | authenticated: public.pode_gerir_rh(empresa_id) | authenticated: public.pode_gerir_rh(empresa_id) |
| `comissao_percentual_autorizados` | forced | authenticated: public.comissao_pode_ajustar(empresa_id) OR public.pode_gerir_rh(empresa_id) | — | — | — |
| `comissao_percentual_historico` | forced | authenticated: public.comissao_pode_ajustar(empresa_id) OR public.pode_gerir_rh(empresa_id) | — | — | — |
| `comissao_regras` | forced | authenticated: public.comissao_pode_ajustar(empresa_id) OR public.pode_gerir_rh(empresa_id) | — | — | — |
| `comissoes` | enabled | authenticated: empresa_id = public.get_auth_empresa_id()<br>authenticated: empresa_id = public.get_auth_empresa_id() | authenticated: empresa_id = public.get_auth_empresa_id()<br>authenticated: empresa_id = public.get_auth_empresa_id() | authenticated: empresa_id = public.get_auth_empresa_id()<br>authenticated: empresa_id = public.get_auth_empresa_id() | authenticated: empresa_id = public.get_auth_empresa_id()<br>authenticated: empresa_id = public.get_auth_empresa_id() |
| `competencias_config` | enabled | public: empresa_id IS NULL OR public.pertence_a_empresa(empresa_id)<br>authenticated: ("empresa_id" IN ( SELECT "public"."get_user_empresas"("auth"."uid"()) AS "get_user_empresas")) | public: empresa_id IS NULL OR public.pertence_a_empresa(empresa_id)<br>authenticated: public.is_admin(auth.uid()) OR public.pode_gerir_pessoas(empresa_id)<br>authenticated: ("empresa_id" IN ( SELECT "public"."get_user_empresas"("auth"."uid"()) AS "get_user_empresas")) | public: empresa_id IS NULL OR public.pertence_a_empresa(empresa_id)<br>authenticated: public.is_admin(auth.uid()) OR public.pode_gerir_pessoas(empresa_id)<br>authenticated: ("empresa_id" IN ( SELECT "public"."get_user_empresas"("auth"."uid"()) AS "get_user_empresas")) | public: empresa_id IS NULL OR public.pertence_a_empresa(empresa_id)<br>authenticated: public.is_admin(auth.uid()) OR public.pode_gerir_pessoas(empresa_id)<br>authenticated: ("empresa_id" IN ( SELECT "public"."get_user_empresas"("auth"."uid"()) AS "get_user_empresas")) |
| `competencias_matriz` | enabled | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid())) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid())) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid())) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid())) |
| `comunicados` | enabled | authenticated: public.rls_tenant_or_admin(empresa_id)<br>authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid())) | authenticated: public.rls_tenant_or_admin(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id) | authenticated: public.rls_tenant_or_admin(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id) | authenticated: public.rls_tenant_or_admin(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id) |
| `comunicados_leituras` | enabled | authenticated: usuario_id = auth.uid() AND EXISTS ( SELECT 1 FROM public.comunicados c WHERE c.id = comunicado_id AND c.empresa_id IN (SELEC<br>authenticated: comunicado_id IN ( SELECT id FROM public.comunicados WHERE empresa_id IN (SELECT public.get_user_empresa_ids()) ) | authenticated: usuario_id = auth.uid() AND EXISTS ( SELECT 1 FROM public.comunicados c WHERE c.id = comunicado_id AND c.empresa_id IN (SELEC<br>authenticated: comunicado_id IN ( SELECT id FROM public.comunicados WHERE empresa_id IN (SELECT public.get_user_empresa_ids()) ) | authenticated: usuario_id = auth.uid() AND EXISTS ( SELECT 1 FROM public.comunicados c WHERE c.id = comunicado_id AND c.empresa_id IN (SELEC<br>authenticated: comunicado_id IN ( SELECT id FROM public.comunicados WHERE empresa_id IN (SELECT public.get_user_empresa_ids()) ) | authenticated: usuario_id = auth.uid() AND EXISTS ( SELECT 1 FROM public.comunicados c WHERE c.id = comunicado_id AND c.empresa_id IN (SELEC<br>authenticated: comunicado_id IN ( SELECT id FROM public.comunicados WHERE empresa_id IN (SELECT public.get_user_empresa_ids()) ) |
| `condicoes_ingresso` | enabled | authenticated: true | — | — | — |
| `config_afastamentos` | enabled | authenticated: empresa_id = public.get_auth_empresa_id()<br>authenticated: true | — | — | — |
| `config_alertas_indicadores` | enabled | authenticated: true | authenticated: "public"."is_admin"("auth"."uid"()) | authenticated: "public"."is_admin"("auth"."uid"()) | authenticated: public.is_admin(auth.uid()) |
| `config_retencao` | enabled | authenticated: public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'rh'::public.app_role) | — | — | — |
| `configuracoes` | enabled | authenticated: "public"."is_admin"("auth"."uid"()) | authenticated: "public"."is_admin"("auth"."uid"()) | authenticated: "public"."is_admin"("auth"."uid"()) | authenticated: public.is_admin(auth.uid()) |
| `configuracoes_alertas` | enabled | authenticated: (EXISTS ( SELECT 1 FROM "public"."user_roles" WHERE (("user_roles"."user_id" = "auth"."uid"()) AND (("user_roles"."role")::"t | authenticated: (EXISTS ( SELECT 1 FROM "public"."user_roles" WHERE (("user_roles"."user_id" = "auth"."uid"()) AND (("user_roles"."role")::"t | authenticated: (EXISTS ( SELECT 1 FROM "public"."user_roles" WHERE (("user_roles"."user_id" = "auth"."uid"()) AND (("user_roles"."role")::"t | authenticated: (EXISTS ( SELECT 1 FROM "public"."user_roles" WHERE (("user_roles"."user_id" = "auth"."uid"()) AND (("user_roles"."role")::"t |
| `configuracoes_esocial` | enabled | authenticated: public.rls_tenant_or_admin(empresa_id)<br>authenticated: public.rls_tenant_or_admin(empresa_id)<br>public: ("auth"."uid"() IN ( SELECT "user_empresas"."user_id" FROM "public"."user_empresas" WHERE ("user_empresas"."empresa_id" = "configura | authenticated: public.rls_tenant_or_admin(empresa_id)<br>public: ("auth"."uid"() IN ( SELECT "user_empresas"."user_id" FROM "public"."user_empresas" WHERE ("user_empresas"."empresa_id" = "configura | authenticated: public.rls_tenant_or_admin(empresa_id)<br>public: ("auth"."uid"() IN ( SELECT "user_empresas"."user_id" FROM "public"."user_empresas" WHERE ("user_empresas"."empresa_id" = "configura | authenticated: public.rls_tenant_or_admin(empresa_id)<br>public: ("auth"."uid"() IN ( SELECT "user_empresas"."user_id" FROM "public"."user_empresas" WHERE ("user_empresas"."empresa_id" = "configura |
| `configuracoes_intervalo` | enabled | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid())) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid())) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid())) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid())) |
| `configuracoes_ponto` | enabled | authenticated: public.rls_tenant_or_admin(empresa_id)<br>public: public.pertence_a_empresa(empresa_id)<br>authenticated: ("empresa_id" IN ( SELECT "public"."get_user_empresas"("auth"."uid"()) AS "get_user_empresas")) | authenticated: public.pertence_a_empresa(empresa_id) AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'rh'))<br>authenticated: public.pode_gerir_config_ponto(empresa_id) | authenticated: public.pode_gerir_config_ponto(empresa_id)<br>authenticated: (("empresa_id" IN ( SELECT "public"."get_user_empresas"("auth"."uid"()) AS "get_user_empresas")) AND "public"."is_admin"("aut | — |
| `conformidade_ponto_logs` | enabled | public: empresa_id IS NULL OR public.pertence_a_empresa(empresa_id)<br>authenticated: (SELECT COALESCE(public.is_admin(auth.uid()), false) OR COALESCE(public.has_role(auth.uid(), 'rh'::public.app_role), false))<br>authenticated: ("empresa_id" IN ( SELECT "public"."get_user_empresas"("auth"."uid"()) AS "get_user_empresas")) | — | — | — |
| `contabilidade_contatos` | enabled | authenticated: public.user_belongs_to_empresa(auth.uid(), empresa_id) | authenticated: public.user_belongs_to_empresa(auth.uid(), empresa_id) | authenticated: public.user_belongs_to_empresa(auth.uid(), empresa_id) | authenticated: public.user_belongs_to_empresa(auth.uid(), empresa_id) |
| `contabilidade_mensagens` | enabled | authenticated: public.user_belongs_to_empresa(auth.uid(), empresa_id) | authenticated: public.user_belongs_to_empresa(auth.uid(), empresa_id) | authenticated: public.user_belongs_to_empresa(auth.uid(), empresa_id) | authenticated: public.user_belongs_to_empresa(auth.uid(), empresa_id) |
| `contabilidade_threads` | enabled | authenticated: public.user_belongs_to_empresa(auth.uid(), empresa_id) | authenticated: public.user_belongs_to_empresa(auth.uid(), empresa_id) | authenticated: public.user_belongs_to_empresa(auth.uid(), empresa_id) | authenticated: public.user_belongs_to_empresa(auth.uid(), empresa_id) |
| `contas_bancarias` | enabled | authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = contas_bancarias.colaborador_id AND public.rls_tenant_or_admin(c.e<br>authenticated: public.sou_o_colaborador(colaborador_id)<br>authenticated: public.pode_gerir_rh(empresa_id) OR public.is_admin(auth.uid())<br>authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.sou_o_colaborador(colaborador_id) | authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = contas_bancarias.colaborador_id AND public.rls_tenant_or_admin(c.e<br>authenticated: public.pode_gerir_rh(empresa_id) OR public.is_admin(auth.uid())<br>authenticated: public.pode_gerir_rh(empresa_id) | authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = contas_bancarias.colaborador_id AND public.rls_tenant_or_admin(c.e<br>authenticated: public.pode_gerir_rh(empresa_id) OR public.is_admin(auth.uid())<br>authenticated: public.pode_gerir_rh(empresa_id) | authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = contas_bancarias.colaborador_id AND public.rls_tenant_or_admin(c.e<br>authenticated: public.pode_gerir_rh(empresa_id) OR public.is_admin(auth.uid())<br>authenticated: public.pode_gerir_rh(empresa_id) |
| `contatos_emergencia` | enabled | authenticated: colaborador_id IN ( SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresa_ids()) )<br>authenticated: public.pode_gerir_rh(public.empresa_do_colaborador(colaborador_id))<br>authenticated: public.sou_o_colaborador(colaborador_id)<br>authenticated: public.sou_o_colaborador(colaborador_id) OR EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = contatos_emergencia.co<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = contatos_emergencia.colaborador_id AND public.pode_gerir_rh(c.empr<br>authenticated: public.sou_o_colaborador(colaborador_id) | authenticated: colaborador_id IN ( SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresa_ids()) )<br>authenticated: public.pode_gerir_rh(public.empresa_do_colaborador(colaborador_id))<br>authenticated: public.sou_o_colaborador(colaborador_id)<br>authenticated: public.sou_o_colaborador(colaborador_id) OR EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = contatos_emergencia.co<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = contatos_emergencia.colaborador_id AND public.pode_gerir_rh(c.empr<br>authenticated: public.sou_o_colaborador(colaborador_id) | authenticated: colaborador_id IN ( SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresa_ids()) )<br>authenticated: public.pode_gerir_rh(public.empresa_do_colaborador(colaborador_id))<br>authenticated: public.sou_o_colaborador(colaborador_id)<br>authenticated: public.sou_o_colaborador(colaborador_id) OR EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = contatos_emergencia.co<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = contatos_emergencia.colaborador_id AND public.pode_gerir_rh(c.empr<br>authenticated: public.sou_o_colaborador(colaborador_id) | authenticated: colaborador_id IN ( SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresa_ids()) )<br>authenticated: public.pode_gerir_rh(public.empresa_do_colaborador(colaborador_id))<br>authenticated: public.sou_o_colaborador(colaborador_id)<br>authenticated: public.sou_o_colaborador(colaborador_id) OR EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = contatos_emergencia.co<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = contatos_emergencia.colaborador_id AND public.pode_gerir_rh(c.empr<br>authenticated: public.sou_o_colaborador(colaborador_id) |
| `contrato_assinatura_tokens` | enabled | authenticated: public.user_belongs_to_empresa(auth.uid(), empresa_id) | authenticated: public.user_belongs_to_empresa(auth.uid(), empresa_id) AND (public.has_role(auth.uid(),'admin'::app_role) OR public.has_role( | — | — |
| `contrato_templates` | enabled | authenticated: public.user_belongs_to_empresa(auth.uid(), empresa_id)<br>authenticated: public.user_belongs_to_empresa(auth.uid(), empresa_id) AND (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid() | authenticated: public.user_belongs_to_empresa(auth.uid(), empresa_id) AND (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid() | authenticated: public.user_belongs_to_empresa(auth.uid(), empresa_id) AND (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid() | authenticated: public.user_belongs_to_empresa(auth.uid(), empresa_id) AND (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid() |
| `contrato_token_eventos` | enabled | authenticated: public.user_belongs_to_empresa(auth.uid(), empresa_id) | — | — | — |
| `contratos` | enabled | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: public.rls_tenant_or_admin(empresa_id) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: public.rls_tenant_or_admin(empresa_id) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: public.rls_tenant_or_admin(empresa_id) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: public.rls_tenant_or_admin(empresa_id) |
| `contratos_gerados` | enabled | authenticated: public.user_belongs_to_empresa(auth.uid(), empresa_id)<br>authenticated: public.user_belongs_to_empresa(auth.uid(), empresa_id) AND (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid() | authenticated: public.user_belongs_to_empresa(auth.uid(), empresa_id) AND (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid() | authenticated: public.user_belongs_to_empresa(auth.uid(), empresa_id) AND (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid() | authenticated: public.user_belongs_to_empresa(auth.uid(), empresa_id) AND (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid() |
| `contratos_produzidos` | enabled | — | — | — | — |
| `controle_acesso` | enabled | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: colaborador_id IN ( SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresa_ids()) ) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: colaborador_id IN ( SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresa_ids()) ) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: colaborador_id IN ( SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresa_ids()) ) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: colaborador_id IN ( SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresa_ids()) ) |
| `convenios` | enabled | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid())) | authenticated: public.pode_gerir_rh(empresa_id) | authenticated: public.pode_gerir_rh(empresa_id) | authenticated: public.pode_gerir_rh(empresa_id) |
| `convenios_colaboradores` | enabled | authenticated: colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid()))) | authenticated: colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid()))) | authenticated: colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid()))) | authenticated: colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid()))) |
| `curriculos_arquivos` | enabled | authenticated: ("empresa_id" = "public"."get_auth_empresa_id"()) | authenticated: ("empresa_id" = "public"."get_auth_empresa_id"()) | authenticated: ("empresa_id" = "public"."get_auth_empresa_id"()) | authenticated: ("empresa_id" = "public"."get_auth_empresa_id"()) |
| `dados_estagiario` | enabled | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid())) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid())) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid())) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid())) |
| `dados_estrangeiro` | enabled | authenticated: colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))<br>authenticated: colaborador_id IN ( SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresa_ids()) ) | authenticated: colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))<br>authenticated: colaborador_id IN ( SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresa_ids()) ) | authenticated: colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))<br>authenticated: colaborador_id IN ( SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresa_ids()) ) | authenticated: colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))<br>authenticated: colaborador_id IN ( SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresa_ids()) ) |
| `darfs` | enabled | authenticated: empresa_id = public.get_auth_empresa_id() | authenticated: empresa_id = public.get_auth_empresa_id() | authenticated: empresa_id = public.get_auth_empresa_id() | authenticated: empresa_id = public.get_auth_empresa_id() |
| `dctfweb_declaracoes` | enabled | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: public.rls_tenant_or_admin(empresa_id) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: public.rls_tenant_or_admin(empresa_id) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: public.rls_tenant_or_admin(empresa_id) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: public.rls_tenant_or_admin(empresa_id) |
| `deficiencias` | enabled | authenticated: colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))<br>authenticated: colaborador_id IN ( SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresa_ids()) ) | authenticated: colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))<br>authenticated: colaborador_id IN ( SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresa_ids()) ) | authenticated: colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))<br>authenticated: colaborador_id IN ( SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresa_ids()) ) | authenticated: colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))<br>authenticated: colaborador_id IN ( SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresa_ids()) ) |
| `departamentos` | enabled | public: empresa_id = public.user_empresa_id()<br>public: empresa_id = public.user_empresa_id() AND auth.jwt() ->> 'role' IN ('admin', 'rh')<br>authenticated: public.rls_tenant_or_admin(empresa_id)<br>authenticated: empresa_id = public.get_auth_empresa_id()<br>authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid())) | public: empresa_id = public.user_empresa_id() AND auth.jwt() ->> 'role' IN ('admin', 'rh')<br>authenticated: public.rls_tenant_or_admin(empresa_id)<br>authenticated: empresa_id = public.get_auth_empresa_id()<br>authenticated: public.pode_gerir_rh(empresa_id) | public: empresa_id = public.user_empresa_id() AND auth.jwt() ->> 'role' IN ('admin', 'rh')<br>authenticated: public.rls_tenant_or_admin(empresa_id)<br>authenticated: empresa_id = public.get_auth_empresa_id()<br>authenticated: public.pode_gerir_rh(empresa_id) | public: empresa_id = public.user_empresa_id() AND auth.jwt() ->> 'role' IN ('admin', 'rh')<br>authenticated: public.rls_tenant_or_admin(empresa_id)<br>authenticated: empresa_id = public.get_auth_empresa_id()<br>authenticated: public.pode_gerir_rh(empresa_id) |
| `departamentos_de_para` | forced | authenticated: public.pode_gerir_pessoas(empresa_id) | — | — | — |
| `dependentes` | enabled | authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = dependentes.colaborador_id AND public.rls_tenant_or_admin(c.empres<br>authenticated: public.sou_o_colaborador(colaborador_id)<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = dependentes.colaborador_id AND public.pode_gerir_rh(c.empresa_id) <br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = dependentes.colaborador_id AND public.pode_gerir_pessoas(c.empresa<br>authenticated: arquivado_em IS NULL<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = dependentes.colaborador_id AND public.pode_gerir_rh(c.empresa_id) <br>authenticated: public.sou_o_colaborador(colaborador_id) | authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = dependentes.colaborador_id AND public.rls_tenant_or_admin(c.empres<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = dependentes.colaborador_id AND public.pode_gerir_rh(c.empresa_id) <br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = dependentes.colaborador_id AND public.pode_gerir_rh(c.empresa_id)  | authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = dependentes.colaborador_id AND public.rls_tenant_or_admin(c.empres<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = dependentes.colaborador_id AND public.pode_gerir_rh(c.empresa_id) <br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = dependentes.colaborador_id AND public.pode_gerir_rh(c.empresa_id)  | authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = dependentes.colaborador_id AND public.rls_tenant_or_admin(c.empres<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = dependentes.colaborador_id AND public.pode_gerir_rh(c.empresa_id) <br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = dependentes.colaborador_id AND public.pode_gerir_rh(c.empresa_id)  |
| `dependentes_beneficios` | enabled | authenticated: dependente_id IN (SELECT id FROM public.dependentes WHERE colaborador_id IN (SELECT id FROM public.colaboradores WHERE empres | authenticated: dependente_id IN (SELECT id FROM public.dependentes WHERE colaborador_id IN (SELECT id FROM public.colaboradores WHERE empres | authenticated: dependente_id IN (SELECT id FROM public.dependentes WHERE colaborador_id IN (SELECT id FROM public.colaboradores WHERE empres | authenticated: dependente_id IN (SELECT id FROM public.dependentes WHERE colaborador_id IN (SELECT id FROM public.colaboradores WHERE empres |
| `descricoes_logradouro` | enabled | authenticated: true | — | — | — |
| `desligamentos` | enabled | authenticated: public.pode_gerir_pessoas(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = desligamentos.colaborador_id AND c.user_id = auth.uid() )<br>authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.sou_o_colaborador(colaborador_id) | authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id) | authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id) | authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id) |
| `despesas` | enabled | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: colaborador_id IN ( SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresa_ids()) ) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: colaborador_id IN ( SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresa_ids()) ) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: colaborador_id IN ( SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresa_ids()) ) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: colaborador_id IN ( SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresa_ids()) ) |
| `despesas_aprovacoes_log` | enabled | authenticated: empresa_id IN (SELECT get_user_empresas(auth.uid()))<br>authenticated: EXISTS (SELECT 1 FROM public.despesas d WHERE d.id = despesa_id) | authenticated: empresa_id IN (SELECT get_user_empresas(auth.uid())) AND usuario_id = auth.uid()<br>authenticated: false | — | — |
| `documento_templates` | enabled | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: (("empresa_id" IS NULL) OR ("empresa_id" IN ( SELECT "public"."get_user_empresas"("auth"."uid"()) AS "get_user_empresas"))) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: (("empresa_id" IS NULL) OR ("empresa_id" IN ( SELECT "public"."get_user_empresas"("auth"."uid"()) AS "get_user_empresas"))) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: (("empresa_id" IS NULL) OR ("empresa_id" IN ( SELECT "public"."get_user_empresas"("auth"."uid"()) AS "get_user_empresas"))) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: (("empresa_id" IS NULL) OR ("empresa_id" IN ( SELECT "public"."get_user_empresas"("auth"."uid"()) AS "get_user_empresas"))) |
| `documentos` | enabled | authenticated: colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))<br>authenticated: public.rls_tenant_or_admin(empresa_id)<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = documentos.colaborador_id AND c.empresa_id = public.get_auth_empre<br>authenticated: colaborador_id IS NULL AND empresa_id IS NOT NULL AND public.pode_gerir_rh(empresa_id) | authenticated: colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))<br>authenticated: public.rls_tenant_or_admin(empresa_id)<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = documentos.colaborador_id AND c.empresa_id = public.get_auth_empre<br>authenticated: colaborador_id IS NULL AND empresa_id IS NOT NULL AND public.pode_gerir_rh(empresa_id)<br>authenticated: (SELECT public.is_admin(auth.uid()) OR public.has_role(auth.uid(), 'rh'::public.app_role)) OR (validado IS NOT TRUE AND valid | authenticated: colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))<br>authenticated: public.rls_tenant_or_admin(empresa_id)<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = documentos.colaborador_id AND c.empresa_id = public.get_auth_empre<br>authenticated: colaborador_id IS NULL AND empresa_id IS NOT NULL AND public.pode_gerir_rh(empresa_id) | authenticated: colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))<br>authenticated: public.rls_tenant_or_admin(empresa_id)<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = documentos.colaborador_id AND c.empresa_id = public.get_auth_empre<br>authenticated: colaborador_id IS NULL AND empresa_id IS NOT NULL AND public.pode_gerir_rh(empresa_id)<br>authenticated: (SELECT public.is_admin(auth.uid()) OR public.has_role(auth.uid(), 'rh'::public.app_role)) OR validado IS NOT TRUE |
| `documentos_admissao` | enabled | authenticated: EXISTS (SELECT 1 FROM public.admissoes a WHERE a.id = admissao_id AND public.pode_gerir_rh(a.empresa_id))<br>public: ("auth"."uid"() IN ( SELECT "user_roles"."user_id" FROM "public"."user_roles" WHERE ("user_roles"."role" = ANY (ARRAY['admin'::"publ<br>authenticated: ("admissao_id" IN ( SELECT "admissoes"."id" FROM "public"."admissoes" WHERE ("admissoes"."empresa_id" IN ( SELECT "public"."g | authenticated: EXISTS (SELECT 1 FROM public.admissoes a WHERE a.id = admissao_id AND public.pode_gerir_rh(a.empresa_id))<br>authenticated: ("admissao_id" IN ( SELECT "admissoes"."id" FROM "public"."admissoes" WHERE ("admissoes"."empresa_id" IN ( SELECT "public"."g | authenticated: EXISTS (SELECT 1 FROM public.admissoes a WHERE a.id = admissao_id AND public.pode_gerir_rh(a.empresa_id))<br>authenticated: ("admissao_id" IN ( SELECT "admissoes"."id" FROM "public"."admissoes" WHERE ("admissoes"."empresa_id" IN ( SELECT "public"."g | authenticated: EXISTS (SELECT 1 FROM public.admissoes a WHERE a.id = admissao_id AND public.pode_gerir_rh(a.empresa_id))<br>authenticated: ("admissao_id" IN ( SELECT "admissoes"."id" FROM "public"."admissoes" WHERE ("admissoes"."empresa_id" IN ( SELECT "public"."g |
| `documentos_afastamento` | enabled | authenticated: EXISTS (SELECT 1 FROM public.afastamentos a WHERE a.id = documentos_afastamento.afastamento_id AND a.empresa_id IN (SELECT pu<br>authenticated: EXISTS ( SELECT 1 FROM public.afastamentos a JOIN public.colaboradores c ON c.id = a.colaborador_id WHERE a.id = documentos_a | authenticated: EXISTS (SELECT 1 FROM public.afastamentos a WHERE a.id = documentos_afastamento.afastamento_id AND a.empresa_id IN (SELECT pu<br>authenticated: EXISTS ( SELECT 1 FROM public.afastamentos a JOIN public.colaboradores c ON c.id = a.colaborador_id WHERE a.id = documentos_a | authenticated: EXISTS (SELECT 1 FROM public.afastamentos a WHERE a.id = documentos_afastamento.afastamento_id AND a.empresa_id IN (SELECT pu<br>authenticated: EXISTS ( SELECT 1 FROM public.afastamentos a JOIN public.colaboradores c ON c.id = a.colaborador_id WHERE a.id = documentos_a | authenticated: EXISTS (SELECT 1 FROM public.afastamentos a WHERE a.id = documentos_afastamento.afastamento_id AND a.empresa_id IN (SELECT pu<br>authenticated: EXISTS ( SELECT 1 FROM public.afastamentos a JOIN public.colaboradores c ON c.id = a.colaborador_id WHERE a.id = documentos_a |
| `documentos_assinatura` | enabled | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid())) OR public.is_admin(auth.uid())<br>authenticated: ("empresa_id" IN ( SELECT "public"."get_user_empresas"("auth"."uid"()) AS "get_user_empresas")) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: ("empresa_id" IN ( SELECT "public"."get_user_empresas"("auth"."uid"()) AS "get_user_empresas")) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: ("empresa_id" IN ( SELECT "public"."get_user_empresas"("auth"."uid"()) AS "get_user_empresas")) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: ("empresa_id" IN ( SELECT "public"."get_user_empresas"("auth"."uid"()) AS "get_user_empresas")) |
| `documentos_assinaturas` | enabled | public: auth.role() = 'authenticated' | public: auth.role() = 'authenticated' | public: auth.role() = 'authenticated' | — |
| `documentos_colaborador` | enabled | authenticated: public.sou_o_colaborador(colaborador_id)<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = documentos_colaborador.colaborador_id AND public.pode_gerir_rh(c.e<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = documentos_colaborador.colaborador_id AND public.pode_gerir_rh(c.e<br>authenticated: public.sou_o_colaborador(colaborador_id) | authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = documentos_colaborador.colaborador_id AND public.pode_gerir_rh(c.e<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = documentos_colaborador.colaborador_id AND public.pode_gerir_rh(c.e | authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = documentos_colaborador.colaborador_id AND public.pode_gerir_rh(c.e<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = documentos_colaborador.colaborador_id AND public.pode_gerir_rh(c.e | authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = documentos_colaborador.colaborador_id AND public.pode_gerir_rh(c.e<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = documentos_colaborador.colaborador_id AND public.pode_gerir_rh(c.e |
| `documentos_historico` | enabled | authenticated: EXISTS ( SELECT 1 FROM public.documentos d JOIN public.colaboradores c ON c.id = d.colaborador_id WHERE d.id = documentos_his<br>authenticated: EXISTS ( SELECT 1 FROM public.documentos d JOIN public.colaboradores c ON c.id = d.colaborador_id WHERE d.id = documentos_his<br>authenticated: EXISTS ( SELECT 1 FROM public.documentos d WHERE d.id = documentos_historico.documento_id AND public.sou_o_colaborador(d.cola | authenticated: EXISTS ( SELECT 1 FROM public.documentos d JOIN public.colaboradores c ON c.id = d.colaborador_id WHERE d.id = documentos_his<br>authenticated: EXISTS ( SELECT 1 FROM public.documentos d JOIN public.colaboradores c ON c.id = d.colaborador_id WHERE d.id = documentos_his | authenticated: EXISTS ( SELECT 1 FROM public.documentos d JOIN public.colaboradores c ON c.id = d.colaborador_id WHERE d.id = documentos_his<br>authenticated: EXISTS ( SELECT 1 FROM public.documentos d JOIN public.colaboradores c ON c.id = d.colaborador_id WHERE d.id = documentos_his | authenticated: EXISTS ( SELECT 1 FROM public.documentos d JOIN public.colaboradores c ON c.id = d.colaborador_id WHERE d.id = documentos_his<br>authenticated: EXISTS ( SELECT 1 FROM public.documentos d JOIN public.colaboradores c ON c.id = d.colaborador_id WHERE d.id = documentos_his |
| `documentos_pessoais_arquivos` | enabled | authenticated: public.pode_gerir_rh(public.empresa_do_colaborador(colaborador_id))<br>authenticated: public.sou_o_colaborador(colaborador_id)<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = documentos_pessoais_arquivos.colaborador_id AND public.pode_gerir_<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = documentos_pessoais_arquivos.colaborador_id AND public.pode_gerir_<br>authenticated: public.sou_o_colaborador(colaborador_id) | authenticated: public.pode_gerir_rh(public.empresa_do_colaborador(colaborador_id))<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = documentos_pessoais_arquivos.colaborador_id AND public.pode_gerir_<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = documentos_pessoais_arquivos.colaborador_id AND public.pode_gerir_ | authenticated: public.pode_gerir_rh(public.empresa_do_colaborador(colaborador_id))<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = documentos_pessoais_arquivos.colaborador_id AND public.pode_gerir_<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = documentos_pessoais_arquivos.colaborador_id AND public.pode_gerir_ | authenticated: public.pode_gerir_rh(public.empresa_do_colaborador(colaborador_id))<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = documentos_pessoais_arquivos.colaborador_id AND public.pode_gerir_<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = documentos_pessoais_arquivos.colaborador_id AND public.pode_gerir_ |
| `documentos_versoes` | enabled | public: auth.role() = 'authenticated' | public: auth.role() = 'authenticated' | public: auth.role() = 'authenticated' | — |
| `dp_audit_config` | enabled | service_role: true | service_role: true | service_role: true | service_role: true |
| `dp_audit_log` | enabled | authenticated: actor_user_id = auth.uid()<br>service_role: true | service_role: true | — | — |
| `dp_audit_log_2026_07` | enabled | — | — | — | — |
| `dp_audit_log_2026_08` | enabled | — | — | — | — |
| `dp_audit_log_2026_09` | enabled | — | — | — | — |
| `dp_audit_log_2026_10` | enabled | — | — | — | — |
| `dp_audit_log_2026_11` | enabled | — | — | — | — |
| `dp_audit_log_2026_12` | enabled | — | — | — | — |
| `dp_audit_log_default` | enabled | — | — | — | — |
| `dp_backup_runbook` | enabled | service_role: true<br>authenticated: public.is_admin(auth.uid()) OR public.dp_has_role('admin'::dp_user_role) | service_role: true | service_role: true<br>authenticated: public.is_admin(auth.uid()) OR public.dp_has_role('admin'::dp_user_role) | service_role: true |
| `dp_data_catalog` | enabled | authenticated: (("auth"."jwt"() ->> 'role'::"text") = ANY (ARRAY['rh'::"text", 'admin'::"text", 'auditoria'::"text"]))<br>service_role: true | service_role: true | service_role: true | service_role: true |
| `dp_environments` | enabled | service_role: true<br>authenticated: public.is_admin(auth.uid()) OR public.dp_has_role('admin'::dp_user_role) | service_role: true | service_role: true | service_role: true |
| `dp_mcp_config` | enabled | service_role: true | service_role: true | service_role: true | service_role: true |
| `dp_retention_policy` | enabled | service_role: true | service_role: true | service_role: true | service_role: true |
| `dp_user_roles` | enabled | authenticated: (("auth"."jwt"() ->> 'role'::"text") = ANY (ARRAY['admin'::"text", 'rh'::"text"]))<br>authenticated: ("user_id" = "auth"."uid"())<br>service_role: true | authenticated: (("auth"."jwt"() ->> 'role'::"text") = ANY (ARRAY['admin'::"text", 'rh'::"text"]))<br>service_role: true | authenticated: (("auth"."jwt"() ->> 'role'::"text") = ANY (ARRAY['admin'::"text", 'rh'::"text"]))<br>service_role: true | authenticated: (("auth"."jwt"() ->> 'role'::"text") = ANY (ARRAY['admin'::"text", 'rh'::"text"]))<br>service_role: true |
| `empresas` | enabled | authenticated: id IN (SELECT get_user_empresas(auth.uid()))<br>authenticated: "public"."is_admin"("auth"."uid"()) | authenticated: "public"."is_admin"("auth"."uid"()) | authenticated: "public"."is_admin"("auth"."uid"()) | authenticated: "public"."is_admin"("auth"."uid"()) |
| `emprestimos_consignados` | enabled | authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.sou_o_colaborador(colaborador_id)<br>authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id) | authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id) | authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id) | authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id) |
| `entity_versions` | enabled | authenticated: public.is_admin(auth.uid())<br>authenticated: true | public: auth.uid() = changed_by OR changed_by IS NULL | — | — |
| `epis` | enabled | authenticated: empresa_id = public.get_auth_empresa_id()<br>authenticated: ("empresa_id" IN ( SELECT "public"."get_user_empresas"("auth"."uid"()) AS "get_user_empresas")) | authenticated: empresa_id = public.get_auth_empresa_id()<br>authenticated: ("empresa_id" IN ( SELECT "public"."get_user_empresas"("auth"."uid"()) AS "get_user_empresas")) | authenticated: empresa_id = public.get_auth_empresa_id()<br>authenticated: ("empresa_id" IN ( SELECT "public"."get_user_empresas"("auth"."uid"()) AS "get_user_empresas")) | authenticated: empresa_id = public.get_auth_empresa_id()<br>authenticated: ("empresa_id" IN ( SELECT "public"."get_user_empresas"("auth"."uid"()) AS "get_user_empresas")) |
| `epis_entregas` | enabled | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid())) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid())) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid())) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid())) |
| `epis_fichas` | enabled | authenticated: public.pode_gerir_pessoas(empresa_id) OR public.sou_o_colaborador(colaborador_id)<br>authenticated: ((EXISTS ( SELECT 1 FROM "public"."user_empresas" "ue" WHERE (("ue"."user_id" = "auth"."uid"()) AND ("ue"."empresa_id" = "epi<br>authenticated: (EXISTS ( SELECT 1 FROM "public"."user_empresas" "ue" WHERE (("ue"."user_id" = "auth"."uid"()) AND ("ue"."empresa_id" = "epis | authenticated: ((EXISTS ( SELECT 1 FROM "public"."user_empresas" "ue" WHERE (("ue"."user_id" = "auth"."uid"()) AND ("ue"."empresa_id" = "epi | authenticated: ((EXISTS ( SELECT 1 FROM "public"."user_empresas" "ue" WHERE (("ue"."user_id" = "auth"."uid"()) AND ("ue"."empresa_id" = "epi | authenticated: ((EXISTS ( SELECT 1 FROM "public"."user_empresas" "ue" WHERE (("ue"."user_id" = "auth"."uid"()) AND ("ue"."empresa_id" = "epi |
| `epis_fichas_assinaturas` | enabled | authenticated: EXISTS (SELECT 1 FROM public.epis_fichas f WHERE f.id = ficha_id AND (public.pode_gerir_rh(f.empresa_id) OR public.sou_o_cola<br>authenticated: (EXISTS ( SELECT 1 FROM ("public"."epis_fichas" "f" JOIN "public"."user_empresas" "ue" ON (("ue"."empresa_id" = "f"."empresa_ | authenticated: (EXISTS ( SELECT 1 FROM ("public"."epis_fichas" "f" JOIN "public"."user_empresas" "ue" ON (("ue"."empresa_id" = "f"."empresa_ | — | — |
| `epis_fichas_itens` | enabled | authenticated: EXISTS (SELECT 1 FROM public.epis_fichas f JOIN public.user_empresas ue ON ue.empresa_id = f.empresa_id WHERE f.id = epis_fic<br>authenticated: EXISTS (SELECT 1 FROM public.epis_fichas f WHERE f.id = ficha_id)<br>authenticated: (EXISTS ( SELECT 1 FROM ("public"."epis_fichas" "f" JOIN "public"."user_empresas" "ue" ON (("ue"."empresa_id" = "f"."empresa_ | authenticated: EXISTS (SELECT 1 FROM public.epis_fichas f WHERE f.id = epis_fichas_itens.ficha_id AND public.pode_gerir_rh(f.empresa_id))<br>authenticated: (EXISTS ( SELECT 1 FROM ("public"."epis_fichas" "f" JOIN "public"."user_empresas" "ue" ON (("ue"."empresa_id" = "f"."empresa_ | authenticated: EXISTS (SELECT 1 FROM public.epis_fichas f WHERE f.id = epis_fichas_itens.ficha_id AND public.pode_gerir_rh(f.empresa_id))<br>authenticated: (EXISTS ( SELECT 1 FROM ("public"."epis_fichas" "f" JOIN "public"."user_empresas" "ue" ON (("ue"."empresa_id" = "f"."empresa_ | authenticated: (EXISTS ( SELECT 1 FROM ("public"."epis_fichas" "f" JOIN "public"."user_empresas" "ue" ON (("ue"."empresa_id" = "f"."empresa_ |
| `escalas` | enabled | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: empresa_id = public.get_auth_empresa_id() | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: empresa_id = public.get_auth_empresa_id() | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: empresa_id = public.get_auth_empresa_id() | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: empresa_id = public.get_auth_empresa_id() |
| `escalas_trabalho` | enabled | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: public.rls_tenant_or_admin(empresa_id) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: public.rls_tenant_or_admin(empresa_id) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: public.rls_tenant_or_admin(empresa_id) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: public.rls_tenant_or_admin(empresa_id) |
| `esocial_eventos` | enabled | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: public.rls_tenant_or_admin(empresa_id)<br>authenticated: (empresa_id IS NOT NULL AND empresa_id IN (SELECT public.get_user_empresas(auth.uid()))) OR public.is_admin(auth.uid()) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: public.rls_tenant_or_admin(empresa_id) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: public.rls_tenant_or_admin(empresa_id) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: public.rls_tenant_or_admin(empresa_id) |
| `esocial_lotes` | enabled | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: empresa_id = public.get_auth_empresa_id() | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: empresa_id = public.get_auth_empresa_id() | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: empresa_id = public.get_auth_empresa_id() | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: empresa_id = public.get_auth_empresa_id() |
| `esocial_retornos` | enabled | public: auth.role() = 'authenticated' | public: auth.role() = 'authenticated' | public: auth.role() = 'authenticated' | — |
| `esocial_transmissao_logs` | enabled | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>public: ("auth"."uid"() IN ( SELECT "user_roles"."user_id" FROM "public"."user_roles" WHERE ("user_roles"."role" = ANY (ARRAY['admin'::"publ | authenticated: public.pode_gerir_rh(empresa_id) | authenticated: public.pode_gerir_rh(empresa_id) | authenticated: public.pode_gerir_rh(empresa_id) |
| `etnias` | enabled | public: ("auth"."role"() = 'authenticated'::"text") | — | — | — |
| `evento_destinos` | enabled | — | — | — | — |
| `evento_inbox` | enabled | — | — | — | — |
| `evento_inbox_erros` | enabled | — | — | — | — |
| `evento_publicacao_falha` | enabled | — | — | — | — |
| `eventos_rh` | enabled | — | — | — | — |
| `eventos_variaveis` | enabled | authenticated: colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))<br>authenticated: colaborador_id IN ( SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresa_ids()) )<br>authenticated: empresa_id = public.get_auth_empresa_id() | authenticated: colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))<br>authenticated: colaborador_id IN ( SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresa_ids()) )<br>authenticated: empresa_id = public.get_auth_empresa_id() | authenticated: colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))<br>authenticated: colaborador_id IN ( SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresa_ids()) )<br>authenticated: empresa_id = public.get_auth_empresa_id() | authenticated: colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))<br>authenticated: colaborador_id IN ( SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresa_ids()) )<br>authenticated: empresa_id = public.get_auth_empresa_id() |
| `exames` | enabled | authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = exames.colaborador_id AND public.pode_gerir_rh(c.empresa_id) )<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = exames.colaborador_id AND c.user_id = auth.uid() )<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = exames.colaborador_id AND public.pode_gerir_rh(c.empresa_id) )<br>authenticated: public.sou_o_colaborador(colaborador_id) | authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = exames.colaborador_id AND public.pode_gerir_rh(c.empresa_id) )<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = exames.colaborador_id AND public.pode_gerir_rh(c.empresa_id) ) | authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = exames.colaborador_id AND public.pode_gerir_rh(c.empresa_id) )<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = exames.colaborador_id AND public.pode_gerir_rh(c.empresa_id) ) | authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = exames.colaborador_id AND public.pode_gerir_rh(c.empresa_id) )<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = exames.colaborador_id AND public.pode_gerir_rh(c.empresa_id) ) |
| `exames_agendamentos` | enabled | authenticated: (("empresa_id" IN ( SELECT "ue"."empresa_id" FROM "public"."user_empresas" "ue" WHERE ("ue"."user_id" = "auth"."uid"()))) OR  | authenticated: (("empresa_id" IN ( SELECT "ue"."empresa_id" FROM "public"."user_empresas" "ue" WHERE ("ue"."user_id" = "auth"."uid"()))) OR  | authenticated: (("empresa_id" IN ( SELECT "ue"."empresa_id" FROM "public"."user_empresas" "ue" WHERE ("ue"."user_id" = "auth"."uid"()))) OR  | authenticated: (("empresa_id" IN ( SELECT "ue"."empresa_id" FROM "public"."user_empresas" "ue" WHERE ("ue"."user_id" = "auth"."uid"()))) OR  |
| `exames_medicos` | enabled | authenticated: empresa_id = public.get_auth_empresa_id() | authenticated: empresa_id = public.get_auth_empresa_id() | authenticated: empresa_id = public.get_auth_empresa_id() | authenticated: empresa_id = public.get_auth_empresa_id() |
| `faixas_inss` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `faixas_irrf` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `faltas` | enabled | authenticated: public.pode_gerir_pessoas(empresa_id)<br>authenticated: public.sou_o_colaborador(colaborador_id) | authenticated: public.pode_gerir_pessoas(empresa_id) | authenticated: public.pode_gerir_pessoas(empresa_id) | authenticated: public.pode_gerir_pessoas(empresa_id) |
| `feedbacks_360` | enabled | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid())) AND ( public.pode_gerir_avaliacoes() OR public.pode_aprovar_colab | authenticated: public.pode_gerir_avaliacoes() and empresa_id is not null and empresa_id in (select public.get_user_empresas(auth.uid())) | — | authenticated: empresa_id in (select public.get_user_empresas(auth.uid())) |
| `feedbacks_360_aprovacoes_gestor` | enabled | authenticated: empresa_id in (select public.get_user_empresas(auth.uid())) and ( public.pode_gerir_avaliacoes() or public.pode_aprovar_colab | — | — | — |
| `feedbacks_360_consolidacoes` | enabled | authenticated: empresa_id in (select public.get_user_empresas(auth.uid())) and ( public.pode_gerir_avaliacoes() or public.pode_aprovar_colab | — | — | — |
| `feedbacks_360_operacoes` | enabled | authenticated: public.pode_gerir_avaliacoes() and empresa_id in (select public.get_user_empresas(auth.uid())) | — | — | — |
| `feedbacks_360_validacoes_potencial` | enabled | authenticated: public.pode_gerir_avaliacoes() and empresa_id in (select public.get_user_empresas(auth.uid())) | — | — | — |
| `feriados` | enabled | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: empresa_id = public.get_auth_empresa_id() OR empresa_id IS NULL<br>authenticated: empresa_id = public.get_auth_empresa_id() | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: empresa_id = public.get_auth_empresa_id() | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: empresa_id = public.get_auth_empresa_id() | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: empresa_id = public.get_auth_empresa_id() |
| `feriados_brasileiros` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `ferias` | enabled | authenticated: public.rls_tenant_or_admin(empresa_id)<br>authenticated: public.sou_o_colaborador(colaborador_id)<br>authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_pessoas(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.sou_o_colaborador(colaborador_id) | authenticated: public.rls_tenant_or_admin(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id) | authenticated: public.rls_tenant_or_admin(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_pessoas(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id) | authenticated: public.rls_tenant_or_admin(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id) |
| `ferias_abono` | enabled | public: auth.role() = 'authenticated' | public: auth.role() = 'authenticated' | public: auth.role() = 'authenticated' | — |
| `ferias_aprovacoes` | enabled | authenticated: ferias_id IN (SELECT id FROM public.ferias WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid()))) | authenticated: ferias_id IN (SELECT id FROM public.ferias WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid()))) | authenticated: ferias_id IN (SELECT id FROM public.ferias WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid()))) | authenticated: ferias_id IN (SELECT id FROM public.ferias WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid()))) |
| `ferias_aprovacoes_log` | enabled | public: ("auth"."uid"() IN ( SELECT "user_roles"."user_id" FROM "public"."user_roles" WHERE ("user_roles"."role" = ANY (ARRAY['admin'::"publ<br>authenticated: EXISTS (SELECT 1 FROM public.ferias f WHERE f.id = ferias_id) | — | — | — |
| `ferias_arquivos` | enabled | authenticated: ferias_id IN (SELECT id FROM public.ferias WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid()))) | authenticated: ferias_id IN (SELECT id FROM public.ferias WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid()))) | authenticated: ferias_id IN (SELECT id FROM public.ferias WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid()))) | authenticated: ferias_id IN (SELECT id FROM public.ferias WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid()))) |
| `ferias_audit_log` | enabled | authenticated: empresa_id = public.get_auth_empresa_id() OR empresa_id IS NULL<br>public: empresa_id IS NULL OR public.pertence_a_empresa(empresa_id)<br>authenticated: ("empresa_id" IN ( SELECT "public"."get_user_empresas"("auth"."uid"()) AS "get_user_empresas")) | — | — | — |
| `ferias_coletivas` | enabled | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: public.rls_tenant_or_admin(empresa_id) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: public.rls_tenant_or_admin(empresa_id) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: public.rls_tenant_or_admin(empresa_id) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: public.rls_tenant_or_admin(empresa_id) |
| `ferias_programacao` | enabled | public: auth.role() = 'authenticated'<br>authenticated: public.user_belongs_to_empresa(auth.uid(), empresa_id) OR public.sou_o_colaborador(colaborador_id) | public: auth.role() = 'authenticated'<br>authenticated: public.user_belongs_to_empresa(auth.uid(), empresa_id) | public: auth.role() = 'authenticated'<br>authenticated: public.user_belongs_to_empresa(auth.uid(), empresa_id) AND (public.has_role(auth.uid(),'gestor') OR public.has_role(auth.uid( | authenticated: public.user_belongs_to_empresa(auth.uid(), empresa_id) AND (public.has_role(auth.uid(),'rh') OR public.has_role(auth.uid(),'a |
| `ferias_reconciliacao_logs` | enabled | authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'gestor') OR public.has_role(auth.uid(), 'rh') | — | — | — |
| `ferias_solicitacoes` | enabled | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: public.rls_tenant_or_admin(empresa_id) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: public.rls_tenant_or_admin(empresa_id) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: public.rls_tenant_or_admin(empresa_id) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: public.rls_tenant_or_admin(empresa_id) |
| `fgts_digital_logs` | enabled | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>public: ("auth"."uid"() IN ( SELECT "user_roles"."user_id" FROM "public"."user_roles" WHERE ("user_roles"."role" = ANY (ARRAY['admin'::"publ | authenticated: public.pode_gerir_rh(empresa_id) | authenticated: public.pode_gerir_rh(empresa_id) | authenticated: public.pode_gerir_rh(empresa_id) |
| `fila_notificacoes` | enabled | public: ("auth"."uid"() = "user_id") | — | — | — |
| `fila_processamento` | enabled | public: auth.uid() = usuario_id<br>authenticated: auth.uid() = usuario_id AND empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid())) AND ( public.is_admin(auth.uid()) OR public.dp_e_gestor_ou_rh(aut<br>authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid())) AND public.is_admin(auth.uid())<br>authenticated: (SELECT COALESCE(public.is_admin(auth.uid()), false) OR COALESCE(public.has_role(auth.uid(), 'rh'::public.app_role), false))  | — | — | — |
| `folha_assinaturas` | enabled | authenticated: assinante_id = auth.uid() OR EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role::text = 'admin') | — | — | — |
| `folha_auditoria` | enabled | authenticated: EXISTS ( SELECT 1 FROM public.folhas_pagamento f WHERE f.id = folha_auditoria.folha_id AND f.empresa_id IN (SELECT public.get<br>public: EXISTS ( SELECT 1 FROM public.folhas_pagamento f WHERE f.id = folha_auditoria.folha_id AND (f.empresa_id IS NULL OR public.pertence_<br>authenticated: (SELECT COALESCE(public.is_admin(auth.uid()), false) OR COALESCE(public.has_role(auth.uid(), 'rh'::public.app_role), false)) | authenticated: ( public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'rh'::public.app_role) ) AND EXISTS ( <br>public: EXISTS ( SELECT 1 FROM public.folhas_pagamento f WHERE f.id = folha_auditoria.folha_id AND (f.empresa_id IS NULL OR public.pertence_<br>authenticated: (SELECT COALESCE(public.is_admin(auth.uid()), false) OR COALESCE(public.has_role(auth.uid(), 'rh'::public.app_role), false)) | — | — |
| `folha_calculos` | enabled | public: auth.role() = 'authenticated' | public: auth.role() = 'authenticated' | public: auth.role() = 'authenticated' | — |
| `folha_competencias` | enabled | public: auth.role() = 'authenticated' | public: auth.role() = 'authenticated' | public: auth.role() = 'authenticated' | — |
| `folha_eventos_auditoria` | enabled | authenticated: public.has_role(auth.uid(), 'admin'::app_role)<br>authenticated: ((("auth"."jwt"() ->> 'role'::"text") = 'service_role'::"text") OR (EXISTS ( SELECT 1 FROM "public"."user_roles" WHERE (("use | — | — | — |
| `folha_itens` | enabled | authenticated: EXISTS ( SELECT 1 FROM public.folhas_pagamento f WHERE f.id = folha_itens.folha_id AND public.pode_gerir_rh(f.empresa_id) )<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = folha_itens.colaborador_id AND c.user_id = auth.uid() )<br>authenticated: EXISTS ( SELECT 1 FROM public.folhas_pagamento f WHERE f.id = folha_itens.folha_id AND public.pode_gerir_rh(f.empresa_id) )<br>authenticated: public.sou_o_colaborador(colaborador_id) | authenticated: EXISTS ( SELECT 1 FROM public.folhas_pagamento f WHERE f.id = folha_itens.folha_id AND public.pode_gerir_rh(f.empresa_id) )<br>authenticated: EXISTS ( SELECT 1 FROM public.folhas_pagamento f WHERE f.id = folha_itens.folha_id AND public.pode_gerir_rh(f.empresa_id) ) | authenticated: EXISTS ( SELECT 1 FROM public.folhas_pagamento f WHERE f.id = folha_itens.folha_id AND public.pode_gerir_rh(f.empresa_id) )<br>authenticated: EXISTS ( SELECT 1 FROM public.folhas_pagamento f WHERE f.id = folha_itens.folha_id AND public.pode_gerir_rh(f.empresa_id) ) | authenticated: EXISTS ( SELECT 1 FROM public.folhas_pagamento f WHERE f.id = folha_itens.folha_id AND public.pode_gerir_rh(f.empresa_id) )<br>authenticated: EXISTS ( SELECT 1 FROM public.folhas_pagamento f WHERE f.id = folha_itens.folha_id AND public.pode_gerir_rh(f.empresa_id) ) |
| `folha_liquido_negativo` | enabled | — | — | — | — |
| `folha_lock_conflicts` | enabled | authenticated: public.has_role(auth.uid(), 'admin'::app_role) | authenticated: public.has_role(auth.uid(), 'admin'::app_role) OR EXISTS ( SELECT 1 FROM public.folhas_pagamento f WHERE f.id = folha_lock_co | — | — |
| `folha_pagamento` | enabled | public: empresa_id = public.user_empresa_id()<br>public: empresa_id = public.user_empresa_id() AND auth.jwt() ->> 'role' IN ('admin', 'rh', 'financeiro') | public: empresa_id = public.user_empresa_id() AND auth.jwt() ->> 'role' IN ('admin', 'rh', 'financeiro') | public: empresa_id = public.user_empresa_id() AND auth.jwt() ->> 'role' IN ('admin', 'rh', 'financeiro') | public: empresa_id = public.user_empresa_id() AND auth.jwt() ->> 'role' IN ('admin', 'rh', 'financeiro') |
| `folha_rubricas` | enabled | public: auth.role() = 'authenticated' | public: auth.role() = 'authenticated' | public: auth.role() = 'authenticated' | — |
| `folhas` | enabled | authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = folhas.colaborador_id AND c.empresa_id = public.get_auth_empresa_i<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = folhas.colaborador_id AND c.empresa_id = public.get_auth_empresa_i | authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = folhas.colaborador_id AND c.empresa_id = public.get_auth_empresa_i<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = folhas.colaborador_id AND c.empresa_id = public.get_auth_empresa_i | authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = folhas.colaborador_id AND c.empresa_id = public.get_auth_empresa_i<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = folhas.colaborador_id AND c.empresa_id = public.get_auth_empresa_i | authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = folhas.colaborador_id AND c.empresa_id = public.get_auth_empresa_i<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = folhas.colaborador_id AND c.empresa_id = public.get_auth_empresa_i |
| `folhas_pagamento` | enabled | authenticated: public.rls_tenant_or_admin(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_pessoas(empresa_id)<br>authenticated: EXISTS ( SELECT 1 FROM public.folha_itens fi JOIN public.colaboradores c ON c.id = fi.colaborador_id WHERE fi.folha_id = folh<br>authenticated: public.pode_gerir_rh(empresa_id) OR public.is_admin(auth.uid()) OR public.folha_do_colaborador(id)<br>authenticated: public.pode_gerir_rh(empresa_id) | authenticated: public.rls_tenant_or_admin(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id) | authenticated: public.rls_tenant_or_admin(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id) | authenticated: public.rls_tenant_or_admin(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id) |
| `formacoes_academicas` | enabled | authenticated: colaborador_id IN ( SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresa_ids()) )<br>authenticated: public.pode_gerir_rh(public.empresa_do_colaborador(colaborador_id))<br>authenticated: public.sou_o_colaborador(colaborador_id)<br>authenticated: public.sou_o_colaborador(colaborador_id) OR EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = formacoes_academicas.c<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = formacoes_academicas.colaborador_id AND public.pode_gerir_rh(c.emp<br>authenticated: public.sou_o_colaborador(colaborador_id) | authenticated: colaborador_id IN ( SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresa_ids()) )<br>authenticated: public.pode_gerir_rh(public.empresa_do_colaborador(colaborador_id))<br>authenticated: public.sou_o_colaborador(colaborador_id)<br>authenticated: public.sou_o_colaborador(colaborador_id) OR EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = formacoes_academicas.c<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = formacoes_academicas.colaborador_id AND public.pode_gerir_rh(c.emp<br>authenticated: public.sou_o_colaborador(colaborador_id) | authenticated: colaborador_id IN ( SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresa_ids()) )<br>authenticated: public.pode_gerir_rh(public.empresa_do_colaborador(colaborador_id))<br>authenticated: public.sou_o_colaborador(colaborador_id)<br>authenticated: public.sou_o_colaborador(colaborador_id) OR EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = formacoes_academicas.c<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = formacoes_academicas.colaborador_id AND public.pode_gerir_rh(c.emp<br>authenticated: public.sou_o_colaborador(colaborador_id) | authenticated: colaborador_id IN ( SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresa_ids()) )<br>authenticated: public.pode_gerir_rh(public.empresa_do_colaborador(colaborador_id))<br>authenticated: public.sou_o_colaborador(colaborador_id)<br>authenticated: public.sou_o_colaborador(colaborador_id) OR EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = formacoes_academicas.c<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = formacoes_academicas.colaborador_id AND public.pode_gerir_rh(c.emp<br>authenticated: public.sou_o_colaborador(colaborador_id) |
| `generos_documento` | enabled | authenticated: true | — | — | — |
| `geo_allowed_countries` | enabled | authenticated: "public"."is_admin"("auth"."uid"()) | authenticated: "public"."is_admin"("auth"."uid"()) | authenticated: "public"."is_admin"("auth"."uid"()) | authenticated: "public"."is_admin"("auth"."uid"()) |
| `geo_blocked_attempts` | enabled | authenticated: "public"."is_admin"("auth"."uid"()) | — | — | — |
| `geo_blocking_config` | enabled | authenticated: "public"."is_admin"("auth"."uid"()) | authenticated: "public"."is_admin"("auth"."uid"()) | authenticated: "public"."is_admin"("auth"."uid"()) | authenticated: "public"."is_admin"("auth"."uid"()) |
| `govbr_auth_state` | enabled | service_role: true | service_role: true | service_role: true | service_role: true |
| `gratificacoes` | enabled | public: auth.uid() IS NOT NULL<br>authenticated: empresa_id = public.get_auth_empresa_id() | public: auth.uid() IS NOT NULL<br>authenticated: empresa_id = public.get_auth_empresa_id() | public: auth.uid() IS NOT NULL<br>authenticated: empresa_id = public.get_auth_empresa_id() | public: auth.uid() IS NOT NULL<br>authenticated: empresa_id = public.get_auth_empresa_id() |
| `grrf` | enabled | authenticated: empresa_id = public.get_auth_empresa_id() | authenticated: empresa_id = public.get_auth_empresa_id() | authenticated: empresa_id = public.get_auth_empresa_id() | authenticated: empresa_id = public.get_auth_empresa_id() |
| `guias_fgts` | enabled | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: empresa_id = public.get_auth_empresa_id() | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: empresa_id = public.get_auth_empresa_id() | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: empresa_id = public.get_auth_empresa_id() | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: empresa_id = public.get_auth_empresa_id() |
| `guias_fgts_digital` | enabled | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>public: ("auth"."uid"() IN ( SELECT "user_roles"."user_id" FROM "public"."user_roles" WHERE ("user_roles"."role" = ANY (ARRAY['admin'::"publ | authenticated: public.pode_gerir_rh(empresa_id) | authenticated: public.pode_gerir_rh(empresa_id) | authenticated: public.pode_gerir_rh(empresa_id) |
| `guias_inss` | enabled | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: empresa_id = public.get_auth_empresa_id() | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: empresa_id = public.get_auth_empresa_id() | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: empresa_id = public.get_auth_empresa_id() | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: empresa_id = public.get_auth_empresa_id() |
| `health_checks` | enabled | authenticated: true | — | — | — |
| `historico_alertas` | enabled | authenticated: "public"."is_admin"("auth"."uid"()) | authenticated: "public"."is_admin"("auth"."uid"()) | — | — |
| `historico_calculos_folha` | enabled | authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id) OR public.is_admin(auth.uid())<br>authenticated: ("empresa_id" = (("auth"."jwt"() ->> 'empresa_id'::"text"))::"uuid") | authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id) OR public.is_admin(auth.uid())<br>authenticated: ("empresa_id" = (("auth"."jwt"() ->> 'empresa_id'::"text"))::"uuid") | authenticated: public.pode_gerir_rh(empresa_id) | authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: empresa_id::uuid = ( current_setting('request.jwt.claims', true)::jsonb -> 'app_metadata' ->> 'empresa_id' )::uuid AND public |
| `historico_cargo` | enabled | authenticated: colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))<br>authenticated: empresa_id IN (SELECT empresa_id FROM public.user_empresas WHERE user_id = auth.uid()) | authenticated: colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))<br>authenticated: empresa_id IN (SELECT empresa_id FROM public.user_empresas WHERE user_id = auth.uid()) | authenticated: colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))<br>authenticated: empresa_id IN (SELECT empresa_id FROM public.user_empresas WHERE user_id = auth.uid()) | authenticated: colaborador_id IN (SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))<br>authenticated: empresa_id IN (SELECT empresa_id FROM public.user_empresas WHERE user_id = auth.uid()) |
| `historico_contratos` | enabled | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid())) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid())) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid())) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid())) |
| `historico_ferias` | enabled | authenticated: ferias_id IN (SELECT id FROM public.ferias WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))<br>authenticated: EXISTS ( SELECT 1 FROM public.ferias f JOIN public.colaboradores c ON c.id = f.colaborador_id WHERE f.id = historico_ferias.f | authenticated: ferias_id IN (SELECT id FROM public.ferias WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))<br>authenticated: EXISTS ( SELECT 1 FROM public.ferias f JOIN public.colaboradores c ON c.id = f.colaborador_id WHERE f.id = historico_ferias.f | authenticated: ferias_id IN (SELECT id FROM public.ferias WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))<br>authenticated: EXISTS ( SELECT 1 FROM public.ferias f JOIN public.colaboradores c ON c.id = f.colaborador_id WHERE f.id = historico_ferias.f | authenticated: ferias_id IN (SELECT id FROM public.ferias WHERE empresa_id IN (SELECT public.get_user_empresas(auth.uid())))<br>authenticated: EXISTS ( SELECT 1 FROM public.ferias f JOIN public.colaboradores c ON c.id = f.colaborador_id WHERE f.id = historico_ferias.f |
| `historico_rescisoes` | enabled | authenticated: public.pode_gerir_pessoas(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id) | authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id) | authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id) | authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id) |
| `historico_salarial` | enabled | authenticated: public.rls_tenant_or_admin(empresa_id)<br>authenticated: public.sou_o_colaborador(colaborador_id)<br>authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.sou_o_colaborador(colaborador_id) | authenticated: public.rls_tenant_or_admin(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id) | authenticated: public.rls_tenant_or_admin(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id) | authenticated: public.rls_tenant_or_admin(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id) |
| `holerite_distribuicoes` | enabled | authenticated: public.pode_gerir_rh((SELECT f.empresa_id FROM public.folhas_pagamento f WHERE f.id = holerite_distribuicoes.folha_id)) OR pu<br>authenticated: (EXISTS ( SELECT 1 FROM ("public"."folhas_pagamento" "fp" JOIN "public"."user_empresas" "ue" ON (("ue"."empresa_id" = "fp"."e | — | — | — |
| `holerites` | enabled | authenticated: public.sou_o_colaborador(colaborador_id) AND EXISTS ( SELECT 1 FROM public.folhas_pagamento f WHERE f.id = holerites.folha_id<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = holerites.colaborador_id AND public.pode_gerir_rh(c.empresa_id) )<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = holerites.colaborador_id AND public.pode_gerir_rh(c.empresa_id) )<br>authenticated: public.sou_o_colaborador(colaborador_id) | authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = holerites.colaborador_id AND public.pode_gerir_rh(c.empresa_id) )<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = holerites.colaborador_id AND public.pode_gerir_rh(c.empresa_id) ) | authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = holerites.colaborador_id AND public.pode_gerir_rh(c.empresa_id) )<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = holerites.colaborador_id AND public.pode_gerir_rh(c.empresa_id) ) | authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = holerites.colaborador_id AND public.pode_gerir_rh(c.empresa_id) )<br>authenticated: EXISTS ( SELECT 1 FROM public.colaboradores c WHERE c.id = holerites.colaborador_id AND public.pode_gerir_rh(c.empresa_id) ) |
| `homologacoes` | enabled | authenticated: empresa_id = public.get_auth_empresa_id() | authenticated: empresa_id = public.get_auth_empresa_id() | authenticated: empresa_id = public.get_auth_empresa_id() | authenticated: empresa_id = public.get_auth_empresa_id() |
| `homologacoes_rescisao` | enabled | public: desligamento_id IN ( SELECT id FROM public.desligamentos WHERE empresa_id IN (SELECT public.get_user_empresa_ids()) )<br>public: (EXISTS ( SELECT 1 FROM ("public"."desligamentos" "d" JOIN "public"."user_empresas" "ue" ON (("d"."empresa_id" = "ue"."empresa_id")) | public: desligamento_id IN ( SELECT id FROM public.desligamentos WHERE empresa_id IN (SELECT public.get_user_empresa_ids()) )<br>public: (EXISTS ( SELECT 1 FROM ("public"."desligamentos" "d" JOIN "public"."user_empresas" "ue" ON (("d"."empresa_id" = "ue"."empresa_id")) | public: desligamento_id IN ( SELECT id FROM public.desligamentos WHERE empresa_id IN (SELECT public.get_user_empresa_ids()) )<br>public: (EXISTS ( SELECT 1 FROM ("public"."desligamentos" "d" JOIN "public"."user_empresas" "ue" ON (("d"."empresa_id" = "ue"."empresa_id")) | public: desligamento_id IN ( SELECT id FROM public.desligamentos WHERE empresa_id IN (SELECT public.get_user_empresa_ids()) )<br>public: (EXISTS ( SELECT 1 FROM ("public"."desligamentos" "d" JOIN "public"."user_empresas" "ue" ON (("d"."empresa_id" = "ue"."empresa_id")) |
| `ia_provisoes_alertas` | enabled | authenticated: public.rls_tenant_or_admin(empresa_id)<br>authenticated: empresa_id IS NULL OR public.pertence_a_empresa(empresa_id)<br>authenticated: ("empresa_id" IN ( SELECT "public"."get_user_empresas"("auth"."uid"()) AS "get_user_empresas")) | — | — | — |
| `idempotency_keys` | enabled | service_role: true | service_role: true | service_role: true | service_role: true |
| `identidades_genero` | enabled | public: ("auth"."role"() = 'authenticated'::"text") | — | — | — |
| `inscricoes_cursos` | enabled | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: colaborador_id IN ( SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresa_ids()) ) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: colaborador_id IN ( SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresa_ids()) ) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: colaborador_id IN ( SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresa_ids()) ) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: colaborador_id IN ( SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresa_ids()) ) |
| `integracao_logs` | enabled | public: auth.role() = 'authenticated'<br>authenticated: public.is_admin(auth.uid())<br>authenticated: public.is_admin(auth.uid())<br>authenticated: "public"."is_admin"("auth"."uid"()) | public: auth.role() = 'authenticated' | public: auth.role() = 'authenticated' | — |
| `integracoes` | enabled | authenticated: "public"."is_admin"("auth"."uid"()) | authenticated: "public"."is_admin"("auth"."uid"()) | authenticated: "public"."is_admin"("auth"."uid"()) | authenticated: "public"."is_admin"("auth"."uid"()) |
| `ip_whitelist` | enabled | authenticated: "public"."is_admin"("auth"."uid"()) | authenticated: "public"."is_admin"("auth"."uid"()) | authenticated: "public"."is_admin"("auth"."uid"()) | authenticated: "public"."is_admin"("auth"."uid"()) |
| `itens_folha` | enabled | authenticated: public.pode_gerir_rh((SELECT f.empresa_id FROM public.folhas_pagamento f WHERE f.id = itens_folha.folha_id)) OR public.is_adm<br>public: (EXISTS ( SELECT 1 FROM "public"."folhas_pagamento" "f" WHERE (("f"."id" = "itens_folha"."folha_id") AND ("f"."empresa_id" IN ( SELE | authenticated: public.pode_gerir_rh((SELECT f.empresa_id FROM public.folhas_pagamento f WHERE f.id = itens_folha.folha_id)) OR public.is_adm<br>public: (EXISTS ( SELECT 1 FROM "public"."folhas_pagamento" "f" WHERE (("f"."id" = "itens_folha"."folha_id") AND ("f"."empresa_id" IN ( SELE | authenticated: public.pode_gerir_rh((SELECT f.empresa_id FROM public.folhas_pagamento f WHERE f.id = itens_folha.folha_id)) OR public.is_adm<br>public: (EXISTS ( SELECT 1 FROM "public"."folhas_pagamento" "f" WHERE (("f"."id" = "itens_folha"."folha_id") AND ("f"."empresa_id" IN ( SELE | authenticated: public.pode_gerir_rh((SELECT f.empresa_id FROM public.folhas_pagamento f WHERE f.id = itens_folha.folha_id)) OR public.is_adm<br>public: (EXISTS ( SELECT 1 FROM "public"."folhas_pagamento" "f" WHERE (("f"."id" = "itens_folha"."folha_id") AND ("f"."empresa_id" IN ( SELE |
| `jornadas` | enabled | public: auth.uid() IS NOT NULL<br>authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: public.rls_tenant_or_admin(empresa_id)<br>authenticated: empresa_id = public.get_auth_empresa_id() | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: public.rls_tenant_or_admin(empresa_id)<br>authenticated: empresa_id = public.get_auth_empresa_id() | public: auth.uid() IS NOT NULL<br>authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: public.rls_tenant_or_admin(empresa_id)<br>authenticated: empresa_id = public.get_auth_empresa_id() | public: auth.uid() IS NOT NULL<br>authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: public.rls_tenant_or_admin(empresa_id)<br>authenticated: empresa_id = public.get_auth_empresa_id() |
| `jornadas_horarios` | enabled | authenticated: jornada_id IN ( SELECT id FROM public.jornadas WHERE empresa_id = public.get_auth_empresa_id() ) | authenticated: jornada_id IN ( SELECT id FROM public.jornadas WHERE empresa_id = public.get_auth_empresa_id() ) | authenticated: jornada_id IN ( SELECT id FROM public.jornadas WHERE empresa_id = public.get_auth_empresa_id() ) | authenticated: jornada_id IN ( SELECT id FROM public.jornadas WHERE empresa_id = public.get_auth_empresa_id() ) |
| `lancamentos_contabeis` | enabled | public: public.pertence_a_empresa(empresa_id)<br>authenticated: ("empresa_id" IN ( SELECT "public"."get_user_empresas"("auth"."uid"()) AS "get_user_empresas")) | authenticated: public.pertence_a_empresa(empresa_id) | — | — |
| `lancamentos_folha` | enabled | authenticated: EXISTS (SELECT 1 FROM public.holerites h WHERE h.id = lancamentos_folha.holerite_id AND public.sou_o_colaborador(h.colaborado<br>authenticated: EXISTS ( SELECT 1 FROM public.holerites h JOIN public.colaboradores c ON c.id = h.colaborador_id WHERE h.id = lancamentos_fol<br>authenticated: EXISTS ( SELECT 1 FROM public.holerites h JOIN public.colaboradores c ON c.id = h.colaborador_id WHERE h.id = lancamentos_fol<br>authenticated: EXISTS ( SELECT 1 FROM public.holerites h WHERE h.id = lancamentos_folha.holerite_id AND public.sou_o_colaborador(h.colaborad | authenticated: EXISTS ( SELECT 1 FROM public.holerites h JOIN public.colaboradores c ON c.id = h.colaborador_id WHERE h.id = lancamentos_fol<br>authenticated: EXISTS ( SELECT 1 FROM public.holerites h JOIN public.colaboradores c ON c.id = h.colaborador_id WHERE h.id = lancamentos_fol | authenticated: EXISTS ( SELECT 1 FROM public.holerites h JOIN public.colaboradores c ON c.id = h.colaborador_id WHERE h.id = lancamentos_fol<br>authenticated: EXISTS ( SELECT 1 FROM public.holerites h JOIN public.colaboradores c ON c.id = h.colaborador_id WHERE h.id = lancamentos_fol | authenticated: EXISTS ( SELECT 1 FROM public.holerites h JOIN public.colaboradores c ON c.id = h.colaborador_id WHERE h.id = lancamentos_fol<br>authenticated: EXISTS ( SELECT 1 FROM public.holerites h JOIN public.colaboradores c ON c.id = h.colaborador_id WHERE h.id = lancamentos_fol |
| `legado_people_hub` | forced | authenticated: public.pode_gerir_rh(empresa_id) | — | — | — |
| `lgpd_consentimentos` | enabled | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: colaborador_id IN ( SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresa_ids()) ) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: colaborador_id IN ( SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresa_ids()) ) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: colaborador_id IN ( SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresa_ids()) ) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: colaborador_id IN ( SELECT id FROM public.colaboradores WHERE empresa_id IN (SELECT public.get_user_empresa_ids()) ) |
| `lgpd_fila_limpeza` | enabled | authenticated: (("auth"."jwt"() ->> 'role'::"text") = 'service_role'::"text") | authenticated: (("auth"."jwt"() ->> 'role'::"text") = 'service_role'::"text") | authenticated: (("auth"."jwt"() ->> 'role'::"text") = 'service_role'::"text") | authenticated: (("auth"."jwt"() ->> 'role'::"text") = 'service_role'::"text") |
| `lgpd_politicas_retencao` | enabled | public: ("auth"."role"() = 'authenticated'::"text") | — | — | — |
| `lgpd_purge_log` | enabled | authenticated: public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'rh'::public.app_role) | — | — | — |
| `lgpd_retencao_logs` | enabled | authenticated: public.has_role(auth.uid(), 'admin') | authenticated: public.has_role(auth.uid(), 'admin') | authenticated: public.has_role(auth.uid(), 'admin') | authenticated: public.has_role(auth.uid(), 'admin') |
| `lgpd_solicitacoes` | enabled | authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.sou_o_colaborador(colaborador_id)<br>authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.sou_o_colaborador(colaborador_id) | authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id) | authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id) | authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id) |
| `linhas_transporte` | enabled | authenticated: vale_transporte_id IN (SELECT id FROM public.vales_transporte WHERE colaborador_id IN (SELECT id FROM public.colaboradores WH<br>authenticated: vale_transporte_id IN ( SELECT vt.id FROM public.vales_transporte vt JOIN public.colaboradores c ON c.id = vt.colaborador_id  | authenticated: vale_transporte_id IN (SELECT id FROM public.vales_transporte WHERE colaborador_id IN (SELECT id FROM public.colaboradores WH<br>authenticated: vale_transporte_id IN ( SELECT vt.id FROM public.vales_transporte vt JOIN public.colaboradores c ON c.id = vt.colaborador_id  | authenticated: vale_transporte_id IN (SELECT id FROM public.vales_transporte WHERE colaborador_id IN (SELECT id FROM public.colaboradores WH<br>authenticated: vale_transporte_id IN ( SELECT vt.id FROM public.vales_transporte vt JOIN public.colaboradores c ON c.id = vt.colaborador_id  | authenticated: vale_transporte_id IN (SELECT id FROM public.vales_transporte WHERE colaborador_id IN (SELECT id FROM public.colaboradores WH<br>authenticated: vale_transporte_id IN ( SELECT vt.id FROM public.vales_transporte vt JOIN public.colaboradores c ON c.id = vt.colaborador_id  |
| `locais_trabalho` | enabled | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid())) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid())) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid())) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid())) |
| `log_envio_relatorios` | enabled | authenticated: EXISTS (SELECT 1 FROM public.relatorios_agendados ra WHERE ra.id = log_envio_relatorios.agendamento_id AND ra.empresa_id IN ( | — | — | — |
| `login_attempts` | enabled | authenticated: "public"."is_admin"("auth"."uid"()) | authenticated: ("auth"."uid"() IS NOT NULL) | — | — |
| `login_lockouts` | enabled | service_role: true | service_role: true | service_role: true | service_role: true |
| `login_rate_limits` | enabled | public: "public"."is_admin"("auth"."uid"()) | public: "public"."is_admin"("auth"."uid"()) | public: "public"."is_admin"("auth"."uid"()) | public: "public"."is_admin"("auth"."uid"()) |
| `logs_integracoes` | enabled | authenticated: "public"."is_admin"("auth"."uid"()) | authenticated: "public"."is_admin"("auth"."uid"()) | — | — |
| `logs_sincronizacao` | enabled | authenticated: public.is_admin(auth.uid()) OR public.pode_gerir_rh(empresa_id) | — | — | — |
| `logs_sistema` | enabled | authenticated: public.is_admin(auth.uid())<br>public: (EXISTS ( SELECT 1 FROM "auth"."users" WHERE (("users"."id" = "auth"."uid"()) AND (("users"."raw_user_meta_data" ->> 'role'::"text")<br>public: ("auth"."uid"() IN ( SELECT "user_roles"."user_id" FROM "public"."user_roles" WHERE ("user_roles"."role" = 'admin'::"public"."app_ro | authenticated: empresa_id = ( current_setting('request.jwt.claims', true)::jsonb -> 'app_metadata' ->> 'empresa_id' )::uuid<br>public: ("auth"."uid"() = "user_id") | — | — |
| `lotacoes` | enabled | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: public.rls_tenant_or_admin(empresa_id) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: public.rls_tenant_or_admin(empresa_id) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: public.rls_tenant_or_admin(empresa_id) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: public.rls_tenant_or_admin(empresa_id) |
| `medidas_ciencia_tokens` | enabled | authenticated: (("empresa_id" IN ( SELECT "user_empresas"."empresa_id" FROM "public"."user_empresas" WHERE ("user_empresas"."user_id" = "aut | authenticated: (("empresa_id" IN ( SELECT "user_empresas"."empresa_id" FROM "public"."user_empresas" WHERE ("user_empresas"."user_id" = "aut | — | — |
| `medidas_disciplinares` | enabled | authenticated: public.pode_gerir_pessoas(empresa_id)<br>authenticated: public.sou_o_colaborador(colaborador_id)<br>authenticated: public.pode_gerir_rh(empresa_id) OR public.pode_gerir_pessoas(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.sou_o_colaborador(colaborador_id) | authenticated: public.pode_gerir_pessoas(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id) OR public.pode_gerir_pessoas(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id) | authenticated: public.pode_gerir_pessoas(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id) OR public.pode_gerir_pessoas(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id) | authenticated: public.pode_gerir_rh(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id) OR public.pode_gerir_pessoas(empresa_id)<br>authenticated: public.pode_gerir_rh(empresa_id) |
| `medidas_disciplinares_anexos` | enabled | authenticated: EXISTS (SELECT 1 FROM public.medidas_disciplinares m WHERE m.id = medida_id AND public.pode_gerir_rh(m.empresa_id))<br>public: ("auth"."uid"() IN ( SELECT "user_roles"."user_id" FROM "public"."user_roles" WHERE ("user_roles"."role" = ANY (ARRAY['admin'::"publ | authenticated: EXISTS (SELECT 1 FROM public.medidas_disciplinares m WHERE m.id = medida_id AND public.pode_gerir_rh(m.empresa_id))<br>public: ("auth"."uid"() IN ( SELECT "user_roles"."user_id" FROM "public"."user_roles" WHERE ("user_roles"."role" = ANY (ARRAY['admin'::"publ | authenticated: EXISTS (SELECT 1 FROM public.medidas_disciplinares m WHERE m.id = medida_id AND public.pode_gerir_rh(m.empresa_id))<br>public: ("auth"."uid"() IN ( SELECT "user_roles"."user_id" FROM "public"."user_roles" WHERE ("user_roles"."role" = ANY (ARRAY['admin'::"publ | authenticated: EXISTS (SELECT 1 FROM public.medidas_disciplinares m WHERE m.id = medida_id AND public.pode_gerir_rh(m.empresa_id))<br>public: ("auth"."uid"() IN ( SELECT "user_roles"."user_id" FROM "public"."user_roles" WHERE ("user_roles"."role" = ANY (ARRAY['admin'::"publ |
| `medidas_disciplinares_contestacao_anexos` | enabled | authenticated: empresa_id IN (SELECT ue.empresa_id FROM public.user_empresas ue WHERE ue.user_id = auth.uid())<br>authenticated: public.pode_gerir_rh(empresa_id) OR uploaded_by = auth.uid() | authenticated: empresa_id IN (SELECT ue.empresa_id FROM public.user_empresas ue WHERE ue.user_id = auth.uid())<br>authenticated: public.pode_gerir_rh(empresa_id) OR uploaded_by = auth.uid() | authenticated: public.pode_gerir_rh(empresa_id) OR uploaded_by = auth.uid() | authenticated: empresa_id IN (SELECT ue.empresa_id FROM public.user_empresas ue WHERE ue.user_id = auth.uid())<br>authenticated: public.pode_gerir_rh(empresa_id) OR uploaded_by = auth.uid() |
| `medidas_disciplinares_integracao` | enabled | authenticated: (("empresa_id" IN ( SELECT "public"."get_user_empresas"("auth"."uid"()) AS "get_user_empresas")) AND ("public"."has_role"("au<br>authenticated: ("empresa_id" IN ( SELECT "public"."get_user_empresas"("auth"."uid"()) AS "get_user_empresas")) | authenticated: (("empresa_id" IN ( SELECT "public"."get_user_empresas"("auth"."uid"()) AS "get_user_empresas")) AND ("public"."has_role"("au | authenticated: (("empresa_id" IN ( SELECT "public"."get_user_empresas"("auth"."uid"()) AS "get_user_empresas")) AND ("public"."has_role"("au | authenticated: (("empresa_id" IN ( SELECT "public"."get_user_empresas"("auth"."uid"()) AS "get_user_empresas")) AND ("public"."has_role"("au |
| `medidas_disciplinares_workflow_log` | enabled | authenticated: public.user_belongs_to_empresa(auth.uid(), empresa_id) | — | — | — |
| `metas_okrs` | enabled | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: ("empresa_id" IN ( SELECT "public"."get_user_empresas"("auth"."uid"()) AS "get_user_empresas")) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: ("empresa_id" IN ( SELECT "public"."get_user_empresas"("auth"."uid"()) AS "get_user_empresas")) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: ("empresa_id" IN ( SELECT "public"."get_user_empresas"("auth"."uid"()) AS "get_user_empresas")) | authenticated: empresa_id IN (SELECT public.get_user_empresas(auth.uid()))<br>authenticated: ("empresa_id" IN ( SELECT "public"."get_user_empresas"("auth"."uid"()) AS "get_user_empresas")) |
| `metricas_processamento` | enabled | public: "public"."is_admin"("auth"."uid"())<br>public: (("auth"."jwt"() ->> 'role'::"text") = 'service_role'::"text") | public: (("auth"."jwt"() ->> 'role'::"text") = 'service_role'::"text") | public: (("auth"."jwt"() ->> 'role'::"text") = 'service_role'::"text") | public: (("auth"."jwt"() ->> 'role'::"text") = 'service_role'::"text") |
| … +228 linhas — lista completa em `context.json` | | | | | |

> `—` com RLS ligado = ninguém além de service_role. `sem RLS` = qualquer chave anon lê/escreve tudo.

## Onde o RLS é IGNORADO (service_role) — 574 arquivo(s)

- `docs/auditoria/sql-preservado/20260820000000_p0_fix_auditoria_rpc.sql`
- `docs/auditoria/sql-preservado/FIX_APLICAR_REGISTRAR_AUDITORIA.sql`
- `docs/ninebox-pre-aplicacao.sql`
- `docs/ninebox-verificacao-truncate.sql`
- `scripts/ai-context/cenarios.mjs`
- `scripts/ai-context/gerar.unit.mjs`
- `scripts/audit-edge-authz.mjs`
- `scripts/audit-rls-least-privilege.mjs`
- `scripts/audit-rls-pii.mjs`
- `scripts/audit-rls-tenant-open.mjs`
- `scripts/audit-security-config.mjs`
- `scripts/autofix/regras/dados.mjs`
- `scripts/autofix/regras/dados.test.mjs`
- `scripts/canonical-invariants.sql`
- `scripts/e2e/ensure-fixtures.mjs`
- `scripts/e2e/seed.mjs`
- `scripts/e2e/verify-seed.mjs`
- `scripts/inventario/gerar-banco.mjs`
- `scripts/provision-e2e-users.mjs`
- `scripts/regras_negocio/generate.py`
- `scripts/regras_negocio/test_generate.py`
- `scripts/secfix_correcao2_rpcs.sql`
- `scripts/secfix_correcao3_pgsodium.sql`
- `scripts/simulacao/verify_bridge_contract.cjs`
- `scripts/supabase_snapshot/snapshot.py`
- `scripts/tests/asserts-acesso-gestor.sql`
- `scripts/tests/asserts-base-carga-unica.sql`
- `scripts/tests/asserts-decisao-por-outra-pessoa.sql`
- `scripts/tests/asserts-funcoes-que-leem.sql`
- `scripts/tests/asserts-gravacoes.sql`
- `scripts/tests/asserts-regras-por-empresa.sql`
- `scripts/tests/asserts-relogio-duas-sedes.sql`
- `scripts/tests/asserts-situacao-de-acesso.sql`
- `scripts/tests/audit-edge-authz.test.mjs`
- `scripts/tests/ensaio-preparo.sql`
- `scripts/tests/fixtures-cadastro-bitrix.sql`
- `scripts/training-images-homolog/homolog.mjs`
- `scripts/training-images-homolog/scheduler-enable.sql`
- `scripts/training-images-local/autoqueue.test.sql`
- `scripts/training-images-local/bootstrap.sql`
- `scripts/training-images-local/edge-http-test.mjs`
- `scripts/training-images-local/rls.test.sql`
- `src/components/lgpd/AlertasPiiPanel.tsx`
- `src/components/lgpd/RetencaoAuditoriaPanel.tsx`
- `src/components/usuarios/BloqueiosLoginCard.tsx`
- `src/hooks/__tests__/useBruteForceProtection.test.ts`
- `src/hooks/useAcessoBancarioAuditoria.ts`
- `src/hooks/useBruteForceProtection.ts`
- `src/hooks/useDocumentOCR.ts`
- `src/hooks/useManutencaoRotinas.ts`
- `src/hooks/useMcpConfig.ts`
- `src/hooks/usePontoDashboard.ts`
- `src/pages/ContratacaoPage.tsx`
- `src/schemas/manutencaoObservabilidade.ts`
- `src/services/__tests__/rescisaoService.test.ts`
- `src/services/edgeFunctionsService.ts`
- `src/services/esocialService.ts`
- `src/services/rescisaoService.ts`
- `src/services/trainingImages/__tests__/guardrails.test.ts`
- `src/services/trainingImages/__tests__/migration.test.ts`
- `src/tests/e2e-seed-guards.test.ts`
- `src/tests/rpc-permissions.test.ts`
- `supabase/FIX_APLICAR_REGISTRAR_AUDITORIA.sql`
- `supabase/baseline/20260831_canonical/canonical_auth_schema.sql`
- `supabase/baseline/20260831_canonical/canonical_storage_schema.sql`
- `supabase/functions/OCR/authz.ts`
- `supabase/functions/OCR/index.ts`
- `supabase/functions/_shared/aal2.test.ts`
- `supabase/functions/_shared/authz.ts`
- `supabase/functions/_shared/canalWhatsapp.ts`
- `supabase/functions/_shared/contratos/arnes.ts`
- `supabase/functions/_shared/csrf.ts`
- `supabase/functions/_shared/monitor.ts`
- `supabase/functions/_shared/ocr.ts`
- `supabase/functions/_shared/outboundDelivery.ts`
- `supabase/functions/_shared/promo-tarefas/bancoSupabase.ts`
- `supabase/functions/_shared/promo-tarefas/eventos.ts`
- `supabase/functions/_shared/ssrf-guard.ts`
- `supabase/functions/_shared/supabaseFalso.ts`
- `supabase/functions/adiantamento-salarial/index.ts`
- `supabase/functions/admin-retencao-auditoria/index.ts`
- `supabase/functions/admin-usuarios/index.ts`
- `supabase/functions/admissao-publica/index.ts`
- `supabase/functions/alertas-dp/index.ts`
- `supabase/functions/alertas-preditivos/index.ts`
- `supabase/functions/assinaturaDigital/index.ts`
- `supabase/functions/assistente-ia/index.ts`
- `supabase/functions/auditoria/index.ts`
- `supabase/functions/auth-gov-br/index.ts`
- `supabase/functions/auth-login/index.ts`
- `supabase/functions/backup-automatico/index.ts`
- `supabase/functions/cache/index.ts`
- `supabase/functions/calcular-13-salario/index.ts`
- `supabase/functions/calcular-ferias/index.ts`
- `supabase/functions/calcular-folha/index.ts`
- `supabase/functions/calcular-folha/tabelaLegal.test.ts`
- `supabase/functions/calcular-provisoes/fecharLog.ts`
- `supabase/functions/calcular-provisoes/index.ts`
- `supabase/functions/calcular-rescisao/index.ts`
- `supabase/functions/calendario-api/index.ts`
- `supabase/functions/cnab-remessa/index.ts`
- `supabase/functions/colaboradores-api/index.ts`
- `supabase/functions/colaboradores-api/logica.ts`
- `supabase/functions/consultarCEP/index.ts`
- `supabase/functions/consultarCNPJ/index.ts`
- `supabase/functions/criptografia/index.ts`
- `supabase/functions/dctfweb/index.ts`
- `supabase/functions/disparo-webhooks/index.ts`
- `supabase/functions/distribuir-holerites/index.ts`
- `supabase/functions/emprestimo-consignado/index.ts`
- `supabase/functions/enviar-email-admissao/index.ts`
- `supabase/functions/enviar-esocial/index.ts`
- `supabase/functions/enviar-relatorio/index.ts`
- `supabase/functions/eventos-despachante/index.ts`
- `supabase/functions/eventos-inbox/index.ts`
- `supabase/functions/exportacao/index.ts`
- `supabase/functions/external-db-bridge/access.ts`
- `supabase/functions/external-db-bridge/index.ts`
- `supabase/functions/external-db-bridge/validation.test.ts`
- `supabase/functions/external-db-bridge/validation.ts`
- `supabase/functions/fechar-folha/index.ts`
- `supabase/functions/fgts-digital/index.ts`
- `supabase/functions/folha-metrics/index.ts`
- `supabase/functions/gerar-aej/index.ts`
- `supabase/functions/gerar-afd/index.ts`
- `supabase/functions/gerar-contrato-pdf/index.ts`
- `supabase/functions/gerar-guias/index.ts`
- `supabase/functions/gerar-holerite/index.ts`
- `supabase/functions/gerar-ltcat-os/index.ts`
- `supabase/functions/gerar-medida-disciplinar-pdf/index.ts`
- `supabase/functions/gerar-pgr/index.ts`
- `supabase/functions/healthcheck/index.ts`
- `supabase/functions/importacao/index.ts`
- `supabase/functions/ingest-ponto-rep/index.ts`
- `supabase/functions/integracao/index.ts`
- `supabase/functions/limpeza/rotina-desligada.ts`
- `supabase/functions/manutencao-observabilidade/handler_test.ts`
- `supabase/functions/manutencao-observabilidade/index.ts`
- `supabase/functions/metabase-embed/index.ts`
- `supabase/functions/metricas/index.ts`
- `supabase/functions/metrics/index.ts`
- `supabase/functions/notificacao/index.ts`
- `supabase/functions/pagar-desligamento/index.ts`
- `supabase/functions/parse-afdt/index.ts`
- `supabase/functions/pix-lote/index.ts`
- `supabase/functions/process-document-ocr/index.ts`
- `supabase/functions/processar-agendamentos/index.ts`
- `supabase/functions/processar-ponto-offline/index.ts`
- `supabase/functions/processar-ponto/index.ts`
- `supabase/functions/rateLimit/index.ts`
- … +424 (lista completa em `context.json`)

## Funções SQL `SECURITY DEFINER` (rodam com privilégio do dono, ignoram RLS)

- `_admissao_consumir_token`
- `_admissao_token_row`
- `_assert`
- `_is_admin_bypass`
- `_purge_audit_log_internal`
- `_safe_audit_trigger`
- `_scan_status_anomalies_global`
- `_set_uid`
- `acesso_auditar`
- `acesso_chefe_id`
- `acesso_meu_colaborador_id`
- `acesso_meus_papeis`
- `acesso_minha_conta_id`
- `acesso_pode`
- `acesso_tem_papel`
- `admin_associar_usuario_empresa`
- `admin_definir_pin_quiosque`
- `admin_list_pii_access`
- `admin_list_pii_alerts`
- `admin_list_profiles`
- `admin_list_security_definer_rpcs`
- `admin_list_user_roles`
- `admin_remove_user_role`
- `admin_set_user_role`
- `admissao_anexar_documento_rh`
- `admissao_assinar_contrato`
- `admissao_marcar_documentos`
- `admissao_registrar_documento`
- `admissao_salvar_dados`
- `agendar_dreno_fila_notificacoes`
- `alertar_coletores_ponto_parados`
- `anonimizar_dados_pessoais`
- `aplicar_medida_folha_ponto`
- `aprovar_despesa`
- `arquivar_comissao_regra`
- `assinar_aviso_ferias`
- `assinar_desligamento`
- `assinar_espelho_ponto`
- `associar_pis_colaborador_afdt`
- `audit_delete_operation`
- `auto_vincular_admins_empresa`
- `autorizar_comissao_percentual`
- `avisar_rh_cadastro_pendente`
- `backfill_training_image_requests`
- `bloquear_autoatendimento_quem_usa_relogio`
- `calcular_prazo_cat`
- `calcular_provisao_do_holerite`
- `candidatura_na_minha_empresa`
- `check_account_lockout`
- `check_brute_force`
- `check_ciencia_rate_limit`
- `check_idempotency_anomalies`
- `check_login_lock`
- `check_processamento_timeout`
- `check_rate_limit`
- `claim_admission_esocial_event`
- `claim_due_report_schedules`
- `claim_training_image`
- `claim_training_image_requests`
- `clean_idle_connections`
- `cleanup_ciencia_rate_limits`
- `cleanup_expired_login_attempts`
- `cleanup_expired_rate_limit_logs`
- `cleanup_expired_rate_limits`
- `cleanup_old_login_attempts`
- `clinicas_proximas`
- `colaborador_conferencia_resolver`
- `colaborador_usa_relogio`
- `colaborador_usa_relogio_por_id`
- `colaboradores_publicar_evento`
- `colaboradores_visiveis`
- `comissao_percentual_efetivo`
- `comissao_percentual_vigente`
- `comissao_pode_ajustar`
- `comissao_pode_ver`
- `comissao_por_colaborador`
- `comissao_publicar_percentual`
- `comissao_publicar_todos`
- `comissao_regras_listar`
- `comissao_resolver`
- `consumir_pendencias_medida_no_holerite`
- `contrato_assinar_por_token`
- `contrato_consultar_por_token`
- `contrato_estender_expiracao`
- `contrato_gerar_token_assinatura`
- `contrato_lembretes_pendentes`
- `contrato_montar_variaveis`
- `contrato_preview_url_por_token`
- `contrato_resolver_template`
- `contrato_revogar_token`
- `contrato_token_evento_registrar`
- `contrato_verificar_autenticidade`
- `contrato_verificar_autenticidade_v2`
- `contratos_alertar_vencimentos`
- `contratos_enviar_lembretes_assinatura`
- `corrigir_batida_ponto`
- `create_entity_version`
- `criar_batida_da_divergencia_afdt`
- `criar_feedback_seguro`
- `decidir_aprovacao_gestor`
- `decrypt_dados_bancarios`
- `decrypt_dados_bancarios_tenant`
- `decrypt_pii`
- `definir_tipo_dia_justificativa_relogio`
- `desvincular_funcionario_relogio`
- `detectar_fraude_ponto`
- `documento_listar`
- `documento_registrar`
- `documentos_admissao_marcar_anteriores`
- `documentos_sync_empresa_id`
- `dp_audit_log_immutable`
- `dp_audit_log_prevent_future`
- `dp_catalog_pii`
- `dp_check_log_rotation`
- `dp_check_rls_index_coverage`
- `dp_connection_health`
- `dp_create_next_partition`
- `dp_decrypt_pii`
- `dp_e_gestor_ou_rh`
- `dp_encrypt_pii`
- `dp_has_role`
- `dp_hash_pii`
- `dp_missing_indexes`
- `dp_post_migration_check`
- `dp_pre_deploy_gate`
- `dp_require_role`
- `dp_run_retention`
- `dp_telemetria_listar`
- `dp_telemetria_purgar`
- `dp_track_pii_access`
- `edge_rate_limit_check`
- `edge_rate_limit_check_dual`
- `empresa_do_colaborador`
- `empresas_folha_automatica`
- `encerrar_comissao_regra`
- `encrypt_contas_bancarias_fields`
- `encrypt_dados_bancarios`
- `encrypt_pii`
- `encrypt_pix_itens_fields`
- `enfileirar_esocial_medida_disciplinar`
- `enforce_afastamento_hash`
- `enforce_aso_hash`
- `enforce_batida_ponto_hash`
- `enforce_cat_hash`
- `enforce_cnab_remessa_hash`
- `enforce_desligamento_hash`
- `enforce_documento_assinatura_hash`
- `enforce_epi_entrega_hash`
- `enforce_esocial_evento_hash`
- `enforce_ferias_hash`
- `enforce_folha_pagamento_hash`
- `enforce_holerite_signed_hash`
- `enforce_log_retention`
- `enforce_medida_disciplinar_hash`
- `enforce_report_schedule_authorship`
- `enqueue_training_image_request`
- `evento_inbox_ao_receber`
- `evento_inbox_processar`
- `eventos_cron_valido`
- `eventos_destino_ativar`
- `eventos_destino_salvar`
- `eventos_finalizar`
- `eventos_publicar`
- `eventos_receber`
- `eventos_reenfileirar`
- `eventos_reenviar_janela`
- `eventos_reprocessar_entrada`
- `eventos_republicar_sem_destino`
- `eventos_reservar_lote`
- `eventos_rota_testar`
- `eventos_segredo_destino`
- `eventos_status`
- `feriados_publicar_evento`
- `ferias_publicar_evento`
- `finalizar_feedback`
- `finish_report_schedule_claim`
- `finish_training_image_request`
- `fn_ajuste_aprovado_vira_batida`
- `fn_ajuste_ponto_decisao`
- `fn_alert_pii_access_anomaly`
- `fn_alert_severe_disciplinary_measure`
- `fn_atualizar_status_ferias_diario`
- `fn_audit_biometric_failure`
- `fn_auto_generate_training_certificate`
- `fn_batida_de_correcao`
- `fn_batida_desconsiderar`
- `fn_candidatura_set_empresa`
- `fn_colaborador_cargo_historico`
- `fn_colaborador_liga_cargo`
- `fn_colaborador_sync_cargo_texto`
- `fn_comissao_cargo_publicar`
- `fn_comissao_colaborador_publicar`
- `fn_comissao_historico_publicar`
- `fn_comissao_padrao_publicar`
- `fn_comissao_regra_publicar`
- `fn_consignado_valida_margem`
- `fn_consolidar_batidas`
- `fn_create_default_onboarding_tasks`
- `fn_departamento_mesma_empresa`
- `fn_devolver_vinculos_empresa`
- `fn_documentos_afastamento_validacao`
- `fn_empresa_reativada_devolve_vinculos`
- `fn_enqueue_notification`
- `fn_faltas_sync_faltas_periodo`
- `fn_folha_itens_bloquear_pos_pagamento`
- `fn_link_gov_br_account`
- `fn_pensoes_set_empresa`
- `fn_promocao_corrige_historico`
- `fn_recalcular_dobra_e_alertas`
- `fn_regimento_papel_registra`
- `fn_relogio_confirma_lancamento`
- `fn_revogar_espelho_ao_alterar_batida`
- `fn_sync_holerite_from_folha_item`
- `fn_trigger_whatsapp_on_event`
- `fn_update_admissao_checklist`
- `fn_update_candidatura_history`
- `fn_validar_medida_disciplinar_clt`
- `fn_vinculo_criado_baixa_arquivo`
- `fn_workflow_admissao_auto`
- `folha_conflict_stats`
- `folha_do_colaborador`
- `fwd_to_audit_unified`
- `garantir_rubrica_suspensao`
- `gerar_alertas_preditivos_ia`
- `gerar_canonical_espelho_ponto`
- `gerar_qr_extintor`
- `gerar_rubricas_ferias`
- `gerar_token_coletor_ponto`
- `get_admissao_por_token`
- `get_audit_trail`
- `get_audit_trail_by_entity`
- `get_audit_trail_by_user`
- `get_colaborador_banco_horas`
- `get_company_rh_recipient_emails`
- `get_cron_jobs_health`
- `get_default_filter`
- `get_dlq_stats`
- `get_empresa_admin_ids`
- `get_idempotency_health`
- `get_indicadores_pessoal`
- `get_my_permissions`
- `get_my_user_empresas`
- `get_query_telemetry`
- `get_security_alerts_summary`
- `get_user_default_empresa`
- `get_user_empresa_ids`
- `get_user_empresas`
- `get_user_roles`
- `get_user_scope_empresas`
- `get_user_tenants`
- `handle_new_user`
- `handle_new_user_role`
- `has_role`
- `hash_pii`
- `is_admin`
- `is_country_allowed`
- `is_ip_blocked`
- `is_ip_whitelisted`
- `limpar_govbr_states_expirados`
- `listar_auditoria`
- `log_audit_change`
- `log_despesa_status_change`
- `log_esocial_transmission`
- `log_frontend_error`
- `maintenance_archive_old_audit`
- `maintenance_weekly_analyze`
- `mcp_query_sql`
- `medida_aprovar`
- `medida_arquivar`
- `medida_consultar_por_token`
- `medida_contestar`
- `medida_enviar_aprovacao`
- `medida_gerar_link_ciencia`
- `medida_registrar_ciencia_publica`
- `medida_rejeitar`
- `medida_responder_contestacao`
- `medida_verificar_ciencia_hash`
- `medidas_analytics_reincidencia`
- `mv_refresh_all`
- `next_cnab_sequencial`
- `notificar_asos_vencendo`
- `notificar_backup_parado`
- `notificar_divergencias_afdt`
- `notificar_ferias_pagamento_d5`
- `notificar_ferias_reconciliacao_sla_baixo`
- `onboarding_log_audit_change`
- `pagar_desligamento`
- `pcs_enquadramento`
- `pcs_gerar_grades`
- `pcs_grades_mercado`
- `pcs_pode_gerir_plano`
- `pcs_pode_ver_plano`
- `pcs_simular_impacto`
- `pertence_a_empresa`
- `pode_aprovar_colaboradores`
- `pode_decidir_ajuste_ponto`
- `pode_gerir_avaliacoes`
- `pode_gerir_config_ponto`
- `pode_gerir_pessoas`
- `pode_gerir_pessoas_para`
- `pode_gerir_rh`
- `pode_gerir_rh_para`
- `pode_validar_potencial`
- `pode_ver_arquivo_de_pessoa`
- `ponto_espelhos_papel_validar`
- `ponto_periodo_fechado`
- `ponto_rep_colaborador_usa_relogio`
- `ponto_rep_processar_dias`
- `process_audit_log`
- `process_ferias_audit`
- `process_lgpd_cleanup_queue`
- `processar_ajuste_aprovado`
- `processar_auditoria_premiacao`
- `programacao_ferias_aprovar_gestor`
- `programacao_ferias_aprovar_rh`
- `programacao_ferias_converter`
- `programacao_ferias_mover`
- `programacao_ferias_rejeitar`
- `promo_colaboradores_publicos`
- `promo_tarefas_agenda_saude`
- `provisao_auditoria_set_empresa`
- `provisionar_holerite`
- `purgar_ferias_reconciliacao_logs_antigos`
- `purge_audit_log_old`
- `purge_expired_idempotency_keys`
- `purge_expired_security_data`
- `purge_old_lock_conflicts`
- `purge_old_records`
- `purge_pii_access_logs`
- `purge_rate_limits`
- `qa145_criar_consignado_com_margem`
- `qa154_encerrar_empresa`
- `qa154_reativar_empresa`
- `qa154_status_empresa`
- `qa198_folha_cabecalho`
- `qa198_folha_consolidar`
- `qa198_folha_esta_completa`
- `qa198_folha_itens`
- `recibos_ferias_validar`
- `reconcile_training_image`
- `reconciliar_afdt`
- `reconciliar_ferias_folha_batch`
- `record_backup_run`
- `record_failed_login`
- `record_login_attempt`
- `record_pii_access`
- `refresh_dashboard_mvs`
- `refresh_dashboard_views`
- `refresh_passivo_trabalhista`
- `refresh_telemetry_views`
- `registrar_auditoria`
- `registrar_auditoria_contratual`
- `registrar_auditoria_ponto`
- `registrar_batida_ponto`
- `registrar_comunicado_ferias_coletivas`
- `registrar_pagamento_ferias`
- `rejeitar_despesa`
- `replace_monthly_provisions`
- `report_destination_is_allowed`
- `reprocessar_ponto_relogio`
- `reset_account_lockout`
- `reset_login_attempts`
- `resolve_security_alert`
- `resolver_divergencia_afdt`
- `revogar_coletor_ponto`
- `revogar_espelho_ponto`
- `rls_auto_enable`
- `rls_tenant_or_admin`
- `rpc_colaboradores_rh`
- `run_lgpd_purge`
- `salvar_comissao_percentual`
- `salvar_comissao_regra`
- `salvar_whatsapp_config`
- `seal_enforce`
- `search_audit_unified`
- `sec_audit_policies`
- `sec_audit_policies_scan`
- `sec_policy_regressions_purge`
- `sec_verify_seals`
- `sec_verify_seals_admin`
- `sec_verify_seals_scan`
- `set_own_default_empresa`
- `set_training_image_autoqueue`
- `sincronizar_consolidacao_avaliacao`
- `solicitar_adiantamento_13_ferias`
- `sou_o_colaborador`
- `sou_ocupante_do_cargo`
- `sst_cat_dashboard`
- `sst_dashboard_sla`
- `sst_extintores_dashboard`
- `sst_regimento_assinar`
- `sst_regimento_dashboard`
- `sst_regimento_notificar_pendentes`
- `sst_regimento_pendentes_lista`
- `sst_regimento_publicar`
- `storage_user_is_path_colaborador`
- `sugerir_proxima_medida`
- `tarefas_abrir_papel_vago`
- `tarefas_api_atualizar`
- `tarefas_api_listar`
- `tarefas_aplicar_acesso`
- `tarefas_aplicar_carteira`
- `tarefas_aplicar_colaborador`
- `tarefas_avaliar_condicao`
- `tarefas_avaliar_folha`
- `tarefas_condicao_data`
- `tarefas_conferir_checklist`
- `tarefas_conferir_coluna`
- `tarefas_conferir_fechamento`
- `tarefas_config`
- `tarefas_cronometro`
- `tarefas_disponivel`
- `tarefas_eh_dia_util`
- `tarefas_fechar_papeis_preenchidos`
- `tarefas_horas_uteis_entre`
- `tarefas_meu_colaborador_id`
- `tarefas_modelo_aviso_aprovar`
- `tarefas_modelo_aviso_ligar`
- `tarefas_modelo_aviso_salvar`
- `tarefas_ocupantes`
- `tarefas_pode`
- `tarefas_pode_aprovar_aviso`
- `tarefas_pode_configurar`
- `tarefas_pode_configurar_algum`
- `tarefas_pode_mudar_prazo`
- `tarefas_pode_na_tarefa`
- `tarefas_pode_no_anexo`
- `tarefas_pode_ver_quadro`
- `tarefas_prazo_horas_uteis`
- `tarefas_processar_evento`
- `tarefas_publicar_ponte`
- `tarefas_registrar_evento`
- `tarefas_regra_remover`
- `tarefas_regra_salvar`
- `tarefas_resolver_responsavel`
- `tarefas_robo_acao`
- `tarefas_robo_antes_de_gravar`
- `tarefas_robo_enfileirar`
- `tarefas_robo_executar`
- `tarefas_robo_guardar_versao`
- `tarefas_robo_ligar`
- `tarefas_robo_salvar`
- `tarefas_robos_disparar`
- `tarefas_robos_disparar_comentario`
- `tarefas_robos_reprocessar`
- `tarefas_robos_rodar`
- `tarefas_rodizio_escolher`
- `tarefas_varrer_atrasos`
- `tem_permissao`
- `training_images_track_outcomes`
- `trct_grrf_validar`
- `trg_audit_status_change`
- `trg_contab_msg_bump_thread`
- `trg_contrato_token_auditar`
- `trg_detect_status_anomaly`
- `trg_detectar_fraude_ponto`
- `trg_ferias_gerar_rubricas`
- `trg_ferias_reconciliacao_alert`
- `trg_medida_aplicada_integrar`
- `trg_medida_contestacao_notify`
- `trg_medida_contestacao_notify_after`
- `trg_medida_esocial_on_aplicada`
- `uid`
- `update_extintor_status_vencimento`
- `user_belongs_to_empresa`
- `user_can_manage_tenant_storage`
- `user_empresa_id`
- `validar_contrato_clt`
- `validar_potencial_avaliacao`
- `validate_ponto_compliance`
- `verificar_espelho_ponto`
- `verificar_pin_quiosque`
- `vincular_colaborador_ao_usuario`
- `vincular_funcionario_relogio`
- `whatsapp_config_chave`

## Edge functions públicas (sem JWT — qualquer um chama)

- `auth-login`
- `auth-gov-br`
- `healthcheck`
- `metrics`
- `webpush-key`
- `admissao-publica`
- `ingest-ponto-rep`
- `webhook`
- `disparo-webhooks`
- `calendario-api`
- `eventos-despachante`
- `colaboradores-api`
- `eventos-inbox`

## Rotas protegidas no front

| Rota | Guard | Roles | Arquivo |
|---|---|---|---|
| / | ProtectedRoute |  | `scripts/tests/inventario-rotas.test.mjs` |
| / | ProtectedRoute |  | `src/App.tsx` |
| /app | ProtectedRoute |  | `scripts/ai-context/gerar.unit.mjs` |
| /ponto/kiosk | ProtectedRoute |  | `src/App.tsx` |
| admin/ambientes-dr | AdminRoute |  | `src/App.tsx` |
| admin/diagnostico-migracao | AdminRoute |  | `src/App.tsx` |
| admin/idempotencia | AdminRoute |  | `src/App.tsx` |
| admin/manutencao | AdminRoute |  | `src/App.tsx` |
| admin/operacao | AdminRoute |  | `src/App.tsx` |
| admin/ponto/divergencias | AdminRoute |  | `src/App.tsx` |
| admin/security | AdminRoute |  | `src/App.tsx` |
| admin/sst/agendamentos | AdminRoute |  | `src/App.tsx` |
| admin/sst/aso | AdminRoute |  | `src/App.tsx` |
| admin/sst/cat | AdminRoute |  | `src/App.tsx` |
| admin/sst/clinicas | AdminRoute |  | `src/App.tsx` |
| admin/sst/dashboard | AdminRoute |  | `src/App.tsx` |
| admin/sst/epis | AdminRoute |  | `src/App.tsx` |
| admin/sst/extintores | AdminRoute |  | `src/App.tsx` |
| admin/sst/regimento | AdminRoute |  | `src/App.tsx` |
| admin/telemetria | AdminRoute |  | `src/App.tsx` |
| administracao-papeis | AdminRoute |  | `src/App.tsx` |
| backup | AdminRoute |  | `src/App.tsx` |
| configuracoes | AdminRoute |  | `src/App.tsx` |
| configuracoes/contratos-templates | AdminRoute |  | `src/App.tsx` |
| contratos-gerados | AdminRoute |  | `src/App.tsx` |
| controle-acesso | AdminRoute |  | `src/App.tsx` |
| lgpd | AdminRoute |  | `src/App.tsx` |
| seguranca | AdminRoute |  | `src/App.tsx` |
| usuarios | AdminRoute |  | `scripts/tests/inventario-rotas.test.mjs` |
| usuarios | AdminRoute |  | `src/App.tsx` |

Guards usados: AdminRoute, Protected, ProtectedRoute

Middleware matcher (Next.js): nenhum

## Grants / Revokes (agrupados por role e privilégio)

| Ação | Para/De | Privilégios | Objetos |
|---|---|---|---|
| grant | anon | execute | `log_frontend_error`, `get_admissao_por_token` |
| grant | anon | select | `storage.objects` |
| grant | anon, authenticated | execute | `check_login_lock`, `record_failed_login`, `reset_login_attempts`, `check_brute_force`, `check_rate_limit`, `check_login_lock`, `record_failed_login`, `get_admissao_por_token`, `contrato_consultar_por_token`, `contrato_assinar_por_token`, `contrato_preview_url_por_token`, `contrato_verificar_autenticidade`, `contrato_verificar_autenticidade_v2`, `contrato_verificar_autenticidade_v2`, `contrato_verificar_autenticidade` … +10 |
| grant | anon, authenticated, service_role | execute | `check_login_lock`, `record_failed_login`, `contrato_assinar_por_token`, `medida_consultar_por_token`, `medida_registrar_ciencia_publica`, `contrato_assinar_por_token`, `contrato_assinar_por_token`, `admissao_assinar_contrato`, `admissao_marcar_documentos`, `admissao_registrar_documento`, `admissao_salvar_dados`, `check_brute_force`, `check_rate_limit`, `contrato_consultar_por_token`, `contrato_preview_url_por_token` … +16 |
| grant | anon, authenticated, service_role | select | `storage.buckets` |
| grant | authenticated | delete | `feedbacks_360` |
| grant | authenticated | execute | `has_role`, `is_admin`, `get_user_roles`, `get_user_default_empresa`, `get_user_empresas`, `user_belongs_to_empresa`, `anonimizar_dados_pessoais`, `fn_link_gov_br_account`, `processar_ajuste_aprovado`, `get_colaborador_banco_horas`, `get_user_empresas`, `get_auth_empresa_id`, `user_belongs_to_empresa`, `get_user_default_empresa`, `has_role` … +181 |
| grant | authenticated | insert | `feedbacks_360`, `audit_log` |
| grant | authenticated | select | `vw_folha_compliance`, `v_idempotency_metrics`, `v_slow_queries_top50`, `audit_log_unified`, `audit_log_unified_archive`, `holerite_distribuicoes`, `v_audit_legacy`, `v_system_health`, `v_ferias_alerta_pagamento_d2`, `v_ferias_adiant13_elegibilidade`, `v_ferias_folha_reconciliacao`, `ferias_reconciliacao_logs`, `v_contratos_vencendo`, `v_contratos_assinatura_kpi`, `v_contratos_tokens_pendentes` … +56 |
| grant | authenticated | select, insert | `logs_sistema`, `folha_lock_conflicts`, `despesas_aprovacoes_log`, `aej_geracoes`, `ponto_espelhos_revogacoes`, `epis_fichas_assinaturas`, `sst_regimento_assinaturas`, `medidas_disciplinares_workflow_log`, `audit_log`, `folha_auditoria`, `afd_geracoes`, `sst_regimento_papel`, `tarefa_checklist`, `tarefa_comentarios`, `tarefa_anexos` |
| grant | authenticated | select, insert, update | `login_lockouts`, `contrato_assinatura_tokens` |
| grant | authenticated | select, insert, update, delete | `contabilidade_contatos`, `contabilidade_threads`, `contabilidade_mensagens`, `afdt_importacoes`, `afdt_registros_raw`, `afdt_divergencias`, `clinicas_partners`, `clinicas_partners_servicos`, `clinicas_partners_horarios`, `exames_agendamentos`, `sst_ordens_servico`, `sst_ltcat_laudos`, `epis_fichas`, `epis_fichas_itens`, `sst_extintores` … +26 |
| grant | authenticated | select, insert, update, delete, references, trigger, maintain | `vw_colaboradores_completo` |
| grant | authenticated | update | `feedbacks_360` |
| grant | authenticated, anon | execute | `distancia_haversine`, `user_empresa_id`, `get_auth_empresa_id` |
| grant | authenticated, service_role | execute | `registrar_auditoria`, `listar_auditoria`, `get_cron_jobs_health`, `get_security_alerts_summary`, `resolve_security_alert`, `search_audit_unified`, `purge_audit_log_old`, `resolve_security_alert`, `sst_regimento_notificar_pendentes`, `calcular_dias_direito_ferias`, `validar_split_ferias`, `eh_dia_valido_inicio_ferias`, `contrato_token_evento_registrar`, `pertence_a_empresa`, `sec_audit_policies` … +156 |
| grant | authenticated, service_role | select | `v_audit_trail`, `mv_status_change_daily`, `mv_anomalies_hourly`, `v_ferias_alertas_criticos`, `v_pii_access_suspeitos`, `vw_folha_compliance`, `vw_feedbacks_360_versao`, `v_colaboradores_pii_projetada`, `comissao_regras`, `vw_colaboradores_situacao_cadastro`, `colaboradores_publicos`, `cargos_publicos`, `colaborador_cargos_historico`, `folha_liquido_negativo`, `ausencias_da_equipe` |
| grant | authenticated, service_role | select, insert, update, delete | `cargos_substitutos`, `storage.objects` |
| grant | ci_auditor | execute | `extensions` |
| grant | ci_auditor | select | `cron.job`, `supabase_migrations.schema_migrations`, `auditoria_ci.cron_jobs`, `auditoria_ci.cron_job_run_details` |
| grant | dp_mcp_role | select | `ninebox_permissoes_homologacao`, `mv_passivo_trabalhista`, `v_passivo_summary` |
| grant | service_role | all | `logs_sistema`, `login_lockouts`, `idempotency_keys`, `folha_lock_conflicts`, `audit_log_unified`, `audit_log_unified_archive`, `rate_limits`, `rate_limit_logs`, `rate_limit_config`, `despesas_aprovacoes_log`, `contabilidade_contatos`, `contabilidade_threads`, `contabilidade_mensagens`, `holerite_distribuicoes`, `afdt_importacoes` … +85 |
| grant | service_role | execute | `detectar_fraude_ponto`, `check_brute_force`, `check_rate_limit`, `is_ip_blocked`, `is_ip_whitelisted`, `is_country_allowed`, `fn_link_gov_br_account`, `processar_ajuste_aprovado`, `purge_expired_idempotency_keys`, `check_idempotency_anomalies`, `enforce_folha_pagamento_hash`, `proibir_delete_folha_fechada`, `enforce_holerite_signed_hash`, `enforce_esocial_evento_hash`, `enforce_cnab_remessa_hash` … +221 |
| grant | service_role | select | `vw_folha_compliance`, `v_idempotency_metrics`, `feedbacks_360_consolidacoes`, `feedbacks_360_aprovacoes_gestor`, `health_checks`, `mv_folha_summary`, `health_checks`, `qa148_backfill_log`, `dp_mcp_config_safe`, `colaboradores_publicos`, `evento_fila_saude`, `evento_fila_saude`, `evento_fila_motivos`, `evento_rota_saude`, `evento_rota_entrada` … +8 |
| grant | service_role | select, insert | `legado_people_hub`, `colaboradores_conferencia`, `user_empresas_arquivo`, `sst_regimento_papel` |
| grant | service_role | select, insert, delete | `pii_access_logs`, `pii_access_alerts` |
| grant | service_role | select, insert, update | `contratos_produzidos`, `departamentos_de_para`, `contratos_produzidos` |
| grant | service_role | select, insert, update, delete, truncate, references, trigger | `ninebox_permissoes_homologacao` |
| grant | service_role | usage | `evento_publicacao_falha_id_seq`, `evento_publicacao_falha_id_seq`, `acesso_auditoria_id_seq`, `evento_publicacao_falha_id_seq` |
| revoke | PUBLIC | all | `_is_admin_bypass`, `_purge_audit_log_internal`, `_scan_status_anomalies_global`, `admin_list_security_definer_rpcs`, `admin_list_user_roles`, `admin_set_user_role`, `anonimizar_dados_pessoais`, `aplicar_medida_folha_ponto`, `aprovar_despesa`, `assinar_aviso_ferias`, `assinar_desligamento`, `assinar_espelho_ponto`, `associar_pis_colaborador_afdt`, `auto_vincular_admins_empresa`, `check_idempotency_anomalies` … +363 |
| revoke | PUBLIC | execute | `has_role`, `is_admin`, `get_user_roles`, `get_user_default_empresa`, `get_user_empresas`, `user_belongs_to_empresa`, `anonimizar_dados_pessoais`, `fn_link_gov_br_account`, `processar_ajuste_aprovado`, `get_colaborador_banco_horas`, `check_processamento_timeout`, `fn_alert_severe_disciplinary_measure`, `fn_audit_biometric_failure`, `fn_auto_generate_training_certificate`, `fn_consolidar_batidas` … +39 |
| revoke | PUBLIC, anon | all | `get_idempotency_health`, `check_idempotency_anomalies`, `v_slow_queries_top50`, `get_query_telemetry`, `get_dlq_stats`, `get_audit_trail_by_user`, `get_audit_trail_by_entity`, `search_audit_unified`, `rate_limit_logs`, `rate_limit_config`, `purge_audit_log_old`, `resolve_security_alert`, `refresh_dashboard_mvs`, `mv_status_change_daily`, `mv_anomalies_hourly` … +199 |
| revoke | PUBLIC, anon | execute | `get_cron_jobs_health`, `get_security_alerts_summary`, `resolve_security_alert`, `pode_gerir_rh`, `pode_gerir_pessoas`, `sou_o_colaborador`, `empresa_do_colaborador`, `is_admin`, `sou_o_colaborador`, `sou_o_colaborador`, `dp_e_gestor_ou_rh` |
| revoke | PUBLIC, anon | select | `v_system_health` |
| revoke | PUBLIC, anon, authenticated | all | `enforce_batida_ponto_hash`, `enforce_folha_pagamento_hash`, `proibir_delete_folha_fechada`, `enforce_holerite_signed_hash`, `enforce_esocial_evento_hash`, `enforce_cnab_remessa_hash`, `enforce_desligamento_hash`, `enforce_ferias_hash`, `enforce_medida_disciplinar_hash`, `enforce_aso_hash`, `enforce_cat_hash`, `enforce_epi_entrega_hash`, `enforce_documento_assinatura_hash`, `enforce_afastamento_hash`, `purge_old_lock_conflicts` … +218 |
| revoke | PUBLIC, anon, authenticated | execute | `check_processamento_timeout`, `fn_alert_severe_disciplinary_measure`, `fn_audit_biometric_failure`, `fn_auto_generate_training_certificate`, `fn_consolidar_batidas`, `fn_create_default_onboarding_tasks`, `fn_enqueue_notification`, `fn_trigger_whatsapp_on_event`, `fn_update_admissao_checklist`, `fn_update_candidatura_history`, `fn_workflow_admissao_auto`, `handle_new_user`, `handle_new_user_role`, `log_audit_change`, `log_esocial_transmission` … +43 |
| revoke | PUBLIC, anon, authenticated | insert | `audit_log` |
| revoke | PUBLIC, anon, authenticated | select | `v_audit_trail`, `mv_folha_summary`, `health_checks` |
| revoke | PUBLIC, anon, authenticated, service_role | all | `comissao_regras`, `comissao_resolver`, `registros_excluidos`, `legado_people_hub`, `colaboradores_conferencia`, `fn_devolver_vinculos_empresa`, `colaborador_cargos_historico`, `comissao_resolver`, `comissao_primeiro_dia_ajustavel`, `comissao_destinos`, `folha_liquido_negativo` |
| revoke | anon | all | `detectar_fraude_ponto`, `contrato_estender_expiracao`, `contrato_estender_expiracao`, `pcs_pode_gerir_plano`, `pcs_pode_ver_plano`, `pcs_gerar_grades`, `pcs_enquadramento`, `pcs_simular_impacto`, `medidas_ciencia_tokens`, `audit_log`, `folha_auditoria`, `sst_regimento_interno`, `dp_audit_log`, `dp_user_roles`, `dp_data_catalog` … +28 |
| revoke | anon | delete | `feedbacks_360` |
| revoke | anon | execute | `has_role`, `is_admin`, `get_user_roles`, `get_user_default_empresa`, `get_user_empresas`, `user_belongs_to_empresa`, `anonimizar_dados_pessoais`, `fn_link_gov_br_account`, `processar_ajuste_aprovado`, `get_colaborador_banco_horas`, `processar_ajuste_aprovado`, `associar_pis_colaborador_afdt`, `criar_batida_da_divergencia_afdt`, `resolver_divergencia_afdt`, `pagar_desligamento` … +2 |
| revoke | anon | insert | `feedbacks_360`, `feedbacks_360` |
| revoke | anon | insert, update, delete | `admissao_tokens` |
| revoke | anon | references, trigger, truncate, maintain | `v_pii_access_suspeitos` |
| revoke | anon | select | `cnab_itens`, `pix_itens`, `documentos_afastamento`, `prorrogacoes_afastamento`, `sst_regimento_interno`, `audit_log`, `auditoria`, `dp_audit_log_colaborador`, `dp_audit_log_rh`, `dp_data_catalog_public`, `dp_security_advisors`, `dp_slow_queries`, `excecoes_ponto`, `pontos_abertos`, `v_alertas_timeout` … +34 |
| revoke | anon | select, insert, update | `whatsapp_config` |
| revoke | anon | select, insert, update, delete | `folha_auditoria` |
| revoke | anon | truncate | `feedbacks_360`, `feedbacks_360`, `public`, `feedbacks_360` |
| revoke | anon | update | `feedbacks_360` |
| revoke | anon, PUBLIC | execute | `rls_tenant_or_admin`, `contrato_verificar_autenticidade`, `get_empresa_admin_ids`, `get_empresa_admin_ids` |
| revoke | anon, authenticated | all | `edge_rate_limit_check`, `purge_rate_limits`, `check_account_lockout`, `record_login_attempt`, `run_lgpd_purge`, `drenar_fila_limpeza_lgpd`, `run_lgpd_purge`, `drenar_fila_limpeza_lgpd`, `process_lgpd_cleanup_queue`, `run_lgpd_purge`, `training_image_settings`, `training_image_requests`, `empresas_folha_automatica`, `evento_publicacao_falha_id_seq`, `refresh_passivo_trabalhista` … +6 |
| revoke | anon, authenticated | execute | `maintenance_archive_old_audit`, `_admissao_token_row`, `claim_training_image`, `reconcile_training_image`, `claim_training_image_requests`, `finish_training_image_request`, `set_training_image_autoqueue`, `backfill_training_image_requests`, `edge_rate_limit_check_dual`, `agendar_dreno_fila_notificacoes`, `_admissao_token_row`, `_admissao_token_row` |
| revoke | anon, authenticated | insert | `login_attempts`, `rate_limit_logs` |
| revoke | anon, authenticated | insert, update, delete | `training_images` |
| revoke | anon, authenticated | references, trigger, truncate, maintain | `pii_access_logs` |
| revoke | anon, authenticated | update, delete | `ponto_espelhos_assinados` |
| revoke | anon, authenticated, PUBLIC | execute | `check_brute_force`, `check_rate_limit`, `is_ip_blocked`, `is_ip_whitelisted`, `is_country_allowed`, `fn_link_gov_br_account`, `fwd_to_audit_unified`, `maintenance_weekly_analyze`, `record_failed_login`, `check_login_lock`, `record_failed_login` |
| revoke | anon, authenticated, public | execute | `fn_validar_medida_disciplinar_clt`, `validar_contrato_clt`, `trg_contrato_token_auditar`, `trg_medida_contestacao_notify`, `trg_medida_contestacao_notify_after` |
| revoke | anon, public | execute | `medida_contestar`, `medida_responder_contestacao`, `contrato_montar_variaveis`, `contrato_resolver_template` |
| revoke | authenticated | all | `detectar_fraude_ponto`, `provisoes_competencia_tributaria`, `mcp_query_sql`, `dp_mcp_config` |
| revoke | authenticated | delete | `feedbacks_360`, `epis_fichas_itens` |
| revoke | authenticated | execute | `processar_ajuste_aprovado`, `associar_pis_colaborador_afdt`, `criar_batida_da_divergencia_afdt`, `resolver_divergencia_afdt`, `pagar_desligamento` |
| revoke | authenticated | insert | `feedbacks_360` |
| revoke | authenticated | insert, update, delete | `folha_auditoria`, `admissao_tokens` |
| revoke | authenticated | insert, update, delete, truncate, references | `log_envio_relatorios` |
| revoke | authenticated | select | `ponto_rep_funcionarios`, `ponto_rep_dispositivos` |
| revoke | authenticated | select, insert, update | `whatsapp_config` |
| revoke | authenticated | truncate | `feedbacks_360`, `feedbacks_360`, `public`, `feedbacks_360` |
| revoke | authenticated | update | `feedbacks_360`, `feedbacks_360`, `feedbacks_360`, `acesso_usuario`, `feedbacks_360` |
| revoke | authenticated, anon | delete | `feedbacks_360` |
| revoke | authenticated, anon | execute | `check_login_lock`, `record_failed_login`, `purge_expired_idempotency_keys`, `check_idempotency_anomalies` |
| revoke | authenticated, anon | insert | `auditoria` |
| revoke | authenticated, anon | insert, update, delete | `audit_log`, `auditoria` |
| revoke | authenticated, anon | select | `afdt_divergencias` |
| revoke | authenticated, anon | update | `historico_calculos_folha` |
| revoke | authenticated, anon | update, delete | `logs_sistema`, `auditoria` |
| revoke | authenticated, anon, PUBLIC | execute | `enforce_afastamento_hash`, `enforce_aso_hash`, `enforce_batida_ponto_hash`, `enforce_cat_hash`, `enforce_cnab_remessa_hash`, `enforce_desligamento_hash`, `enforce_documento_assinatura_hash`, `enforce_epi_entrega_hash`, `enforce_esocial_evento_hash`, `enforce_ferias_hash`, `enforce_folha_pagamento_hash`, `enforce_holerite_signed_hash`, `enforce_log_retention`, `enforce_medida_disciplinar_hash`, `trg_audit_status_change` … +39 |
| revoke | public | all | `tarefas_pode_configurar`, `tarefas_regra_salvar`, `tarefas_regra_remover`, `tarefas_robo_salvar`, `tarefas_robo_ligar`, `tarefas_pode_configurar_algum`, `tarefas_pode_aprovar_aviso`, `tarefas_modelo_aviso_salvar`, `tarefas_modelo_aviso_aprovar`, `tarefas_modelo_aviso_ligar` |
| revoke | public | insert | `feedbacks_360` |
| revoke | public | truncate | `feedbacks_360`, `feedbacks_360`, `feedbacks_360` |
| revoke | public, anon | all | `versao_avaliacao_feedback`, `vw_feedbacks_360_versao`, `pode_gerir_avaliacoes`, `pode_validar_potencial`, `finalizar_feedback`, `validar_potencial_avaliacao`, `criar_feedback_seguro`, `decidir_aprovacao_gestor`, `colaborador_id_do_usuario`, `pode_aprovar_colaborador`, `enviar_avaliacao_ao_gestor`, `situacao_aprovacao`, `versao_consolidada_avaliacao`, `trg_feedbacks_360_consolidacao`, `validar_potencial_avaliacao` … +48 |
| revoke | public, anon, authenticated | all | `sincronizar_consolidacao_avaliacao`, `feedbacks_360_consolidacoes`, `feedbacks_360_aprovacoes_gestor`, `finalizar_feedback_base`, `sincronizar_consolidacao_avaliacao`, `versao_consolidada_avaliacao`, `eventos_publicar`, `eventos_reservar_lote`, `eventos_finalizar`, `eventos_receber`, `eventos_publicar`, `eventos_reservar_lote`, `eventos_finalizar`, `eventos_receber`, `eventos_reenfileirar` … +76 |
| revoke | service_role | all | `fn_importar_colaboradores_bitrix`, `user_empresas_arquivo` |
| revoke | service_role | delete | `pii_access_logs` |
| revoke | service_role | insert, update, delete, truncate, references, trigger | `vw_colaboradores_completo` |

## Riscos de acesso detectados

| Tabela | Problema | Arquivos |
|---|---|---|
| `cbo` | acessada do front (1 arquivo(s)) sem RLS (não encontrado) | `src/services/catalogoReferenciaService.ts` |
| `cnae` | acessada do front (1 arquivo(s)) sem RLS (não encontrado) | `src/services/catalogoReferenciaService.ts` |
| `ninebox_permissoes_homologacao` | RLS ligado sem nenhuma política → só service_role acessa |  |
| `pcs_avaliacoes_cargo` | RLS ligado sem nenhuma política → só service_role acessa | `src/services/pcsService.ts` |
| `pcs_fatores` | RLS ligado sem nenhuma política → só service_role acessa | `src/services/pcsService.ts` |
| `pii_access_alerts` | RLS ligado sem nenhuma política → só service_role acessa | `supabase/migrations/20261217040000_admin_list_pii_alerts.sql` |
| `ponto_espelhos_papel` | RLS ligado sem nenhuma política → só service_role acessa | `src/services/relogio/espelhosPapelService.ts` |
| `ponto_rep_dias` | RLS ligado sem nenhuma política → só service_role acessa |  |
| `ponto_rep_dispositivos` | RLS ligado sem nenhuma política → só service_role acessa | `src/services/relogio/coletoresService.ts` |
| `ponto_rep_feriados` | RLS ligado sem nenhuma política → só service_role acessa |  |
| `ponto_rep_funcionarios` | RLS ligado sem nenhuma política → só service_role acessa | `src/services/relogio/vinculosService.ts` |
| `ponto_rep_horarios` | RLS ligado sem nenhuma política → só service_role acessa |  |
| `ponto_rep_justificativas` | RLS ligado sem nenhuma política → só service_role acessa | `src/services/relogio/vinculosService.ts` |
| `ponto_rep_lotes` | RLS ligado sem nenhuma política → só service_role acessa | `src/services/relogio/coletoresService.ts` |
| `provisoes_competencia_tributaria` | RLS ligado sem nenhuma política → só service_role acessa |  |
| `report_dispatch_attempts` | RLS ligado sem nenhuma política → só service_role acessa |  |

## Multi-tenancy

- Chave de tenant: **`empresa_id`** presente em 231 tabela(s): `audit_log`, `despesas`, `medidas_disciplinares`, `desligamentos`, `ferias`, `ferias_reconciliacao_logs`, `batidas_ponto`, `ferias_coletivas`, `adiantamentos_salariais`, `admissoes`, `aej_geracoes`, `afastamentos`, `afdt_divergencias`, `afdt_importacoes`, `afdt_registros_raw`, `asos`, `audit_log_unified`, `audit_log_unified_archive`, `audit_logs`, `auditoria`, `auditoria_logs`, `banco_horas`, `banco_horas_config`, `beneficio_arquivos`, `beneficio_regras_elegibilidade`, `beneficios`, `campos_customizados`, `canal_etica`, `candidatos`, `candidaturas`, `cargos`, `catalogo_cursos`, `catalogo_infracoes`, `centros_custo`, `certificados_digitais`, `ciclos_avaliacao`, `clinicas_partners`, `cnab_configuracoes`, `cnab_remessas`, `colaboradores`, `competencias_config`, `competencias_matriz`, `comunicados`, `configuracoes_esocial`, `configuracoes_intervalo`, `configuracoes_ponto`, `conformidade_ponto_logs`, `contabilidade_contatos`, `contabilidade_mensagens`, `contabilidade_threads`, `contas_bancarias`, `contrato_assinatura_tokens`, `contrato_templates`, `contrato_token_eventos`, `contratos`, `contratos_gerados`, `controle_acesso`, `convenios`, `curriculos_arquivos`, `dados_estagiario`, `dctfweb_declaracoes`, `departamentos`, `despesas_aprovacoes_log`, `documento_templates`, `documentos`, `documentos_assinatura`, `emprestimos_consignados`, `epis`, `epis_entregas`, `epis_fichas`, `escalas`, `escalas_trabalho`, `esocial_eventos`, `esocial_lotes`, `esocial_transmissao_logs`, `eventos_variaveis`, `exames_agendamentos`, `faltas`, `feedbacks_360`, `feriados`, `ferias_audit_log`, `ferias_solicitacoes`, `fgts_digital_logs`, `fila_processamento`, `folha_lock_conflicts`, `folhas_pagamento`, `guias_fgts`, `guias_fgts_digital`, `guias_inss`, `historico_calculos_folha`, `historico_contratos`, `historico_rescisoes`, `historico_salarial`, `ia_provisoes_alertas`, `idempotency_keys`, `inscricoes_cursos`, `jornadas`, `lancamentos_contabeis`, `lgpd_consentimentos`, `lgpd_solicitacoes`, `locais_trabalho`, `logs_sincronizacao`, `lotacoes`, `medidas_ciencia_tokens`, `medidas_disciplinares_contestacao_anexos`, `medidas_disciplinares_integracao`, `medidas_disciplinares_workflow_log`, `metas_okrs`, `notificacoes`, `onboarding_colaborador`, `onboarding_documentos_obrigatorios`, `onboarding_kits`, `onboarding_tarefas`, `onboarding_templates`, `parametros_sistema`, `pdi_plano_desenvolvimento`, `pdis`, `pendencias`, `pensoes`, `periodos_aquisitivos`, `permissao_perfis`, `personnel_budget`, `pesquisas`, `pii_access_alerts`, `pii_access_logs`, `pix_lotes`, `plano_contas`, `planos_saude`, `ponto_espelhos_assinados`, `ponto_regras_aprovacao`, `registros_ponto`, `premiacoes_campanhas`, `premiacoes_cenarios_simulacao`, `provisao_logs`, `provisoes_folha`, `provisoes_mensais`, `query_telemetry`, `recrutamento_agendamentos`, `recrutamento_anotacoes`, `recrutamento_entrevistas`, `recrutamento_testes`, `relatorios_agendados`, `rubricas_folha`, `sefip_arquivos`, `seguros_vida`, `simulacoes_fiscais`, `solicitacoes_ajuste_ponto`, `solicitacoes_hora_extra`, `sst_cat`, `sst_extintores`, `sst_extintores_inspecoes`, `sst_incidentes`, `sst_ltcat_laudos`, `sst_ordens_servico`, `sst_programas`, `sst_regimento_assinaturas`, `sst_regimento_documentos`, `sst_regimento_interno`, `sst_riscos_ambientais`, `times`, `treinamento_certificados`, `treinamento_instancias`, `treinamentos`, `triagem_notas`, `trilhas_aprendizado`, `turnos`, `user_empresas`, `vaga_entrevistas`, `vaga_etapas`, `vagas`, `vales_alimentacao`, `webhooks`, `webhooks_config`, `whatsapp_config`, `whatsapp_mensagens_logs`, `whatsapp_templates`, `workflows_config`, `workflows_definicoes`, `workflows_execucoes`, `rubricas`, `folha_pagamento`, `backup_logs`, `atrasos`, `adicionais`, `gratificacoes`, `comissoes`, `recibos_ferias`, `recibos_rescisao`, `darfs`, `grrf`, `trct`, `homologacoes`, `exames_medicos`, `cas`, `avaliacoes`, `ferias_programacao`, `pcs_planos`, `pcs_pesquisa_salarial`, `feriados_brasileiros`, `report_dispatch_attempts`, `colaborador_lotacoes`, `cnab_sequencias`, `feedbacks_360_operacoes`, `feedbacks_360_validacoes_potencial`, `training_images`, `training_image_requests`, `afd_geracoes`, `provisoes_competencia_tributaria`, `ponto_rep_dispositivos`, `ponto_rep_lotes`, `ponto_rep_funcionarios`, `ponto_rep_dias`, `ponto_rep_justificativas`, `ponto_espelhos_papel`, `ponto_rep_feriados`, `ponto_rep_horarios`, `comissao_percentual_historico`, `comissao_percentual_autorizados`, `comissao_regras`, `registros_excluidos`, `legado_people_hub`, `colaboradores_conferencia`, `user_empresas_arquivo`, `colaborador_cargos_historico`, `cargos_substitutos`, `comissao_destinos`, `departamentos_de_para`, `folha_liquido_negativo`, `sst_regimento_papel`, `feedbacks_360_aprovacoes_gestor`, `feedbacks_360_consolidacoes`
- Cobertura: 44% das tabelas. Abaixo de 60% — isolamento provavelmente por usuário (auth.uid()) ou misto; não flagado por tabela.

## Soft delete (registros 'apagados' continuam na tabela — filtre!)

| Tabela | Coluna |
|---|---|
| `auth.oauth_clients` | `deleted_at` |
| `auth.users` | `deleted_at` |
| `beneficios` | `ativo` |
| `beneficios_colaborador` | `ativo` |
| `beneficios_colaboradores` | `ativo` |
| `campos_customizados` | `ativo` |
| `cargos` | `ativo` |
| `catalogo_cursos` | `ativo` |
| `catalogo_infracoes` | `ativo` |
| `centros_custo` | `ativo` |
| `certificados_digitais` | `ativo` |
| `clinicas_partners_horarios` | `ativo` |
| `clinicas_partners_servicos` | `ativo` |
| `competencias_config` | `ativo` |
| `competencias_matriz` | `ativo` |
| `comunicados` | `ativo` |
| `configuracoes_intervalo` | `ativo` |
| `contabilidade_contatos` | `ativo` |
| `contas_bancarias` | `ativo` |
| `contrato_templates` | `ativo` |
| `convenios` | `ativo` |
| `convenios_colaboradores` | `ativo` |
| `departamentos` | `ativo` |
| `dependentes_beneficios` | `ativo` |
| `documento_templates` | `ativo` |
| `dp_user_roles` | `active` |
| `epis` | `ativo` |
| `escalas` | `ativo` |
| `historico_salarial` | `ativo` |
| `locais_trabalho` | `ativo` |
| `onboarding_kits` | `ativo` |
| `onboarding_templates` | `ativo` |
| `parametros_fiscais` | `ativo` |
| `pensoes` | `ativo` |
| `planos_saude` | `ativo` |
| `push_subscriptions` | `active` |
| `relatorios_agendados` | `ativo` |
| `rubricas_folha` | `ativo` |
| `seguros_vida` | `ativo` |
| `sst_extintores` | `deleted_at` |
| `times` | `ativo` |
| `tipos_beneficio` | `ativo` |
| `trilhas_aprendizado` | `ativo` |
| `turnos` | `ativo` |
| `user_sessions` | `is_active` |
| `vales_alimentacao` | `ativo` |
| `webhooks` | `ativo` |
| `webhooks_config` | `ativo` |
| `workflows_config` | `ativo` |
| `workflows_definicoes` | `ativo` |
| `storage.buckets_analytics` | `deleted_at` |
| `rubricas` | `ativo` |
| `atrasos` | `ativo` |
| `adicionais` | `ativo` |
| `gratificacoes` | `ativo` |
| `comissoes` | `ativo` |
| `recibos_ferias` | `ativo` |
| `config_retencao` | `ativo` |
| `lgpd_retencao_logs` | `ativo` |
| `pcs_planos` | `deleted_at` |
| `ponto_rep_dispositivos` | `ativo` |
| `evento_destinos` | `ativo` |
| `acesso_usuario` | `ativo` |
| `acesso_papeis` | `ativo` |
| `tarefa_quadros` | `ativo` |
| `tarefa_colunas` | `ativo` |
| `tarefa_motivos_cancelamento` | `ativo` |
| `tarefa_modelos_aviso` | `ativo` |
| `tarefa_robos` | `ativo` |

## Auditoria (colunas de rastreio)

| Tabela | Colunas |
|---|---|
| `audit_log` | `created_at` |
| `auth.audit_log_entries` | `created_at` |
| `auth.custom_oauth_providers` | `created_at`, `updated_at` |
| `auth.flow_state` | `created_at`, `updated_at` |
| `auth.identities` | `created_at`, `updated_at` |
| `auth.instances` | `created_at`, `updated_at` |
| `auth.mfa_amr_claims` | `created_at`, `updated_at` |
| `auth.mfa_challenges` | `created_at` |
| `auth.mfa_factors` | `created_at`, `updated_at` |
| `auth.oauth_authorizations` | `created_at` |
| `auth.oauth_client_states` | `created_at` |
| `auth.oauth_clients` | `created_at`, `updated_at` |
| `auth.one_time_tokens` | `created_at`, `updated_at` |
| `auth.refresh_tokens` | `created_at`, `updated_at` |
| `auth.saml_providers` | `created_at`, `updated_at` |
| `auth.saml_relay_states` | `created_at`, `updated_at` |
| `auth.sessions` | `created_at`, `updated_at` |
| `auth.sso_domains` | `created_at`, `updated_at` |
| `auth.sso_providers` | `created_at`, `updated_at` |
| `auth.users` | `created_at`, `updated_at` |
| `auth.webauthn_challenges` | `created_at` |
| `auth.webauthn_credentials` | `created_at`, `updated_at` |
| `despesas` | `created_at`, `updated_at` |
| `admissao_tokens` | `created_at`, `updated_at` |
| `medidas_disciplinares` | `created_at`, `updated_at` |
| `desligamentos` | `created_at`, `created_by`, `updated_at` |
| `ferias` | `created_at`, `created_by`, `updated_at` |
| `batidas_ponto` | `created_at`, `updated_at` |
| `ferias_coletivas` | `created_at`, `created_by`, `updated_at` |
| `security_alerts` | `created_at` |
| `adiantamentos_salariais` | `created_at`, `updated_at` |
| `admissoes` | `created_at`, `created_by`, `updated_at` |
| `aej_geracoes` | `created_at` |
| `afastamentos` | `created_at`, `created_by`, `updated_at` |
| `afdt_divergencias` | `created_at` |
| `afdt_importacoes` | `created_at`, `updated_at` |
| `afdt_registros_raw` | `created_at` |
| `ajustes_ponto` | `created_at`, `created_by` |
| `anotacoes_colaborador` | `created_at`, `created_by`, `updated_at` |
| `asos` | `created_at`, `updated_at` |
| `audit_logs` | `created_at` |
| `auditoria` | `created_at` |
| `auditoria_contratual` | `created_at` |
| `auditoria_logs` | `created_at` |
| `auth_gov_br_sessions` | `created_at`, `updated_at` |
| `automacao_logs` | `created_at` |
| `banco_horas` | `created_at`, `created_by` |
| `banco_horas_config` | `created_at`, `updated_at` |
| `beneficiarios_plano` | `created_at` |
| `beneficiarios_seguro` | `created_at` |
| `beneficio_arquivos` | `created_at` |
| `beneficio_movimentacoes` | `created_at` |
| `beneficio_regras_elegibilidade` | `created_at`, `updated_at` |
| `beneficio_utilizacao` | `created_at` |
| `beneficios` | `created_at`, `updated_at` |
| `beneficios_colaborador` | `created_at`, `created_by`, `updated_at` |
| `beneficios_colaboradores` | `created_at` |
| `bitrix24_config` | `created_at`, `updated_at` |
| `bitrix24_sync_logs` | `created_at` |
| `blocked_ips` | `created_at`, `updated_at` |
| `campos_customizados` | `created_at`, `updated_at` |
| `canal_etica` | `created_at`, `updated_at` |
| `candidatos` | `created_at`, `updated_at` |
| `candidaturas` | `created_at`, `updated_at` |
| `cargo_faixas_salariais` | `created_at`, `updated_at` |
| `cargos` | `created_at`, `updated_at` |
| `catalogo_cursos` | `created_at`, `updated_at` |
| `catalogo_infracoes` | `created_at`, `updated_at` |
| `categorias_trabalhador` | `created_at` |
| `centros_custo` | `created_at`, `updated_at` |
| `certificados_digitais` | `created_at` |
| `ciclos_avaliacao` | `created_at`, `updated_at` |
| `cid10` | `created_at` |
| `ciencia_rate_limits` | `created_at` |
| `clinicas_partners` | `created_at`, `created_by`, `updated_at` |
| `clinicas_partners_horarios` | `created_at`, `updated_at` |
| `clinicas_partners_servicos` | `created_at`, `updated_at` |
| `cnab_configuracoes` | `created_at`, `updated_at` |
| `cnab_itens` | `created_at` |
| `cnab_remessas` | `created_at`, `updated_at` |
| `colaborador_beneficios` | `created_at` |
| `colaboradores` | `created_at`, `created_by`, `updated_at` |
| `competencias_config` | `created_at` |
| `competencias_matriz` | `created_at`, `updated_at` |
| `comunicados` | `created_at`, `created_by` |
| `condicoes_ingresso` | `created_at` |
| `config_afastamentos` | `created_at` |
| `config_alertas_indicadores` | `created_at`, `updated_at` |
| `configuracoes` | `created_at`, `updated_at` |
| `configuracoes_esocial` | `created_at`, `updated_at` |
| `configuracoes_intervalo` | `created_at`, `updated_at` |
| `configuracoes_ponto` | `created_at`, `updated_at` |
| `contabilidade_contatos` | `created_at`, `updated_at` |
| `contabilidade_mensagens` | `created_at` |
| `contabilidade_threads` | `created_at`, `updated_at` |
| `contas_bancarias` | `created_at`, `updated_at` |
| `contatos_emergencia` | `created_at`, `updated_at` |
| `contrato_assinatura_tokens` | `created_at`, `created_by` |
| `contrato_templates` | `created_at`, `created_by`, `updated_at` |
| `contrato_token_eventos` | `created_at` |
| `contratos` | `created_at`, `updated_at` |
| `contratos_gerados` | `created_at`, `updated_at` |
| `controle_acesso` | `created_at`, `updated_at` |
| `convenios` | `created_at` |
| `convenios_colaboradores` | `created_at` |
| `curriculos_arquivos` | `created_at` |
| `dados_estagiario` | `created_at`, `updated_at` |
| `dados_estrangeiro` | `created_at`, `updated_at` |
| `dctfweb_declaracoes` | `created_at` |
| `deficiencias` | `created_at`, `updated_at` |
| `departamentos` | `created_at`, `updated_at` |
| `dependentes` | `created_at` |
| `dependentes_beneficios` | `created_at` |
| `descricoes_logradouro` | `created_at` |
| `despesas_aprovacoes_log` | `created_at` |
| `documento_templates` | `created_at`, `created_by`, `updated_at` |
| `documentos` | `created_at`, `updated_at` |
| `documentos_admissao` | `created_at`, `updated_at` |
| `documentos_afastamento` | `created_at`, `created_by` |
| `documentos_assinatura` | `created_at`, `created_by`, `updated_at` |
| `documentos_colaborador` | `created_at`, `created_by`, `updated_at` |
| `documentos_historico` | `created_at` |
| `documentos_pessoais_arquivos` | `created_at`, `created_by`, `updated_at` |
| `dp_audit_log` | `created_at` |
| `dp_audit_log_2026_07` | `created_at` |
| `dp_audit_log_2026_08` | `created_at` |
| `dp_audit_log_2026_09` | `created_at` |
| `dp_audit_log_2026_10` | `created_at` |
| `dp_audit_log_2026_11` | `created_at` |
| `dp_audit_log_2026_12` | `created_at` |
| `dp_audit_log_default` | `created_at` |
| `dp_backup_runbook` | `created_at` |
| `dp_data_catalog` | `created_at`, `updated_at` |
| `dp_environments` | `created_at` |
| `dp_mcp_config` | `updated_at` |
| `dp_retention_policy` | `created_at`, `updated_at` |
| `empresas` | `created_at`, `updated_at` |
| `emprestimos_consignados` | `created_at`, `updated_at` |
| `epis` | `created_at`, `updated_at` |
| `epis_entregas` | `created_at` |
| `epis_fichas` | `created_at`, `updated_at` |
| `epis_fichas_itens` | `created_at` |
| `escalas` | `created_at`, `updated_at` |
| `escalas_trabalho` | `created_at`, `created_by`, `updated_at` |
| `esocial_eventos` | `created_at`, `updated_at` |
| `esocial_lotes` | `created_at`, `updated_at` |
| `esocial_transmissao_logs` | `created_at` |
| `etnias` | `created_at` |
| `eventos_variaveis` | `created_at`, `created_by` |
| `exames` | `created_at` |
| `exames_agendamentos` | `created_at`, `criado_por`, `updated_at` |
| `faltas` | `created_at`, `created_by`, `updated_at` |
| `feedbacks_360` | `created_at`, `updated_at` |
| `feriados` | `created_at` |
| `ferias_aprovacoes` | `created_at`, `updated_at` |
| `ferias_aprovacoes_log` | `created_at` |
| `ferias_arquivos` | `created_at`, `updated_at` |
| `ferias_audit_log` | `created_at` |
| `ferias_solicitacoes` | `created_at`, `updated_at` |
| `fgts_digital_logs` | `created_at` |
| `fila_notificacoes` | `created_at` |
| `fila_processamento` | `created_at`, `updated_at` |
| `folha_assinaturas` | `created_at` |
| `folha_auditoria` | `created_at`, `criado_por` |
| `folha_eventos_auditoria` | `created_at` |
| `folha_itens` | `created_at` |
| `folha_lock_conflicts` | `created_at` |
| `folhas_pagamento` | `created_at`, `created_by`, `updated_at` |
| `formacoes_academicas` | `created_at`, `updated_at` |
| `generos_documento` | `created_at` |
| `geo_allowed_countries` | `created_at` |
| `geo_blocked_attempts` | `created_at` |
| `geo_blocking_config` | `updated_at`, `updated_by` |
| `govbr_auth_state` | `created_at` |
| `guias_fgts` | `created_at` |
| `guias_fgts_digital` | `created_at`, `updated_at` |
| `guias_inss` | `created_at` |
| `historico_alertas` | `created_at` |
| `historico_calculos_folha` | `created_at`, `criado_por` |
| `historico_cargo` | `created_at`, `created_by` |
| `historico_contratos` | `created_at`, `created_by`, `updated_at` |
| `historico_ferias` | `created_at`, `created_by` |
| `historico_rescisoes` | `created_at`, `created_by` |
| `historico_salarial` | `created_at`, `created_by`, `updated_at` |
| `holerite_distribuicoes` | `created_at`, `updated_at` |
| `holerites` | `created_at` |
| `homologacoes_rescisao` | `created_at` |
| `ia_provisoes_alertas` | `created_at` |
| `idempotency_keys` | `created_at` |
| `identidades_genero` | `created_at` |
| `inscricoes_cursos` | `created_at`, `updated_at` |
| `integracao_logs` | `created_at` |
| `integracoes` | `created_at`, `updated_at` |
| `ip_whitelist` | `created_at` |
| `itens_folha` | `created_at` |
| `jornadas` | `created_at`, `updated_at` |
| `jornadas_horarios` | `created_at` |
| `lancamentos_contabeis` | `created_at`, `updated_at` |
| `lancamentos_folha` | `created_at` |
| `lgpd_consentimentos` | `created_at`, `updated_at` |
| `lgpd_fila_limpeza` | `created_at` |
| `lgpd_politicas_retencao` | `updated_at` |
| `lgpd_solicitacoes` | `created_at`, `updated_at` |
| `linhas_transporte` | `created_at` |
| `locais_trabalho` | `created_at`, `updated_at` |
| `log_envio_relatorios` | `created_at` |
| `login_attempts` | `created_at` |
| `login_lockouts` | `created_at`, `updated_at` |
| `login_rate_limits` | `created_at`, `updated_at` |
| `logs_integracoes` | `created_at` |
| `logs_sincronizacao` | `created_at` |
| `logs_sistema` | `created_at` |
| `lotacoes` | `created_at`, `updated_at` |
| `medidas_ciencia_tokens` | `created_at`, `created_by` |
| `medidas_disciplinares_anexos` | `created_at` |
| `medidas_disciplinares_contestacao_anexos` | `created_at` |
| `medidas_disciplinares_integracao` | `created_at`, `updated_at` |
| `medidas_disciplinares_workflow_log` | `created_at` |
| `metas_okrs` | `created_at`, `updated_at` |
| `motivos_afastamento` | `created_at` |
| `nacionalidades` | `created_at` |
| `notificacoes` | `created_at`, `updated_at` |
| `notificacoes_admissao` | `created_at` |
| `onboarding_colaborador` | `created_at`, `created_by`, `updated_at` |
| `onboarding_documentos_obrigatorios` | `created_at`, `updated_at` |
| `onboarding_kits` | `created_at` |
| `onboarding_tarefas` | `created_at`, `updated_at` |
| `onboarding_template_tarefas` | `created_at` |
| `onboarding_templates` | `created_at`, `created_by`, `updated_at` |
| `paises` | `created_at` |
| `parametros_fiscais` | `created_at` |
| `parametros_sistema` | `created_at`, `updated_at` |
| `password_history` | `created_at` |
| `password_policies` | `created_at`, `updated_at` |
| `password_reset_config` | `updated_at`, `updated_by` |
| `password_reset_requests` | `created_at` |
| `pdi_plano_desenvolvimento` | `created_at`, `updated_at` |
| `pdis` | `created_at`, `updated_at` |
| `pensoes` | `created_at` |
| `periodos_aquisitivos` | `created_at` |
| `periodos_experiencia` | `created_at`, `updated_at` |
| `periodos_ponto` | `created_at`, `updated_at` |
| `permissao_perfis` | `created_at`, `updated_at` |
| `permissao_recursos` | `created_at` |
| `permissions` | `created_at` |
| `personnel_budget` | `created_at`, `updated_at` |
| `pesquisas` | `created_at`, `created_by`, `updated_at` |
| `pesquisas_perguntas` | `created_at` |
| `pesquisas_respostas` | `created_at` |
| `pii_access_alerts` | `created_at` |
| `pii_access_logs` | `created_at` |
| `pix_itens` | `created_at` |
| `pix_lotes` | `created_at`, `updated_at` |
| `plano_contas` | `created_at`, `updated_at` |
| `planos_saude` | `created_at`, `updated_at` |
| `ponto_ajustes` | `created_at`, `updated_at` |
| `ponto_auditoria` | `created_at` |
| `ponto_auditoria_fraude` | `created_at` |
| `ponto_espelhos_assinados` | `created_at` |
| `ponto_regras_aprovacao` | `created_at`, `updated_at` |
| `registros_ponto` | `created_at`, `created_by`, `updated_at` |
| `portal_notificacoes_settings` | `created_at` |
| `premiacoes_alertas` | `created_at` |
| `premiacoes_auditoria` | `created_at` |
| `premiacoes_campanhas` | `created_at`, `updated_at` |
| `premiacoes_cenarios_simulacao` | `created_at`, `criado_por` |
| `premiacoes_pagamentos` | `created_at`, `updated_at` |
| `premiacoes_regras` | `created_at` |
| `premiacoes_roi_cenarios` | `created_at` |
| `profiles` | `created_at`, `updated_at` |
| `promo_brindes` | `created_at`, `updated_at` |
| `promocoes` | `created_at` |
| `prorrogacoes_afastamento` | `created_at`, `created_by` |
| `provisao_auditoria` | `created_at` |
| `provisao_logs` | `created_at` |
| `provisoes_folha` | `created_at` |
| `provisoes_mensais` | `created_at`, `updated_at` |
| `push_subscriptions` | `created_at`, `updated_at` |
| `query_telemetry` | `created_at` |
| `rate_limit_config` | `created_at`, `updated_at` |
| `rate_limit_logs` | `created_at` |
| `rate_limits` | `created_at` |
| `recargas_vale` | `created_at` |
| `recrutamento_agendamentos` | `created_at`, `updated_at` |
| `recrutamento_anotacoes` | `created_at` |
| `recrutamento_entrevistas` | `created_at`, `updated_at` |
| `recrutamento_testes` | `created_at`, `updated_at` |
| `relacionamentos_contato_emergencia` | `created_at` |
| `relacionamentos_dependentes` | `created_at` |
| `relatorios_agendados` | `created_at`, `created_by`, `updated_at` |
| `role_permissions` | `created_at`, `created_by` |
| `rubricas_folha` | `created_at`, `updated_at` |
| `saved_filters` | `created_at`, `updated_at` |
| `sefip_arquivos` | `created_at`, `updated_at` |
| `seguros_colaboradores` | `created_at` |
| `seguros_vida` | `created_at`, `updated_at` |
| `simulacoes_fiscais` | `created_at` |
| `sindicatos` | `created_at` |
| `sinistros_seguro` | `created_at` |
| `solicitacoes_ajuste_ponto` | `created_at`, `updated_at` |
| … +173 linhas — lista completa em `context.json` | |

## Dados pessoais / sensíveis (LGPD — cuidado em logs, exports, prompts de IA)

| Tabela | Coluna |
|---|---|
| `audit_log` | `ip_address` |
| `auth.audit_log_entries` | `ip_address` |
| `auth.identities` | `email` |
| `auth.mfa_challenges` | `ip_address` |
| `auth.mfa_factors` | `phone` |
| `auth.users` | `email` |
| `auth.users` | `phone` |
| `batidas_ponto` | `latitude` |
| `batidas_ponto` | `longitude` |
| `batidas_ponto` | `ip_address` |
| `security_alerts` | `ip_address` |
| `admissoes` | `cpf` |
| `admissoes` | `email` |
| `admissoes` | `telefone` |
| `afdt_registros_raw` | `cpf` |
| `audit_log_unified` | `ip_address` |
| `audit_log_unified_archive` | `ip_address` |
| `audit_logs` | `ip_address` |
| `auditoria` | `ip_address` |
| `auditoria_logs` | `ip_address` |
| `auth_gov_br_sessions` | `cpf` |
| `beneficiarios_plano` | `cpf` |
| `beneficiarios_seguro` | `cpf` |
| `blocked_ips` | `ip_address` |
| `candidatos` | `email` |
| `candidatos` | `telefone` |
| `candidatos` | `cpf` |
| `ciencia_rate_limits` | `ip_address` |
| `clinicas_partners` | `cnpj` |
| `clinicas_partners` | `email` |
| `clinicas_partners` | `telefone` |
| `clinicas_partners` | `cep` |
| `clinicas_partners` | `logradouro` |
| `colaboradores` | `cpf` |
| `colaboradores` | `rg` |
| `colaboradores` | `email` |
| `colaboradores` | `telefone` |
| `colaboradores` | `celular` |
| `colaboradores` | `cep` |
| `colaboradores` | `logradouro` |
| `colaboradores` | `whatsapp` |
| `contabilidade_contatos` | `email` |
| `contabilidade_contatos` | `telefone` |
| `contatos_emergencia` | `telefone` |
| `contatos_emergencia` | `celular` |
| `contatos_emergencia` | `email` |
| `controle_acesso` | `latitude` |
| `controle_acesso` | `longitude` |
| `controle_acesso` | `ip_address` |
| `dependentes` | `cpf` |
| `dp_audit_log` | `ip_address` |
| `dp_audit_log_2026_07` | `ip_address` |
| `dp_audit_log_2026_08` | `ip_address` |
| `dp_audit_log_2026_09` | `ip_address` |
| `dp_audit_log_2026_10` | `ip_address` |
| `dp_audit_log_2026_11` | `ip_address` |
| `dp_audit_log_2026_12` | `ip_address` |
| `dp_audit_log_default` | `ip_address` |
| `empresas` | `cnpj` |
| `empresas` | `cep` |
| `empresas` | `logradouro` |
| `empresas` | `telefone` |
| `empresas` | `email` |
| `epis_fichas_assinaturas` | `ip_address` |
| `geo_blocked_attempts` | `ip_address` |
| `historico_contratos` | `salario` |
| `historico_rescisoes` | `cpf` |
| `historico_rescisoes` | `salario` |
| `ip_whitelist` | `ip_address` |
| `lgpd_consentimentos` | `ip_address` |
| `locais_trabalho` | `endereco` |
| `locais_trabalho` | `cep` |
| `locais_trabalho` | `telefone` |
| `locais_trabalho` | `latitude` |
| `locais_trabalho` | `longitude` |
| `login_attempts` | `email` |
| `login_attempts` | `ip_address` |
| `lotacoes` | `endereco` |
| `medidas_ciencia_tokens` | `ip_address` |
| `password_reset_requests` | `ip_address` |
| `ponto_auditoria` | `ip_address` |
| `profiles` | `telefone` |
| `rate_limit_logs` | `ip_address` |
| `sindicatos` | `cnpj` |
| `sindicatos` | `telefone` |
| `sindicatos` | `email` |
| `sst_cat_testemunhas` | `cpf` |
| `sst_cat_testemunhas` | `telefone` |
| `sst_cat_testemunhas` | `endereco` |
| `sst_extintores` | `latitude` |
| `sst_extintores` | `longitude` |
| `sst_extintores_inspecoes` | `latitude` |
| `sst_extintores_inspecoes` | `longitude` |
| `sst_extintores_inspecoes` | `ip_address` |
| `trilha_auditoria_ponto` | `ip_address` |
| `user_sessions` | `ip_address` |
| `whatsapp_mensagens_logs` | `telefone` |
| `auditoria_acesso_bancario` | `ip_address` |
| `ponto_rep_funcionarios` | `cpf` |
| `acesso_usuario` | `email` |

## Colunas de dinheiro (tipo importa: numeric ✅ / float ❌)

| Tabela | Coluna | Tipo |
|---|---|---|
| `auth.custom_oauth_providers` | `custom_claims_allowlist` | `"text"[]` |
| `despesas` | `valor` | `numeric(10,2)` |
| `desligamentos` | `saldo_salario` | `numeric` |
| `desligamentos` | `multa_fgts` | `numeric` |
| `desligamentos` | `total_proventos` | `numeric` |
| `desligamentos` | `total_descontos` | `numeric` |
| `desligamentos` | `valor_liquido` | `numeric` |
| `ferias` | `valor_ferias` | `numeric(12,2)` |
| `ferias` | `valor_terco` | `numeric(12,2)` |
| `ferias` | `valor_abono` | `numeric(12,2)` |
| `ferias` | `valor_terco_abono` | `numeric(12,2)` |
| `ferias` | `valor_total` | `numeric(12,2)` |
| `ferias` | `descontos_inss` | `numeric(12,2)` |
| `ferias` | `descontos_irrf` | `numeric(12,2)` |
| `ferias` | `valor_liquido` | `numeric(12,2)` |
| `ferias` | `saldo_gasto` | `integer` |
| `ferias` | `valor_abono_pecuniario` | `numeric(12,2)` |
| `ferias` | `valor_adiantamento_13` | `numeric(12,2)` |
| `adiantamentos_salariais` | `valor_solicitado` | `numeric(12,2)` |
| `aej_geracoes` | `total_colaboradores` | `integer` |
| `aej_geracoes` | `total_marcacoes` | `integer` |
| `afdt_importacoes` | `total_linhas` | `integer` |
| `afdt_importacoes` | `total_registros` | `integer` |
| `afdt_importacoes` | `total_erros` | `integer` |
| `ajustes_ponto` | `valor_anterior` | `"text"` |
| `ajustes_ponto` | `valor_novo` | `"text"` |
| `auditoria_contratual` | `valor_antigo` | `"text"` |
| `auditoria_contratual` | `valor_novo` | `"text"` |
| `banco_horas` | `saldo_anterior` | `interval` |
| `banco_horas` | `saldo_atual` | `interval` |
| `banco_horas_config` | `saldo_maximo_horas` | `integer` |
| `beneficio_utilizacao` | `valor_total` | `numeric` |
| `beneficio_utilizacao` | `valor_desconto_folha` | `numeric` |
| `beneficios` | `valor` | `numeric` |
| `beneficios` | `valor_empresa` | `numeric(12,2)` |
| `beneficios` | `valor_colaborador` | `numeric(12,2)` |
| `beneficios_colaborador` | `valor` | `numeric(10,2)` |
| `beneficios_colaborador` | `desconto` | `numeric(10,2)` |
| `beneficios_colaboradores` | `valor_customizado` | `numeric(15,2)` |
| `candidaturas` | `feedback` | `"text"` |
| `candidaturas` | `feedback_ia` | `"text"` |
| `cargo_faixas_salariais` | `valor_minimo` | `numeric(12,2)` |
| `cargo_faixas_salariais` | `valor_maximo` | `numeric(12,2)` |
| `clinicas_partners_servicos` | `preco` | `numeric(10,2)` |
| `cnab_itens` | `valor_pagamento` | `numeric(18,2)` |
| `cnab_remessas` | `total_pagamentos` | `integer` |
| `cnab_remessas` | `valor_total` | `numeric(18,2)` |
| `configuracoes` | `valor` | `"jsonb"` |
| `convenios_colaboradores` | `saldo_utilizado` | `numeric` |
| `dados_estagiario` | `valor_bolsa` | `numeric` |
| `dctfweb_declaracoes` | `total_debitos` | `numeric` |
| `dctfweb_declaracoes` | `total_remuneracao` | `numeric` |
| `dctfweb_declaracoes` | `total_fgts` | `numeric` |
| `dependentes_beneficios` | `valor_dependente` | `numeric(12,2)` |
| `dependentes_beneficios` | `valor_empresa` | `numeric(12,2)` |
| `emprestimos_consignados` | `valor_total` | `numeric(12,2)` |
| `emprestimos_consignados` | `valor_parcela` | `numeric(12,2)` |
| `emprestimos_consignados` | `taxa_juros` | `numeric(5,2)` |
| `eventos_variaveis` | `valor` | `numeric(12,2)` |
| `faltas` | `desconto_aplicado` | `boolean` |
| `folha_itens` | `total_proventos` | `numeric(12,2)` |
| `folha_itens` | `total_descontos` | `numeric(12,2)` |
| `folha_itens` | `total_liquido` | `numeric(12,2)` |
| `folhas_pagamento` | `total_proventos` | `numeric(14,2)` |
| `folhas_pagamento` | `total_descontos` | `numeric(14,2)` |
| `folhas_pagamento` | `total_liquido` | `numeric(14,2)` |
| `folhas_pagamento` | `total_fgts` | `numeric(14,2)` |
| `folhas_pagamento` | `total_inss_patronal` | `numeric(14,2)` |
| `folhas_pagamento` | `total_colaboradores` | `integer` |
| `guias_fgts` | `valor_total` | `numeric` |
| `guias_fgts` | `valor_multa` | `numeric` |
| `guias_fgts` | `valor_total_recolher` | `numeric` |
| `guias_fgts_digital` | `valor_total` | `numeric(15,2)` |
| `guias_inss` | `valor_empresa` | `numeric` |
| `guias_inss` | `valor_segurados` | `numeric` |
| `guias_inss` | `valor_total` | `numeric` |
| `historico_alertas` | `valor` | `numeric` |
| `historico_rescisoes` | `saldo_fgts` | `numeric` |
| `historico_rescisoes` | `total_proventos` | `numeric` |
| `historico_rescisoes` | `total_descontos` | `numeric` |
| `historico_rescisoes` | `total_liquido` | `numeric` |
| `holerites` | `total_proventos` | `numeric(12,2)` |
| `holerites` | `total_descontos` | `numeric(12,2)` |
| `holerites` | `valor_inss` | `numeric(12,2)` |
| `holerites` | `valor_irrf` | `numeric(12,2)` |
| `holerites` | `valor_fgts` | `numeric(12,2)` |
| `itens_folha` | `valor` | `numeric(15,2)` |
| `lancamentos_contabeis` | `valor` | `numeric(18,2)` |
| `lancamentos_folha` | `valor` | `numeric(12,2)` |
| `linhas_transporte` | `valor` | `numeric` |
| `medidas_disciplinares_integracao` | `valor` | `numeric(12,2)` |
| `metas_okrs` | `valor_atual` | `numeric` |
| `parametros_fiscais` | `valor_inicial` | `numeric(12,2)` |
| `parametros_fiscais` | `valor_final` | `numeric(12,2)` |
| `parametros_fiscais` | `valor_fixo` | `numeric(12,2)` |
| `parametros_sistema` | `valor` | `"text"` |
| `pensoes` | `valor_fixo` | `numeric` |
| `personnel_budget` | `valor_orcado` | `numeric(15,2)` |
| `pesquisas_respostas` | `valor_numerico` | `integer` |
| `pesquisas_respostas` | `valor_texto` | `"text"` |
| `pii_access_alerts` | `total_registros` | `bigint` |
| `pix_itens` | `valor` | `numeric(18,2)` |
| `pix_lotes` | `valor_total` | `numeric(18,2)` |
| `planos_saude` | `valor_mensal` | `numeric` |
| `ponto_espelhos_assinados` | `total_horas_trabalhadas` | `interval` |
| `ponto_espelhos_assinados` | `saldo_banco_horas_periodo` | `interval` |
| `ponto_espelhos_assinados` | `total_batidas` | `integer` |
| `registros_ponto` | `total_batidas` | `integer` |
| `premiacoes_pagamentos` | `valor_calculado` | `numeric(12,2)` |
| `premiacoes_pagamentos` | `valor_aprovado` | `numeric(12,2)` |
| `premiacoes_pagamentos` | `valor_folha_real` | `numeric(12,2)` |
| `premiacoes_regras` | `valor_base` | `numeric(12,2)` |
| `promo_brindes` | `preco` | `numeric(10,2)` |
| `provisao_auditoria` | `valor_anterior` | `numeric(15,2)` |
| `provisao_auditoria` | `valor_novo` | `numeric(15,2)` |
| `provisao_logs` | `total_colaboradores` | `integer` |
| `provisao_logs` | `valor_total_provisionado` | `numeric(15,2)` |
| `provisoes_folha` | `valor_13_salario` | `numeric(12,2)` |
| `provisoes_folha` | `valor_ferias` | `numeric(12,2)` |
| `provisoes_folha` | `valor_total` | `number` |
| `provisoes_mensais` | `valor_principal` | `numeric(15,2)` |
| `provisoes_mensais` | `total` | `numeric(15,2)` |
| `recargas_vale` | `valor` | `numeric` |
| `recrutamento_agendamentos` | `feedback_entrevistador` | `"text"` |
| `recrutamento_entrevistas` | `feedback` | `"text"` |
| `sefip_arquivos` | `total_remuneracao` | `numeric` |
| `sefip_arquivos` | `total_fgts` | `numeric` |
| `sefip_arquivos` | `total_colaboradores` | `integer` |
| `taxas_cambio` | `taxa` | `numeric(15,6)` |
| `tipos_beneficio` | `valor_padrao` | `numeric(10,2)` |
| `tipos_beneficio` | `desconto_colaborador` | `numeric(5,2)` |
| `vaga_entrevistas` | `feedback` | `"text"` |
| `vales_alimentacao` | `valor_mensal` | `numeric` |
| `vales_alimentacao` | `valor_por_dia` | `numeric` |
| `vales_transporte` | `valor_diario` | `numeric` |
| `vales_transporte` | `valor_mensal` | `numeric` |
| `vales_transporte` | `desconto` | `numeric` |
| `vales_transporte` | `valor_liquido` | `numeric` |
| `valores_campos_customizados` | `valor` | `"text"` |
| `verbas_rescisorias` | `valor` | `numeric(15,2)` |
| `webhooks` | `total_sucesso` | `integer` |
| `webhooks` | `total_falha` | `integer` |
| `folha_pagamento` | `total_proventos` | `DECIMAL(15,2)` |
| `folha_pagamento` | `total_descontos` | `DECIMAL(15,2)` |
| `folha_pagamento` | `total_liquido` | `DECIMAL(15,2)` |
| `folha_pagamento` | `total_encargos` | `DECIMAL(15,2)` |
| `eventos_rh` | `valor_anterior` | `DECIMAL(12,2)` |
| `eventos_rh` | `valor_novo` | `DECIMAL(12,2)` |
| `folhas` | `descontos` | `NUMERIC(10,2)` |
| `atrasos` | `valor` | `DECIMAL(15,2)` |
| `adicionais` | `valor` | `DECIMAL(15,2)` |
| `gratificacoes` | `valor` | `DECIMAL(15,2)` |
| `comissoes` | `valor` | `DECIMAL(15,2)` |
| `recibos_ferias` | `valor` | `numeric(15,2)` |
| `recibos_rescisao` | `valor` | `DECIMAL(15,2)` |
| `darfs` | `valor` | `DECIMAL(15,2)` |
| `grrf` | `valor` | `numeric(15,2)` |
| `trct` | `valor` | `numeric(15,2)` |
| `homologacoes` | `valor` | `DECIMAL(15,2)` |
| `exames_medicos` | `valor` | `DECIMAL(15,2)` |
| `cas` | `valor` | `DECIMAL(15,2)` |
| `avaliacoes` | `valor` | `DECIMAL(15,2)` |
| `report_dispatch_attempts` | `total_registros` | `integer` |
| `afd_geracoes` | `total_colaboradores` | `integer` |
| `afd_geracoes` | `total_marcacoes` | `integer` |
| `ponto_rep_lotes` | `total_funcionarios` | `integer` |
| `ponto_rep_lotes` | `total_dias` | `integer` |
| `ponto_rep_lotes` | `total_feriados` | `integer` |
| `ponto_rep_lotes` | `total_horarios` | `integer` |
| `colaboradores_conferencia` | `valores` | `jsonb` |
| `colaboradores_conferencia` | `valor_escolhido` | `text` |
| `folha_liquido_negativo` | `valor_liquido` | `numeric(14,2)` |
| `tarefa_config` | `valor` | `jsonb` |
