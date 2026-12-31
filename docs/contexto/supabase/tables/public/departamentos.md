# public.departamentos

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
| usada por views | public.vw_colaboradores_situacao_cadastro |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `nome` | `text` | não |  |  |  |
| 3 | `empresa_id` | `uuid` | sim |  |  |  |
| 4 | `gestor_id` | `uuid` | sim |  |  |  |
| 5 | `ativo` | `boolean` | sim | `true` |  |  |
| 6 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 7 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |
| 8 | `departamento_pai_id` | `uuid` | sim |  |  |  |
| 9 | `responsavel_id` | `uuid` | sim |  |  |  |
| 10 | `codigo_centro_custo` | `text` | sim |  |  |  |
| 11 | `cargo_chefe_id` | `uuid` | sim |  |  | Cargo que chefia. Com uma pessoa nele, responsavel_id e ela; sem ninguem ou com duas, fica vazio. |
| 12 | `uf` | `text` | sim |  |  |  |
| 13 | `cidade` | `text` | sim |  |  | Mesma grafia de feriados.cidade: e por ela que o feriado municipal e reconhecido. |
| 14 | `expediente_dias` | `smallint[]` | sim |  |  | Dias trabalhados: 0 domingo a 6 sabado. |
| 15 | `expediente_entrada` | `time without time zone` | sim |  |  |  |
| 16 | `expediente_saida` | `time without time zone` | sim |  |  |  |
| 17 | `expediente_intervalo_minutos` | `smallint` | sim |  |  | Almoco em minutos. Vazio = a confirmar: o ponto do departamento nao gera hora extra nem falta. |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| departamentos_cargo_chefe_id_fkey | FOREIGN KEY | `FOREIGN KEY (cargo_chefe_id) REFERENCES cargos(id)` | NO ACTION | NO ACTION | sim |
| departamentos_departamento_pai_id_fkey | FOREIGN KEY | `FOREIGN KEY (departamento_pai_id) REFERENCES departamentos(id)` | NO ACTION | NO ACTION | sim |
| departamentos_empresa_id_fkey | FOREIGN KEY | `FOREIGN KEY (empresa_id) REFERENCES empresas(id)` | NO ACTION | NO ACTION | sim |
| departamentos_expediente_chk | CHECK | `CHECK ((expediente_dias IS NULL OR cardinality(expediente_dias) >= 1 AND cardinality(expediente_dias) <= 7 AND expediente_dias <@ ARRAY[0::smallint, 1::smallint, 2::smallint, 3::smallint, 4::smallint, 5::smallint, 6::smallint]) AND (expediente_intervalo_minutos IS NULL OR expediente_intervalo_minutos >= 0 AND expediente_intervalo_minutos <= 240) AND (expediente_entrada IS NULL OR expediente_saida IS NULL OR expediente_entrada <> expediente_saida))` |  |  | sim |
| departamentos_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| departamentos_responsavel_id_fkey | FOREIGN KEY | `FOREIGN KEY (responsavel_id) REFERENCES colaboradores(id)` | NO ACTION | NO ACTION | sim |
| departamentos_uf_chk | CHECK | `CHECK (uf ~ '^[A-Z]{2}$'::text)` |  |  | sim |


## Referenciada por (FKs de outras tabelas)

| tabela | constraint | colunas | on delete |
|---|---|---|---|
| public.beneficio_regras_elegibilidade | beneficio_regras_elegibilidade_departamento_id_fkey | departamento_id | NO ACTION |
| public.cargos | cargos_departamento_id_fkey | departamento_id | NO ACTION |
| public.contrato_templates | contrato_templates_departamento_id_fkey | departamento_id | SET NULL |
| public.departamentos | departamentos_departamento_pai_id_fkey | departamento_pai_id | NO ACTION |
| public.departamentos_de_para | departamentos_de_para_departamento_id_fkey | departamento_id | NO ACTION |
| public.times | times_departamento_id_fkey | departamento_id | NO ACTION |
| public.transferencias | transferencias_departamento_anterior_id_fkey | departamento_anterior_id | NO ACTION |
| public.transferencias | transferencias_departamento_novo_id_fkey | departamento_novo_id | NO ACTION |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| departamentos_empresa_nome_key | btree | empresa_id, nome | sim | sim |  | `CREATE UNIQUE INDEX departamentos_empresa_nome_key ON public.departamentos USING btree (empresa_id, nome)` |
| departamentos_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX departamentos_pkey ON public.departamentos USING btree (id)` |
| idx_departamentos_cargo_chefe_id | btree | cargo_chefe_id | não | sim | `(cargo_chefe_id IS NOT NULL)` | `CREATE INDEX idx_departamentos_cargo_chefe_id ON public.departamentos USING btree (cargo_chefe_id) WHERE (cargo_chefe_id IS NOT NULL)` |
| idx_departamentos_departamento_pai_id | btree | departamento_pai_id | não | sim |  | `CREATE INDEX idx_departamentos_departamento_pai_id ON public.departamentos USING btree (departamento_pai_id)` |
| idx_departamentos_empresa_id | btree | empresa_id | não | sim |  | `CREATE INDEX idx_departamentos_empresa_id ON public.departamentos USING btree (empresa_id)` |
| idx_departamentos_responsavel_id | btree | responsavel_id | não | sim |  | `CREATE INDEX idx_departamentos_responsavel_id ON public.departamentos USING btree (responsavel_id)` |


## Policies (RLS)

### `departamentos_rh_delete`

| campo | valor |
|---|---|
| comando | DELETE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `pode_gerir_rh(empresa_id)` |
| WITH CHECK |  |

### `departamentos_rh_insert`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING |  |
| WITH CHECK | `pode_gerir_rh(empresa_id)` |

### `departamentos_rh_update`

| campo | valor |
|---|---|
| comando | UPDATE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `pode_gerir_rh(empresa_id)` |
| WITH CHECK | `pode_gerir_rh(empresa_id)` |

### `departamentos_tenant_select`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(empresa_id IN ( SELECT get_user_empresas(auth.uid()) AS get_user_empresas))` |
| WITH CHECK |  |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| audit_departamentos | AFTER | INSERT OR DELETE OR UPDATE | ROW | enabled | public.log_audit_change |
| trg_chefia_acompanha_cargo | AFTER | INSERT OR UPDATE | ROW | enabled | public.fn_chefia_acompanha_cargo |
| trg_departamento_mesma_empresa | BEFORE | INSERT OR UPDATE | ROW | enabled | public.fn_departamento_mesma_empresa |
| update_departamentos_updated_at | BEFORE | UPDATE | ROW | enabled | public.update_updated_at_column |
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
