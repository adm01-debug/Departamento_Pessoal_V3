# public.despesas

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 13 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `colaborador_id` | `uuid` | não |  |  |  |
| 3 | `categoria` | `text` | não |  |  |  |
| 4 | `descricao` | `text` | não |  |  |  |
| 5 | `valor` | `numeric(10,2)` | não |  |  |  |
| 6 | `data_despesa` | `date` | não |  |  |  |
| 7 | `comprovante_url` | `text` | sim |  |  |  |
| 8 | `status` | `text` | sim | `'pendente'::text` |  |  |
| 9 | `aprovado_por` | `uuid` | sim |  |  |  |
| 10 | `aprovado_em` | `timestamp with time zone` | sim |  |  |  |
| 11 | `observacoes` | `text` | sim |  |  |  |
| 12 | `observacoes_aprovador` | `text` | sim |  |  |  |
| 13 | `empresa_id` | `uuid` | não |  |  |  |
| 14 | `created_at` | `timestamp with time zone` | sim | `now()` |  |  |
| 15 | `updated_at` | `timestamp with time zone` | sim | `now()` |  |  |
| 16 | `tipo` | `text` | não | `'reembolso'::text` |  |  |
| 17 | `folha_id` | `uuid` | sim |  |  |  |
| 18 | `rejeitado_motivo` | `text` | sim |  |  |  |
| 19 | `integrado_folha_em` | `timestamp with time zone` | sim |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| despesas_colaborador_id_fkey | FOREIGN KEY | `FOREIGN KEY (colaborador_id) REFERENCES colaboradores(id)` | NO ACTION | NO ACTION | sim |
| despesas_empresa_id_fkey | FOREIGN KEY | `FOREIGN KEY (empresa_id) REFERENCES empresas(id)` | NO ACTION | NO ACTION | sim |
| despesas_folha_id_fkey | FOREIGN KEY | `FOREIGN KEY (folha_id) REFERENCES folhas_pagamento(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| despesas_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| despesas_status_check | CHECK | `CHECK (status = ANY (ARRAY['rascunho'::text, 'pendente'::text, 'aprovado'::text, 'rejeitado'::text, 'integrado_folha'::text, 'pago'::text, 'cancelado'::text]))` |  |  | sim |
| despesas_tipo_check | CHECK | `CHECK (tipo = ANY (ARRAY['reembolso'::text, 'adiantamento'::text, 'despesa_viagem'::text, 'material'::text, 'alimentacao'::text, 'transporte'::text, 'outro'::text]))` |  |  | sim |
| despesas_valor_positivo | CHECK | `CHECK (valor > 0::numeric)` |  |  | sim |


## Referenciada por (FKs de outras tabelas)

| tabela | constraint | colunas | on delete |
|---|---|---|---|
| public.despesas_aprovacoes_log | despesas_aprovacoes_log_despesa_id_fkey | despesa_id | CASCADE |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| despesas_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX despesas_pkey ON public.despesas USING btree (id)` |
| idx_despesas_colaborador_id | btree | colaborador_id | não | sim |  | `CREATE INDEX idx_despesas_colaborador_id ON public.despesas USING btree (colaborador_id)` |
| idx_despesas_empresa_id | btree | empresa_id | não | sim |  | `CREATE INDEX idx_despesas_empresa_id ON public.despesas USING btree (empresa_id)` |
| idx_despesas_empresa_status | btree | empresa_id, status | não | sim |  | `CREATE INDEX idx_despesas_empresa_status ON public.despesas USING btree (empresa_id, status)` |
| idx_despesas_folha | btree | folha_id | não | sim | `(folha_id IS NOT NULL)` | `CREATE INDEX idx_despesas_folha ON public.despesas USING btree (folha_id) WHERE (folha_id IS NOT NULL)` |


## Policies (RLS)

### `acesso_por_papel_delete`

| campo | valor |
|---|---|
| comando | DELETE |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `( SELECT (is_admin(auth.uid()) OR has_role(auth.uid(), 'rh'::app_role) OR has_role(auth.uid(), 'gestor'::app_role)))` |
| WITH CHECK |  |

### `acesso_por_papel_insert`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING |  |
| WITH CHECK | `(( SELECT (is_admin(auth.uid()) OR has_role(auth.uid(), 'rh'::app_role) OR has_role(auth.uid(), 'gestor'::app_role))) OR (sou_o_colaborador(colaborador_id) AND (status = 'pendente'::text)))` |

### `acesso_por_papel_select`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `(( SELECT (is_admin(auth.uid()) OR has_role(auth.uid(), 'rh'::app_role) OR has_role(auth.uid(), 'gestor'::app_role))) OR sou_o_colaborador(colaborador_id))` |
| WITH CHECK |  |

