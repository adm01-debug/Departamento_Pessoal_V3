# public.grrf

> GRRF (Guia de Recolhimento Rescisório do FGTS). Criado por public.pagar_desligamento só quando há multa de FGTS a recolher (etapa 316).

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 4 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `empresa_id` | `uuid` | não |  |  |  |
| 3 | `colaborador_id` | `uuid` | não |  |  |  |
| 4 | `desligamento_id` | `uuid` | não |  |  |  |
| 5 | `valor` | `numeric(15,2)` | não |  |  |  |
| 6 | `status` | `text` | não | `'pendente'::text` |  |  |
| 7 | `data_emissao` | `date` | não | `CURRENT_DATE` |  |  |
| 8 | `observacoes` | `text` | sim |  |  |  |
| 9 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 10 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| grrf_colaborador_id_fkey | FOREIGN KEY | `FOREIGN KEY (colaborador_id) REFERENCES colaboradores(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| grrf_desligamento_id_fkey | FOREIGN KEY | `FOREIGN KEY (desligamento_id) REFERENCES desligamentos(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| grrf_empresa_id_fkey | FOREIGN KEY | `FOREIGN KEY (empresa_id) REFERENCES empresas(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| grrf_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| grrf_status_valido | CHECK | `CHECK (status = ANY (ARRAY['pendente'::text, 'recolhido'::text, 'cancelado'::text]))` |  |  | sim |
| grrf_valor_positivo | CHECK | `CHECK (valor > 0::numeric)` |  |  | sim |
| ux_grrf_desligamento | UNIQUE | `UNIQUE (desligamento_id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| grrf_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX grrf_pkey ON public.grrf USING btree (id)` |
| idx_grrf_colaborador | btree | colaborador_id | não | sim |  | `CREATE INDEX idx_grrf_colaborador ON public.grrf USING btree (colaborador_id)` |
| idx_grrf_empresa | btree | empresa_id | não | sim |  | `CREATE INDEX idx_grrf_empresa ON public.grrf USING btree (empresa_id)` |
| ux_grrf_desligamento | btree | desligamento_id | sim | sim |  | `CREATE UNIQUE INDEX ux_grrf_desligamento ON public.grrf USING btree (desligamento_id)` |


## Policies (RLS)

### `grrf_rh_delete`

| campo | valor |
|---|---|
| comando | DELETE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `pode_gerir_rh(empresa_id)` |
| WITH CHECK |  |

### `grrf_rh_insert`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING |  |
| WITH CHECK | `pode_gerir_rh(empresa_id)` |

### `grrf_rh_select`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `pode_gerir_rh(empresa_id)` |
| WITH CHECK |  |

### `grrf_rh_update`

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
| trg_grrf_updated_at | BEFORE | UPDATE | ROW | enabled | public.update_updated_at_column |
| trg_grrf_validar | BEFORE | INSERT OR UPDATE | ROW | enabled | public.trct_grrf_validar |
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
