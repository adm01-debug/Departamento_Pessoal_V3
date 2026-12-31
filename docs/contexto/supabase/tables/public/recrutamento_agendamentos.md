# public.recrutamento_agendamentos

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 9 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `candidatura_id` | `uuid` | sim |  |  |  |
| 3 | `empresa_id` | `uuid` | não |  |  |  |
| 4 | `titulo` | `text` | não |  |  |  |
| 5 | `data_hora` | `timestamp with time zone` | não |  |  |  |
| 6 | `duracao_minutos` | `integer` | sim | `30` |  |  |
| 7 | `local_link` | `text` | sim |  |  |  |
| 8 | `responsavel_id` | `uuid` | sim |  |  |  |
| 9 | `status` | `text` | sim | `'agendado'::text` |  |  |
| 10 | `feedback_entrevistador` | `text` | sim |  |  |  |
| 11 | `created_at` | `timestamp with time zone` | sim | `now()` |  |  |
| 12 | `updated_at` | `timestamp with time zone` | sim | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| recrutamento_agendamentos_candidatura_id_fkey | FOREIGN KEY | `FOREIGN KEY (candidatura_id) REFERENCES candidaturas(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| recrutamento_agendamentos_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| recrutamento_agendamentos_responsavel_id_fkey | FOREIGN KEY | `FOREIGN KEY (responsavel_id) REFERENCES auth.users(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| idx_recrutamento_agendamentos_candidatura_id | btree | candidatura_id | não | sim |  | `CREATE INDEX idx_recrutamento_agendamentos_candidatura_id ON public.recrutamento_agendamentos USING btree (candidatura_id)` |
| idx_recrutamento_agendamentos_responsavel_id | btree | responsavel_id | não | sim |  | `CREATE INDEX idx_recrutamento_agendamentos_responsavel_id ON public.recrutamento_agendamentos USING btree (responsavel_id)` |
| recrutamento_agendamentos_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX recrutamento_agendamentos_pkey ON public.recrutamento_agendamentos USING btree (id)` |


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
| WITH CHECK | `( SELECT (is_admin(auth.uid()) OR has_role(auth.uid(), 'rh'::app_role) OR has_role(auth.uid(), 'gestor'::app_role)))` |

### `acesso_por_papel_select`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `( SELECT (is_admin(auth.uid()) OR has_role(auth.uid(), 'rh'::app_role) OR has_role(auth.uid(), 'gestor'::app_role)))` |
| WITH CHECK |  |

### `acesso_por_papel_update`

| campo | valor |
|---|---|
| comando | UPDATE |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `( SELECT (is_admin(auth.uid()) OR has_role(auth.uid(), 'rh'::app_role) OR has_role(auth.uid(), 'gestor'::app_role)))` |
| WITH CHECK | `( SELECT (is_admin(auth.uid()) OR has_role(auth.uid(), 'rh'::app_role) OR has_role(auth.uid(), 'gestor'::app_role)))` |

### `candidatos_do_setor`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `(( SELECT (COALESCE(is_admin(auth.uid()), false) OR COALESCE(has_role(auth.uid(), 'rh'::app_role), false))) OR (EXISTS ( SELECT 1    FROM candidaturas c   WHERE (c.id = recrutamento_agendamentos.candidatura_id))))` |
| WITH CHECK | `(( SELECT (COALESCE(is_admin(auth.uid()), false) OR COALESCE(has_role(auth.uid(), 'rh'::app_role), false))) OR (EXISTS ( SELECT 1    FROM candidaturas c   WHERE (c.id = recrutamento_agendamentos.candidatura_id))))` |

### `recrutamento_agendamentos_delete`

| campo | valor |
|---|---|
| comando | DELETE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `pode_gerir_rh(empresa_id)` |
| WITH CHECK |  |

### `recrutamento_agendamentos_insert`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING |  |
| WITH CHECK | `pode_gerir_rh(empresa_id)` |

### `recrutamento_agendamentos_select`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(empresa_id IN ( SELECT get_user_empresas(auth.uid()) AS get_user_empresas))` |
| WITH CHECK |  |

### `recrutamento_agendamentos_update`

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
