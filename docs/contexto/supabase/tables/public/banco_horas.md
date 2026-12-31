# public.banco_horas

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 13 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |
| usada por views | public.vw_alertas_compensacao, public.vw_banco_horas_saldo |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `colaborador_id` | `uuid` | não |  |  |  |
| 3 | `data` | `date` | não |  |  |  |
| 4 | `tipo` | `character varying(10)` | não |  |  |  |
| 5 | `horas` | `interval` | não |  |  |  |
| 6 | `motivo` | `text` | sim |  |  |  |
| 7 | `registro_ponto_id` | `uuid` | sim |  |  |  |
| 8 | `saldo_anterior` | `interval` | sim | `'00:00:00'::interval` |  |  |
| 9 | `saldo_atual` | `interval` | sim | `'00:00:00'::interval` |  |  |
| 10 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 11 | `created_by` | `uuid` | sim |  |  |  |
| 12 | `empresa_id` | `uuid` | sim |  |  |  |
| 13 | `percentual_adicional` | `numeric(5,2)` | sim |  |  | Adicional da hora creditada: 50 = dia util, 100 = domingo/feriado. NULL = credito legado (anterior a etapa 124 do QA). |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| banco_horas_colaborador_id_fkey | FOREIGN KEY | `FOREIGN KEY (colaborador_id) REFERENCES colaboradores(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| banco_horas_empresa_id_fkey | FOREIGN KEY | `FOREIGN KEY (empresa_id) REFERENCES empresas(id)` | NO ACTION | NO ACTION | sim |
| banco_horas_percentual_adicional_valido | CHECK | `CHECK (percentual_adicional IS NULL OR (percentual_adicional = ANY (ARRAY[50::numeric, 100::numeric])))` |  |  | sim |
| banco_horas_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| banco_horas_registro_ponto_id_fkey | FOREIGN KEY | `FOREIGN KEY (registro_ponto_id) REFERENCES registros_ponto(id)` | NO ACTION | NO ACTION | sim |
| banco_horas_tipo_check | CHECK | `CHECK (tipo::text = ANY (ARRAY['credito'::character varying::text, 'debito'::character varying::text]))` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| banco_horas_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX banco_horas_pkey ON public.banco_horas USING btree (id)` |
| idx_banco_horas_colaborador_data | btree | colaborador_id, data | não | sim |  | `CREATE INDEX idx_banco_horas_colaborador_data ON public.banco_horas USING btree (colaborador_id, data)` |
| idx_banco_horas_colaborador_id | btree | colaborador_id | não | sim |  | `CREATE INDEX idx_banco_horas_colaborador_id ON public.banco_horas USING btree (colaborador_id)` |
| idx_banco_horas_empresa_id | btree | empresa_id | não | sim |  | `CREATE INDEX idx_banco_horas_empresa_id ON public.banco_horas USING btree (empresa_id)` |
| idx_banco_horas_registro_ponto_id | btree | registro_ponto_id | não | sim |  | `CREATE INDEX idx_banco_horas_registro_ponto_id ON public.banco_horas USING btree (registro_ponto_id)` |
| uq_banco_horas_credito_auto_por_natureza | btree | colaborador_id, data, tipo, motivo, percentual_adicional | sim | sim | `(percentual_adicional IS NOT NULL)` | `CREATE UNIQUE INDEX uq_banco_horas_credito_auto_por_natureza ON public.banco_horas USING btree (colaborador_id, data, tipo, motivo, percentual_adicional) WHERE (percentual_adicional IS NOT NULL)` |


## Policies (RLS)

### `banco_horas_restrito_delete`

| campo | valor |
|---|---|
| comando | DELETE |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `(pode_gerir_rh(COALESCE(empresa_id, ( SELECT c.empresa_id    FROM colaboradores c   WHERE (c.id = banco_horas.colaborador_id)))) OR is_admin(auth.uid()) OR pode_gerir_pessoas(COALESCE(empresa_id, ( SELECT c.empresa_id    FROM colaboradores c   WHERE (c.id = banco_horas.colaborador_id)))))` |
| WITH CHECK |  |

### `banco_horas_restrito_insert`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING |  |
| WITH CHECK | `(pode_gerir_rh(COALESCE(empresa_id, ( SELECT c.empresa_id    FROM colaboradores c   WHERE (c.id = banco_horas.colaborador_id)))) OR is_admin(auth.uid()) OR pode_gerir_pessoas(COALESCE(empresa_id, ( SELECT c.empresa_id    FROM colaboradores c   WHERE (c.id = banco_horas.colaborador_id)))))` |

