# public.comissao_destinos

> Como a comissao de cada vinculo e paga: folha ou conta a pagar. Sem linha, nao foi decidido.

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
| 3 | `tipo_contrato` | `text` | não |  |  |  |
| 4 | `destino` | `text` | não |  |  |  |
| 5 | `definido_por` | `uuid` | sim | `auth.uid()` |  |  |
| 6 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| comissao_destinos_destino_chk | CHECK | `CHECK (destino = ANY (ARRAY['conta_a_pagar'::text, 'folha'::text]))` |  |  | sim |
| comissao_destinos_empresa_id_fkey | FOREIGN KEY | `FOREIGN KEY (empresa_id) REFERENCES empresas(id)` | NO ACTION | NO ACTION | sim |
| comissao_destinos_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| comissao_destinos_vinculo_chk | CHECK | `CHECK (tipo_contrato = ANY (ARRAY['clt'::text, 'pj'::text, 'estagiario'::text, 'temporario'::text, 'intermitente'::text, 'aprendiz'::text, 'representante'::text]))` |  |  | sim |
| comissao_destinos_vinculo_uq | UNIQUE | `UNIQUE (empresa_id, tipo_contrato)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| comissao_destinos_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX comissao_destinos_pkey ON public.comissao_destinos USING btree (id)` |
| comissao_destinos_vinculo_uq | btree | empresa_id, tipo_contrato | sim | sim |  | `CREATE UNIQUE INDEX comissao_destinos_vinculo_uq ON public.comissao_destinos USING btree (empresa_id, tipo_contrato)` |


## Policies (RLS)

### `comissao_destinos_rh`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `pode_gerir_rh(empresa_id)` |
| WITH CHECK | `pode_gerir_rh(empresa_id)` |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| audit_comissao_destinos | AFTER | INSERT OR DELETE OR UPDATE | ROW | enabled | public.log_audit_change |
| trg_comissao_destinos_autor | BEFORE | INSERT OR UPDATE | ROW | enabled | public.fn_comissao_destinos_autor |
| zz_exclusao_logica | BEFORE | DELETE | ROW | enabled | public.arquivar_registro_excluido |
| zz_exclusao_logica_inicio | BEFORE | DELETE | STATEMENT | enabled | public.barrar_exclusao_em_massa |
| zz_exclusao_logica_sem_truncate | BEFORE | TRUNCATE | STATEMENT | enabled | public.barrar_truncate |
| zz_exclusao_logica_uma_por_vez | BEFORE | DELETE | ROW | enabled | public.barrar_exclusao_em_massa |


## Grants

| role | privilégios |
|---|---|
| authenticated | DELETE, INSERT, SELECT, UPDATE |
| dp_mcp_role | SELECT |
| service_role | SELECT |