### `acesso_por_papel_update`

| campo | valor |
|---|---|
| comando | UPDATE |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `(( SELECT (is_admin(auth.uid()) OR has_role(auth.uid(), 'rh'::app_role) OR has_role(auth.uid(), 'gestor'::app_role))) OR (sou_o_colaborador(colaborador_id) AND (status = 'pendente'::text)))` |
| WITH CHECK | `(( SELECT (is_admin(auth.uid()) OR has_role(auth.uid(), 'rh'::app_role) OR has_role(auth.uid(), 'gestor'::app_role))) OR (sou_o_colaborador(colaborador_id) AND (status = 'pendente'::text)))` |

### `decide_por_outro_altera`

| campo | valor |
|---|---|
| comando | UPDATE |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `(pode_decidir_ajuste_ponto(empresa_id, colaborador_id) OR (status = 'pendente'::text))` |
| WITH CHECK | `(pode_decidir_ajuste_ponto(empresa_id, colaborador_id) OR (status = 'pendente'::text))` |

### `decide_por_outro_exclui`

| campo | valor |
|---|---|
| comando | DELETE |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `pode_decidir_ajuste_ponto(empresa_id, colaborador_id)` |
| WITH CHECK |  |

### `decide_por_outro_inclui`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING |  |
| WITH CHECK | `(pode_decidir_ajuste_ponto(empresa_id, colaborador_id) OR (status = 'pendente'::text))` |

### `despesa_paga_fica`

| campo | valor |
|---|---|
| comando | DELETE |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `(status <> ALL (ARRAY['pago'::text, 'integrado_folha'::text]))` |
| WITH CHECK |  |

### `empresa_despesas`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(empresa_id IN ( SELECT get_user_empresas(auth.uid()) AS get_user_empresas))` |
| WITH CHECK | `(empresa_id IN ( SELECT get_user_empresas(auth.uid()) AS get_user_empresas))` |

### `porta_da_equipe_altera`

| campo | valor |
|---|---|
| comando | UPDATE |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `(( SELECT (COALESCE(is_admin(auth.uid()), false) OR COALESCE(has_role(auth.uid(), 'rh'::app_role), false))) OR (sou_o_colaborador(colaborador_id) AND (status = 'pendente'::text)) OR sou_gestor_direto(colaborador_id))` |
| WITH CHECK | `(( SELECT (COALESCE(is_admin(auth.uid()), false) OR COALESCE(has_role(auth.uid(), 'rh'::app_role), false))) OR (sou_o_colaborador(colaborador_id) AND (status = 'pendente'::text)) OR sou_gestor_direto(colaborador_id))` |

### `porta_da_equipe_exclui`

| campo | valor |
|---|---|
| comando | DELETE |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `(( SELECT (COALESCE(is_admin(auth.uid()), false) OR COALESCE(has_role(auth.uid(), 'rh'::app_role), false))) OR (sou_o_colaborador(colaborador_id) AND (status = 'pendente'::text)))` |
| WITH CHECK |  |

### `porta_da_equipe_inclui`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING |  |
| WITH CHECK | `(( SELECT (COALESCE(is_admin(auth.uid()), false) OR COALESCE(has_role(auth.uid(), 'rh'::app_role), false))) OR (sou_o_colaborador(colaborador_id) AND (status = 'pendente'::text)) OR sou_gestor_direto(colaborador_id))` |

### `porta_da_equipe_le`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `(( SELECT (COALESCE(is_admin(auth.uid()), false) OR COALESCE(has_role(auth.uid(), 'rh'::app_role), false))) OR sou_o_colaborador(colaborador_id) OR sou_gestor_direto(colaborador_id))` |
| WITH CHECK |  |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| audit_despesas | AFTER | INSERT OR DELETE OR UPDATE | ROW | enabled | public.log_audit_change |
| trg_audit_delete_despesas | BEFORE | DELETE | ROW | enabled | public.audit_delete_operation |
| trg_despesa_decisao_protegida | BEFORE | INSERT OR UPDATE | ROW | enabled | public.fn_despesa_decisao_protegida |
| trg_despesa_propria_so_comprovante | BEFORE | UPDATE | ROW | enabled | public.fn_despesa_propria_so_comprovante |
| trg_despesas_log | AFTER | INSERT OR UPDATE | ROW | enabled | public.log_despesa_status_change |
| trg_prevent_empty_empresa_despesas | BEFORE | INSERT OR UPDATE | ROW | enabled | public.prevent_empty_empresa_id |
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
