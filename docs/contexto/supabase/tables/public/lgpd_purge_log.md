# public.lgpd_purge_log

> P3-065: log de execucao do purge LGPD. Retido por 60 dias.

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
| 2 | `tabela` | `text` | não |  |  |  |
| 3 | `executed_at` | `timestamp with time zone` | não | `now()` |  |  |
| 4 | `records_deleted` | `bigint` | não | `0` |  |  |
| 5 | `batch_count` | `integer` | não | `0` |  |  |
| 6 | `cursor_date` | `timestamp with time zone` | sim |  |  |  |
| 7 | `error_message` | `text` | sim |  |  |  |
| 8 | `status` | `text` | não | `'success'::text` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| lgpd_purge_log_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| lgpd_purge_log_status_check | CHECK | `CHECK (status = ANY (ARRAY['success'::text, 'partial'::text, 'error'::text]))` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| idx_purge_log_tabela | btree | tabela, executed_at | não | sim |  | `CREATE INDEX idx_purge_log_tabela ON public.lgpd_purge_log USING btree (tabela, executed_at DESC)` |
| lgpd_purge_log_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX lgpd_purge_log_pkey ON public.lgpd_purge_log USING btree (id)` |


## Policies (RLS)

### `lgpd_purge_log_empresa_leitura`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'rh'::app_role))` |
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
| dp_mcp_role | SELECT |
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
