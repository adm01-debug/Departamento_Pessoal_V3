# public.colaborador_cargos_historico

> Cargo de cada pessoa e desde quando vale. So entra linha. Numa data, vale a ultima registrada entre as que ja tinham comecado: ela substitui o que foi registrado antes para dali em diante.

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
| 3 | `colaborador_id` | `uuid` | não |  |  |  |
| 4 | `cargo_id` | `uuid` | sim |  |  |  |
| 5 | `cargo` | `text` | sim |  |  |  |
| 6 | `desde` | `date` | não |  |  |  |
| 7 | `registrado_por` | `uuid` | sim | `auth.uid()` |  |  |
| 8 | `registrado_em` | `timestamp with time zone` | não | `clock_timestamp()` |  |  |
| 9 | `promocao_id` | `uuid` | sim |  |  | Promocao que deu a data. Sem chave estrangeira: a promocao pode ser excluida e o historico fica. |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| colaborador_cargos_historico_cargo_id_fkey | FOREIGN KEY | `FOREIGN KEY (cargo_id) REFERENCES cargos(id)` | NO ACTION | NO ACTION | sim |
| colaborador_cargos_historico_colaborador_id_fkey | FOREIGN KEY | `FOREIGN KEY (colaborador_id) REFERENCES colaboradores(id)` | NO ACTION | NO ACTION | sim |
| colaborador_cargos_historico_empresa_id_fkey | FOREIGN KEY | `FOREIGN KEY (empresa_id) REFERENCES empresas(id)` | NO ACTION | NO ACTION | sim |
| colaborador_cargos_historico_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| trg_comissao_historico_publicar | t | `TRIGGER DEFERRABLE INITIALLY DEFERRED` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| colaborador_cargos_historico_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX colaborador_cargos_historico_pkey ON public.colaborador_cargos_historico USING btree (id)` |
| idx_colaborador_cargos_historico | btree | colaborador_id, registrado_em | não | sim |  | `CREATE INDEX idx_colaborador_cargos_historico ON public.colaborador_cargos_historico USING btree (colaborador_id, registrado_em DESC)` |
| idx_colaborador_cargos_historico_cargo | btree | cargo_id | não | sim | `(cargo_id IS NOT NULL)` | `CREATE INDEX idx_colaborador_cargos_historico_cargo ON public.colaborador_cargos_historico USING btree (cargo_id) WHERE (cargo_id IS NOT NULL)` |
| idx_colaborador_cargos_historico_empresa | btree | empresa_id | não | sim |  | `CREATE INDEX idx_colaborador_cargos_historico_empresa ON public.colaborador_cargos_historico USING btree (empresa_id)` |


## Policies (RLS)

### `colaborador_cargos_historico_leitura`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(pode_gerir_rh(empresa_id) OR sou_o_colaborador(colaborador_id))` |
| WITH CHECK |  |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| trg_colaborador_cargos_historico_protege | BEFORE | DELETE OR UPDATE | ROW | enabled | public.fn_colaborador_cargos_historico_protege |
| trg_colaborador_cargos_historico_protege_truncate | BEFORE | TRUNCATE | STATEMENT | enabled | public.fn_colaborador_cargos_historico_protege |
| trg_comissao_historico_publicar | AFTER | INSERT | ROW | enabled | public.fn_comissao_historico_publicar |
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
