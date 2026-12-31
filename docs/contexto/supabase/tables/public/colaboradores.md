# public.colaboradores

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 4 |
| realtime (publication) | sim |
| replica identity | full |
| vem de extensão | não |
| usada por views | public.colaboradores_publicos, public.mv_ferias_balance, public.mv_fgts_passivo, public.mv_headcount_daily, public.mv_provisao_13, public.mv_saldo_ferias, public.mv_turnover_rate, public.v_colaboradores_pii_projetada, public.v_contratos_tokens_pendentes, public.v_ferias_alertas_criticos, public.v_ferias_folha_reconciliacao, public.vw_cadastro_incompleto, public.vw_colaboradores_completo, public.vw_colaboradores_situacao_cadastro, public.vw_ferias_resumo, public.vw_kpi_turnover, public.vw_matriz_nine_box, public.vw_passivo_trabalhista_consolidado |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 3 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |
| 4 | `created_by` | `uuid` | sim |  |  |  |
| 5 | `nome_completo` | `text` | não |  |  |  |
| 6 | `nome_social` | `text` | sim |  |  |  |
| 7 | `cpf` | `text` | sim |  |  |  |
| 8 | `rg` | `text` | sim |  |  |  |
| 9 | `rg_orgao_emissor` | `text` | sim |  |  |  |
| 10 | `rg_uf` | `text` | sim |  |  |  |
| 11 | `rg_data_emissao` | `date` | sim |  |  |  |
| 12 | `data_nascimento` | `date` | sim |  |  |  |
| 13 | `sexo` | `sexo` | sim |  |  |  |
| 14 | `estado_civil` | `estado_civil` | sim | `'solteiro'::estado_civil` |  |  |
| 15 | `nacionalidade` | `text` | sim | `'Brasileira'::text` |  |  |
| 16 | `naturalidade_cidade` | `text` | sim |  |  |  |
| 17 | `naturalidade_uf` | `text` | sim |  |  |  |
| 18 | `nome_mae` | `text` | sim |  |  |  |
| 19 | `nome_pai` | `text` | sim |  |  |  |
| 20 | `pis_pasep` | `text` | sim |  |  |  |
| 21 | `ctps_numero` | `text` | sim |  |  |  |
| 22 | `ctps_serie` | `text` | sim |  |  |  |
| 23 | `ctps_uf` | `text` | sim |  |  |  |
| 24 | `ctps_data_emissao` | `date` | sim |  |  |  |
| 25 | `titulo_eleitor` | `text` | sim |  |  |  |
| 26 | `titulo_zona` | `text` | sim |  |  |  |
| 27 | `titulo_secao` | `text` | sim |  |  |  |
| 28 | `certificado_reservista` | `text` | sim |  |  |  |
| 29 | `cnh_numero` | `text` | sim |  |  |  |
| 30 | `cnh_categoria` | `text` | sim |  |  |  |
| 31 | `cnh_validade` | `date` | sim |  |  |  |
| 32 | `email` | `text` | sim |  |  |  |
| 33 | `telefone` | `text` | sim |  |  |  |
| 34 | `celular` | `text` | sim |  |  |  |
| 35 | `cep` | `text` | sim |  |  |  |
| 36 | `logradouro` | `text` | sim |  |  |  |
| 37 | `numero` | `text` | sim |  |  |  |
| 38 | `complemento` | `text` | sim |  |  |  |
| 39 | `bairro` | `text` | sim |  |  |  |
| 40 | `cidade` | `text` | sim |  |  |  |
| 41 | `uf` | `text` | sim |  |  |  |
| 42 | `banco_codigo` | `text` | sim |  |  |  |
| 43 | `banco_nome` | `text` | sim |  |  |  |
| 44 | `agencia` | `text` | sim |  |  |  |
| 45 | `conta` | `text` | sim |  |  |  |
| 46 | `tipo_conta` | `tipo_conta` | sim | `'corrente'::tipo_conta` |  |  |
| 47 | `pix_tipo` | `text` | sim |  |  |  |
| 48 | `pix_chave` | `text` | sim |  |  |  |
| 49 | `matricula` | `text` | sim |  |  |  |
| 50 | `data_admissao` | `date` | sim |  |  |  |
| 51 | `data_desligamento` | `date` | sim |  |  |  |
| 52 | `tipo_contrato` | `tipo_contrato` | sim | `'clt'::tipo_contrato` |  |  |
| 53 | `cargo` | `text` | não |  |  |  |
| 54 | `departamento` | `text` | não |  |  |  |
| 55 | `centro_custo` | `text` | sim |  |  |  |
| 56 | `local_trabalho` | `text` | sim |  |  |  |
| 57 | `cbo` | `text` | sim |  |  |  |
| 58 | `salario_base` | `numeric(12,2)` | não |  |  |  |
| 59 | `tipo_salario` | `text` | sim | `'mensal'::text` |  |  |
| 60 | `jornada_semanal` | `integer` | sim | `44` |  |  |
| 61 | `horario_entrada` | `time without time zone` | sim |  |  |  |
| 62 | `horario_saida` | `time without time zone` | sim |  |  |  |
| 63 | `intervalo_minutos` | `integer` | sim | `60` |  |  |
| 64 | `escolaridade` | `escolaridade` | sim |  |  |  |
| 65 | `formacao` | `text` | sim |  |  |  |
| 66 | `cursos_certificacoes` | `text` | sim |  |  |  |
| 67 | `status` | `status_colaborador` | não | `'ativo'::status_colaborador` |  |  |
| 68 | `observacoes` | `text` | sim |  |  |  |
| 69 | `foto_url` | `text` | sim |  |  |  |
| 70 | `empresa_id` | `uuid` | não |  |  |  |
| 71 | `bitrix_id` | `character varying(50)` | sim |  |  |  |
| 72 | `bitrix_sync_status` | `character varying(50)` | sim |  |  |  |
| 73 | `bitrix_ultima_sync` | `timestamp with time zone` | sim |  |  |  |
| 74 | `supervisor_id` | `uuid` | sim |  |  |  |
| 75 | `time_id` | `uuid` | sim |  |  |  |
| 76 | `etnia` | `text` | sim |  |  |  |
| 77 | `identidade_genero` | `text` | sim |  |  |  |
| 78 | `tipo_admissao` | `text` | sim |  |  |  |
| 79 | `tipo_estabilidade` | `text` | sim |  |  |  |
| 80 | `primeiro_emprego` | `boolean` | sim | `false` |  |  |
| 81 | `cargo_confianca` | `boolean` | sim | `false` |  |  |
| 82 | `aposentado` | `boolean` | sim | `false` |  |  |
| 83 | `cipa` | `boolean` | sim | `false` |  |  |
| 84 | `email_corporativo` | `text` | sim |  |  |  |
| 85 | `inscricao_orgao_classe` | `text` | sim |  |  |  |
| 86 | `conselho_profissional` | `text` | sim |  |  |  |
| 87 | `seguro_desemprego` | `boolean` | sim | `false` |  |  |
| 88 | `data_exame_admissional` | `date` | sim |  |  |  |
| 89 | `tipo_pagamento` | `text` | sim |  |  |  |
| 90 | `categoria_trabalhador` | `text` | sim |  |  |  |
| 91 | `nacionalidade_id` | `integer` | sim |  |  |  |
| 92 | `centro_custo_id` | `uuid` | sim |  |  |  |
| 93 | `tipo_pagamento_id` | `integer` | sim |  |  |  |
| 94 | `tipo_salario_id` | `integer` | sim |  |  |  |
| 95 | `categoria_trabalhador_id` | `integer` | sim |  |  |  |
| 96 | `genero_documento_id` | `integer` | sim |  |  |  |
| 97 | `pronomes` | `text` | sim |  |  |  |
| 98 | `pais_nascimento` | `text` | sim | `'BR'::text` |  |  |
| 99 | `data_senioridade` | `date` | sim |  |  |  |
| 100 | `gestor_ferias_id` | `uuid` | sim |  |  |  |
| 101 | `local_trabalho_id` | `uuid` | sim |  |  |  |
| 102 | `nome_nascimento` | `text` | sim |  |  |  |
| 103 | `rg_data_validade` | `date` | sim |  |  |  |
| 104 | `identificador_tipo` | `text` | sim |  |  |  |
| 105 | `identificador_validade` | `date` | sim |  |  |  |
| 106 | `tipo_sanguineo` | `text` | sim |  |  |  |
| 107 | `email_pessoal` | `text` | sim |  |  |  |
| 108 | `telefone_residencial` | `text` | sim |  |  |  |
| 109 | `whatsapp` | `text` | sim |  |  |  |
| 110 | `instagram` | `text` | sim |  |  |  |
| 111 | `facebook` | `text` | sim |  |  |  |
| 112 | `linkedin` | `text` | sim |  |  |  |
| 113 | `tiktok` | `text` | sim |  |  |  |
| 114 | `conjuge_nome` | `text` | sim |  |  |  |
| 115 | `conjuge_cpf` | `text` | sim |  |  |  |
| 116 | `conjuge_data_nascimento` | `date` | sim |  |  |  |
| 117 | `conjuge_telefone` | `text` | sim |  |  |  |
| 118 | `uniforme_camiseta` | `text` | sim |  |  |  |
| 119 | `uniforme_calca` | `text` | sim |  |  |  |
| 120 | `uniforme_calcado` | `text` | sim |  |  |  |
| 121 | `tipo_salario_descricao` | `text` | sim |  |  |  |
| 122 | `jornada_horas_mensais` | `text` | sim |  |  |  |
| 123 | `experiencia_tipo` | `text` | sim |  |  |  |
| 124 | `experiencia_fim_1` | `date` | sim |  |  |  |
| 125 | `experiencia_fim_2` | `date` | sim |  |  |  |
| 126 | `cnh_data_emissao` | `date` | sim |  |  |  |
| 127 | `titulo_eleitor_uf` | `text` | sim |  |  |  |
| 128 | `reservista` | `text` | sim |  |  |  |
| 129 | `reservista_ra` | `text` | sim |  |  |  |
| 130 | `reservista_serie` | `text` | sim |  |  |  |
| 131 | `codigo_firebird` | `integer` | sim |  |  |  |
| 132 | `unidade` | `character varying` | sim |  |  |  |
| 133 | `timeman_ultimo_status` | `text` | sim |  |  |  |
| 134 | `timeman_ultima_sync` | `timestamp with time zone` | sim |  |  |  |
| 135 | `expatriado` | `boolean` | sim | `false` |  |  |
| 136 | `moeda_base` | `text` | sim | `'BRL'::text` |  |  |
| 137 | `pais_origem` | `text` | sim |  |  |  |
| 138 | `moeda` | `text` | sim | `'BRL'::text` |  |  |
| 139 | `pais_residencia_fiscal` | `text` | sim | `'Brasil'::text` |  |  |
| 140 | `data_chegada_pais` | `date` | sim |  |  |  |
| 141 | `data_saida_pais` | `date` | sim |  |  |  |
| 142 | `regime_fiscal_especial` | `boolean` | sim | `false` |  |  |
| 143 | `version` | `integer` | sim | `1` |  |  |
| 144 | `foto_referencia_url` | `text` | sim |  |  |  |
| 145 | `face_id` | `text` | sim |  |  |  |
| 146 | `cpf_hash` | `text` | sim |  |  |  |
| 147 | `cpf_last4` | `text` | sim |  |  |  |
| 148 | `cargo_id` | `uuid` | sim |  |  |  |
| 149 | `user_id` | `uuid` | sim |  |  | Conta de login vinculada. NULL = colaborador cadastrado pelo RH sem acesso ao portal. |
| 150 | `metadata` | `jsonb` | sim | `'{}'::jsonb` |  |  |
| 151 | `insalubridade_grau` | `text` | sim |  |  | Grau de insalubridade em percentual do salario minimo (NR-15): 10, 20 ou 40. NULL = sem adicional. |
| 152 | `periculosidade` | `boolean` | não | `false` |  | Adicional de periculosidade de 30% do salario base (CLT art. 193). |
| 153 | `cadastro_incompleto` | `boolean` | não | `false` |  |  |
| 154 | `jornada_id` | `uuid` | sim |  |  |  |
| 155 | `empregador_id` | `uuid` | sim |  |  | CNPJ em que a pessoa e registrada. Vazio = ainda nao definido. |
| 156 | `usa_sistema` | `boolean` | sim |  |  | A pessoa usa algum sistema da empresa? Vazio = ninguem respondeu. Sim pede e-mail corporativo. |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| chk_colaboradores_cpf_formato | CHECK | `CHECK (cpf IS NULL OR length(regexp_replace(cpf, '\D'::text, ''::text, 'g'::text)) = 11) NOT VALID` |  |  | não |
| chk_colaboradores_email_corp_formato | CHECK | `CHECK (email_corporativo IS NULL OR email_corporativo ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'::text) NOT VALID` |  |  | não |
| chk_colaboradores_email_formato | CHECK | `CHECK (email IS NULL OR email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'::text) NOT VALID` |  |  | não |
| chk_colaboradores_email_pes_formato | CHECK | `CHECK (email_pessoal IS NULL OR email_pessoal ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'::text) NOT VALID` |  |  | não |
| colaboradores_ausente_nao_se_grava | CHECK | `CHECK (status::text <> 'ausente'::text)` |  |  | sim |
| colaboradores_cargo_id_fkey | FOREIGN KEY | `FOREIGN KEY (cargo_id) REFERENCES cargos(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| colaboradores_categoria_trabalhador_id_fkey | FOREIGN KEY | `FOREIGN KEY (categoria_trabalhador_id) REFERENCES categorias_trabalhador(id)` | NO ACTION | NO ACTION | sim |
| colaboradores_centro_custo_id_fkey | FOREIGN KEY | `FOREIGN KEY (centro_custo_id) REFERENCES centros_custo(id)` | NO ACTION | NO ACTION | sim |
| colaboradores_cpf_key | UNIQUE | `UNIQUE (cpf)` |  |  | sim |
| colaboradores_created_by_fkey | FOREIGN KEY | `FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| colaboradores_desligamento_coerente | CHECK | `CHECK (data_desligamento IS NULL OR data_desligamento >= data_admissao)` |  |  | sim |
| colaboradores_empregador_id_fkey | FOREIGN KEY | `FOREIGN KEY (empregador_id) REFERENCES empresas(id)` | NO ACTION | NO ACTION | sim |
| colaboradores_empresa_id_fkey | FOREIGN KEY | `FOREIGN KEY (empresa_id) REFERENCES empresas(id)` | NO ACTION | NO ACTION | sim |
| colaboradores_genero_documento_id_fkey | FOREIGN KEY | `FOREIGN KEY (genero_documento_id) REFERENCES generos_documento(id)` | NO ACTION | NO ACTION | sim |
| colaboradores_gestor_ferias_id_fkey | FOREIGN KEY | `FOREIGN KEY (gestor_ferias_id) REFERENCES colaboradores(id)` | NO ACTION | NO ACTION | sim |
| colaboradores_incompleto_nunca_ativo | CHECK | `CHECK (NOT cadastro_incompleto OR (status::text = ANY (ARRAY['pendente'::text, 'desligado'::text])))` |  |  | sim |
| colaboradores_insalubridade_grau_check | CHECK | `CHECK (insalubridade_grau IS NULL OR (insalubridade_grau = ANY (ARRAY['10'::text, '20'::text, '40'::text])))` |  |  | sim |
| colaboradores_intervalo_positivo | CHECK | `CHECK (intervalo_minutos IS NULL OR intervalo_minutos >= 0)` |  |  | sim |
| colaboradores_jornada_id_fkey | FOREIGN KEY | `FOREIGN KEY (jornada_id) REFERENCES jornadas(id)` | NO ACTION | NO ACTION | sim |
| colaboradores_matricula_key | UNIQUE | `UNIQUE (matricula)` |  |  | sim |
| colaboradores_nacionalidade_id_fkey | FOREIGN KEY | `FOREIGN KEY (nacionalidade_id) REFERENCES nacionalidades(id)` | NO ACTION | NO ACTION | sim |
| colaboradores_nome_completo_minimo | CHECK | `CHECK (nome_completo IS NULL OR length(btrim(nome_completo)) >= 3) NOT VALID` |  |  | não |
| colaboradores_obrigatorios_quando_completo | CHECK | `CHECK (cadastro_incompleto OR cpf IS NOT NULL AND nome_mae IS NOT NULL AND data_admissao IS NOT NULL AND tipo_contrato IS NOT NULL)` |  |  | sim |
| colaboradores_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| colaboradores_salario_base_nao_negativo | CHECK | `CHECK (salario_base IS NULL OR salario_base >= 0::numeric)` |  |  | sim |
| colaboradores_salario_nao_negativo | CHECK | `CHECK (salario_base >= 0::numeric)` |  |  | sim |
| colaboradores_supervisor_id_fkey | FOREIGN KEY | `FOREIGN KEY (supervisor_id) REFERENCES colaboradores(id)` | NO ACTION | NO ACTION | sim |
| colaboradores_tipo_pagamento_id_fkey | FOREIGN KEY | `FOREIGN KEY (tipo_pagamento_id) REFERENCES tipos_pagamento(id)` | NO ACTION | NO ACTION | sim |
| colaboradores_tipo_salario_id_fkey | FOREIGN KEY | `FOREIGN KEY (tipo_salario_id) REFERENCES tipos_salario(id)` | NO ACTION | NO ACTION | sim |
| colaboradores_uf_duas_letras | CHECK | `CHECK (uf IS NULL OR length(btrim(uf)) <= 2)` |  |  | sim |
| colaboradores_user_id_fkey | FOREIGN KEY | `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| trg_comissao_colaborador_publicar | t | `TRIGGER DEFERRABLE INITIALLY DEFERRED` |  |  | sim |


## Referenciada por (FKs de outras tabelas)

| tabela | constraint | colunas | on delete |
|---|---|---|---|
| public.adiantamentos_salariais | adiantamentos_salariais_colaborador_id_fkey | colaborador_id | CASCADE |
| public.afastamentos | afastamentos_colaborador_id_fkey | colaborador_id | CASCADE |
| public.ajustes_ponto | ajustes_ponto_colaborador_id_fkey | colaborador_id | CASCADE |
| public.anotacoes_colaborador | anotacoes_colaborador_colaborador_id_fkey | colaborador_id | CASCADE |
| public.asos | asos_colaborador_id_fkey | colaborador_id | CASCADE |
| public.auditoria_contratual | auditoria_contratual_colaborador_id_fkey | colaborador_id | NO ACTION |
| public.banco_horas | banco_horas_colaborador_id_fkey | colaborador_id | CASCADE |
| public.batidas_ponto | batidas_ponto_colaborador_id_fkey | colaborador_id | RESTRICT |
| public.beneficiarios_plano | beneficiarios_plano_colaborador_id_fkey | colaborador_id | CASCADE |
| public.beneficiarios_seguro | beneficiarios_seguro_colaborador_id_fkey | colaborador_id | CASCADE |
| public.beneficio_movimentacoes | beneficio_movimentacoes_colaborador_id_fkey | colaborador_id | CASCADE |
| public.beneficios | beneficios_colaborador_id_fkey | colaborador_id | CASCADE |
| public.beneficios_colaborador | beneficios_colaborador_colaborador_id_fkey | colaborador_id | CASCADE |
| public.beneficios_colaboradores | beneficios_colaboradores_colaborador_id_fkey | colaborador_id | CASCADE |
| public.cnab_itens | cnab_itens_colaborador_id_fkey | colaborador_id | SET NULL |
| public.colaborador_beneficios | colaborador_beneficios_colaborador_id_fkey | colaborador_id | CASCADE |
| public.colaborador_cargos_historico | colaborador_cargos_historico_colaborador_id_fkey | colaborador_id | NO ACTION |
| public.colaborador_lotacoes | colaborador_lotacoes_colaborador_id_fkey | colaborador_id | CASCADE |
| public.colaboradores | colaboradores_gestor_ferias_id_fkey | gestor_ferias_id | NO ACTION |
| public.colaboradores | colaboradores_supervisor_id_fkey | supervisor_id | NO ACTION |
| public.colaboradores_conferencia | colaboradores_conferencia_colaborador_id_fkey | colaborador_id | NO ACTION |
| public.colaboradores_pin | colaboradores_pin_colaborador_id_fkey | colaborador_id | CASCADE |
| public.colaboradores_pin_origem | colaboradores_pin_origem_colaborador_id_fkey | colaborador_id | CASCADE |
| public.comissao_regras | comissao_regras_colaborador_id_fkey | colaborador_id | NO ACTION |
| public.contas_bancarias | contas_bancarias_colaborador_id_fkey | colaborador_id | CASCADE |
| public.contatos_emergencia | contatos_emergencia_colaborador_id_fkey | colaborador_id | CASCADE |
| public.contratos | contratos_colaborador_id_fkey | colaborador_id | CASCADE |
| public.contratos_gerados | contratos_gerados_colaborador_id_fkey | colaborador_id | CASCADE |
| public.controle_acesso | controle_acesso_colaborador_id_fkey | colaborador_id | NO ACTION |
| public.convenios_colaboradores | convenios_colaboradores_colaborador_id_fkey | colaborador_id | CASCADE |
| public.dados_estagiario | dados_estagiario_colaborador_id_fkey | colaborador_id | CASCADE |
| public.dados_estagiario | dados_estagiario_supervisor_id_fkey | supervisor_id | NO ACTION |
| public.dados_estrangeiro | dados_estrangeiro_colaborador_id_fkey | colaborador_id | CASCADE |
| public.deficiencias | deficiencias_colaborador_id_fkey | colaborador_id | CASCADE |
| public.departamentos | departamentos_responsavel_id_fkey | responsavel_id | NO ACTION |
| public.dependentes | dependentes_colaborador_id_fkey | colaborador_id | CASCADE |
| public.desligamentos | desligamentos_colaborador_id_fkey | colaborador_id | CASCADE |
| public.despesas | despesas_colaborador_id_fkey | colaborador_id | NO ACTION |
| public.documentos | documentos_colaborador_id_fkey | colaborador_id | CASCADE |
| public.documentos_assinatura | documentos_assinatura_colaborador_id_fkey | colaborador_id | CASCADE |
| public.documentos_colaborador | documentos_colaborador_colaborador_id_fkey | colaborador_id | CASCADE |
| public.documentos_pessoais_arquivos | documentos_pessoais_arquivos_colaborador_id_fkey | colaborador_id | CASCADE |
| public.emprestimos_consignados | emprestimos_consignados_colaborador_id_fkey | colaborador_id | CASCADE |
| public.epis_entregas | epis_entregas_colaborador_id_fkey | colaborador_id | RESTRICT |
| public.epis_fichas | epis_fichas_colaborador_id_fkey | colaborador_id | CASCADE |
| public.escalas_trabalho | escalas_trabalho_colaborador_id_fkey | colaborador_id | CASCADE |
| public.eventos_variaveis | eventos_variaveis_colaborador_id_fkey | colaborador_id | CASCADE |
| public.exames | exames_colaborador_id_fkey | colaborador_id | CASCADE |
| public.faltas | faltas_colaborador_id_fkey | colaborador_id | RESTRICT |
| public.feedbacks_360 | feedbacks_360_avaliado_id_fkey | avaliado_id | NO ACTION |
| public.feedbacks_360 | feedbacks_360_avaliador_id_fkey | avaliador_id | NO ACTION |
| public.ferias | ferias_colaborador_id_fkey | colaborador_id | CASCADE |
| public.ferias_programacao | ferias_programacao_colaborador_id_fkey | colaborador_id | CASCADE |
| public.ferias_solicitacoes | ferias_solicitacoes_colaborador_id_fkey | colaborador_id | CASCADE |
| public.folha_auditoria | folha_auditoria_colaborador_id_fkey | colaborador_id | CASCADE |
| public.folha_itens | folha_itens_colaborador_id_fkey | colaborador_id | NO ACTION |
| public.folha_liquido_negativo | folha_liquido_negativo_colaborador_id_fkey | colaborador_id | NO ACTION |
| public.formacoes_academicas | formacoes_academicas_colaborador_id_fkey | colaborador_id | CASCADE |
| public.grrf | grrf_colaborador_id_fkey | colaborador_id | CASCADE |
| public.historico_cargo | historico_cargo_colaborador_id_fkey | colaborador_id | CASCADE |
| public.historico_contratos | historico_contratos_colaborador_id_fkey | colaborador_id | CASCADE |
| public.historico_salarial | historico_salarial_colaborador_id_fkey | colaborador_id | CASCADE |
| public.holerites | holerites_colaborador_id_fkey | colaborador_id | CASCADE |
| public.inscricoes_cursos | inscricoes_cursos_colaborador_id_fkey | colaborador_id | NO ACTION |
| public.itens_folha | itens_folha_colaborador_id_fkey | colaborador_id | CASCADE |
| public.legado_people_hub | legado_people_hub_colaborador_id_fkey | colaborador_id | NO ACTION |
| public.lgpd_consentimentos | lgpd_consentimentos_colaborador_id_fkey | colaborador_id | NO ACTION |
| public.lgpd_solicitacoes | lgpd_solicitacoes_colaborador_id_fkey | colaborador_id | NO ACTION |
| public.lotacoes | lotacoes_colaborador_id_fkey | colaborador_id | CASCADE |
| public.medidas_disciplinares | medidas_disciplinares_colaborador_id_fkey | colaborador_id | RESTRICT |
| public.medidas_disciplinares_integracao | medidas_disciplinares_integracao_colaborador_id_fkey | colaborador_id | CASCADE |
| public.metas_okrs | metas_okrs_colaborador_id_fkey | colaborador_id | NO ACTION |
| public.onboarding_colaborador | onboarding_colaborador_colaborador_id_fkey | colaborador_id | CASCADE |
| public.pdi_plano_desenvolvimento | pdi_plano_desenvolvimento_colaborador_id_fkey | colaborador_id | CASCADE |
| public.pdis | pdis_colaborador_id_fkey | colaborador_id | NO ACTION |
| public.pensoes | pensoes_colaborador_id_fkey | colaborador_id | CASCADE |
| public.periodos_aquisitivos | periodos_aquisitivos_colaborador_id_fkey | colaborador_id | CASCADE |
| public.periodos_experiencia | periodos_experiencia_colaborador_id_fkey | colaborador_id | CASCADE |
| public.pesquisas_respostas | pesquisas_respostas_colaborador_id_fkey | colaborador_id | NO ACTION |
| public.pix_itens | pix_itens_colaborador_id_fkey | colaborador_id | SET NULL |
| public.planos_saude | planos_saude_colaborador_id_fkey | colaborador_id | CASCADE |
| public.ponto_espelhos_assinados | ponto_espelhos_assinados_colaborador_id_fkey | colaborador_id | NO ACTION |
| public.ponto_espelhos_papel | ponto_espelhos_papel_colaborador_id_fkey | colaborador_id | CASCADE |
| public.ponto_rep_funcionarios | ponto_rep_funcionarios_colaborador_id_fkey | colaborador_id | SET NULL |
| public.ponto_seguranca_blacklist | ponto_seguranca_blacklist_colaborador_id_fkey | colaborador_id | NO ACTION |
| public.premiacoes_pagamentos | premiacoes_pagamentos_colaborador_id_fkey | colaborador_id | CASCADE |
| public.promocoes | promocoes_colaborador_id_fkey | colaborador_id | CASCADE |
| public.provisoes_folha | provisoes_folha_colaborador_id_fkey | colaborador_id | CASCADE |
| public.provisoes_mensais | provisoes_mensais_colaborador_id_fkey | colaborador_id | CASCADE |
| public.recargas_vale | recargas_vale_colaborador_id_fkey | colaborador_id | CASCADE |
| public.recibos_ferias | recibos_ferias_colaborador_id_fkey | colaborador_id | CASCADE |
| public.registros_ponto | registros_ponto_colaborador_id_fkey | colaborador_id | CASCADE |
| public.seguros_colaboradores | seguros_colaboradores_colaborador_id_fkey | colaborador_id | CASCADE |
| public.seguros_vida | seguros_vida_colaborador_id_fkey | colaborador_id | CASCADE |
| public.sinistros_seguro | sinistros_seguro_colaborador_id_fkey | colaborador_id | CASCADE |
| public.solicitacoes_ajuste_ponto | solicitacoes_ajuste_ponto_colaborador_id_fkey | colaborador_id | CASCADE |
| public.solicitacoes_hora_extra | solicitacoes_hora_extra_colaborador_id_fkey | colaborador_id | CASCADE |
| public.sst_cat | sst_cat_colaborador_id_fkey | colaborador_id | CASCADE |
| public.sst_exposicao_riscos | sst_exposicao_riscos_colaborador_id_fkey | colaborador_id | CASCADE |
| public.sst_incidentes | sst_incidentes_colaborador_id_fkey | colaborador_id | SET NULL |
| public.sst_ordens_servico | sst_ordens_servico_colaborador_id_fkey | colaborador_id | SET NULL |
| public.sst_regimento_assinaturas | sst_regimento_assinaturas_colaborador_id_fkey | colaborador_id | CASCADE |
| public.sst_regimento_papel | sst_regimento_papel_colaborador_id_fkey | colaborador_id | CASCADE |
| public.times | times_lider_id_fkey | lider_id | NO ACTION |
| public.transferencias | transferencias_colaborador_id_fkey | colaborador_id | CASCADE |
| public.trct | trct_colaborador_id_fkey | colaborador_id | CASCADE |
| public.treinamento_certificados | treinamento_certificados_colaborador_id_fkey | colaborador_id | CASCADE |
| public.treinamento_instancias | treinamento_instancias_instrutor_id_fkey | instrutor_id | NO ACTION |
| public.treinamento_participantes | treinamento_participantes_colaborador_id_fkey | colaborador_id | CASCADE |
| public.vales_alimentacao | vales_alimentacao_colaborador_id_fkey | colaborador_id | CASCADE |
| public.vales_transporte | vales_transporte_colaborador_id_fkey | colaborador_id | CASCADE |
| public.valores_campos_customizados | valores_campos_customizados_colaborador_id_fkey | colaborador_id | CASCADE |
| public.vinculos | vinculos_colaborador_id_fkey | colaborador_id | CASCADE |
| public.whatsapp_mensagens_logs | whatsapp_mensagens_logs_colaborador_id_fkey | colaborador_id | CASCADE |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| colaboradores_cpf_key | btree | cpf | sim | sim |  | `CREATE UNIQUE INDEX colaboradores_cpf_key ON public.colaboradores USING btree (cpf)` |
| colaboradores_empresa_bitrix_key | btree | empresa_id, bitrix_id | sim | sim | `(bitrix_id IS NOT NULL)` | `CREATE UNIQUE INDEX colaboradores_empresa_bitrix_key ON public.colaboradores USING btree (empresa_id, bitrix_id) WHERE (bitrix_id IS NOT NULL)` |
| colaboradores_empresa_cpf_key | btree | empresa_id, cpf | sim | sim |  | `CREATE UNIQUE INDEX colaboradores_empresa_cpf_key ON public.colaboradores USING btree (empresa_id, cpf)` |
| colaboradores_empresa_email_key | btree | empresa_id, email | sim | sim |  | `CREATE UNIQUE INDEX colaboradores_empresa_email_key ON public.colaboradores USING btree (empresa_id, email)` |
| colaboradores_empresa_matricula_key | btree | empresa_id, matricula | sim | sim |  | `CREATE UNIQUE INDEX colaboradores_empresa_matricula_key ON public.colaboradores USING btree (empresa_id, matricula)` |
| colaboradores_matricula_key | btree | matricula | sim | sim |  | `CREATE UNIQUE INDEX colaboradores_matricula_key ON public.colaboradores USING btree (matricula)` |
| colaboradores_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX colaboradores_pkey ON public.colaboradores USING btree (id)` |
| colaboradores_user_id_empresa_uniq | btree | user_id, empresa_id | sim | sim | `(user_id IS NOT NULL)` | `CREATE UNIQUE INDEX colaboradores_user_id_empresa_uniq ON public.colaboradores USING btree (user_id, empresa_id) WHERE (user_id IS NOT NULL)` |
| colaboradores_user_id_idx | btree | user_id | não | sim | `(user_id IS NOT NULL)` | `CREATE INDEX colaboradores_user_id_idx ON public.colaboradores USING btree (user_id) WHERE (user_id IS NOT NULL)` |
| idx_colab_supervisor | btree | supervisor_id | não | sim |  | `CREATE INDEX idx_colab_supervisor ON public.colaboradores USING btree (supervisor_id)` |
| idx_colaboradores_cargo_id | btree | cargo_id | não | sim | `(cargo_id IS NOT NULL)` | `CREATE INDEX idx_colaboradores_cargo_id ON public.colaboradores USING btree (cargo_id) WHERE (cargo_id IS NOT NULL)` |
| idx_colaboradores_categoria_trabalhador_id | btree | categoria_trabalhador_id | não | sim |  | `CREATE INDEX idx_colaboradores_categoria_trabalhador_id ON public.colaboradores USING btree (categoria_trabalhador_id)` |
| idx_colaboradores_centro_custo_id | btree | centro_custo_id | não | sim |  | `CREATE INDEX idx_colaboradores_centro_custo_id ON public.colaboradores USING btree (centro_custo_id)` |
| idx_colaboradores_cpf | btree | cpf | não | sim | `(cpf IS NOT NULL)` | `CREATE INDEX idx_colaboradores_cpf ON public.colaboradores USING btree (cpf) WHERE (cpf IS NOT NULL)` |
| idx_colaboradores_cpf_last4 | btree | cpf_last4 | não | sim | `(cpf_last4 IS NOT NULL)` | `CREATE INDEX idx_colaboradores_cpf_last4 ON public.colaboradores USING btree (cpf_last4) WHERE (cpf_last4 IS NOT NULL)` |
| idx_colaboradores_created_by | btree | created_by | não | sim |  | `CREATE INDEX idx_colaboradores_created_by ON public.colaboradores USING btree (created_by)` |
| idx_colaboradores_dep_cargo | btree | empresa_id, departamento, cargo | não | sim |  | `CREATE INDEX idx_colaboradores_dep_cargo ON public.colaboradores USING btree (empresa_id, departamento, cargo)` |
| idx_colaboradores_empregador_id | btree | empregador_id | não | sim | `(empregador_id IS NOT NULL)` | `CREATE INDEX idx_colaboradores_empregador_id ON public.colaboradores USING btree (empregador_id) WHERE (empregador_id IS NOT NULL)` |
| idx_colaboradores_empresa | btree | empresa_id | não | sim |  | `CREATE INDEX idx_colaboradores_empresa ON public.colaboradores USING btree (empresa_id)` |
| idx_colaboradores_empresa_ativos | btree | empresa_id, created_at | não | sim | `(status = 'ativo'::status_colaborador)` | `CREATE INDEX idx_colaboradores_empresa_ativos ON public.colaboradores USING btree (empresa_id, created_at DESC) WHERE (status = 'ativo'::status_colaborador)` |
| idx_colaboradores_empresa_created | btree | empresa_id, created_at | não | sim |  | `CREATE INDEX idx_colaboradores_empresa_created ON public.colaboradores USING btree (empresa_id, created_at DESC)` |
| idx_colaboradores_empresa_pk | btree | empresa_id, id | não | sim |  | `CREATE INDEX idx_colaboradores_empresa_pk ON public.colaboradores USING btree (empresa_id, id)` |
| idx_colaboradores_empresa_status | btree | empresa_id, status | não | sim |  | `CREATE INDEX idx_colaboradores_empresa_status ON public.colaboradores USING btree (empresa_id, status)` |
| idx_colaboradores_empresa_status_admissao | btree | empresa_id, status, data_admissao | não | sim | `(status = 'ativo'::status_colaborador)` | `CREATE INDEX idx_colaboradores_empresa_status_admissao ON public.colaboradores USING btree (empresa_id, status, data_admissao DESC) WHERE (status = 'ativo'::status_colaborador)` |
| idx_colaboradores_genero_documento_id | btree | genero_documento_id | não | sim |  | `CREATE INDEX idx_colaboradores_genero_documento_id ON public.colaboradores USING btree (genero_documento_id)` |
| idx_colaboradores_gestor_ferias_id | btree | gestor_ferias_id | não | sim |  | `CREATE INDEX idx_colaboradores_gestor_ferias_id ON public.colaboradores USING btree (gestor_ferias_id)` |
| idx_colaboradores_jornada_id | btree | jornada_id | não | sim | `(jornada_id IS NOT NULL)` | `CREATE INDEX idx_colaboradores_jornada_id ON public.colaboradores USING btree (jornada_id) WHERE (jornada_id IS NOT NULL)` |
| idx_colaboradores_local_trabalho_id | btree | local_trabalho_id | não | sim |  | `CREATE INDEX idx_colaboradores_local_trabalho_id ON public.colaboradores USING btree (local_trabalho_id)` |
| idx_colaboradores_nacionalidade_id | btree | nacionalidade_id | não | sim |  | `CREATE INDEX idx_colaboradores_nacionalidade_id ON public.colaboradores USING btree (nacionalidade_id)` |
| idx_colaboradores_tipo_pagamento_id | btree | tipo_pagamento_id | não | sim |  | `CREATE INDEX idx_colaboradores_tipo_pagamento_id ON public.colaboradores USING btree (tipo_pagamento_id)` |
| idx_colaboradores_tipo_salario_id | btree | tipo_salario_id | não | sim |  | `CREATE INDEX idx_colaboradores_tipo_salario_id ON public.colaboradores USING btree (tipo_salario_id)` |
| ux_colaboradores_cpf_hash | btree | cpf_hash | sim | sim | `(cpf_hash IS NOT NULL)` | `CREATE UNIQUE INDEX ux_colaboradores_cpf_hash ON public.colaboradores USING btree (cpf_hash) WHERE (cpf_hash IS NOT NULL)` |


