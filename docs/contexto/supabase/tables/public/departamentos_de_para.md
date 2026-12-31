# public.departamentos_de_para

> Como outra origem chama cada departamento oficial.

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
| 3 | `origem` | `text` | não |  |  |  |
| 4 | `nome_origem` | `text` | não |  |  |  |
| 5 | `departamento_id` | `uuid` | não |  |  |  |
| 6 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| departamentos_de_para_departamento_id_fkey | FOREIGN KEY | `FOREIGN KEY (departamento_id) REFERENCES departamentos(id)` | NO ACTION | NO ACTION | sim |
| departamentos_de_para_empresa_id_fkey | FOREIGN KEY | `FOREIGN KEY (empresa_id) REFERENCES empresas(id)` | NO ACTION | NO ACTION | sim |
| departamentos_de_para_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| departamentos_de_para_textos_chk | CHECK | `CHECK (btrim(origem) <> ''::text AND btrim(nome_origem) <> ''::text)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| departamentos_de_para_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX departamentos_de_para_pkey ON public.departamentos_de_para USING btree (id)` |
| idx_departamentos_de_para_departamento | btree | departamento_id | não | sim |  | `CREATE INDEX idx_departamentos_de_para_departamento ON public.departamentos_de_para USING btree (departamento_id)` |
| uq_departamentos_de_para | btree | empresa_id | sim | sim |  | `CREATE UNIQUE INDEX uq_departamentos_de_para ON public.departamentos_de_para USING btree (empresa_id, lower(origem), lower(btrim(nome_origem)))` |


## Policies (RLS)

### `departamentos_de_para_le`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `pode_gerir_pessoas(empresa_id)` |
| WITH CHECK |  |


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
| authenticated | SELECT |
| dp_mcp_role | SELECT |
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
