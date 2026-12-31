# public.registros_excluidos

> Trilha imutável de exclusões. Sem acesso direto pela API: leitura por listar_registros_excluidos, volta por restaurar_registro_excluido. Sem FK de propósito: a trilha sobrevive ao que foi excluído.

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 1 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `bigint` | não |  | a |  |
| 2 | `lote` | `bigint` | não |  |  |  |
| 3 | `tabela` | `text` | não |  |  |  |
| 4 | `registro_id` | `text` | sim |  |  |  |
| 5 | `empresa_id` | `uuid` | sim |  |  |  |
| 6 | `dados` | `jsonb` | não |  |  |  |
| 7 | `sem_conteudo` | `boolean` | não | `false` |  |  |
| 8 | `excluido_em` | `timestamp with time zone` | não | `now()` |  |  |
| 9 | `excluido_por` | `uuid` | sim |  |  |  |
| 10 | `origem` | `jsonb` | não | `'{}'::jsonb` |  |  |
| 11 | `restaurado_em` | `timestamp with time zone` | sim |  |  |  |
| 12 | `restaurado_por` | `uuid` | sim |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| registros_excluidos_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| idx_registros_excluidos_empresa | btree | empresa_id, id | não | sim |  | `CREATE INDEX idx_registros_excluidos_empresa ON public.registros_excluidos USING btree (empresa_id, id DESC)` |
| idx_registros_excluidos_lote | btree | lote | não | sim |  | `CREATE INDEX idx_registros_excluidos_lote ON public.registros_excluidos USING btree (lote)` |
| registros_excluidos_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX registros_excluidos_pkey ON public.registros_excluidos USING btree (id)` |


## Policies (RLS)

### `registros_excluidos_sem_acesso_direto`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `false` |
| WITH CHECK | `false` |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| registros_excluidos_imutavel | BEFORE | DELETE OR UPDATE | ROW | enabled | public.registros_excluidos_imutavel |
| registros_excluidos_sem_truncate | BEFORE | TRUNCATE | STATEMENT | enabled | public.registros_excluidos_imutavel |


## Grants

| role | privilégios |
|---|---|
| dp_mcp_role | SELECT |
| service_role | SELECT |
