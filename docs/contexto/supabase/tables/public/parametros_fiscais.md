# public.parametros_fiscais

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
| 2 | `tipo` | `text` | não |  |  |  |
| 3 | `vigencia_inicio` | `date` | não |  |  |  |
| 4 | `vigencia_fim` | `date` | sim |  |  |  |
| 5 | `faixa` | `integer` | sim |  |  |  |
| 6 | `valor_inicial` | `numeric(12,2)` | sim |  |  |  |
| 7 | `valor_final` | `numeric(12,2)` | sim |  |  |  |
| 8 | `aliquota` | `numeric(6,4)` | sim |  |  |  |
| 9 | `deducao` | `numeric(12,2)` | sim |  |  |  |
| 10 | `valor_fixo` | `numeric(12,2)` | sim |  |  |  |
| 11 | `ativo` | `boolean` | sim | `true` |  |  |
| 12 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 13 | `motivo` | `text` | sim |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| parametros_fiscais_divisor_hora_ck | CHECK | `CHECK (tipo <> 'divisor_hora'::text OR valor_fixo IS NOT NULL AND valor_fixo >= 150::numeric AND valor_fixo <= 220::numeric AND motivo IS NOT NULL AND length(btrim(motivo)) >= 10)` |  |  | sim |
| parametros_fiscais_jornada_ck | CHECK | `CHECK (tipo <> 'jornada_semanal'::text OR valor_fixo IS NOT NULL AND valor_fixo >= 20::numeric AND valor_fixo <= 44::numeric AND motivo IS NOT NULL AND length(btrim(motivo)) >= 10)` |  |  | sim |
| parametros_fiscais_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| parametros_fiscais_divisor_hora_data_uk | btree | vigencia_inicio | sim | sim | `(tipo = 'divisor_hora'::text)` | `CREATE UNIQUE INDEX parametros_fiscais_divisor_hora_data_uk ON public.parametros_fiscais USING btree (vigencia_inicio) WHERE (tipo = 'divisor_hora'::text)` |
| parametros_fiscais_jornada_data_uk | btree | vigencia_inicio | sim | sim | `(tipo = 'jornada_semanal'::text)` | `CREATE UNIQUE INDEX parametros_fiscais_jornada_data_uk ON public.parametros_fiscais USING btree (vigencia_inicio) WHERE (tipo = 'jornada_semanal'::text)` |
| parametros_fiscais_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX parametros_fiscais_pkey ON public.parametros_fiscais USING btree (id)` |


## Policies (RLS)

### `Authenticated users can view parametros`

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
| audit_parametros_fiscais | AFTER | INSERT OR DELETE OR UPDATE | ROW | enabled | public.log_audit_change |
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
