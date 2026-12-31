-- Encerra o USO do residuo do Bitrix24, mas NAO apaga nada (RB-206, etapa final).
--
-- REGRA DO DONO (30/12/2026, aplicada depois da revisao desta PR): nunca apagar
-- tabela nem coluna, mesmo vazia. A versao anterior deste arquivo derrubava
-- `bitrix24_config`, `bitrix24_sync_logs` (e a sequence) e as 3 colunas
-- `bitrix_*` de `colaboradores`. Agora o objeto fica no banco e o que muda e o
-- USO: a edge `sincronizar-bitrix` continua respondendo 410
-- `INTEGRACAO_DESCONTINUADA`, a linha de retencao do log vira no-op e a view de
-- PII para de projetar as 3 colunas mortas.
--
-- O QUE JA FOI FEITO ANTES: colaboradores sao cadastrados em `/colaboradores`,
-- `/cargos`, `/departamentos` e importados por `/importacao`. O sinonimo
-- `integracao` segue respondendo a chamadores antigos.
-- MEDIDO (canonico `frjbfeamybqsejlvmqbl`, `canonical-sql-diag.yml`, read-only,
-- 22/12/2026 -- ver docs/bitrix24/INVENTARIO-SUBSTITUICAO.md):
--   bitrix24_config                  -> 0 linhas
--   bitrix24_sync_logs               -> 0 linhas
--   colaboradores.bitrix_id          -> 0 de 16 preenchidos
--   colaboradores.bitrix_sync_status -> 0 de 16 preenchidos
--   colaboradores.bitrix_ultima_sync -> 0 de 16 preenchidos
--   funcoes, cron e chamadores com `bitrix` -> 0
--
-- O QUE ESTA MIGRATION FAZ, NESTA ORDEM:
--   1. `config_retencao` deixa de varrer `bitrix24_sync_logs`: `ativo = false`
--      e `legal_hold = true` (nenhuma purga volta a tocar a tabela, nem se
--      alguem reativar sem ler). A linha NAO e apagada: `dias` continua com o
--      valor original e o CHECK `dias >= 1` segue valido. O sidecar da
--      20261207105000 (assercao 5) exige que toda tabela citada exista -- e
--      ela continua existindo.
--   2. Comenta as tabelas, a sequence e as 3 colunas do Bitrix24 marcando o
--      objeto como morto (quem abrir o banco em 2027 nao recria por engano nem
--      "conserta" os dados).
--   3. Recria `public.v_colaboradores_pii_projetada` SEM projetar as 3 colunas
--      `bitrix_*` -- a view projeta coluna a coluna, entao basta a lista nova.
--      As colunas continuam em `colaboradores`, apenas fora do contrato de
--      leitura do front. Recriar a view (em vez de nao mexer) tambem realinha
--      qualquer ambiente que tenha ficado com a versao antiga.
--
-- NAO MEXE em `timeman_ultima_sync`/`timeman_ultimo_status`: apesar do nome,
-- sao residuo do modulo de ponto do Bitrix24 e NAO estao no inventario RB-206;
-- sai numa etapa propria depois de decisao sobre o ponto.
--
-- IDEMPOTENTE: cada passo e condicional ou reescreve o mesmo estado, entao
-- rodar duas vezes nao muda nada e o `canonical-migrations.yml` pode reaplicar
-- o lote inteiro depois de um merge.


-- ---------------------------------------------------------------------------
-- 1. Retencao: a tabela do log fica no banco, mas sai da varredura
-- ---------------------------------------------------------------------------
DO $rm$
BEGIN
  -- `config_retencao` existe desde a 20260724130000; a guarda por to_regclass
  -- cobre ambiente que nunca aplicou aquela etapa.
  IF to_regclass('public.config_retencao') IS NOT NULL THEN
    UPDATE public.config_retencao
       SET ativo = false,
           legal_hold = true
     WHERE tabela = 'bitrix24_sync_logs';
  END IF;
END
$rm$;


