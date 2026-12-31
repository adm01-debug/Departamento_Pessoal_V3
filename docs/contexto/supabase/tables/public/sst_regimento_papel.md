# public.sst_regimento_papel

> Regimento interno assinado em papel, registrado pelo RH com o anexo. Nao conta como assinatura da pessoa.

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 2 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `empresa_id` | `uuid` | não |  |  |  |
| 3 | `documento_id` | `uuid` | não |  |  |  |
| 4 | `colaborador_id` | `uuid` | não |  |  |  |
| 5 | `assinado_em` | `date` | não |  |  |  |
| 6 | `anexo` | `text` | não |  |  |  |
| 7 | `registrado_por` | `uuid` | não | `auth.uid()` |  |  |
| 8 | `registrado_em` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| sst_regimento_papel_colaborador_id_fkey | FOREIGN KEY | `FOREIGN KEY (colaborador_id) REFERENCES colaboradores(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| sst_regimento_papel_documento_id_fkey | FOREIGN KEY | `FOREIGN KEY (documento_id) REFERENCES sst_regimento_documentos(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| sst_regimento_papel_empresa_id_fkey | FOREIGN KEY | `FOREIGN KEY (empresa_id) REFERENCES empresas(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| sst_regimento_papel_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| idx_sst_regimento_papel_colaborador | btree | colaborador_id | não | sim |  | `CREATE INDEX idx_sst_regimento_papel_colaborador ON public.sst_regimento_papel USING btree (colaborador_id)` |
| idx_sst_regimento_papel_documento | btree | documento_id, colaborador_id | não | sim |  | `CREATE INDEX idx_sst_regimento_papel_documento ON public.sst_regimento_papel USING btree (documento_id, colaborador_id)` |
| idx_sst_regimento_papel_empresa | btree | empresa_id | não | sim |  | `CREATE INDEX idx_sst_regimento_papel_empresa ON public.sst_regimento_papel USING btree (empresa_id)` |
| sst_regimento_papel_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX sst_regimento_papel_pkey ON public.sst_regimento_papel USING btree (id)` |


## Policies (RLS)

### `rh_ou_propria_le`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(pode_gerir_rh(empresa_id) OR sou_o_colaborador(colaborador_id))` |
| WITH CHECK |  |

### `rh_registra`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING |  |
| WITH CHECK | `pode_gerir_rh(empresa_id)` |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| trg_regimento_papel_registra | BEFORE | INSERT | ROW | enabled | public.fn_regimento_papel_registra |


## Grants

| role | privilégios |
|---|---|
| authenticated | INSERT, SELECT |
| dp_mcp_role | SELECT |
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
