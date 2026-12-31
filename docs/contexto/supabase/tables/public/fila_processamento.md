# public.fila_processamento

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 4 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |
| usada por views | public.vw_metricas_fila |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `tipo_tarefa` | `text` | não |  |  |  |
| 3 | `status` | `text` | não | `'pendente'::text` |  |  |
| 4 | `payload` | `jsonb` | sim | `'{}'::jsonb` |  |  |
| 5 | `resultado` | `jsonb` | sim |  |  |  |
| 6 | `progresso` | `integer` | sim | `0` |  |  |
| 7 | `erro_log` | `text` | sim |  |  |  |
| 8 | `usuario_id` | `uuid` | sim |  |  |  |
| 9 | `empresa_id` | `uuid` | sim |  |  |  |
| 10 | `created_at` | `timestamp with time zone` | sim | `now()` |  |  |
| 11 | `updated_at` | `timestamp with time zone` | sim | `now()` |  |  |
| 12 | `tentativas` | `integer` | não | `0` |  |  |
| 13 | `max_tentativas` | `integer` | não | `5` |  |  |
| 14 | `proxima_tentativa_em` | `timestamp with time zone` | sim |  |  |  |
| 15 | `dlq` | `boolean` | não | `false` |  |  |
| 16 | `dlq_movido_em` | `timestamp with time zone` | sim |  |  |  |
| 17 | `ultimo_erro` | `text` | sim |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| fila_processamento_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| fila_processamento_usuario_id_fkey | FOREIGN KEY | `FOREIGN KEY (usuario_id) REFERENCES auth.users(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| fila_processamento_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX fila_processamento_pkey ON public.fila_processamento USING btree (id)` |
| idx_fila_dlq | btree | dlq_movido_em | não | sim | `(dlq = true)` | `CREATE INDEX idx_fila_dlq ON public.fila_processamento USING btree (dlq_movido_em DESC) WHERE (dlq = true)` |
| idx_fila_processamento_status | btree | status | não | sim | `(status = 'pendente'::text)` | `CREATE INDEX idx_fila_processamento_status ON public.fila_processamento USING btree (status) WHERE (status = 'pendente'::text)` |
| idx_fila_processamento_usuario | btree | usuario_id | não | sim |  | `CREATE INDEX idx_fila_processamento_usuario ON public.fila_processamento USING btree (usuario_id)` |
| idx_fila_ready_to_process | btree | created_at | não | sim | `((status = 'pendente'::text) AND (dlq = false))` | `CREATE INDEX idx_fila_ready_to_process ON public.fila_processamento USING btree (created_at) WHERE ((status = 'pendente'::text) AND (dlq = false))` |


## Policies (RLS)

### `fila_processamento_admin`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `((empresa_id IN ( SELECT get_user_empresas(auth.uid()) AS get_user_empresas)) AND is_admin(auth.uid()))` |
| WITH CHECK |  |

### `fila_processamento_autor`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `((auth.uid() = usuario_id) AND (empresa_id IN ( SELECT get_user_empresas(auth.uid()) AS get_user_empresas)))` |
| WITH CHECK |  |

### `fila_processamento_gestor_rh`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `((empresa_id IN ( SELECT get_user_empresas(auth.uid()) AS get_user_empresas)) AND (is_admin(auth.uid()) OR dp_e_gestor_ou_rh(auth.uid())))` |
| WITH CHECK |  |

### `porta_da_equipe_le`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `(( SELECT (COALESCE(is_admin(auth.uid()), false) OR COALESCE(has_role(auth.uid(), 'rh'::app_role), false))) OR (usuario_id = auth.uid()))` |
| WITH CHECK |  |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| tr_monitor_timeout | AFTER | UPDATE | ROW | enabled | public.check_processamento_timeout |
| tr_update_fila_processamento_updated_at | BEFORE | UPDATE | ROW | enabled | public.update_fila_processamento_updated_at |
| trg_fila_dlq_check | BEFORE | UPDATE | ROW | enabled | public.fn_fila_dlq_check |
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