-- ---------------------------------------------------------------------------
-- 2. Catalogo: marcar o residuo como morto, sem remover
-- ---------------------------------------------------------------------------
DO $rm$
BEGIN
  IF to_regclass('public.bitrix24_config') IS NOT NULL THEN
    COMMENT ON TABLE public.bitrix24_config IS
      'RESIDUO MORTO desde 20261223120000 (RB-206): integracao Bitrix24 descontinuada. '
      'Preservada por regra do dono (nao apagar tabela nem coluna). Nenhum codigo '
      'le ou escreve; a edge sincronizar-bitrix responde 410.';
  END IF;
  IF to_regclass('public.bitrix24_sync_logs') IS NOT NULL THEN
    COMMENT ON TABLE public.bitrix24_sync_logs IS
      'RESIDUO MORTO desde 20261223120000 (RB-206): trilha da integracao Bitrix24 '
      'descontinuada. Append-only preservado, sem novas gravacoes e fora da varredura '
      'de retencao (config_retencao.ativo = false).';
  END IF;
  IF to_regclass('public.bitrix24_config_id_seq') IS NOT NULL THEN
    COMMENT ON SEQUENCE public.bitrix24_config_id_seq IS
      'RESIDUO MORTO desde 20261223120000 (RB-206): sequencia de bitrix24_config, '
      'preservada por regra do dono.';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_attribute
              WHERE attrelid = 'public.colaboradores'::regclass
                AND attname = 'bitrix_id' AND NOT attisdropped) THEN
    COMMENT ON COLUMN public.colaboradores.bitrix_id IS
      'RESIDUO MORTO desde 20261223120000 (RB-206): vinculo com o Bitrix24 descontinuado. '
      'Preservada por regra do dono; fora de v_colaboradores_pii_projetada.';
    COMMENT ON COLUMN public.colaboradores.bitrix_sync_status IS
      'RESIDUO MORTO desde 20261223120000 (RB-206): status do sync do Bitrix24 descontinuado. '
      'Preservada por regra do dono; fora de v_colaboradores_pii_projetada.';
    COMMENT ON COLUMN public.colaboradores.bitrix_ultima_sync IS
      'RESIDUO MORTO desde 20261223120000 (RB-206): data do ultimo sync do Bitrix24 '
      'descontinuado. Preservada por regra do dono; fora de v_colaboradores_pii_projetada.';
  END IF;
END
$rm$;


-- ---------------------------------------------------------------------------
-- 3. View de PII: deixar de projetar as colunas do Bitrix24
-- ---------------------------------------------------------------------------
DO $rm$
DECLARE
  v_reconstruir boolean;
