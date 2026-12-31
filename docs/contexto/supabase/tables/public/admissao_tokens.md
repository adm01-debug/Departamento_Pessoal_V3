# public.admissao_tokens

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 6 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `admissao_id` | `uuid` | não |  |  |  |
| 3 | `token` | `text` | não | `encode(extensions.gen_random_bytes(32), 'hex'::text)` |  |  |
| 4 | `email_candidato` | `text` | sim |  |  |  |
| 5 | `telefone_candidato` | `text` | sim |  |  |  |
| 6 | `data_expiracao` | `timestamp with time zone` | não | `(now() + '7 days'::interval)` |  |  |
| 7 | `dados_preenchidos` | `boolean` | sim | `false` |  |  |
| 8 | `documentos_enviados` | `boolean` | sim | `false` |  |  |
| 9 | `contrato_gerado` | `boolean` | sim | `false` |  |  |
| 10 | `contrato_assinado` | `boolean` | sim | `false` |  |  |
| 11 | `assinatura_base64` | `text` | sim |  |  |  |
| 12 | `assinado_em` | `timestamp with time zone` | sim |  |  |  |
| 13 | `ip_assinatura` | `text` | sim |  |  |  |
| 14 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 15 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |
| 16 | `assinatura_url` | `text` | sim |  |  |  |
| 17 | `token_hash` | `text` | sim |  |  | QA-038: sha256(hex) do token. Preenchido por trigger; o portal casa por ele. |
| 18 | `consumido_em` | `timestamp with time zone` | sim |  |  | QA-038: primeiro uso bem-sucedido do token (uso unico por documento). |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| admissao_tokens_admissao_id_fkey | FOREIGN KEY | `FOREIGN KEY (admissao_id) REFERENCES admissoes(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| admissao_tokens_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| admissao_tokens_token_key | UNIQUE | `UNIQUE (token)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| admissao_tokens_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX admissao_tokens_pkey ON public.admissao_tokens USING btree (id)` |
| admissao_tokens_token_hash_uidx | btree | token_hash | sim | sim | `(token_hash IS NOT NULL)` | `CREATE UNIQUE INDEX admissao_tokens_token_hash_uidx ON public.admissao_tokens USING btree (token_hash) WHERE (token_hash IS NOT NULL)` |
| admissao_tokens_token_key | btree | token | sim | sim |  | `CREATE UNIQUE INDEX admissao_tokens_token_key ON public.admissao_tokens USING btree (token)` |
| idx_admissao_tokens_admissao_id | btree | admissao_id | não | sim |  | `CREATE INDEX idx_admissao_tokens_admissao_id ON public.admissao_tokens USING btree (admissao_id)` |


## Policies (RLS)

### `Tenant scoped admissao_tokens`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(admissao_id IN ( SELECT admissoes.id    FROM admissoes   WHERE (admissoes.empresa_id IN ( SELECT get_user_empresas(auth.uid()) AS get_user_empresas))))` |
| WITH CHECK | `(admissao_id IN ( SELECT admissoes.id    FROM admissoes   WHERE (admissoes.empresa_id IN ( SELECT get_user_empresas(auth.uid()) AS get_user_empresas))))` |

### `acesso_por_papel_delete`

| campo | valor |
|---|---|
| comando | DELETE |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `( SELECT (is_admin(auth.uid()) OR has_role(auth.uid(), 'rh'::app_role)))` |
| WITH CHECK |  |

### `acesso_por_papel_insert`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING |  |
| WITH CHECK | `( SELECT (is_admin(auth.uid()) OR has_role(auth.uid(), 'rh'::app_role)))` |

### `acesso_por_papel_select`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `( SELECT (is_admin(auth.uid()) OR has_role(auth.uid(), 'rh'::app_role)))` |
| WITH CHECK |  |

### `acesso_por_papel_update`

| campo | valor |
|---|---|
| comando | UPDATE |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `( SELECT (is_admin(auth.uid()) OR has_role(auth.uid(), 'rh'::app_role)))` |
| WITH CHECK | `( SELECT (is_admin(auth.uid()) OR has_role(auth.uid(), 'rh'::app_role)))` |

### `anon_select_own_token_via_header`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | anon, authenticated |
| USING | `(token_hash = encode(extensions.digest(COALESCE(((current_setting('request.headers'::text, true))::jsonb ->> 'x-admissao-token'::text), ''::text), 'sha256'::text), 'hex'::text))` |
| WITH CHECK |  |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| admissao_tokens_set_hash | BEFORE | INSERT OR UPDATE | ROW | enabled | public._admissao_tokens_set_hash |
| tr_admissao_tokens_updated_at | BEFORE | UPDATE | ROW | enabled | public.update_updated_at_column |
| update_admissao_tokens_updated_at | BEFORE | UPDATE | ROW | enabled | public.update_updated_at_column |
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
