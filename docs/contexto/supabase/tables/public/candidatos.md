# public.candidatos

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 5 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `empresa_id` | `uuid` | sim |  |  |  |
| 3 | `nome` | `text` | não |  |  |  |
| 4 | `email` | `text` | sim |  |  |  |
| 5 | `telefone` | `text` | sim |  |  |  |
| 6 | `cpf` | `text` | sim |  |  |  |
| 7 | `linkedin` | `text` | sim |  |  |  |
| 8 | `curriculo_url` | `text` | sim |  |  |  |
| 9 | `pretensao_salarial` | `numeric` | sim |  |  |  |
| 10 | `experiencia_anos` | `integer` | sim |  |  |  |
| 11 | `formacao` | `text` | sim |  |  |  |
| 12 | `observacoes` | `text` | sim |  |  |  |
| 13 | `origem` | `text` | sim | `'site'::text` |  |  |
| 14 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 15 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |
| 16 | `resumo_para_gestor` | `text` | sim |  |  | Escrito pelo RH para o gestor da vaga ler. Sem CPF, telefone nem e-mail. |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| candidatos_empresa_id_fkey | FOREIGN KEY | `FOREIGN KEY (empresa_id) REFERENCES empresas(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| candidatos_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| candidatos_resumo_sem_contato | CHECK | `CHECK (resumo_para_gestor IS NULL OR length(resumo_para_gestor) <= 2000 AND resumo_para_gestor !~ '@'::text AND resumo_para_gestor !~ '\d{3}[.\s]?\d{3}[.\s]?\d{3}[-\s]?\d{2}'::text AND resumo_para_gestor !~ '\(?\d{2}\)?[\s.-]*9?\d{4}[\s.-]?\d{4}'::text)` |  |  | sim |
| candidatos_valores_nao_negativos | CHECK | `CHECK ((pretensao_salarial IS NULL OR pretensao_salarial >= 0::numeric) AND (experiencia_anos IS NULL OR experiencia_anos >= 0))` |  |  | sim |


## Referenciada por (FKs de outras tabelas)

| tabela | constraint | colunas | on delete |
|---|---|---|---|
| public.candidaturas | candidaturas_candidato_id_fkey | candidato_id | CASCADE |
| public.curriculos_arquivos | curriculos_arquivos_candidato_id_fkey | candidato_id | CASCADE |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| candidatos_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX candidatos_pkey ON public.candidatos USING btree (id)` |
| idx_candidatos_empresa_id | btree | empresa_id | não | sim |  | `CREATE INDEX idx_candidatos_empresa_id ON public.candidatos USING btree (empresa_id)` |


## Policies (RLS)

### `Users can manage candidatos of their empresa`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(empresa_id IN ( SELECT get_user_empresas(auth.uid()) AS get_user_empresas))` |
| WITH CHECK |  |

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


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| set_candidatos_updated_at | BEFORE | UPDATE | ROW | enabled | public.update_updated_at_column |
| tr_updated_at_candidatos | BEFORE | UPDATE | ROW | enabled | public.update_updated_at_column |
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
