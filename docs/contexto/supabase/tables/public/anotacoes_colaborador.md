# public.anotacoes_colaborador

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
| 2 | `colaborador_id` | `uuid` | não |  |  |  |
| 3 | `titulo` | `text` | não |  |  |  |
| 4 | `conteudo` | `text` | sim |  |  |  |
| 5 | `data` | `date` | sim | `CURRENT_DATE` |  |  |
| 6 | `tipo` | `text` | sim | `'geral'::text` |  |  |
| 7 | `created_by` | `uuid` | sim |  |  |  |
| 8 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 9 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| anotacoes_colaborador_colaborador_id_fkey | FOREIGN KEY | `FOREIGN KEY (colaborador_id) REFERENCES colaboradores(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| anotacoes_colaborador_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| anotacoes_colaborador_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX anotacoes_colaborador_pkey ON public.anotacoes_colaborador USING btree (id)` |
| idx_anotacoes_colaborador_colaborador_id | btree | colaborador_id | não | sim |  | `CREATE INDEX idx_anotacoes_colaborador_colaborador_id ON public.anotacoes_colaborador USING btree (colaborador_id)` |


## Policies (RLS)

### `anotacoes_colaborador_manage`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(EXISTS ( SELECT 1    FROM colaboradores c   WHERE ((c.id = anotacoes_colaborador.colaborador_id) AND (pode_gerir_rh(c.empresa_id) OR pode_gerir_pessoas(c.empresa_id)))))` |
| WITH CHECK | `(EXISTS ( SELECT 1    FROM colaboradores c   WHERE ((c.id = anotacoes_colaborador.colaborador_id) AND (pode_gerir_rh(c.empresa_id) OR pode_gerir_pessoas(c.empresa_id)))))` |

### `equipe_do_gestor`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(colaborador_id IN ( SELECT p.id    FROM colaboradores_publicos p   WHERE pode_gerir_pessoas(p.empresa_id)))` |
| WITH CHECK | `(colaborador_id IN ( SELECT p.id    FROM colaboradores_publicos p   WHERE pode_gerir_pessoas(p.empresa_id)))` |

### `porta_da_equipe_altera`

| campo | valor |
|---|---|
| comando | UPDATE |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `(( SELECT (COALESCE(is_admin(auth.uid()), false) OR COALESCE(has_role(auth.uid(), 'rh'::app_role), false))) OR (sou_o_colaborador(colaborador_id) AND false))` |
| WITH CHECK | `(( SELECT (COALESCE(is_admin(auth.uid()), false) OR COALESCE(has_role(auth.uid(), 'rh'::app_role), false))) OR (sou_o_colaborador(colaborador_id) AND false))` |

### `porta_da_equipe_exclui`

| campo | valor |
|---|---|
| comando | DELETE |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `(( SELECT (COALESCE(is_admin(auth.uid()), false) OR COALESCE(has_role(auth.uid(), 'rh'::app_role), false))) OR (sou_o_colaborador(colaborador_id) AND false))` |
| WITH CHECK |  |

### `porta_da_equipe_inclui`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING |  |
| WITH CHECK | `(( SELECT (COALESCE(is_admin(auth.uid()), false) OR COALESCE(has_role(auth.uid(), 'rh'::app_role), false))) OR (sou_o_colaborador(colaborador_id) AND false))` |

### `porta_da_equipe_le`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `(( SELECT (COALESCE(is_admin(auth.uid()), false) OR COALESCE(has_role(auth.uid(), 'rh'::app_role), false))) OR sou_o_colaborador(colaborador_id))` |
| WITH CHECK |  |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| update_anotacoes_colaborador_updated_at | BEFORE | UPDATE | ROW | enabled | public.update_updated_at_column |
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
