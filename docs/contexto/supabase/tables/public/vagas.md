# public.vagas

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 7 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `empresa_id` | `uuid` | sim |  |  |  |
| 3 | `titulo` | `text` | não |  |  |  |
| 4 | `descricao` | `text` | sim |  |  |  |
| 5 | `departamento` | `text` | sim |  |  |  |
| 6 | `cargo` | `text` | sim |  |  |  |
| 7 | `tipo_contrato` | `text` | sim | `'clt'::text` |  |  |
| 8 | `modalidade` | `text` | sim | `'presencial'::text` |  |  |
| 9 | `faixa_salarial_min` | `numeric` | sim |  |  |  |
| 10 | `faixa_salarial_max` | `numeric` | sim |  |  |  |
| 11 | `quantidade` | `integer` | sim | `1` |  |  |
| 12 | `requisitos` | `text` | sim |  |  |  |
| 13 | `beneficios_oferecidos` | `text` | sim |  |  |  |
| 14 | `status` | `text` | sim | `'aberta'::text` |  |  |
| 15 | `data_abertura` | `date` | sim | `CURRENT_DATE` |  |  |
| 16 | `data_encerramento` | `date` | sim |  |  |  |
| 17 | `responsavel_id` | `uuid` | sim |  |  |  |
| 18 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 19 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |
| 20 | `solicitada_por` | `uuid` | sim | `auth.uid()` |  | Conta que pediu a vaga. Vazio nas vagas anteriores a esta coluna. |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| chk_vagas_status | CHECK | `CHECK (status IS NULL OR (status = ANY (ARRAY['rascunho'::text, 'aberta'::text, 'pausada'::text, 'encerrada'::text, 'preenchida'::text, 'cancelada'::text, 'arquivada'::text])))` |  |  | sim |
| vagas_empresa_id_fkey | FOREIGN KEY | `FOREIGN KEY (empresa_id) REFERENCES empresas(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| vagas_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |


## Referenciada por (FKs de outras tabelas)

| tabela | constraint | colunas | on delete |
|---|---|---|---|
| public.candidaturas | candidaturas_vaga_id_fkey | vaga_id | CASCADE |
| public.vaga_etapas | vaga_etapas_vaga_id_fkey | vaga_id | CASCADE |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| idx_vagas_empresa | btree | empresa_id | não | sim |  | `CREATE INDEX idx_vagas_empresa ON public.vagas USING btree (empresa_id)` |
| vagas_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX vagas_pkey ON public.vagas USING btree (id)` |


## Policies (RLS)

### `Users can manage vagas of their empresa`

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
| USING | `( SELECT (is_admin(auth.uid()) OR has_role(auth.uid(), 'rh'::app_role) OR has_role(auth.uid(), 'gestor'::app_role)))` |
| WITH CHECK |  |

### `acesso_por_papel_insert`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING |  |
| WITH CHECK | `( SELECT (is_admin(auth.uid()) OR has_role(auth.uid(), 'rh'::app_role) OR has_role(auth.uid(), 'gestor'::app_role)))` |

### `acesso_por_papel_select`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `( SELECT (is_admin(auth.uid()) OR has_role(auth.uid(), 'rh'::app_role) OR has_role(auth.uid(), 'gestor'::app_role)))` |
| WITH CHECK |  |

### `acesso_por_papel_update`

| campo | valor |
|---|---|
| comando | UPDATE |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `( SELECT (is_admin(auth.uid()) OR has_role(auth.uid(), 'rh'::app_role) OR has_role(auth.uid(), 'gestor'::app_role)))` |
| WITH CHECK | `( SELECT (is_admin(auth.uid()) OR has_role(auth.uid(), 'rh'::app_role) OR has_role(auth.uid(), 'gestor'::app_role)))` |

### `vaga_do_setor_altera`

| campo | valor |
|---|---|
| comando | UPDATE |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `vejo_candidatos_da_vaga(id)` |
| WITH CHECK |  |

### `vaga_do_setor_exclui`

| campo | valor |
|---|---|
| comando | DELETE |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `vejo_candidatos_da_vaga(id)` |
| WITH CHECK |  |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| audit_status_change | AFTER | UPDATE | ROW | enabled | public.trg_audit_status_change |
| set_vagas_updated_at | BEFORE | UPDATE | ROW | enabled | public.update_updated_at_column |
| tr_updated_at_vagas | BEFORE | UPDATE | ROW | enabled | public.update_updated_at_column |
| trg_vaga_quem_pediu | BEFORE | INSERT OR UPDATE | ROW | enabled | public.fn_vaga_quem_pediu |
| vagas_status_transition | BEFORE | UPDATE | ROW | enabled | public.trg_vagas_status_transition |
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
