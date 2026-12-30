-- Remove o residuo estrutural do Bitrix24 (RB-206, etapa final da substituicao).
--
-- O QUE JA FOI FEITO ANTES: a edge `sincronizar-bitrix` responde 410
-- `INTEGRACAO_DESCONTINUADA` desde o corte do RB-206; colaboradores sao
-- cadastrados em `/colaboradores`, `/cargos`, `/departamentos` e importados por
-- `/importacao`. O sinônimo `integracao` segue respondendo a chamadores antigos.
-- MEDIDO (canonico `frjbfeamybqsejlvmqbl`, `canonical-sql-diag.yml`, read-only,
-- 22/12/2026 -- ver docs/bitrix24/INVENTARIO-SUBSTITUICAO.md):
--   bitrix24_config                  -> 0 linhas
--   bitrix24_sync_logs               -> 0 linhas
--   colaboradores.bitrix_id          -> 0 de 16 preenchidos
--   colaboradores.bitrix_sync_status -> 0 de 16 preenchidos
--   colaboradores.bitrix_ultima_sync -> 0 de 16 preenchidos
--   funcoes, cron e chamadores com `bitrix` -> 0
-- Nao ha dado a migrar: as tabelas e as colunas estao vazias e nunca foram
-- escritas por caminho ativo (o log e append-only por dois gatilhos e nenhum
-- codigo faz INSERT nele).
--
-- O QUE ESTA MIGRATION FAZ, NESTA ORDEM:
--   1. apaga a linha de retencao `bitrix24_sync_logs` em `config_retencao`
--      (criada pela 20261207105000). O sidecar daquela migration exige que toda
--      tabela acionada em `config_retencao` EXISTA (assercao 5); deixar a linha
--      e dropar a tabela reprovaria o gate canonico.
--   2. `DROP TABLE public.bitrix24_sync_logs` (arrasta os 2 gatilhos
--      `trg_bitrix24_sync_logs_no_*`, a pkey, as 3 policies e os grants).
--   3. `DROP TABLE public.bitrix24_config` (arrasta a pkey, a policy e os grants).
--   4. recria `public.v_colaboradores_pii_projetada` SEM as 3 colunas
--      `bitrix_*`: a view projeta coluna a coluna a partir de `colaboradores`, e
--      DROP COLUMN em tabela com view dependente falha. Nenhum chamador no
--      `src/` le `bitrix_*` pela view (`grep -rn 'bitrix_' src/` = so
--      `tableColumns.ts`), entao o contrato do front nao muda.
--   5. `ALTER TABLE public.colaboradores DROP COLUMN bitrix_id,
--      bitrix_sync_status, bitrix_ultima_sync` (RESTRICT, nao CASCADE: se
--      sobrou dependencia, o gate reprova em vez de derrubar objeto em silencio).
--
-- NAO REMOVE `timeman_ultima_sync`/`timeman_ultimo_status`: apesar do nome,
-- sao residuo do modulo de ponto do Bitrix24 e NAO estao no inventario RB-206;
-- sai numa etapa propria depois de decisao sobre o ponto.
--
-- IDEMPOTENTE: cada passo e condicional, entao rodar duas vezes nao muda nada e
-- o `canonical-migrations.yml` pode reaplicar o lote inteiro depois de um merge.
--
-- REVERSIVEL PELO DDDL ANTIGO: as definicoes originais estao em
-- `supabase/baseline/20260831_canonical/canonical_schema.sql` (linhas 11168-11219,
-- 18550-18556, 24547-24551, 28140-29764, 34599-34615) e a implementacao
-- historica em `supabase/functions/sincronizar-bitrix/_legado/`.


-- ---------------------------------------------------------------------------
-- 1. Retencao: apagar a linha que aponta para a tabela
-- ---------------------------------------------------------------------------
DO $rm$
BEGIN
  -- 1. Linha de retencao orfa. `config_retencao` existe desde a 20260724130000;
  --    a guarda por to_regclass cobre ambiente que nunca aplicou aquela etapa.
  IF to_regclass('public.config_retencao') IS NOT NULL THEN
    DELETE FROM public.config_retencao WHERE tabela = 'bitrix24_sync_logs';
  END IF;
END
$rm$;


