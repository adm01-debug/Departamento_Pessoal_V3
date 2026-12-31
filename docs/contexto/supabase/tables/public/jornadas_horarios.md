# public.jornadas_horarios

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
| 2 | `jornada_id` | `uuid` | não |  |  |  |
| 3 | `dia_semana` | `integer` | não |  |  |  |
| 4 | `entrada` | `time without time zone` | sim |  |  |  |
| 5 | `saida` | `time without time zone` | sim |  |  |  |
| 6 | `intervalo_inicio` | `time without time zone` | sim |  |  |  |
| 7 | `intervalo_fim` | `time without time zone` | sim |  |  |  |
| 8 | `dia_util` | `boolean` | sim | `true` |  |  |
| 9 | `created_at` | `timestamp with time zone` | sim | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| jornadas_horarios_dia_valido | CHECK | `CHECK (dia_semana >= 0 AND dia_semana <= 7)` |  |  | sim |
| jornadas_horarios_jornada_id_dia_semana_key | UNIQUE | `UNIQUE (jornada_id, dia_semana)` |  |  | sim |
| jornadas_horarios_jornada_id_fkey | FOREIGN KEY | `FOREIGN KEY (jornada_id) REFERENCES jornadas(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| jornadas_horarios_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| jornadas_horarios_jornada_id_dia_semana_key | btree | jornada_id, dia_semana | sim | sim |  | `CREATE UNIQUE INDEX jornadas_horarios_jornada_id_dia_semana_key ON public.jornadas_horarios USING btree (jornada_id, dia_semana)` |
| jornadas_horarios_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX jornadas_horarios_pkey ON public.jornadas_horarios USING btree (id)` |


## Policies (RLS)

### `acesso_por_papel_delete`

| campo | valor |
|---|---|
| comando | DELETE |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `( SELECT (is_admin(auth.uid()) OR has_role(auth.uid(), 'rh'::app_role) OR has_role(auth.uid(), 'gestor'::app_role)))` |
| WITH CHECK |  |

### `acesso_por_papel_insert`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING |  |
| WITH CHECK | `( SELECT (is_admin(auth.uid()) OR has_role(auth.uid(), 'rh'::app_role) OR has_role(auth.uid(), 'gestor'::app_role)))` |

### `acesso_por_papel_update`

| campo | valor |
|---|---|
| comando | UPDATE |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `( SELECT (is_admin(auth.uid()) OR has_role(auth.uid(), 'rh'::app_role) OR has_role(auth.uid(), 'gestor'::app_role)))` |
| WITH CHECK | `( SELECT (is_admin(auth.uid()) OR has_role(auth.uid(), 'rh'::app_role) OR has_role(auth.uid(), 'gestor'::app_role)))` |

### `jh_mod`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(jornada_id IN ( SELECT jornadas.id    FROM jornadas   WHERE (jornadas.empresa_id IN ( SELECT get_user_empresas(auth.uid()) AS get_user_empresas))))` |
| WITH CHECK | `(jornada_id IN ( SELECT jornadas.id    FROM jornadas   WHERE (jornadas.empresa_id IN ( SELECT get_user_empresas(auth.uid()) AS get_user_empresas))))` |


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
| authenticated | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, UPDATE |
| dp_mcp_role | SELECT |
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
