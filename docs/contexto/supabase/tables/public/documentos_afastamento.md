# public.documentos_afastamento

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 6 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `afastamento_id` | `uuid` | não |  |  |  |
| 3 | `tipo` | `character varying(50)` | não |  |  |  |
| 4 | `nome_arquivo` | `character varying(255)` | não |  |  |  |
| 5 | `url` | `text` | não |  |  |  |
| 6 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 7 | `created_by` | `uuid` | sim |  |  |  |
| 8 | `validado` | `boolean` | não | `false` |  |  |
| 9 | `validado_em` | `timestamp with time zone` | sim |  |  |  |
| 10 | `validado_por` | `uuid` | sim |  |  |  |
| 11 | `metadados` | `jsonb` | não | `'{}'::jsonb` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| documentos_afastamento_afastamento_id_fkey | FOREIGN KEY | `FOREIGN KEY (afastamento_id) REFERENCES afastamentos(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| documentos_afastamento_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| documentos_afastamento_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX documentos_afastamento_pkey ON public.documentos_afastamento USING btree (id)` |
| idx_documentos_afastamento_afastamento | btree | afastamento_id, created_at | não | sim |  | `CREATE INDEX idx_documentos_afastamento_afastamento ON public.documentos_afastamento USING btree (afastamento_id, created_at DESC)` |
| idx_documentos_afastamento_afastamento_id | btree | afastamento_id | não | sim |  | `CREATE INDEX idx_documentos_afastamento_afastamento_id ON public.documentos_afastamento USING btree (afastamento_id)` |


## Policies (RLS)

### `Users can manage their company docs`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | authenticated, dp_mcp_role |
| USING | `(EXISTS ( SELECT 1    FROM afastamentos a   WHERE ((a.id = documentos_afastamento.afastamento_id) AND pertence_a_empresa(a.empresa_id))))` |
| WITH CHECK | `(EXISTS ( SELECT 1    FROM afastamentos a   WHERE ((a.id = documentos_afastamento.afastamento_id) AND pertence_a_empresa(a.empresa_id))))` |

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

### `tenant_documentos_afastamento`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(afastamento_id IN ( SELECT afastamentos.id    FROM afastamentos   WHERE (afastamentos.empresa_id IN ( SELECT get_user_empresas(auth.uid()) AS get_user_empresas))))` |
| WITH CHECK | `(afastamento_id IN ( SELECT afastamentos.id    FROM afastamentos   WHERE (afastamentos.empresa_id IN ( SELECT get_user_empresas(auth.uid()) AS get_user_empresas))))` |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| trg_documentos_afastamento_validacao | BEFORE | UPDATE | ROW | enabled | public.fn_documentos_afastamento_validacao |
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
