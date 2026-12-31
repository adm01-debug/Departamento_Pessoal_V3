# public.premiacoes_regras

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 4 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `campanha_id` | `uuid` | não |  |  |  |
| 3 | `titulo` | `text` | não |  |  |  |
| 4 | `tipo_calculo` | `text` | não |  |  |  |
| 5 | `valor_base` | `numeric(12,2)` | sim |  |  |  |
| 6 | `meta_id` | `uuid` | sim |  |  |  |
| 7 | `configuracao` | `jsonb` | sim | `'{}'::jsonb` |  |  |
| 8 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| premiacoes_regras_campanha_id_fkey | FOREIGN KEY | `FOREIGN KEY (campanha_id) REFERENCES premiacoes_campanhas(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| premiacoes_regras_meta_id_fkey | FOREIGN KEY | `FOREIGN KEY (meta_id) REFERENCES metas_okrs(id)` | NO ACTION | NO ACTION | sim |
| premiacoes_regras_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |


## Referenciada por (FKs de outras tabelas)

| tabela | constraint | colunas | on delete |
|---|---|---|---|
| public.premiacoes_pagamentos | premiacoes_pagamentos_regra_id_fkey | regra_id | CASCADE |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| idx_premiacoes_regras_campanha_id | btree | campanha_id | não | sim |  | `CREATE INDEX idx_premiacoes_regras_campanha_id ON public.premiacoes_regras USING btree (campanha_id)` |
| idx_premiacoes_regras_meta_id | btree | meta_id | não | sim |  | `CREATE INDEX idx_premiacoes_regras_meta_id ON public.premiacoes_regras USING btree (meta_id)` |
| premiacoes_regras_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX premiacoes_regras_pkey ON public.premiacoes_regras USING btree (id)` |


## Policies (RLS)

### `Premiacoes regras scoped`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(EXISTS ( SELECT 1    FROM premiacoes_campanhas pc   WHERE ((pc.id = premiacoes_regras.campanha_id) AND pertence_a_empresa(pc.empresa_id))))` |
| WITH CHECK |  |

### `Premiacoes regras update admin`

| campo | valor |
|---|---|
| comando | UPDATE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'rh'::app_role))` |
| WITH CHECK | `(has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'rh'::app_role))` |

### `Premiacoes regras write admin`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING |  |
| WITH CHECK | `(has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'rh'::app_role))` |

### `empresa_da_campanha`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `(EXISTS ( SELECT 1    FROM premiacoes_campanhas c   WHERE ((c.id = premiacoes_regras.campanha_id) AND pertence_a_empresa(c.empresa_id))))` |
| WITH CHECK | `(EXISTS ( SELECT 1    FROM premiacoes_campanhas c   WHERE ((c.id = premiacoes_regras.campanha_id) AND pertence_a_empresa(c.empresa_id))))` |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| tr_auditoria_premiacoes_regras | AFTER | INSERT OR UPDATE | ROW | enabled | public.processar_auditoria_premiacao |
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
