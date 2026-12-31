# public.folha_liquido_negativo

> Decisão do RH sobre cada líquido negativo da folha. Só cresce: gravada por registrar_liquido_negativo.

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
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `folha_id` | `uuid` | não |  |  |  |
| 3 | `colaborador_id` | `uuid` | não |  |  |  |
| 4 | `empresa_id` | `uuid` | não |  |  |  |
| 5 | `valor_liquido` | `numeric(14,2)` | não |  |  |  |
| 6 | `causas` | `jsonb` | não |  |  |  |
| 7 | `decisao` | `text` | não |  |  |  |
| 8 | `decidido_por` | `uuid` | não |  |  |  |
| 9 | `decidido_em` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| folha_liquido_negativo_colaborador_id_fkey | FOREIGN KEY | `FOREIGN KEY (colaborador_id) REFERENCES colaboradores(id)` | NO ACTION | NO ACTION | sim |
| folha_liquido_negativo_decisao_check | CHECK | `CHECK (length(btrim(decisao)) >= 10)` |  |  | sim |
| folha_liquido_negativo_empresa_id_fkey | FOREIGN KEY | `FOREIGN KEY (empresa_id) REFERENCES empresas(id)` | NO ACTION | NO ACTION | sim |
| folha_liquido_negativo_folha_id_fkey | FOREIGN KEY | `FOREIGN KEY (folha_id) REFERENCES folhas_pagamento(id)` | NO ACTION | NO ACTION | sim |
| folha_liquido_negativo_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| folha_liquido_negativo_valor_liquido_check | CHECK | `CHECK (valor_liquido < 0::numeric)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| folha_liquido_negativo_folha_ix | btree | folha_id, colaborador_id | não | sim |  | `CREATE INDEX folha_liquido_negativo_folha_ix ON public.folha_liquido_negativo USING btree (folha_id, colaborador_id)` |
| folha_liquido_negativo_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX folha_liquido_negativo_pkey ON public.folha_liquido_negativo USING btree (id)` |


## Policies (RLS)

### `folha_liquido_negativo_rh_le`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `pode_gerir_rh(empresa_id)` |
| WITH CHECK |  |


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
| authenticated | SELECT |
| dp_mcp_role | SELECT |
| service_role | SELECT |
