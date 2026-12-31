# public.comissao_regras

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | sim |
| policies | 1 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `empresa_id` | `uuid` | não |  |  |  |
| 3 | `escopo` | `text` | não |  |  |  |
| 4 | `cargo_id` | `uuid` | sim |  |  |  |
| 5 | `colaborador_id` | `uuid` | sim |  |  |  |
| 6 | `percentual` | `numeric(6,3)` | não |  |  |  |
| 7 | `vigencia_inicio` | `date` | não |  |  |  |
| 8 | `vigencia_fim` | `date` | sim |  |  |  |
| 9 | `motivo` | `text` | sim |  |  |  |
| 10 | `criado_por` | `uuid` | sim |  |  |  |
| 11 | `criado_por_email` | `text` | sim |  |  |  |
| 12 | `criado_em` | `timestamp with time zone` | não | `now()` |  |  |
| 13 | `encerrado_por_email` | `text` | sim |  |  |  |
| 14 | `encerrado_em` | `timestamp with time zone` | sim |  |  |  |
| 15 | `encerrada_por_regra_id` | `uuid` | sim |  |  |  |
| 16 | `arquivado_por_email` | `text` | sim |  |  |  |
| 17 | `arquivado_em` | `timestamp with time zone` | sim |  |  |  |
| 18 | `encerrado_por` | `uuid` | sim |  |  |  |
| 19 | `arquivado_por` | `uuid` | sim |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| comissao_regras_alvo_chk | CHECK | `CHECK (escopo = 'cargo'::text AND cargo_id IS NOT NULL AND colaborador_id IS NULL OR escopo = 'colaborador'::text AND colaborador_id IS NOT NULL AND cargo_id IS NULL)` |  |  | sim |
| comissao_regras_cargo_id_fkey | FOREIGN KEY | `FOREIGN KEY (cargo_id) REFERENCES cargos(id)` | NO ACTION | NO ACTION | sim |
| comissao_regras_colaborador_id_fkey | FOREIGN KEY | `FOREIGN KEY (colaborador_id) REFERENCES colaboradores(id)` | NO ACTION | NO ACTION | sim |
| comissao_regras_empresa_id_fkey | FOREIGN KEY | `FOREIGN KEY (empresa_id) REFERENCES empresas(id)` | NO ACTION | NO ACTION | sim |
| comissao_regras_encerrada_por_regra_id_fkey | FOREIGN KEY | `FOREIGN KEY (encerrada_por_regra_id) REFERENCES comissao_regras(id) DEFERRABLE INITIALLY DEFERRED` | NO ACTION | NO ACTION | sim |
| comissao_regras_escopo_check | CHECK | `CHECK (escopo = ANY (ARRAY['cargo'::text, 'colaborador'::text]))` |  |  | sim |
| comissao_regras_motivo_check | CHECK | `CHECK (char_length(motivo) <= 500)` |  |  | sim |
| comissao_regras_percentual_check | CHECK | `CHECK (percentual >= 0::numeric AND percentual <= 100::numeric)` |  |  | sim |
| comissao_regras_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| comissao_regras_vigencia_chk | CHECK | `CHECK (vigencia_fim IS NULL OR vigencia_fim >= vigencia_inicio)` |  |  | sim |
| trg_comissao_regra_publicar | t | `TRIGGER DEFERRABLE INITIALLY DEFERRED` |  |  | sim |


## Referenciada por (FKs de outras tabelas)

| tabela | constraint | colunas | on delete |
|---|---|---|---|
| public.comissao_regras | comissao_regras_encerrada_por_regra_id_fkey | encerrada_por_regra_id | NO ACTION |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| comissao_regras_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX comissao_regras_pkey ON public.comissao_regras USING btree (id)` |
| idx_comissao_regras_alvo | btree | empresa_id, vigencia_inicio | não | sim |  | `CREATE INDEX idx_comissao_regras_alvo ON public.comissao_regras USING btree (empresa_id, COALESCE(colaborador_id, cargo_id), vigencia_inicio DESC)` |
| uq_comissao_regras_aberta | btree | empresa_id | sim | sim | `((vigencia_fim IS NULL) AND (arquivado_em IS NULL))` | `CREATE UNIQUE INDEX uq_comissao_regras_aberta ON public.comissao_regras USING btree (empresa_id, COALESCE(colaborador_id, cargo_id)) WHERE ((vigencia_fim IS NULL) AND (arquivado_em IS NULL))` |


## Policies (RLS)

### `comissao_regras_select`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(comissao_pode_ajustar(empresa_id) OR pode_gerir_rh(empresa_id))` |
| WITH CHECK |  |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| tr_comissao_regras_protege | BEFORE | DELETE OR UPDATE | ROW | enabled | public.comissao_regras_protege |
| tr_comissao_regras_protege_truncate | BEFORE | TRUNCATE | STATEMENT | enabled | public.comissao_regras_protege |
| trg_comissao_regra_publicar | AFTER | INSERT OR UPDATE | ROW | enabled | public.fn_comissao_regra_publicar |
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
