# public.audit_log_unified

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 5 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |
| usada por views | public.v_audit_legacy, public.v_system_health |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `source_table` | `text` | não |  |  |  |
| 3 | `source_id` | `uuid` | sim |  |  |  |
| 4 | `empresa_id` | `uuid` | sim |  |  |  |
| 5 | `user_id` | `uuid` | sim |  |  |  |
| 6 | `action` | `text` | sim |  |  |  |
| 7 | `entity` | `text` | sim |  |  |  |
| 8 | `entity_id` | `text` | sim |  |  |  |
| 9 | `payload` | `jsonb` | sim |  |  |  |
| 10 | `ip_address` | `inet` | sim |  |  |  |
| 11 | `user_agent` | `text` | sim |  |  |  |
| 12 | `occurred_at` | `timestamp with time zone` | não | `now()` |  |  |
| 13 | `ingested_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| audit_log_unified_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| audit_log_unified_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX audit_log_unified_pkey ON public.audit_log_unified USING btree (id)` |
| idx_audit_unified_empresa_occurred | btree | empresa_id, occurred_at | não | sim | `(empresa_id IS NOT NULL)` | `CREATE INDEX idx_audit_unified_empresa_occurred ON public.audit_log_unified USING btree (empresa_id, occurred_at DESC) WHERE (empresa_id IS NOT NULL)` |
| idx_audit_unified_entity | btree | entity, entity_id | não | sim |  | `CREATE INDEX idx_audit_unified_entity ON public.audit_log_unified USING btree (entity, entity_id)` |
| idx_audit_unified_occurred_desc | btree | occurred_at | não | sim |  | `CREATE INDEX idx_audit_unified_occurred_desc ON public.audit_log_unified USING btree (occurred_at DESC)` |
| idx_audit_unified_source | btree | source_table, source_id | não | sim |  | `CREATE INDEX idx_audit_unified_source ON public.audit_log_unified USING btree (source_table, source_id)` |
| idx_audit_unified_tenant_entity_occurred | btree | empresa_id, entity, occurred_at | não | sim |  | `CREATE INDEX idx_audit_unified_tenant_entity_occurred ON public.audit_log_unified USING btree (empresa_id, entity, occurred_at DESC)` |
| idx_audit_unified_user_occurred | btree | user_id, occurred_at | não | sim | `(user_id IS NOT NULL)` | `CREATE INDEX idx_audit_unified_user_occurred ON public.audit_log_unified USING btree (user_id, occurred_at DESC) WHERE (user_id IS NOT NULL)` |
| uq_audit_unified_source | btree | source_table, source_id | sim | sim | `(source_id IS NOT NULL)` | `CREATE UNIQUE INDEX uq_audit_unified_source ON public.audit_log_unified USING btree (source_table, source_id) WHERE (source_id IS NOT NULL)` |


## Policies (RLS)

### `Service role manages unified audit log`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | service_role |
| USING | `true` |
| WITH CHECK | `true` |

### `acesso_por_papel_delete`

| campo | valor |
|---|---|
| comando | DELETE |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `( SELECT (is_admin(auth.uid()) OR has_role(auth.uid(), 'rh'::app_role)))` |
| WITH CHECK |  |

### `acesso_por_papel_select`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `( SELECT (is_admin(auth.uid()) OR has_role(auth.uid(), 'rh'::app_role)))` |
| WITH CHECK |  |

### `acesso_por_papel_update`

| campo | valor |
|---|---|
| comando | UPDATE |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `( SELECT (is_admin(auth.uid()) OR has_role(auth.uid(), 'rh'::app_role)))` |
| WITH CHECK | `( SELECT (is_admin(auth.uid()) OR has_role(auth.uid(), 'rh'::app_role)))` |

### `audit_log_unified_quem_tem_auditoria_read`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `((is_admin(auth.uid()) OR tem_permissao(auth.uid(), 'auditoria'::text, 'read'::text)) AND (empresa_id IN ( SELECT get_user_empresas(auth.uid()) AS get_user_empresas)))` |
| WITH CHECK |  |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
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
