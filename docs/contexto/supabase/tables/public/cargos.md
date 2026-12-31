# public.cargos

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
| usada por views | public.cargos_publicos, public.vw_colaboradores_situacao_cadastro |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `nome` | `text` | não |  |  |  |
| 3 | `departamento_id` | `uuid` | sim |  |  |  |
| 4 | `empresa_id` | `uuid` | sim |  |  |  |
| 5 | `cbo` | `text` | sim |  |  |  |
| 6 | `salario_base` | `numeric` | sim |  |  |  |
| 7 | `ativo` | `boolean` | sim | `true` |  |  |
| 8 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 9 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |
| 10 | `descricao` | `text` | sim |  |  |  |
| 11 | `requisitos` | `text` | sim |  |  |  |
| 12 | `nivel_hierarquico` | `integer` | sim | `1` |  |  |
| 13 | `version` | `integer` | sim | `1` |  |  |
| 14 | `tipo_contrato_padrao` | `tipo_contrato` | sim |  |  | Vinculo esperado de quem ocupa o cargo. Diferente no cadastro vira pendencia do RH. |
| 15 | `substituicao` | `text` | não | `'um'::text` |  | um: responde o primeiro substituto presente. juntos: so vale com todos. |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| cargos_departamento_id_fkey | FOREIGN KEY | `FOREIGN KEY (departamento_id) REFERENCES departamentos(id)` | NO ACTION | NO ACTION | sim |
| cargos_empresa_id_fkey | FOREIGN KEY | `FOREIGN KEY (empresa_id) REFERENCES empresas(id)` | NO ACTION | NO ACTION | sim |
| cargos_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| cargos_substituicao_chk | CHECK | `CHECK (substituicao = ANY (ARRAY['um'::text, 'juntos'::text]))` |  |  | sim |
| trg_comissao_cargo_publicar | t | `TRIGGER DEFERRABLE INITIALLY DEFERRED` |  |  | sim |


## Referenciada por (FKs de outras tabelas)

| tabela | constraint | colunas | on delete |
|---|---|---|---|
| public.beneficio_regras_elegibilidade | beneficio_regras_elegibilidade_cargo_id_fkey | cargo_id | NO ACTION |
| public.cargo_faixas_salariais | cargo_faixas_salariais_cargo_id_fkey | cargo_id | CASCADE |
| public.cargos_substitutos | cargos_substitutos_cargo_id_fkey | cargo_id | NO ACTION |
| public.cargos_substitutos | cargos_substitutos_substituto_id_fkey | substituto_id | NO ACTION |
| public.colaborador_cargos_historico | colaborador_cargos_historico_cargo_id_fkey | cargo_id | NO ACTION |
| public.colaboradores | colaboradores_cargo_id_fkey | cargo_id | SET NULL |
| public.comissao_regras | comissao_regras_cargo_id_fkey | cargo_id | NO ACTION |
| public.contrato_templates | contrato_templates_cargo_id_fkey | cargo_id | SET NULL |
| public.departamentos | departamentos_cargo_chefe_id_fkey | cargo_chefe_id | NO ACTION |
| public.pcs_avaliacoes_cargo | pcs_avaliacoes_cargo_cargo_id_fkey | cargo_id | CASCADE |
| public.pcs_pesquisa_salarial | pcs_pesquisa_salarial_cargo_id_fkey | cargo_id | SET NULL |
| public.promocoes | promocoes_cargo_anterior_id_fkey | cargo_anterior_id | NO ACTION |
| public.promocoes | promocoes_cargo_novo_id_fkey | cargo_novo_id | NO ACTION |
| public.sst_ordens_servico | sst_ordens_servico_cargo_id_fkey | cargo_id | SET NULL |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| cargos_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX cargos_pkey ON public.cargos USING btree (id)` |
| idx_cargos_departamento_id | btree | departamento_id | não | sim |  | `CREATE INDEX idx_cargos_departamento_id ON public.cargos USING btree (departamento_id)` |
| idx_cargos_empresa_id | btree | empresa_id | não | sim |  | `CREATE INDEX idx_cargos_empresa_id ON public.cargos USING btree (empresa_id)` |
| uq_cargos_empresa_nome_ativo | btree | empresa_id | sim | sim | `ativo` | `CREATE UNIQUE INDEX uq_cargos_empresa_nome_ativo ON public.cargos USING btree (empresa_id, lower(btrim(nome))) WHERE ativo` |


## Policies (RLS)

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

### `acesso_por_papel_update`

| campo | valor |
|---|---|
| comando | UPDATE |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `( SELECT (is_admin(auth.uid()) OR has_role(auth.uid(), 'rh'::app_role)))` |
| WITH CHECK | `( SELECT (is_admin(auth.uid()) OR has_role(auth.uid(), 'rh'::app_role)))` |

### `cargos_salario_so_rh`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `(pode_gerir_rh(empresa_id) OR sou_ocupante_do_cargo(id))` |
| WITH CHECK |  |

### `dp_reader_select`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | dp_reader |
| USING | `true` |
| WITH CHECK |  |

### `tenant_cargos`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(empresa_id IN ( SELECT get_user_empresas(auth.uid()) AS get_user_empresas))` |
| WITH CHECK | `(empresa_id IN ( SELECT get_user_empresas(auth.uid()) AS get_user_empresas))` |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| audit_cargos | AFTER | INSERT OR DELETE OR UPDATE | ROW | enabled | public.log_audit_change |
| tr_increment_version_cargos | BEFORE | UPDATE | ROW | enabled | public.increment_version |
| trg_comissao_cargo_publicar | AFTER | UPDATE | ROW | enabled | public.fn_comissao_cargo_publicar |
| update_cargos_updated_at | BEFORE | UPDATE | ROW | enabled | public.update_updated_at_column |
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


Grants por coluna:

| coluna | role | privilégios |
|---|---|---|
| cbo | dp_reader | SELECT |
| id | dp_reader | SELECT |
| nivel_hierarquico | dp_reader | SELECT |
