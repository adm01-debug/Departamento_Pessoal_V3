# public.config_retencao

> P3-065: politica de retencao por tabela. legal_hold=true bloqueia purge.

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
| 3 | `dias` | `integer` | não | `365` |  |  |
| 4 | `ativo` | `boolean` | não | `true` |  |  |
| 5 | `legal_hold` | `boolean` | não | `false` |  |  |
| 6 | `batch_size` | `integer` | não | `10000` |  |  |
| 7 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 8 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |
| 9 | `familia` | `text` | sim |  |  | TR-22: agrupamento usado para explicar o prazo (auditoria_rh, log_tecnico, ...). |
| 10 | `base_legal` | `text` | sim |  |  | TR-22: norma que justifica o prazo. Preenchido na ampliacao da etapa 236. |
| 11 | `aprovado_por` | `text` | sim |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| config_retencao_batch_positivo | CHECK | `CHECK (batch_size >= 100 AND batch_size <= 100000)` |  |  | sim |
| config_retencao_dias_positivo | CHECK | `CHECK (dias >= 1)` |  |  | sim |
| config_retencao_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| config_retencao_tabela_key | UNIQUE | `UNIQUE (tabela)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| config_retencao_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX config_retencao_pkey ON public.config_retencao USING btree (id)` |
| config_retencao_tabela_key | btree | tabela | sim | sim |  | `CREATE UNIQUE INDEX config_retencao_tabela_key ON public.config_retencao USING btree (tabela)` |


## Policies (RLS)

### `config_retencao_empresa_leitura`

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