BEGIN
  -- Recria a view quando ela projeta as colunas bitrix_* ou quando a versao
  -- vigente nao bate com a lista abaixo (ambiente que nunca aplicou nenhuma
  -- das duas). Recriar a partir do zero tambem realinha a view se alguem
  -- tiver rodado o rollback antigo, que a remontava com as 3 colunas.
  v_reconstruir := to_regclass('public.v_colaboradores_pii_projetada') IS NULL;
  IF NOT v_reconstruir THEN
    SELECT EXISTS (SELECT 1 FROM pg_attribute a
                    WHERE a.attrelid = to_regclass('public.v_colaboradores_pii_projetada')
                      AND a.attname LIKE 'bitrix%') INTO v_reconstruir;
  END IF;
  IF v_reconstruir THEN
    -- CREATE OR REPLACE VIEW nao pode REMOVER coluna (erro 42P16
    -- "cannot drop columns from view"), entao dropa e recria. As permissoes
    -- da view sao regravadas logo abaixo com o mesmo GRANT da 20261203330000.
    -- DROP VIEW falha quando outro objeto (policy, view ou funcao) depende da
    -- view; CASCADE derruba esse dependente junto e o banco o reconstroi na
    -- propria execucao (o repositorio tem uma migration que a remonta logo
    -- depois). Sem CASCADE a migration parava aqui e a view seguia com bitrix_*.
    DROP VIEW IF EXISTS public.v_colaboradores_pii_projetada CASCADE;
    EXECUTE $view$
  CREATE VIEW public.v_colaboradores_pii_projetada
  WITH (security_invoker = true, security_barrier = true)
  AS
  SELECT
    -- Todas as colunas da tabela, com a mesma forma (o front nao muda de
    -- contrato). As tres colunas sensiveis saem projetadas por papel e mudam de
    -- nome (`*_proj`): um leitor que pedir `cpf` por engano recebe erro, nunca
    -- um CPF completo. A expressao e repetida em cada ramo de proposito -- uma
    -- CTE com o booleano calculado seria inlinada e o ramo perdido sob
    -- security_barrier.
    c."agencia" AS agencia, c."aposentado" AS aposentado, c."bairro" AS bairro, c."banco_codigo" AS banco_codigo, c."banco_nome" AS banco_nome, c."cargo" AS cargo, c."cargo_confianca" AS cargo_confianca, c."cargo_id" AS cargo_id, c."categoria_trabalhador" AS categoria_trabalhador, c."categoria_trabalhador_id" AS categoria_trabalhador_id, c."cbo" AS cbo, c."celular" AS celular, c."centro_custo" AS centro_custo, c."centro_custo_id" AS centro_custo_id, c."cep" AS cep, c."certificado_reservista" AS certificado_reservista, c."cidade" AS cidade, c."cipa" AS cipa, c."cnh_categoria" AS cnh_categoria, c."cnh_data_emissao" AS cnh_data_emissao, c."cnh_numero" AS cnh_numero, c."cnh_validade" AS cnh_validade, c."codigo_firebird" AS codigo_firebird, c."complemento" AS complemento, c."conjuge_cpf" AS conjuge_cpf, c."conjuge_data_nascimento" AS conjuge_data_nascimento, c."conjuge_nome" AS conjuge_nome, c."conjuge_telefone" AS conjuge_telefone, c."conselho_profissional" AS conselho_profissional, c."conta" AS conta, CASE
        -- Sem sessao (service_role, cron, borda) nao ha papel a projetar:
        -- esses caminhos ja sao privilegiados e leem integral.
        WHEN auth.uid() IS NULL THEN c.cpf
        WHEN public.pode_gerir_rh(c.empresa_id) THEN c.cpf
        WHEN c.user_id = auth.uid() THEN c.cpf
        ELSE COALESCE('***.***.**-' || c.cpf_last4, '***.***.**-****')
      END AS cpf_proj, c."cpf_hash" AS cpf_hash, c."cpf_last4" AS cpf_last4, c."created_at" AS created_at, c."created_by" AS created_by, c."ctps_data_emissao" AS ctps_data_emissao, c."ctps_numero" AS ctps_numero, c."ctps_serie" AS ctps_serie, c."ctps_uf" AS ctps_uf, c."cursos_certificacoes" AS cursos_certificacoes, c."data_admissao" AS data_admissao, c."data_chegada_pais" AS data_chegada_pais, c."data_desligamento" AS data_desligamento, c."data_exame_admissional" AS data_exame_admissional, c."data_nascimento" AS data_nascimento, c."data_saida_pais" AS data_saida_pais, c."data_senioridade" AS data_senioridade, c."departamento" AS departamento, c."email" AS email, c."email_corporativo" AS email_corporativo, c."email_pessoal" AS email_pessoal, c."empresa_id" AS empresa_id, c."escolaridade" AS escolaridade, c."estado_civil" AS estado_civil, c."etnia" AS etnia, c."expatriado" AS expatriado, c."experiencia_fim_1" AS experiencia_fim_1, c."experiencia_fim_2" AS experiencia_fim_2, c."experiencia_tipo" AS experiencia_tipo, c."face_id" AS face_id, c."facebook" AS facebook, c."formacao" AS formacao, c."foto_referencia_url" AS foto_referencia_url, c."foto_url" AS foto_url, c."genero_documento_id" AS genero_documento_id, c."gestor_ferias_id" AS gestor_ferias_id, c."horario_entrada" AS horario_entrada, c."horario_saida" AS horario_saida, c."id" AS id, c."identidade_genero" AS identidade_genero, c."identificador_tipo" AS identificador_tipo, c."identificador_validade" AS identificador_validade, c."inscricao_orgao_classe" AS inscricao_orgao_classe, c."instagram" AS instagram, c."intervalo_minutos" AS intervalo_minutos, c."jornada_horas_mensais" AS jornada_horas_mensais, c."jornada_semanal" AS jornada_semanal, c."linkedin" AS linkedin, c."local_trabalho" AS local_trabalho, c."local_trabalho_id" AS local_trabalho_id, c."logradouro" AS logradouro, c."matricula" AS matricula, c."moeda" AS moeda, c."moeda_base" AS moeda_base, c."nacionalidade" AS nacionalidade, c."nacionalidade_id" AS nacionalidade_id, c."naturalidade_cidade" AS naturalidade_cidade, c."naturalidade_uf" AS naturalidade_uf, c."nome_completo" AS nome_completo, c."nome_mae" AS nome_mae, c."nome_nascimento" AS nome_nascimento, c."nome_pai" AS nome_pai, c."nome_social" AS nome_social, c."numero" AS numero, c."observacoes" AS observacoes, c."pais_nascimento" AS pais_nascimento, c."pais_origem" AS pais_origem, c."pais_residencia_fiscal" AS pais_residencia_fiscal, CASE
        -- Sem sessao (service_role, cron, borda) nao ha papel a projetar:
        -- esses caminhos ja sao privilegiados e leem integral.
        WHEN auth.uid() IS NULL THEN c.pis_pasep
        WHEN public.pode_gerir_rh(c.empresa_id) THEN c.pis_pasep
        WHEN c.user_id = auth.uid() THEN c.pis_pasep
        ELSE COALESCE('******' || right(regexp_replace(c.pis_pasep, '\D', '', 'g'), 4), '***********')
      END AS pis_proj, c."pix_chave" AS pix_chave, c."pix_tipo" AS pix_tipo, c."primeiro_emprego" AS primeiro_emprego, c."pronomes" AS pronomes, c."regime_fiscal_especial" AS regime_fiscal_especial, c."reservista" AS reservista, c."reservista_ra" AS reservista_ra, c."reservista_serie" AS reservista_serie, c."rg" AS rg, c."rg_data_emissao" AS rg_data_emissao, c."rg_data_validade" AS rg_data_validade, c."rg_orgao_emissor" AS rg_orgao_emissor, c."rg_uf" AS rg_uf, CASE
        -- Sem sessao (service_role, cron, borda) nao ha papel a projetar:
        -- esses caminhos ja sao privilegiados e leem integral.
        WHEN auth.uid() IS NULL THEN c.salario_base
        WHEN public.pode_gerir_rh(c.empresa_id) THEN c.salario_base
        WHEN c.user_id = auth.uid() THEN c.salario_base
        ELSE NULL::numeric
      END AS salario_proj, c."seguro_desemprego" AS seguro_desemprego, c."sexo" AS sexo, c."status" AS status, c."supervisor_id" AS supervisor_id, c."telefone" AS telefone, c."telefone_residencial" AS telefone_residencial, c."tiktok" AS tiktok, c."time_id" AS time_id, c."timeman_ultima_sync" AS timeman_ultima_sync, c."timeman_ultimo_status" AS timeman_ultimo_status, c."tipo_admissao" AS tipo_admissao, c."tipo_conta" AS tipo_conta, c."tipo_contrato" AS tipo_contrato, c."tipo_estabilidade" AS tipo_estabilidade, c."tipo_pagamento" AS tipo_pagamento, c."tipo_pagamento_id" AS tipo_pagamento_id, c."tipo_salario" AS tipo_salario, c."tipo_salario_descricao" AS tipo_salario_descricao, c."tipo_salario_id" AS tipo_salario_id, c."tipo_sanguineo" AS tipo_sanguineo, c."titulo_eleitor" AS titulo_eleitor, c."titulo_eleitor_uf" AS titulo_eleitor_uf, c."titulo_secao" AS titulo_secao, c."titulo_zona" AS titulo_zona, c."uf" AS uf, c."unidade" AS unidade, c."uniforme_calca" AS uniforme_calca, c."uniforme_calcado" AS uniforme_calcado, c."uniforme_camiseta" AS uniforme_camiseta, c."updated_at" AS updated_at, c."user_id" AS user_id, c."version" AS version, c."whatsapp" AS whatsapp
  FROM public.colaboradores c;
    $view$;
    REVOKE ALL ON public.v_colaboradores_pii_projetada FROM PUBLIC, anon;
    GRANT SELECT ON public.v_colaboradores_pii_projetada TO authenticated, service_role;
    COMMENT ON VIEW public.v_colaboradores_pii_projetada IS
      'QA-052: colaboradores com CPF/PIS/salario projetados por papel. RH ou o '
      'proprio colaborador veem completo; os demais veem cpf_last4, ultimos 4 do '
      'PIS e salario NULL. As colunas projetadas sao cpf_proj, pis_proj e '
      'salario_proj; todas as demais mantem nome e tipo. Recriada pela '
      '20261223120000 deixando bitrix_* fora da projecao (as colunas seguem '
      'na tabela como residuo morto).';
  END IF;
END
$rm$;


-- Comentario da tabela: registra no catalogo que o residuo ficou parado, para
-- quem abrir o banco em 2027 nao reativar nem apagar por engano.
COMMENT ON TABLE public.colaboradores IS
  'Origem dos colaboradores: cadastro direto no DP (RB-206). As colunas bitrix_* e as tabelas bitrix24_* ficaram como residuo morto (preservadas por regra do dono, sem uso) desde 20261223120000.';
