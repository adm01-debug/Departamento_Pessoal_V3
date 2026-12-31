# public.solicitacoes_ajuste_ponto

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 12 |
| realtime (publication) | sim |
| replica identity | full |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `colaborador_id` | `uuid` | não |  |  |  |
| 3 | `empresa_id` | `uuid` | não |  |  |  |
| 4 | `data_ponto` | `date` | não |  |  |  |
| 5 | `hora_original` | `time without time zone` | sim |  |  |  |
| 6 | `hora_sugerida` | `time without time zone` | não |  |  |  |
| 7 | `tipo_ponto` | `text` | não |  |  |  |
| 8 | `motivo` | `text` | não |  |  |  |
| 9 | `status` | `text` | sim | `'pendente'::text` |  |  |
| 10 | `aprovado_por` | `uuid` | sim |  |  |  |
| 11 | `observacoes_gestor` | `text` | sim |  |  |  |
| 12 | `created_at` | `timestamp with time zone` | sim | `now()` |  |  |
| 13 | `updated_at` | `timestamp with time zone` | sim | `now()` |  |  |
| 14 | `rascunho` | `boolean` | sim | `false` |  |  |
| 15 | `data_analise` | `timestamp with time zone` | sim |  |  |  |
| 16 | `analisado_por` | `uuid` | sim |  |  |  |
| 17 | `relatorio_conformidade` | `jsonb` | sim | `'{}'::jsonb` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| chk_solicitacoes_ajuste_ponto_status | CHECK | `CHECK (status IS NULL OR (status = ANY (ARRAY['pendente'::text, 'em_analise'::text, 'aprovada'::text, 'rejeitada'::text, 'cancelada'::text, 'estornada'::text])))` |  |  | sim |
| solicitacoes_ajuste_ponto_analisado_por_fkey | FOREIGN KEY | `FOREIGN KEY (analisado_por) REFERENCES auth.users(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| solicitacoes_ajuste_ponto_aprovado_por_fkey | FOREIGN KEY | `FOREIGN KEY (aprovado_por) REFERENCES profiles(id)` | NO ACTION | NO ACTION | sim |
| solicitacoes_ajuste_ponto_colaborador_id_fkey | FOREIGN KEY | `FOREIGN KEY (colaborador_id) REFERENCES colaboradores(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| solicitacoes_ajuste_ponto_empresa_id_fkey | FOREIGN KEY | `FOREIGN KEY (empresa_id) REFERENCES empresas(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| solicitacoes_ajuste_ponto_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| idx_solic_ajuste_pendente | btree | empresa_id, created_at | não | sim | `(status = 'pendente'::text)` | `CREATE INDEX idx_solic_ajuste_pendente ON public.solicitacoes_ajuste_ponto USING btree (empresa_id, created_at DESC) WHERE (status = 'pendente'::text)` |
| idx_solicitacoes_ajuste_ponto_analisado_por | btree | analisado_por | não | sim |  | `CREATE INDEX idx_solicitacoes_ajuste_ponto_analisado_por ON public.solicitacoes_ajuste_ponto USING btree (analisado_por)` |
| idx_solicitacoes_ajuste_ponto_aprovado_por | btree | aprovado_por | não | sim |  | `CREATE INDEX idx_solicitacoes_ajuste_ponto_aprovado_por ON public.solicitacoes_ajuste_ponto USING btree (aprovado_por)` |
| idx_solicitacoes_ajuste_ponto_colaborador_id | btree | colaborador_id | não | sim |  | `CREATE INDEX idx_solicitacoes_ajuste_ponto_colaborador_id ON public.solicitacoes_ajuste_ponto USING btree (colaborador_id)` |
| idx_solicitacoes_ajuste_ponto_empresa_id | btree | empresa_id | não | sim |  | `CREATE INDEX idx_solicitacoes_ajuste_ponto_empresa_id ON public.solicitacoes_ajuste_ponto USING btree (empresa_id)` |
| solicitacoes_ajuste_ponto_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX solicitacoes_ajuste_ponto_pkey ON public.solicitacoes_ajuste_ponto USING btree (id)` |


## Policies (RLS)

### `Colaboradores veem suas próprias solicitações`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated, dp_mcp_role |
| USING | `(colaborador_id IN ( SELECT colaboradores.id    FROM colaboradores   WHERE (colaboradores.email = (auth.jwt() ->> 'email'::text))))` |
| WITH CHECK |  |

### `Gestores veem solicitações da empresa`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated, dp_mcp_role |
| USING | `pertence_a_empresa(empresa_id)` |
| WITH CHECK |  |

### `acesso_por_papel_select`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `(( SELECT (is_admin(auth.uid()) OR has_role(auth.uid(), 'rh'::app_role) OR has_role(auth.uid(), 'gestor'::app_role))) OR sou_o_colaborador(colaborador_id))` |
| WITH CHECK |  |

### `ajuste_ponto_decisao`

| campo | valor |
|---|---|
| comando | UPDATE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `((pode_gerir_rh(empresa_id) OR pode_gerir_pessoas(empresa_id)) AND pode_decidir_ajuste_ponto(empresa_id, colaborador_id))` |
| WITH CHECK | `((pode_gerir_rh(empresa_id) OR pode_gerir_pessoas(empresa_id)) AND pode_decidir_ajuste_ponto(empresa_id, colaborador_id))` |

### `ajuste_ponto_pessoa_apaga_rascunho`

| campo | valor |
|---|---|
| comando | DELETE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(sou_o_colaborador(colaborador_id) AND (status = 'pendente'::text) AND (rascunho IS TRUE))` |
| WITH CHECK |  |

### `ajuste_ponto_pessoa_cria`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING |  |
| WITH CHECK | `(sou_o_colaborador(colaborador_id) AND (status = 'pendente'::text) AND pertence_a_empresa(empresa_id) AND (aprovado_por IS NULL) AND (analisado_por IS NULL) AND (data_analise IS NULL))` |

### `ajuste_ponto_pessoa_edita_pendente`

| campo | valor |
|---|---|
| comando | UPDATE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(sou_o_colaborador(colaborador_id) AND (status = 'pendente'::text))` |
| WITH CHECK | `(sou_o_colaborador(colaborador_id) AND (status = ANY (ARRAY['pendente'::text, 'cancelada'::text])) AND pertence_a_empresa(empresa_id))` |

### `porta_da_equipe_altera`

| campo | valor |
|---|---|
| comando | UPDATE |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `(( SELECT (COALESCE(is_admin(auth.uid()), false) OR COALESCE(has_role(auth.uid(), 'rh'::app_role), false))) OR (sou_o_colaborador(colaborador_id) AND (status = ANY (ARRAY['pendente'::text, 'cancelada'::text]))))` |
| WITH CHECK | `(( SELECT (COALESCE(is_admin(auth.uid()), false) OR COALESCE(has_role(auth.uid(), 'rh'::app_role), false))) OR (sou_o_colaborador(colaborador_id) AND (status = ANY (ARRAY['pendente'::text, 'cancelada'::text]))))` |

### `porta_da_equipe_exclui`

| campo | valor |
|---|---|
| comando | DELETE |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `(( SELECT (COALESCE(is_admin(auth.uid()), false) OR COALESCE(has_role(auth.uid(), 'rh'::app_role), false))) OR (sou_o_colaborador(colaborador_id) AND (status = ANY (ARRAY['pendente'::text, 'cancelada'::text]))))` |
| WITH CHECK |  |

### `porta_da_equipe_inclui`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING |  |
| WITH CHECK | `(( SELECT (COALESCE(is_admin(auth.uid()), false) OR COALESCE(has_role(auth.uid(), 'rh'::app_role), false))) OR (sou_o_colaborador(colaborador_id) AND (status = 'pendente'::text)))` |

### `porta_da_equipe_le`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `(( SELECT (COALESCE(is_admin(auth.uid()), false) OR COALESCE(has_role(auth.uid(), 'rh'::app_role), false))) OR sou_o_colaborador(colaborador_id))` |
| WITH CHECK |  |

### `solicitacoes_ajuste_ponto_tenant_select`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `((empresa_id IN ( SELECT get_user_empresas(auth.uid()) AS get_user_empresas)) OR is_admin(auth.uid()))` |
| WITH CHECK |  |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| ajuste_ponto_status_transition | BEFORE | UPDATE | ROW | enabled | public.trg_ajuste_ponto_status_transition |
| audit_status_change | AFTER | UPDATE | ROW | enabled | public.trg_audit_status_change |
| tr_gerar_conformidade_ponto | BEFORE | UPDATE | ROW | enabled | public.gerar_relatorio_conformidade_ponto |
| trg_ajuste_aprovado_vira_batida | AFTER | UPDATE | ROW | enabled | public.fn_ajuste_aprovado_vira_batida |
| trg_ajuste_ponto_decisao | BEFORE | UPDATE | ROW | enabled | public.fn_ajuste_ponto_decisao |
| trg_representante_fora_da_clt | BEFORE | INSERT | ROW | enabled | public.fn_representante_fora_da_clt |
| zz_exclusao_logica | BEFORE | DELETE | ROW | enabled | public.arquivar_registro_excluido |
| zz_exclusao_logica_inicio | BEFORE | DELETE | STATEMENT | enabled | public.barrar_exclusao_em_massa |
| zz_exclusao_logica_sem_truncate | BEFORE | TRUNCATE | STATEMENT | enabled | public.barrar_truncate |
| zz_exclusao_logica_uma_por_vez | BEFORE | DELETE | ROW | enabled | public.barrar_exclusao_em_massa |


## Grants

| role | privilégios |
|---|---|
| authenticated | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, UPDATE |
| dp_mcp_role | SELECT |
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
