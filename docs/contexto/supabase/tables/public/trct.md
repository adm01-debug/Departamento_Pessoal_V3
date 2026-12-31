# public.trct

> TRCT (Termo de Rescisão do Contrato de Trabalho). Emitido por public.pagar_desligamento no pagamento da rescisão (etapa 316).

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
| 5 | `numero` | `text` | não |  |  |  |
| 6 | `valor` | `numeric(15,2)` | não | `0` |  |  |
| 7 | `status` | `text` | não | `'emitido'::text` |  |  |
| 8 | `data_emissao` | `date` | não | `CURRENT_DATE` |  |  |
| 9 | `observacoes` | `text` | sim |  |  |  |
| 10 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 11 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| trct_colaborador_id_fkey | FOREIGN KEY | `FOREIGN KEY (colaborador_id) REFERENCES colaboradores(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| trct_desligamento_id_fkey | FOREIGN KEY | `FOREIGN KEY (desligamento_id) REFERENCES desligamentos(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| trct_empresa_id_fkey | FOREIGN KEY | `FOREIGN KEY (empresa_id) REFERENCES empresas(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| trct_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| trct_status_valido | CHECK | `CHECK (status = ANY (ARRAY['emitido'::text, 'retificado'::text, 'cancelado'::text]))` |  |  | sim |
| ux_trct_desligamento | UNIQUE | `UNIQUE (desligamento_id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| idx_trct_colaborador | btree | colaborador_id | não | sim |  | `CREATE INDEX idx_trct_colaborador ON public.trct USING btree (colaborador_id)` |
| idx_trct_empresa | btree | empresa_id | não | sim |  | `CREATE INDEX idx_trct_empresa ON public.trct USING btree (empresa_id)` |
| trct_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX trct_pkey ON public.trct USING btree (id)` |
| ux_trct_desligamento | btree | desligamento_id | sim | sim |  | `CREATE UNIQUE INDEX ux_trct_desligamento ON public.trct USING btree (desligamento_id)` |


## Policies (RLS)

### `trct_rh_delete`

| campo | valor |
|---|---|
| comando | DELETE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `pode_gerir_rh(empresa_id)` |
| WITH CHECK |  |

### `trct_rh_insert`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING |  |
| WITH CHECK | `pode_gerir_rh(empresa_id)` |

### `trct_rh_select`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `pode_gerir_rh(empresa_id)` |
| WITH CHECK |  |

### `trct_rh_update`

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
| trg_trct_updated_at | BEFORE | UPDATE | ROW | enabled | public.update_updated_at_column |
| trg_trct_validar | BEFORE | INSERT OR UPDATE | ROW | enabled | public.trct_grrf_validar |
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