### `banco_horas_restrito_select`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `(pode_gerir_rh(COALESCE(empresa_id, ( SELECT c.empresa_id    FROM colaboradores c   WHERE (c.id = banco_horas.colaborador_id)))) OR is_admin(auth.uid()) OR pode_gerir_pessoas(COALESCE(empresa_id, ( SELECT c.empresa_id    FROM colaboradores c   WHERE (c.id = banco_horas.colaborador_id)))) OR sou_o_colaborador(colaborador_id))` |
| WITH CHECK |  |

### `banco_horas_restrito_update`

| campo | valor |
|---|---|
| comando | UPDATE |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `(pode_gerir_rh(COALESCE(empresa_id, ( SELECT c.empresa_id    FROM colaboradores c   WHERE (c.id = banco_horas.colaborador_id)))) OR is_admin(auth.uid()) OR pode_gerir_pessoas(COALESCE(empresa_id, ( SELECT c.empresa_id    FROM colaboradores c   WHERE (c.id = banco_horas.colaborador_id)))))` |
| WITH CHECK | `(pode_gerir_rh(COALESCE(empresa_id, ( SELECT c.empresa_id    FROM colaboradores c   WHERE (c.id = banco_horas.colaborador_id)))) OR is_admin(auth.uid()) OR pode_gerir_pessoas(COALESCE(empresa_id, ( SELECT c.empresa_id    FROM colaboradores c   WHERE (c.id = banco_horas.colaborador_id)))))` |

### `banco_horas_tenant_select`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `((empresa_id IN ( SELECT get_user_empresas(auth.uid()) AS get_user_empresas)) OR is_admin(auth.uid()))` |
| WITH CHECK |  |

### `decide_por_outro_altera`

| campo | valor |
|---|---|
| comando | UPDATE |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `pode_decidir_ajuste_ponto(COALESCE(empresa_id, ( SELECT p.empresa_id    FROM colaboradores_publicos p   WHERE (p.id = banco_horas.colaborador_id))), colaborador_id)` |
| WITH CHECK | `pode_decidir_ajuste_ponto(COALESCE(empresa_id, ( SELECT p.empresa_id    FROM colaboradores_publicos p   WHERE (p.id = banco_horas.colaborador_id))), colaborador_id)` |

### `decide_por_outro_exclui`

| campo | valor |
|---|---|
| comando | DELETE |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `pode_decidir_ajuste_ponto(COALESCE(empresa_id, ( SELECT p.empresa_id    FROM colaboradores_publicos p   WHERE (p.id = banco_horas.colaborador_id))), colaborador_id)` |
| WITH CHECK |  |

### `decide_por_outro_inclui`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING |  |
| WITH CHECK | `pode_decidir_ajuste_ponto(COALESCE(empresa_id, ( SELECT p.empresa_id    FROM colaboradores_publicos p   WHERE (p.id = banco_horas.colaborador_id))), colaborador_id)` |

### `empresa_banco_horas`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(empresa_id IN ( SELECT get_user_empresas(auth.uid()) AS get_user_empresas))` |
| WITH CHECK | `(empresa_id IN ( SELECT get_user_empresas(auth.uid()) AS get_user_empresas))` |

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
| WITH CHECK | `(( SELECT (COALESCE(is_admin(auth.uid()), false) OR COALESCE(has_role(auth.uid(), 'rh'::app_role), false))) OR (sou_o_colaborador(colaborador_id) AND false))` |

### `porta_da_equipe_le`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `(( SELECT (COALESCE(is_admin(auth.uid()), false) OR COALESCE(has_role(auth.uid(), 'rh'::app_role), false))) OR sou_o_colaborador(colaborador_id))` |
| WITH CHECK |  |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| audit_banco_horas | AFTER | INSERT OR DELETE OR UPDATE | ROW | enabled | public.log_audit_change |
| trg_banco_horas_pessoa_da_empresa | BEFORE | INSERT OR UPDATE | ROW | enabled | public.fn_banco_horas_pessoa_da_empresa |
| trg_representante_fora_da_clt | BEFORE | INSERT | ROW | enabled | public.fn_representante_fora_da_clt |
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
