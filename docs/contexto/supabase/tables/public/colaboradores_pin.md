# public.colaboradores_pin

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 0 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `colaborador_id` | `uuid` | não |  |  |  |
| 2 | `pin_hash` | `text` | não |  |  |  |
| 3 | `failed_attempts` | `integer` | não | `0` |  |  |
| 4 | `locked_until` | `timestamp with time zone` | sim |  |  |  |
| 5 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |
| 6 | `updated_by` | `uuid` | sim |  |  |  |
| 7 | `conferido_por` | `uuid` | sim |  |  |  |
| 8 | `conferido_em` | `timestamp with time zone` | sim |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| colaboradores_pin_colaborador_id_fkey | FOREIGN KEY | `FOREIGN KEY (colaborador_id) REFERENCES colaboradores(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| colaboradores_pin_pkey | PRIMARY KEY | `PRIMARY KEY (colaborador_id)` |  |  | sim |
| colaboradores_pin_updated_by_fkey | FOREIGN KEY | `FOREIGN KEY (updated_by) REFERENCES auth.users(id)` | NO ACTION | NO ACTION | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| colaboradores_pin_pkey | btree | colaborador_id | sim | sim |  | `CREATE UNIQUE INDEX colaboradores_pin_pkey ON public.colaboradores_pin USING btree (colaborador_id)` |
| idx_colaboradores_pin_updated_by | btree | updated_by | não | sim |  | `CREATE INDEX idx_colaboradores_pin_updated_by ON public.colaboradores_pin USING btree (updated_by)` |
| idx_colaboradores_pin_updated_by_fk | btree | updated_by | não | sim |  | `CREATE INDEX idx_colaboradores_pin_updated_by_fk ON public.colaboradores_pin USING btree (updated_by)` |


## Policies (RLS)

> ⚠️ RLS habilitado **sem policies**: nenhum acesso via API (anon/authenticated).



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
| dp_mcp_role | SELECT |
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
