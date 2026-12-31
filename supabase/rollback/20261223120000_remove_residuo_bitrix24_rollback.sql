-- Desfazer de 20261223120000_remove_residuo_bitrix24.sql
--
-- A migration NAO apaga tabela, coluna, sequence nem policy (regra do dono,
-- 30/12/2026). Ela so encerra o USO do residuo:
--   1. `config_retencao` para de varrer `bitrix24_sync_logs` (ativo=false,
--      legal_hold=true);
--   2. tabelas, sequence e colunas bitrix_* ganham comentario de "RESIDUO
--      MORTO" no catalogo;
--   3. `v_colaboradores_pii_projetada` deixa de projetar as 3 colunas bitrix_*.
--
-- Este desfazer devolve exatamente esses tres efeitos e mais nada: a retencao
-- volta a varrer o log, os comentarios de residuo saem e a view volta a
-- projetar as colunas na posicao original (attnum 71-73). E idempotente e roda
-- inteiro numa transacao.

BEGIN;

\set ON_ERROR_STOP on

-- 1. Retencao: a linha nunca saiu do lugar, so estava parada.
DO $undo$
BEGIN
  IF to_regclass('public.config_retencao') IS NOT NULL THEN
    UPDATE public.config_retencao
       SET ativo = true,
           legal_hold = false
     WHERE tabela = 'bitrix24_sync_logs';
  END IF;
END
$undo$;

-- 2. Catalogo: tirar as marcas de residuo morto.
DO $undo$
BEGIN
  IF to_regclass('public.bitrix24_config') IS NOT NULL THEN
    COMMENT ON TABLE public.bitrix24_config IS NULL;
  END IF;
  IF to_regclass('public.bitrix24_sync_logs') IS NOT NULL THEN
    COMMENT ON TABLE public.bitrix24_sync_logs IS NULL;
  END IF;
  IF to_regclass('public.bitrix24_config_id_seq') IS NOT NULL THEN
    COMMENT ON SEQUENCE public.bitrix24_config_id_seq IS NULL;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_attribute
              WHERE attrelid = 'public.colaboradores'::regclass
                AND attname = 'bitrix_id' AND NOT attisdropped) THEN
    COMMENT ON COLUMN public.colaboradores.bitrix_id IS NULL;
    COMMENT ON COLUMN public.colaboradores.bitrix_sync_status IS NULL;
    COMMENT ON COLUMN public.colaboradores.bitrix_ultima_sync IS NULL;
  END IF;
  COMMENT ON TABLE public.colaboradores IS NULL;
END
$undo$;

-- 3. View de PII: corpo identico ao da 20261203330000, com as 3 colunas de
--    volta. DROP + CREATE porque a view nao recebe coluna no meio.
DROP VIEW IF EXISTS public.v_colaboradores_pii_projetada;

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
  c."agencia" AS agencia, c."aposentado" AS aposentado, c."bairro" AS bairro, c."banco_codigo" AS banco_codigo, c."banco_nome" AS banco_nome, c."bitrix_id" AS bitrix_id, c."bitrix_sync_status" AS bitrix_sync_status, c."bitrix_ultima_sync" AS bitrix_ultima_sync, c."cargo" AS cargo, c."cargo_confianca" AS cargo_confianca, c."cargo_id" AS cargo_id, c."categoria_trabalhador" AS categoria_trabalhador, c."categoria_trabalhador_id" AS categoria_trabalhador_id, c."cbo" AS cbo, c."celular" AS celular, c."centro_custo" AS centro_custo, c."centro_custo_id" AS centro_custo_id, c."cep" AS cep, c."certificado_reservista" AS certificado_reservista, c."cidade" AS cidade, c."cipa" AS cipa, c."cnh_categoria" AS cnh_categoria, c."cnh_data_emissao" AS cnh_data_emissao, c."cnh_numero" AS cnh_numero, c."cnh_validade" AS cnh_validade, c."codigo_firebird" AS codigo_firebird, c."complemento" AS complemento, c."conjuge_cpf" AS conjuge_cpf, c."conjuge_data_nascimento" AS conjuge_data_nascimento, c."conjuge_nome" AS conjuge_nome, c."conjuge_telefone" AS conjuge_telefone, c."conselho_profissional" AS conselho_profissional, c."conta" AS conta, CASE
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

REVOKE ALL ON public.v_colaboradores_pii_projetada FROM PUBLIC, anon;
GRANT SELECT ON public.v_colaboradores_pii_projetada TO authenticated, service_role;

COMMIT;
