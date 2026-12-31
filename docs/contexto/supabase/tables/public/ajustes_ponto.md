# public.ajustes_ponto

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 11 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `registro_ponto_id` | `uuid` | não |  |  |  |
| 3 | `colaborador_id` | `uuid` | não |  |  |  |
| 4 | `campo_alterado` | `character varying(50)` | não |  |  |  |
| 5 | `valor_anterior` | `text` | sim |  |  |  |
| 6 | `valor_novo` | `text` | sim |  |  |  |
| 7 | `motivo` | `text` | não |  |  |  |
| 8 | `status` | `character varying(20)` | sim | `'pendente'::character varying` |  |  |
| 9 | `aprovado_por` | `uuid` | sim |  |  |  |
| 10 | `aprovado_em` | `timestamp with time zone` | sim |  |  |  |
| 11 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 12 | `created_by` | `uuid` | sim |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| ajustes_ponto_colaborador_id_fkey | FOREIGN KEY | `FOREIGN KEY (colaborador_id) REFERENCES colaboradores(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| ajustes_ponto_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| ajustes_ponto_registro_ponto_id_fkey | FOREIGN KEY | `FOREIGN KEY (registro_ponto_id) REFERENCES registros_ponto(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| ajustes_ponto_status_check | CHECK | `CHECK (status::text = ANY (ARRAY['pendente'::character varying::text, 'aprovado'::character varying::text, 'rejeitado'::character varying::text]))` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| ajustes_ponto_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX ajustes_ponto_pkey ON public.ajustes_ponto USING btree (id)` |
| idx_ajustes_ponto_colaborador_id | btree | colaborador_id | não | sim |  | `CREATE INDEX idx_ajustes_ponto_colaborador_id ON public.ajustes_ponto USING btree (colaborador_id)` |
| idx_ajustes_ponto_registro_ponto_id | btree | registro_ponto_id | não | sim |  | `CREATE INDEX idx_ajustes_ponto_registro_ponto_id ON public.ajustes_ponto USING btree (registro_ponto_id)` |


## Policies (RLS)

### `ajustes_ponto_restrito_delete`

| campo | valor |
|---|---|
| comando | DELETE |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `((colaborador_id IN ( SELECT p.id    FROM colaboradores_publicos p   WHERE pode_gerir_pessoas(p.empresa_id))) OR is_admin(auth.uid()))` |
| WITH CHECK |  |

### `ajustes_ponto_restrito_insert`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING |  |
| WITH CHECK | `((colaborador_id IN ( SELECT p.id    FROM colaboradores_publicos p   WHERE pode_gerir_pessoas(p.empresa_id))) OR is_admin(auth.uid()) OR sou_o_colaborador(colaborador_id))` |

### `ajustes_ponto_restrito_select`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `((colaborador_id IN ( SELECT p.id    FROM colaboradores_publicos p   WHERE pode_gerir_pessoas(p.empresa_id))) OR is_admin(auth.uid()) OR sou_o_colaborador(colaborador_id))` |
| WITH CHECK |  |

### `ajustes_ponto_restrito_update`

| campo | valor |
|---|---|
| comando | UPDATE |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `((colaborador_id IN ( SELECT p.id    FROM colaboradores_publicos p   WHERE pode_gerir_pessoas(p.empresa_id))) OR is_admin(auth.uid()))` |
| WITH CHECK | `((colaborador_id IN ( SELECT p.id    FROM colaboradores_publicos p   WHERE pode_gerir_pessoas(p.empresa_id))) OR is_admin(auth.uid()))` |

### `equipe_do_gestor`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(colaborador_id IN ( SELECT p.id    FROM colaboradores_publicos p   WHERE pode_gerir_pessoas(p.empresa_id)))` |
| WITH CHECK | `(colaborador_id IN ( SELECT p.id    FROM colaboradores_publicos p   WHERE pode_gerir_pessoas(p.empresa_id)))` |

### `porta_da_equipe_altera`

| campo | valor |
|---|---|
| comando | UPDATE |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `(( SELECT (COALESCE(is_admin(auth.uid()), false) OR COALESCE(has_role(auth.uid(), 'rh'::app_role), false))) OR (sou_o_colaborador(colaborador_id) AND false))` |
| WITH CHECK | `(( SELECT (COALESCE(is_admin(auth.uid()), false) OR COALESCE(has_role(auth.uid(), 'rh'::app_role), false))) OR (sou_o_colaborador(colaborador_id) AND false))` |

### `porta_da_equipe_exclui`

| campo | valor |
|---|---|
| comando | DELETE |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `(( SELECT (COALESCE(is_admin(auth.uid()), false) OR COALESCE(has_role(auth.uid(), 'rh'::app_role), false))) OR (sou_o_colaborador(colaborador_id) AND false))` |
| WITH CHECK |  |

### `porta_da_equipe_inclui`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING |  |
| WITH CHECK | `(( SELECT (COALESCE(is_admin(auth.uid()), false) OR COALESCE(has_role(auth.uid(), 'rh'::app_role), false))) OR (sou_o_colaborador(colaborador_id) AND ((status)::text = 'pendente'::text) AND (aprovado_por IS NULL) AND (aprovado_em IS NULL)))` |

### `porta_da_equipe_le`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `(( SELECT (COALESCE(is_admin(auth.uid()), false) OR COALESCE(has_role(auth.uid(), 'rh'::app_role), false))) OR sou_o_colaborador(colaborador_id))` |
| WITH CHECK |  |

### `proprio_entra_pendente`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING |  |
| WITH CHECK | `(( SELECT (is_admin(auth.uid()) OR has_role(auth.uid(), 'rh'::app_role) OR has_role(auth.uid(), 'gestor'::app_role))) OR (((status)::text = 'pendente'::text) AND (aprovado_por IS NULL) AND (aprovado_em IS NULL)))` |

### `tenant_ajustes_ponto`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(colaborador_id IN ( SELECT colaboradores.id    FROM colaboradores   WHERE (colaboradores.empresa_id IN ( SELECT get_user_empresas(auth.uid()) AS get_user_empresas))))` |
| WITH CHECK | `(colaborador_id IN ( SELECT colaboradores.id    FROM colaboradores   WHERE (colaboradores.empresa_id IN ( SELECT get_user_empresas(auth.uid()) AS get_user_empresas))))` |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| audit_ajustes_ponto | AFTER | INSERT OR DELETE OR UPDATE | ROW | enabled | public.log_audit_change |
| trg_ajuste_do_dia_decisao | BEFORE | INSERT OR UPDATE | ROW | enabled | public.fn_ajuste_do_dia_decisao |
| trg_zz_ponto_aprovacao_vale_o_aprovado | BEFORE | UPDATE | ROW | enabled | public.fn_ponto_aprovacao_vale_o_aprovado |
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
