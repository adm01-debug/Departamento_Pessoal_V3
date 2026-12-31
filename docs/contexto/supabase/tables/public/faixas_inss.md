# public.faixas_inss

> Faixas da tabela INSS. Carga via importação de domínio.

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
| 2 | `faixa` | `text` | não |  |  |  |
| 3 | `aliquota` | `numeric` | não |  |  |  |
| 4 | `teto` | `numeric` | sim |  |  |  |
| 5 | `ano` | `smallint` | sim |  |  | Ano-calendário da tabela (INSS_POR_ANO em src/calculators/tabelas.ts). |
| 6 | `limite` | `numeric` | sim |  |  | Limite superior da faixa em reais. |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| faixas_inss_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| faixas_inss_ano_faixa_uk | btree | ano, faixa | sim | sim |  | `CREATE UNIQUE INDEX faixas_inss_ano_faixa_uk ON public.faixas_inss USING btree (ano, faixa)` |
| faixas_inss_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX faixas_inss_pkey ON public.faixas_inss USING btree (id)` |


## Policies (RLS)

### `faixas_inss_read_auth`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `true` |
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
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
