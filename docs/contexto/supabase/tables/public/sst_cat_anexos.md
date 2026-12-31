# public.sst_cat_anexos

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


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `cat_id` | `uuid` | não |  |  |  |
| 3 | `tipo` | `text` | não |  |  |  |
| 4 | `file_url` | `text` | não |  |  |  |
| 5 | `file_name` | `text` | não |  |  |  |
| 6 | `file_size_bytes` | `bigint` | sim |  |  |  |
| 7 | `uploaded_by` | `uuid` | sim |  |  |  |
| 8 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| sst_cat_anexos_cat_id_fkey | FOREIGN KEY | `FOREIGN KEY (cat_id) REFERENCES sst_cat(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| sst_cat_anexos_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| sst_cat_anexos_tipo_check | CHECK | `CHECK (tipo = ANY (ARRAY['atestado'::text, 'bo'::text, 'laudo'::text, 'foto'::text, 'outros'::text]))` |  |  | sim |
| sst_cat_anexos_uploaded_by_fkey | FOREIGN KEY | `FOREIGN KEY (uploaded_by) REFERENCES auth.users(id)` | NO ACTION | NO ACTION | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| idx_sst_cat_anexos_cat | btree | cat_id | não | sim |  | `CREATE INDEX idx_sst_cat_anexos_cat ON public.sst_cat_anexos USING btree (cat_id)` |
| idx_sst_cat_anexos_uploaded_by | btree | uploaded_by | não | sim |  | `CREATE INDEX idx_sst_cat_anexos_uploaded_by ON public.sst_cat_anexos USING btree (uploaded_by)` |
| sst_cat_anexos_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX sst_cat_anexos_pkey ON public.sst_cat_anexos USING btree (id)` |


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

### `cat_anexos_por_empresa`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(EXISTS ( SELECT 1    FROM (sst_cat c      JOIN user_empresas ue ON ((ue.empresa_id = c.empresa_id)))   WHERE ((c.id = sst_cat_anexos.cat_id) AND (ue.user_id = auth.uid()))))` |
| WITH CHECK | `(EXISTS ( SELECT 1    FROM (sst_cat c      JOIN user_empresas ue ON ((ue.empresa_id = c.empresa_id)))   WHERE ((c.id = sst_cat_anexos.cat_id) AND (ue.user_id = auth.uid()))))` |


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