## Policies (RLS)

### `colaboradores_rh_manage`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `pode_gerir_rh(empresa_id)` |
| WITH CHECK | `pode_gerir_rh(empresa_id)` |

### `colaboradores_self_read`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(user_id = auth.uid())` |
| WITH CHECK |  |

### `colaboradores_time_read`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `pode_gerir_rh(empresa_id)` |
| WITH CHECK |  |

### `dp_reader_select`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | dp_reader |
| USING | `true` |
| WITH CHECK |  |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| audit_colaboradores | AFTER | INSERT OR DELETE OR UPDATE | ROW | enabled | public.log_audit_change |
| tr_audit_colaboradores | AFTER | INSERT OR DELETE OR UPDATE | ROW | enabled | public.process_audit_log |
| tr_auto_start_workflow_on_hiring | AFTER | INSERT | ROW | enabled | public.fn_start_workflow_on_colaborador_create |
| tr_increment_version_colab | BEFORE | UPDATE | ROW | enabled | public.increment_version |
| trg_audit_delete_colaboradores | BEFORE | DELETE | ROW | enabled | public.audit_delete_operation |
| trg_chefia_acompanha_cargo | AFTER | INSERT OR DELETE OR UPDATE | ROW | enabled | public.fn_chefia_acompanha_cargo |
| trg_colab_cpf_hash | BEFORE | INSERT OR UPDATE | ROW | enabled | public.fn_colab_cpf_hash |
| trg_colaborador_cargo_historico | AFTER | INSERT OR UPDATE | ROW | enabled | public.fn_colaborador_cargo_historico |
| trg_colaborador_conclui_cadastro | BEFORE | UPDATE | ROW | enabled | public.fn_colaborador_conclui_cadastro |
| trg_colaborador_liga_cargo | BEFORE | INSERT OR UPDATE | ROW | enabled | public.fn_colaborador_liga_cargo |
| trg_colaborador_teste_protege | BEFORE | INSERT OR DELETE OR UPDATE | ROW | enabled | public.fn_colaborador_teste_protege |
| trg_colaborador_vinculo_protegido | BEFORE | INSERT OR UPDATE | ROW | enabled | public.fn_colaborador_vinculo_protegido |
| trg_colaboradores_publicar_evento | AFTER | INSERT OR DELETE OR UPDATE | ROW | enabled | public.colaboradores_publicar_evento |
| trg_comissao_colaborador_publicar | AFTER | INSERT OR UPDATE | ROW | enabled | public.fn_comissao_colaborador_publicar |
| trg_prevent_empty_empresa_colaboradores | BEFORE | INSERT OR UPDATE | ROW | enabled | public.prevent_empty_empresa_id |
| update_colaboradores_updated_at | BEFORE | UPDATE | ROW | enabled | public.update_updated_at_column |
| zz_exclusao_logica | BEFORE | DELETE | ROW | enabled | public.arquivar_registro_excluido |
| zz_exclusao_logica_barrada | BEFORE | DELETE | ROW | enabled | public.barrar_exclusao_cadastro_principal |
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
| cargo | dp_reader | SELECT |
| cargo_id | dp_reader | SELECT |
| data_admissao | dp_reader | SELECT |
| data_desligamento | dp_reader | SELECT |
| departamento | dp_reader | SELECT |
| email | dp_reader | SELECT |
| email_corporativo | dp_reader | SELECT |
| id | dp_reader | SELECT |
| matricula | dp_reader | SELECT |
| nome_completo | dp_reader | SELECT |
| nome_social | dp_reader | SELECT |
| status | dp_reader | SELECT |
| updated_at | dp_reader | SELECT |
