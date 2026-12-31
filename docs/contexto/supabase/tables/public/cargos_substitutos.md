# public.cargos_substitutos

> Quem responde pelo cargo na ausencia de quem o ocupa, por cargo.

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | sim |
| policies | 4 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `cargo_id` | `uuid` | não |  |  |  |
| 3 | `substituto_id` | `uuid` | não |  |  |  |
| 4 | `empresa_id` | `uuid` | não |  |  |  |
| 5 | `ordem` | `smallint` | não | `1` |  |  |
| 6 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| cargos_substitutos_cargo_id_fkey | FOREIGN KEY | `FOREIGN KEY (cargo_id) REFERENCES cargos(id)` | NO ACTION | NO ACTION | sim |
| cargos_substitutos_empresa_id_fkey | FOREIGN KEY | `FOREIGN KEY (empresa_id) REFERENCES empresas(id)` | NO ACTION | NO ACTION | sim |
| cargos_substitutos_ordem_chk | CHECK | `CHECK (ordem >= 1 AND ordem <= 9)` |  |  | sim |
| cargos_substitutos_ordem_uq | UNIQUE | `UNIQUE (cargo_id, ordem)` |  |  | sim |
| cargos_substitutos_outro_chk | CHECK | `CHECK (cargo_id <> substituto_id)` |  |  | sim |
| cargos_substitutos_par_uq | UNIQUE | `UNIQUE (cargo_id, substituto_id)` |  |  | sim |
| cargos_substitutos_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| cargos_substitutos_substituto_id_fkey | FOREIGN KEY | `FOREIGN KEY (substituto_id) REFERENCES cargos(id)` | NO ACTION | NO ACTION | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| cargos_substitutos_ordem_uq | btree | cargo_id, ordem | sim | sim |  | `CREATE UNIQUE INDEX cargos_substitutos_ordem_uq ON public.cargos_substitutos USING btree (cargo_id, ordem)` |
| cargos_substitutos_par_uq | btree | cargo_id, substituto_id | sim | sim |  | `CREATE UNIQUE INDEX cargos_substitutos_par_uq ON public.cargos_substitutos USING btree (cargo_id, substituto_id)` |
| cargos_substitutos_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX cargos_substitutos_pkey ON public.cargos_substitutos USING btree (id)` |
| idx_cargos_substitutos_empresa | btree | empresa_id | não | sim |  | `CREATE INDEX idx_cargos_substitutos_empresa ON public.cargos_substitutos USING btree (empresa_id)` |
| idx_cargos_substitutos_substituto | btree | substituto_id | não | sim |  | `CREATE INDEX idx_cargos_substitutos_substituto ON public.cargos_substitutos USING btree (substituto_id)` |


## Policies (RLS)

### `cargos_substitutos_le`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `pode_gerir_pessoas(empresa_id)` |
| WITH CHECK |  |

### `cargos_substitutos_rh_altera`

| campo | valor |
|---|---|
| comando | UPDATE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `pode_gerir_rh(empresa_id)` |
| WITH CHECK | `pode_gerir_rh(empresa_id)` |

### `cargos_substitutos_rh_inclui`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING |  |
| WITH CHECK | `pode_gerir_rh(empresa_id)` |

### `cargos_substitutos_rh_retira`

| campo | valor |
|---|---|
| comando | DELETE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `pode_gerir_rh(empresa_id)` |
| WITH CHECK |  |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| audit_cargos_substitutos | AFTER | INSERT OR DELETE OR UPDATE | ROW | enabled | public.log_audit_change |
| trg_cargos_substitutos_mesma_empresa | BEFORE | INSERT OR UPDATE | ROW | enabled | public.fn_cargos_substitutos_mesma_empresa |
| zz_exclusao_logica | BEFORE | DELETE | ROW | enabled | public.arquivar_registro_excluido |
| zz_exclusao_logica_inicio | BEFORE | DELETE | STATEMENT | enabled | public.barrar_exclusao_em_massa |
| zz_exclusao_logica_sem_truncate | BEFORE | TRUNCATE | STATEMENT | enabled | public.barrar_truncate |
| zz_exclusao_logica_uma_por_vez | BEFORE | DELETE | ROW | enabled | public.barrar_exclusao_em_massa |


## Grants

| role | privilégios |
|---|---|
| authenticated | DELETE, INSERT, SELECT, UPDATE |
| dp_mcp_role | SELECT |
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
