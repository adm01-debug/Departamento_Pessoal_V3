# public.comissao_percentual_historico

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
| 3 | `papel` | `text` | não |  |  |  |
| 4 | `percentual_anterior` | `numeric(6,3)` | sim |  |  |  |
| 5 | `percentual_novo` | `numeric(6,3)` | não |  |  |  |
| 6 | `usuario_id` | `uuid` | sim |  |  |  |
| 7 | `usuario_email` | `text` | sim |  |  |  |
| 8 | `alterado_em` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| comissao_percentual_hist_valor_chk | CHECK | `CHECK (percentual_novo >= 0::numeric AND percentual_novo <= 100::numeric)` |  |  | sim |
| comissao_percentual_historico_empresa_id_fkey | FOREIGN KEY | `FOREIGN KEY (empresa_id) REFERENCES empresas(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| comissao_percentual_historico_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| trg_comissao_padrao_publicar | t | `TRIGGER DEFERRABLE INITIALLY DEFERRED` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| comissao_percentual_historico_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX comissao_percentual_historico_pkey ON public.comissao_percentual_historico USING btree (id)` |
| idx_comissao_percentual_hist_empresa | btree | empresa_id, papel, alterado_em | não | sim |  | `CREATE INDEX idx_comissao_percentual_hist_empresa ON public.comissao_percentual_historico USING btree (empresa_id, papel, alterado_em DESC)` |


## Policies (RLS)

### `comissao_percentual_hist_select`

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
| tr_comissao_percentual_hist_append_only | BEFORE | DELETE OR UPDATE | ROW | enabled | public.audit_log_append_only |
| trg_comissao_padrao_publicar | AFTER | INSERT | ROW | enabled | public.fn_comissao_padrao_publicar |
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
