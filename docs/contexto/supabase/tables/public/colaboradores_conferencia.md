# public.colaboradores_conferencia

> Diferenca de cadastro entre origens: valor de cada uma, o escolhido, quem escolheu e quando. So RH.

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
| usada por views | public.vw_colaboradores_situacao_cadastro |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `empresa_id` | `uuid` | não |  |  |  |
| 3 | `colaborador_id` | `uuid` | não |  |  |  |
| 4 | `campo` | `text` | não |  |  |  |
| 5 | `valores` | `jsonb` | não |  |  |  |
| 6 | `situacao` | `text` | não | `'pendente'::text` |  |  |
| 7 | `origem_escolhida` | `text` | sim |  |  |  |
| 8 | `valor_escolhido` | `text` | sim |  |  |  |
| 9 | `escolhido_por` | `uuid` | sim |  |  |  |
| 10 | `escolhido_por_email` | `text` | sim |  |  |  |
| 11 | `escolhido_em` | `timestamp with time zone` | sim |  |  |  |
| 12 | `observacao` | `text` | sim |  |  |  |
| 13 | `aberta_em` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| colaboradores_conferencia_colaborador_id_fkey | FOREIGN KEY | `FOREIGN KEY (colaborador_id) REFERENCES colaboradores(id)` | NO ACTION | NO ACTION | sim |
| colaboradores_conferencia_empresa_id_fkey | FOREIGN KEY | `FOREIGN KEY (empresa_id) REFERENCES empresas(id)` | NO ACTION | NO ACTION | sim |
| colaboradores_conferencia_escolha_chk | CHECK | `CHECK (situacao = 'pendente'::text AND escolhido_por IS NULL AND escolhido_em IS NULL AND origem_escolhida IS NULL OR situacao = 'resolvida'::text AND escolhido_por IS NOT NULL AND escolhido_em IS NOT NULL AND origem_escolhida IS NOT NULL)` |  |  | sim |
| colaboradores_conferencia_observacao_chk | CHECK | `CHECK (char_length(observacao) <= 500)` |  |  | sim |
| colaboradores_conferencia_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| colaboradores_conferencia_situacao_chk | CHECK | `CHECK (situacao = ANY (ARRAY['pendente'::text, 'resolvida'::text]))` |  |  | sim |
| colaboradores_conferencia_valores_chk | CHECK | `CHECK (jsonb_typeof(valores) = 'object'::text AND valores <> '{}'::jsonb)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| colaboradores_conferencia_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX colaboradores_conferencia_pkey ON public.colaboradores_conferencia USING btree (id)` |
| idx_colaboradores_conferencia_colaborador | btree | colaborador_id | não | sim |  | `CREATE INDEX idx_colaboradores_conferencia_colaborador ON public.colaboradores_conferencia USING btree (colaborador_id)` |
| idx_colaboradores_conferencia_empresa | btree | empresa_id, situacao, aberta_em | não | sim |  | `CREATE INDEX idx_colaboradores_conferencia_empresa ON public.colaboradores_conferencia USING btree (empresa_id, situacao, aberta_em DESC)` |
| uq_colaboradores_conferencia_pendente | btree | colaborador_id, campo | sim | sim | `(situacao = 'pendente'::text)` | `CREATE UNIQUE INDEX uq_colaboradores_conferencia_pendente ON public.colaboradores_conferencia USING btree (colaborador_id, campo) WHERE (situacao = 'pendente'::text)` |


## Policies (RLS)

### `colaboradores_conferencia_leitura_rh`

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
| trg_colaboradores_conferencia_protege | BEFORE | DELETE OR UPDATE | ROW | enabled | public.fn_colaboradores_conferencia_protege |
| trg_colaboradores_conferencia_protege_truncate | BEFORE | TRUNCATE | STATEMENT | enabled | public.fn_colaboradores_conferencia_protege |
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
