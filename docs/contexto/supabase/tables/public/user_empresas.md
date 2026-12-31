# public.user_empresas

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 2 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `user_id` | `uuid` | não |  |  |  |
| 3 | `empresa_id` | `uuid` | não |  |  |  |
| 4 | `is_default` | `boolean` | sim | `false` |  |  |
| 5 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| user_empresas_empresa_id_fkey | FOREIGN KEY | `FOREIGN KEY (empresa_id) REFERENCES empresas(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| user_empresas_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| user_empresas_user_id_empresa_id_key | UNIQUE | `UNIQUE (user_id, empresa_id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| idx_user_empresas_empresa | btree | empresa_id | não | sim |  | `CREATE INDEX idx_user_empresas_empresa ON public.user_empresas USING btree (empresa_id)` |
| idx_user_empresas_user | btree | user_id | não | sim |  | `CREATE INDEX idx_user_empresas_user ON public.user_empresas USING btree (user_id)` |
| user_empresas_one_default_per_user | btree | user_id | sim | sim | `(is_default IS TRUE)` | `CREATE UNIQUE INDEX user_empresas_one_default_per_user ON public.user_empresas USING btree (user_id) WHERE (is_default IS TRUE)` |
| user_empresas_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX user_empresas_pkey ON public.user_empresas USING btree (id)` |
| user_empresas_user_id_empresa_id_key | btree | user_id, empresa_id | sim | sim |  | `CREATE UNIQUE INDEX user_empresas_user_id_empresa_id_key ON public.user_empresas USING btree (user_id, empresa_id)` |


## Policies (RLS)

### `user_empresas_admin_da_empresa`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(is_admin(auth.uid()) AND (empresa_id IN ( SELECT get_user_empresas(auth.uid()) AS get_user_empresas)))` |
| WITH CHECK | `(is_admin(auth.uid()) AND (empresa_id IN ( SELECT get_user_empresas(auth.uid()) AS get_user_empresas)))` |

### `user_empresas_propria_leitura`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(user_id = auth.uid())` |
| WITH CHECK |  |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| trg_vinculo_criado_baixa_arquivo | AFTER | INSERT | ROW | enabled | public.fn_vinculo_criado_baixa_arquivo |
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
