# public.historico_contratos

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
| 2 | `colaborador_id` | `uuid` | não |  |  |  |
| 3 | `empresa_id` | `uuid` | sim |  |  |  |
| 4 | `data_inicio` | `date` | não |  |  |  |
| 5 | `data_fim` | `date` | sim |  |  |  |
| 6 | `cargo` | `text` | sim |  |  |  |
| 7 | `departamento` | `text` | sim |  |  |  |
| 8 | `tipo_contrato` | `text` | sim |  |  |  |
| 9 | `salario` | `numeric(12,2)` | sim |  |  |  |
| 10 | `carga_horaria_semanal` | `numeric(5,2)` | sim |  |  |  |
| 11 | `motivo_alteracao` | `text` | sim |  |  |  |
| 12 | `observacoes` | `text` | sim |  |  |  |
| 13 | `created_by` | `uuid` | sim |  |  |  |
| 14 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 15 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| historico_contratos_colaborador_id_fkey | FOREIGN KEY | `FOREIGN KEY (colaborador_id) REFERENCES colaboradores(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| historico_contratos_empresa_id_fkey | FOREIGN KEY | `FOREIGN KEY (empresa_id) REFERENCES empresas(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| historico_contratos_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| historico_contratos_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX historico_contratos_pkey ON public.historico_contratos USING btree (id)` |
| idx_historico_contratos_colaborador_id | btree | colaborador_id | não | sim |  | `CREATE INDEX idx_historico_contratos_colaborador_id ON public.historico_contratos USING btree (colaborador_id)` |
| idx_historico_contratos_empresa_id | btree | empresa_id | não | sim |  | `CREATE INDEX idx_historico_contratos_empresa_id ON public.historico_contratos USING btree (empresa_id)` |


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

### `tenant_historico_contratos`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(empresa_id IN ( SELECT get_user_empresas(auth.uid()) AS get_user_empresas))` |
| WITH CHECK | `(empresa_id IN ( SELECT get_user_empresas(auth.uid()) AS get_user_empresas))` |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| update_historico_contratos_updated_at | BEFORE | UPDATE | ROW | enabled | public.update_updated_at_column |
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
