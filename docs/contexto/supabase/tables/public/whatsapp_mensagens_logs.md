# public.whatsapp_mensagens_logs

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 8 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `empresa_id` | `uuid` | não |  |  |  |
| 3 | `colaborador_id` | `uuid` | sim |  |  |  |
| 4 | `telefone` | `text` | não |  |  |  |
| 5 | `template_id` | `uuid` | sim |  |  |  |
| 6 | `status` | `text` | sim | `'sent'::text` |  |  |
| 7 | `mensagem_id_externo` | `text` | sim |  |  |  |
| 8 | `error_message` | `text` | sim |  |  |  |
| 9 | `created_at` | `timestamp with time zone` | sim | `now()` |  |  |
| 10 | `updated_at` | `timestamp with time zone` | sim | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| whatsapp_mensagens_logs_colaborador_id_fkey | FOREIGN KEY | `FOREIGN KEY (colaborador_id) REFERENCES colaboradores(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| whatsapp_mensagens_logs_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| whatsapp_mensagens_logs_template_id_fkey | FOREIGN KEY | `FOREIGN KEY (template_id) REFERENCES whatsapp_templates(id)` | NO ACTION | NO ACTION | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| idx_whatsapp_mensagens_logs_colaborador_id | btree | colaborador_id | não | sim |  | `CREATE INDEX idx_whatsapp_mensagens_logs_colaborador_id ON public.whatsapp_mensagens_logs USING btree (colaborador_id)` |
| idx_whatsapp_mensagens_logs_template_id | btree | template_id | não | sim |  | `CREATE INDEX idx_whatsapp_mensagens_logs_template_id ON public.whatsapp_mensagens_logs USING btree (template_id)` |
| whatsapp_mensagens_logs_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX whatsapp_mensagens_logs_pkey ON public.whatsapp_mensagens_logs USING btree (id)` |


## Policies (RLS)

### `acesso_por_papel_delete`

| campo | valor |
|---|---|
| comando | DELETE |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `( SELECT (is_admin(auth.uid()) OR has_role(auth.uid(), 'rh'::app_role)))` |
| WITH CHECK |  |

### `acesso_por_papel_insert`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING |  |
| WITH CHECK | `( SELECT (is_admin(auth.uid()) OR has_role(auth.uid(), 'rh'::app_role)))` |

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

### `whatsapp_mensagens_logs_delete`

| campo | valor |
|---|---|
| comando | DELETE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `pode_gerir_rh(empresa_id)` |
| WITH CHECK |  |

### `whatsapp_mensagens_logs_insert`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING |  |
| WITH CHECK | `pode_gerir_rh(empresa_id)` |

### `whatsapp_mensagens_logs_select`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(empresa_id IN ( SELECT get_user_empresas(auth.uid()) AS get_user_empresas))` |
| WITH CHECK |  |

### `whatsapp_mensagens_logs_update`

| campo | valor |
|---|---|
| comando | UPDATE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `pode_gerir_rh(empresa_id)` |
| WITH CHECK | `pode_gerir_rh(empresa_id)` |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| trg_whatsapp_mensagens_logs_no_delete | BEFORE | DELETE | ROW | enabled | public.audit_log_append_only |
| trg_whatsapp_mensagens_logs_no_update | BEFORE | UPDATE | ROW | enabled | public.audit_log_append_only |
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
