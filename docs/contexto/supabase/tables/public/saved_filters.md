# public.saved_filters

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 1 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `user_id` | `uuid` | não |  |  |  |
| 3 | `entity_type` | `text` | não |  |  |  |
| 4 | `name` | `text` | não |  |  |  |
| 5 | `filters` | `jsonb` | não | `'{}'::jsonb` |  |  |
| 6 | `is_default` | `boolean` | não | `false` |  | Filtro aplicado ao abrir a tela. No maximo um por (user_id, entity_type): trigger_single_default_filter + ux_saved_filters_um_padrao_por_entidade (etapa 237). |
| 7 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 8 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| saved_filters_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| saved_filters_user_id_fkey | FOREIGN KEY | `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| unique_filter_name_per_user_entity | UNIQUE | `UNIQUE (user_id, entity_type, name)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| idx_saved_filters_user_entity | btree | user_id, entity_type | não | sim |  | `CREATE INDEX idx_saved_filters_user_entity ON public.saved_filters USING btree (user_id, entity_type)` |
| saved_filters_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX saved_filters_pkey ON public.saved_filters USING btree (id)` |
| unique_filter_name_per_user_entity | btree | user_id, entity_type, name | sim | sim |  | `CREATE UNIQUE INDEX unique_filter_name_per_user_entity ON public.saved_filters USING btree (user_id, entity_type, name)` |
| ux_saved_filters_um_padrao_por_entidade | btree | user_id, entity_type | sim | sim | `(is_default IS TRUE)` | `CREATE UNIQUE INDEX ux_saved_filters_um_padrao_por_entidade ON public.saved_filters USING btree (user_id, entity_type) WHERE (is_default IS TRUE)` |


## Policies (RLS)

### `Users manage own filters`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(auth.uid() = user_id)` |
| WITH CHECK | `(auth.uid() = user_id)` |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| trigger_saved_filters_updated_at | BEFORE | UPDATE | ROW | enabled | public.update_updated_at_column |
| trigger_single_default_filter | BEFORE | INSERT OR UPDATE | ROW | enabled | public.ensure_single_default_filter |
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