-- ---------------------------------------------------------------------------
-- 2. Tabela de log de sincronismo (0 linhas)
-- ---------------------------------------------------------------------------
DO $rm$
BEGIN
  -- 2. Log de sincronismo. append-only: os 2 gatilhos saem junto com a tabela.
  IF to_regclass('public.bitrix24_sync_logs') IS NOT NULL THEN
    DROP TABLE public.bitrix24_sync_logs;
  END IF;
END
$rm$;


-- ---------------------------------------------------------------------------
-- 3. Tabela de configuracao (0 linhas)
-- ---------------------------------------------------------------------------
DO $rm$
BEGIN
  -- 3. Configuracao do sincronismo (webhook_url, agenda, flags de sync).
  -- Ordem importa. Com a tabela viva, a sequence tem nextval preso nela e o
  -- DROP SEQUENCE morre ("default value ... depends on sequence"). Depois do
  -- DROP TABLE a sequence normalmente ja saiu junto, mesmo quando o dono e
  -- outro (em producao ela e do supabase_admin e o DDL roda como postgres).
  -- Sobra so o caso em que ela existe solta; ai o DROP pode barrar em
  -- "must be owner", que nao e defeito desta remocao e nao pode derrubar o
  -- resto do script -- por isso o EXCEPTION so nesta limpeza.
  IF to_regclass('public.bitrix24_config') IS NOT NULL THEN
    DROP TABLE public.bitrix24_config;
  END IF;
  IF to_regclass('public.bitrix24_config_id_seq') IS NOT NULL THEN
    BEGIN
      EXECUTE 'DROP SEQUENCE public.bitrix24_config_id_seq';
    EXCEPTION WHEN insufficient_privilege THEN
      RAISE NOTICE 'bitrix24_config_id_seq e de outro dono; fica para o dono remover';
    END;
  END IF;
END
$rm$;


-- ---------------------------------------------------------------------------
-- 4. View de PII: recriar sem as colunas do Bitrix24
-- ---------------------------------------------------------------------------
DO $rm$
DECLARE
  v_reconstruir boolean;
BEGIN
  -- Se as colunas JA sairam mas a view ficou (segunda passada), o DROP VIEW
  -- tem de acontecer mesmo assim: com a view de pe o ADD COLUMN IF NOT EXISTS
  -- de uma reaplicacao le `bitrix_id` como ambiguo.
  IF to_regclass('public.v_colaboradores_pii_projetada') IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM information_schema.columns
              WHERE table_schema = 'public' AND table_name = 'colaboradores'
                AND column_name = 'bitrix_id') THEN
    DROP VIEW public.v_colaboradores_pii_projetada;
  END IF;
  -- Recria a view quando ela projeta as colunas bitrix_* ou quando ela nao
  -- existe mais (CREATE OR REPLACE falhou na passada anterior por causa das
  -- colunas removidas). A condicao olha a propria view, nao a tabela, para
  -- cobrir a primeira e a segunda passada.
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
    DROP VIEW public.v_colaboradores_pii_projetada;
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
      '20261223120000 sem as colunas bitrix_*.';
  END IF;
END
$rm$;


-- ---------------------------------------------------------------------------
-- 5. Tabela colaboradores: remover as 3 colunas de vinculo
-- ---------------------------------------------------------------------------
DO $rm$
BEGIN
  -- 5. Colunas de vinculo: 0 de 16 preenchidas. RESTRICT de proposito.
  IF EXISTS (SELECT 1 FROM information_schema.columns
              WHERE table_schema = 'public' AND table_name = 'colaboradores'
                AND column_name = 'bitrix_id') THEN
    ALTER TABLE public.colaboradores
      DROP COLUMN bitrix_id,
      DROP COLUMN bitrix_sync_status,
      DROP COLUMN bitrix_ultima_sync;
  END IF;
END
$rm$;


-- Comentario da tabela: registra no catalogo por que o objeto sumiu, para
-- quem abrir o banco em 2027 nao recriar por engano.
COMMENT ON TABLE public.colaboradores IS
  'Origem dos colaboradores: cadastro direto no DP (RB-206). As colunas bitrix_* e as tabelas bitrix24_* foram removidas em 20261223120000.';
