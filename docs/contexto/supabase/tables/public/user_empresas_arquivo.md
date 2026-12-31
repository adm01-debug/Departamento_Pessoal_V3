# public.user_empresas_arquivo

> Vínculos de acesso retirados de user_empresas. Só entra linha; nenhuma tela altera ou apaga.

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
| 2 | `vinculo_id` | `uuid` | não |  |  |  |
| 3 | `user_id` | `uuid` | não |  |  |  |
| 4 | `empresa_id` | `uuid` | não |  |  |  |
| 5 | `is_default` | `boolean` | sim |  |  |  |
| 6 | `vinculo_criado_em` | `timestamp with time zone` | sim |  |  |  |
| 7 | `motivo` | `text` | não |  |  |  |
| 8 | `arquivado_por` | `uuid` | sim |  |  |  |
| 9 | `arquivado_em` | `timestamp with time zone` | não | `now()` |  |  |
| 10 | `devolvido_em` | `timestamp with time zone` | sim |  |  |  |
| 11 | `devolvido_por` | `uuid` | sim |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| user_empresas_arquivo_empresa_id_fkey | FOREIGN KEY | `FOREIGN KEY (empresa_id) REFERENCES empresas(id) ON DELETE RESTRICT` | RESTRICT | NO ACTION | sim |
| user_empresas_arquivo_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| idx_user_empresas_arquivo_empresa | btree | empresa_id | não | sim |  | `CREATE INDEX idx_user_empresas_arquivo_empresa ON public.user_empresas_arquivo USING btree (empresa_id)` |
| user_empresas_arquivo_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX user_empresas_arquivo_pkey ON public.user_empresas_arquivo USING btree (id)` |


## Policies (RLS)

### `user_empresas_arquivo_admin_le`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `is_admin(auth.uid())` |
| WITH CHECK |  |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| trg_user_empresas_arquivo_protege | BEFORE | DELETE OR UPDATE | ROW | enabled | public.fn_user_empresas_arquivo_protege |
| trg_user_empresas_arquivo_protege_truncate | BEFORE | TRUNCATE | STATEMENT | enabled | public.fn_user_empresas_arquivo_protege |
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
