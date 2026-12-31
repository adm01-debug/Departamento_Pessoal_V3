# public.documentos_admissao

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 7 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `admissao_id` | `uuid` | não |  |  |  |
| 3 | `tipo` | `text` | não |  |  |  |
| 4 | `nome_arquivo` | `text` | não |  |  |  |
| 5 | `url` | `text` | não |  |  |  |
| 6 | `tamanho_bytes` | `integer` | sim |  |  |  |
| 7 | `validado` | `boolean` | sim | `false` |  |  |
| 8 | `validado_por` | `uuid` | sim |  |  |  |
| 9 | `validado_em` | `timestamp with time zone` | sim |  |  |  |
| 10 | `observacoes` | `text` | sim |  |  |  |
| 11 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 12 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |
| 13 | `substituido_em` | `timestamp with time zone` | sim |  |  | Quando preenchido, este anexo foi substituido por um envio posterior do mesmo tipo e nao e mais a versao vigente. |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| documentos_admissao_admissao_id_fkey | FOREIGN KEY | `FOREIGN KEY (admissao_id) REFERENCES admissoes(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| documentos_admissao_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| documentos_admissao_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX documentos_admissao_pkey ON public.documentos_admissao USING btree (id)` |
| idx_documentos_admissao_admissao_id | btree | admissao_id | não | sim |  | `CREATE INDEX idx_documentos_admissao_admissao_id ON public.documentos_admissao USING btree (admissao_id)` |
| idx_documentos_admissao_vigentes | btree | admissao_id, tipo | não | sim | `(substituido_em IS NULL)` | `CREATE INDEX idx_documentos_admissao_vigentes ON public.documentos_admissao USING btree (admissao_id, tipo) WHERE (substituido_em IS NULL)` |


## Policies (RLS)

### `Gestores veem documentos de admissão`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated, dp_mcp_role |
| USING | `(auth.uid() IN ( SELECT user_roles.user_id    FROM user_roles   WHERE (user_roles.role = ANY (ARRAY['admin'::app_role, 'rh'::app_role, 'gestor'::app_role]))))` |
| WITH CHECK |  |

### `Tenant scoped documentos_admissao`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(admissao_id IN ( SELECT admissoes.id    FROM admissoes   WHERE (admissoes.empresa_id IN ( SELECT get_user_empresas(auth.uid()) AS get_user_empresas))))` |
| WITH CHECK | `(admissao_id IN ( SELECT admissoes.id    FROM admissoes   WHERE (admissoes.empresa_id IN ( SELECT get_user_empresas(auth.uid()) AS get_user_empresas))))` |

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

### `empresa_da_admissao`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `(EXISTS ( SELECT 1    FROM admissoes a   WHERE ((a.id = documentos_admissao.admissao_id) AND pode_gerir_rh(a.empresa_id))))` |
| WITH CHECK | `(EXISTS ( SELECT 1    FROM admissoes a   WHERE ((a.id = documentos_admissao.admissao_id) AND pode_gerir_rh(a.empresa_id))))` |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| tr_update_admissao_checklist | AFTER | UPDATE | ROW | enabled | public.fn_update_admissao_checklist |
| trg_documentos_admissao_marcar_anteriores | BEFORE | INSERT | ROW | enabled | public.documentos_admissao_marcar_anteriores |
| update_documentos_admissao_updated_at | BEFORE | UPDATE | ROW | enabled | public.update_updated_at_column |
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
