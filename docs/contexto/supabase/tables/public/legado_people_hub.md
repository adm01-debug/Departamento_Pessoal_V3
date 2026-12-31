# public.legado_people_hub

> Linhas originais do banco antigo de pessoas e ponto. Historico: nunca entra em batidas_ponto nem em registros_ponto.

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
| 3 | `tabela_origem` | `text` | não |  |  |  |
| 4 | `id_origem` | `text` | não |  |  |  |
| 5 | `pessoa_origem_id` | `text` | sim |  |  |  |
| 6 | `colaborador_id` | `uuid` | sim |  |  |  |
| 7 | `linha` | `jsonb` | não |  |  |  |
| 8 | `copiado_em` | `timestamp with time zone` | não |  |  |  |
| 9 | `carregado_em` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| legado_people_hub_colaborador_id_fkey | FOREIGN KEY | `FOREIGN KEY (colaborador_id) REFERENCES colaboradores(id)` | NO ACTION | NO ACTION | sim |
| legado_people_hub_empresa_id_fkey | FOREIGN KEY | `FOREIGN KEY (empresa_id) REFERENCES empresas(id)` | NO ACTION | NO ACTION | sim |
| legado_people_hub_linha_chk | CHECK | `CHECK (jsonb_typeof(linha) = 'object'::text)` |  |  | sim |
| legado_people_hub_origem_key | UNIQUE | `UNIQUE (empresa_id, tabela_origem, id_origem)` |  |  | sim |
| legado_people_hub_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| legado_people_hub_tabela_chk | CHECK | `CHECK (tabela_origem ~ '^[a-z][a-z0-9_]{1,62}$'::text AND tabela_origem <> 'system_config'::text)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| idx_legado_people_hub_colaborador | btree | colaborador_id, tabela_origem | não | sim | `(colaborador_id IS NOT NULL)` | `CREATE INDEX idx_legado_people_hub_colaborador ON public.legado_people_hub USING btree (colaborador_id, tabela_origem) WHERE (colaborador_id IS NOT NULL)` |
| idx_legado_people_hub_pessoa | btree | empresa_id, pessoa_origem_id | não | sim | `(pessoa_origem_id IS NOT NULL)` | `CREATE INDEX idx_legado_people_hub_pessoa ON public.legado_people_hub USING btree (empresa_id, pessoa_origem_id) WHERE (pessoa_origem_id IS NOT NULL)` |
| legado_people_hub_origem_key | btree | empresa_id, tabela_origem, id_origem | sim | sim |  | `CREATE UNIQUE INDEX legado_people_hub_origem_key ON public.legado_people_hub USING btree (empresa_id, tabela_origem, id_origem)` |
| legado_people_hub_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX legado_people_hub_pkey ON public.legado_people_hub USING btree (id)` |


## Policies (RLS)

### `legado_people_hub_leitura_rh`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `pode_gerir_rh(empresa_id)` |
| WITH CHECK |  |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| trg_legado_people_hub_protege | BEFORE | DELETE OR UPDATE | ROW | enabled | public.fn_legado_people_hub_protege |
| trg_legado_people_hub_protege_truncate | BEFORE | TRUNCATE | STATEMENT | enabled | public.fn_legado_people_hub_protege |
| zz_exclusao_logica | BEFORE | DELETE | ROW | enabled | public.arquivar_registro_excluido |
| zz_exclusao_logica_inicio | BEFORE | DELETE | STATEMENT | enabled | public.barrar_exclusao_em_massa |
| zz_exclusao_logica_sem_truncate | BEFORE | TRUNCATE | STATEMENT | enabled | public.barrar_truncate |
| zz_exclusao_logica_uma_por_vez | BEFORE | DELETE | ROW | enabled | public.barrar_exclusao_em_massa |


## Grants

| role | privilégios |
|---|---|
| authenticated | SELECT |
| dp_mcp_role | SELECT |
| service_role | INSERT, SELECT |


Grants por coluna:

| coluna | role | privilégios |
|---|---|---|
| colaborador_id | service_role | UPDATE |
