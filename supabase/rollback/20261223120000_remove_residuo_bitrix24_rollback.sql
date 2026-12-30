BEGIN;

-- 1. Colunas de colaboradores ---------------------------------------------
-- A view depende dessas colunas: ela sai primeiro (senao o banco le a coluna
-- como ambigua nos dois lados do DROP TABLE).
DROP VIEW IF EXISTS public.v_colaboradores_pii_projetada;
ALTER TABLE public.colaboradores ADD COLUMN IF NOT EXISTS bitrix_id VARCHAR(50);
ALTER TABLE public.colaboradores ADD COLUMN IF NOT EXISTS bitrix_sync_status VARCHAR(50);
ALTER TABLE public.colaboradores ADD COLUMN IF NOT EXISTS bitrix_ultima_sync TIMESTAMP WITH TIME ZONE;

CREATE UNIQUE INDEX IF NOT EXISTS colaboradores_empresa_bitrix_key
  ON public.colaboradores USING btree (empresa_id, bitrix_id) WHERE (bitrix_id IS NOT NULL);

-- 2. Tabelas -----------------------------------------------------------------
-- A migration nao leva a sequence original junto (dono supabase_admin), entao
-- ela continua no banco. Um SERIAL comum NAO a reaproveita: o Postgres pula
-- para bitrix24_config_id_seq1 e o desfazer deixaria de devolver o original.
-- Por isso a tabela nasce com id integer e a sequence original e adotada.
DROP TABLE IF EXISTS public.bitrix24_config;
DROP SEQUENCE IF EXISTS public.bitrix24_config_id_seq1 CASCADE;
DO $blk$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
                  WHERE n.nspname = 'public' AND c.relname = 'bitrix24_config_id_seq') THEN
    EXECUTE 'CREATE SEQUENCE public.bitrix24_config_id_seq AS integer';
  END IF;
END
$blk$;

CREATE TABLE public.bitrix24_config (
  id INTEGER NOT NULL PRIMARY KEY DEFAULT nextval('public.bitrix24_config_id_seq'::regclass),
  habilitado BOOLEAN DEFAULT FALSE,
  intervalo_minutos INTEGER DEFAULT 60,
  horario_inicio VARCHAR(5),
  horario_fim VARCHAR(5),
  dias_semana INTEGER[],
  sync_colaboradores BOOLEAN DEFAULT TRUE,
  sync_departamentos BOOLEAN DEFAULT TRUE,
  sync_cargos BOOLEAN DEFAULT FALSE,
  notificar_erros BOOLEAN DEFAULT TRUE,
  notificar_sucesso BOOLEAN DEFAULT FALSE,
  max_tentativas INTEGER DEFAULT 3,
  ultima_execucao TIMESTAMP WITH TIME ZONE,
  proxima_execucao TIMESTAMP WITH TIME ZONE,
  webhook_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.bitrix24_sync_logs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  tipo VARCHAR(50) NOT NULL,
  direcao VARCHAR(50) NOT NULL,
  registros_processados INTEGER DEFAULT 0,
  registros_sucesso INTEGER DEFAULT 0,
  registros_erro INTEGER DEFAULT 0,
  sucesso INTEGER DEFAULT 0,
  erros INTEGER DEFAULT 0,
  conflitos INTEGER DEFAULT 0,
  detalhes JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE public.bitrix24_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bitrix24_sync_logs ENABLE ROW LEVEL SECURITY;

-- 3. Gatilhos de trilha (append-only) ----------------------------------------
DROP TRIGGER IF EXISTS "trg_bitrix24_sync_logs_no_delete" ON public.bitrix24_sync_logs;
CREATE TRIGGER trg_bitrix24_sync_logs_no_delete BEFORE DELETE ON public.bitrix24_sync_logs FOR EACH ROW EXECUTE FUNCTION audit_log_append_only();
DROP TRIGGER IF EXISTS "trg_bitrix24_sync_logs_no_update" ON public.bitrix24_sync_logs;
CREATE TRIGGER trg_bitrix24_sync_logs_no_update BEFORE UPDATE ON public.bitrix24_sync_logs FOR EACH ROW EXECUTE FUNCTION audit_log_append_only();

-- 4. Regras de acesso --------------------------------------------------------
DROP POLICY IF EXISTS "Admins can manage bitrix24_config" ON public.bitrix24_config;
CREATE POLICY "Admins can manage bitrix24_config" ON public.bitrix24_config AS PERMISSIVE FOR ALL TO authenticated USING (is_admin(auth.uid())) WITH CHECK (is_admin(auth.uid()));

DROP POLICY IF EXISTS "Admins can view bitrix24_sync_logs" ON public.bitrix24_sync_logs;
CREATE POLICY "Admins can view bitrix24_sync_logs" ON public.bitrix24_sync_logs AS PERMISSIVE FOR SELECT TO authenticated USING (is_admin(auth.uid()));

DROP POLICY IF EXISTS "administrador_inclui" ON public.bitrix24_sync_logs;
CREATE POLICY administrador_inclui ON public.bitrix24_sync_logs AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (is_admin(auth.uid()));

DROP POLICY IF EXISTS "bitrix24_sync_logs_insert" ON public.bitrix24_sync_logs;
CREATE POLICY bitrix24_sync_logs_insert ON public.bitrix24_sync_logs AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((auth.uid() IS NOT NULL));

-- 5. Permissoes --------------------------------------------------------------
GRANT DELETE ON public.bitrix24_config TO authenticated;
GRANT DELETE ON public.bitrix24_sync_logs TO authenticated;
GRANT INSERT ON public.bitrix24_config TO authenticated;
GRANT INSERT ON public.bitrix24_sync_logs TO authenticated;
GRANT SELECT ON public.bitrix24_config TO authenticated;
GRANT SELECT ON public.bitrix24_sync_logs TO authenticated;
GRANT UPDATE ON public.bitrix24_config TO authenticated;
GRANT UPDATE ON public.bitrix24_sync_logs TO authenticated;



-- 6. View de PII com as 3 colunas do Bitrix de volta ---------------------
-- DROP + CREATE, nunca CREATE OR REPLACE: a view nao recebe coluna no meio
-- (erro 42P16). O texto abaixo e o pg_get_viewdef do banco de producao, para
-- a definicao voltar identica. Precisa vir DEPOIS das colunas e das tabelas:
-- colaboradores_visiveis() devolve SETOF colaboradores, entao a lista de
-- campos do record so resolve com a tabela ja completa.
DROP VIEW IF EXISTS public.v_colaboradores_pii_projetada;
CREATE VIEW public.v_colaboradores_pii_projetada
  WITH (security_invoker = true, security_barrier = true)
  AS
 SELECT agencia,
    aposentado,
    bairro,
    banco_codigo,
    banco_nome,
    bitrix_id,
    bitrix_sync_status,
    bitrix_ultima_sync,
    cargo,
    cargo_confianca,
    cargo_id,
    categoria_trabalhador,
    categoria_trabalhador_id,
    cbo,
    celular,
    centro_custo,
    centro_custo_id,
    cep,
    certificado_reservista,
    cidade,
    cipa,
    cnh_categoria,
    cnh_data_emissao,
    cnh_numero,
    cnh_validade,
    codigo_firebird,
    complemento,
    conjuge_cpf,
    conjuge_data_nascimento,
    conjuge_nome,
    conjuge_telefone,
    conselho_profissional,
    conta,
        CASE
            WHEN auth.uid() IS NULL THEN cpf
            WHEN pode_gerir_rh(empresa_id) THEN cpf
            WHEN user_id = auth.uid() THEN cpf
            ELSE COALESCE('***.***.**-'::text || cpf_last4, '***.***.**-****'::text)
        END AS cpf_proj,
    cpf_hash,
    cpf_last4,
    created_at,
    created_by,
    ctps_data_emissao,
    ctps_numero,
    ctps_serie,
    ctps_uf,
    cursos_certificacoes,
    data_admissao,
    data_chegada_pais,
    data_desligamento,
    data_exame_admissional,
    data_nascimento,
    data_saida_pais,
    data_senioridade,
    departamento,
    email,
    email_corporativo,
    email_pessoal,
    empresa_id,
    escolaridade,
    estado_civil,
    etnia,
    expatriado,
    experiencia_fim_1,
    experiencia_fim_2,
    experiencia_tipo,
    face_id,
    facebook,
    formacao,
    foto_referencia_url,
    foto_url,
    genero_documento_id,
    gestor_ferias_id,
    horario_entrada,
    horario_saida,
    id,
    identidade_genero,
    identificador_tipo,
    identificador_validade,
    inscricao_orgao_classe,
    instagram,
    intervalo_minutos,
    jornada_horas_mensais,
    jornada_semanal,
    linkedin,
    local_trabalho,
    local_trabalho_id,
    logradouro,
    matricula,
    moeda,
    moeda_base,
    nacionalidade,
    nacionalidade_id,
    naturalidade_cidade,
    naturalidade_uf,
    nome_completo,
    nome_mae,
    nome_nascimento,
    nome_pai,
    nome_social,
    numero,
    observacoes,
    pais_nascimento,
    pais_origem,
    pais_residencia_fiscal,
        CASE
            WHEN auth.uid() IS NULL THEN pis_pasep
            WHEN pode_gerir_rh(empresa_id) THEN pis_pasep
            WHEN user_id = auth.uid() THEN pis_pasep
            ELSE COALESCE('******'::text || "right"(regexp_replace(pis_pasep, '\D'::text, ''::text, 'g'::text), 4), '***********'::text)
        END AS pis_proj,
    pix_chave,
    pix_tipo,
    primeiro_emprego,
    pronomes,
    regime_fiscal_especial,
    reservista,
    reservista_ra,
    reservista_serie,
    rg,
    rg_data_emissao,
    rg_data_validade,
    rg_orgao_emissor,
    rg_uf,
        CASE
            WHEN auth.uid() IS NULL THEN salario_base
            WHEN pode_gerir_rh(empresa_id) THEN salario_base
            WHEN user_id = auth.uid() THEN salario_base
            ELSE NULL::numeric
        END AS salario_proj,
    seguro_desemprego,
    sexo,
    status,
    supervisor_id,
    telefone,
    telefone_residencial,
    tiktok,
    time_id,
    timeman_ultima_sync,
    timeman_ultimo_status,
    tipo_admissao,
    tipo_conta,
    tipo_contrato,
    tipo_estabilidade,
    tipo_pagamento,
    tipo_pagamento_id,
    tipo_salario,
    tipo_salario_descricao,
    tipo_salario_id,
    tipo_sanguineo,
    titulo_eleitor,
    titulo_eleitor_uf,
    titulo_secao,
    titulo_zona,
    uf,
    unidade,
    uniforme_calca,
    uniforme_calcado,
    uniforme_camiseta,
    updated_at,
    user_id,
    version,
    whatsapp
   FROM colaboradores_visiveis() c(id, created_at, updated_at, created_by, nome_completo, nome_social, cpf, rg, rg_orgao_emissor, rg_uf, rg_data_emissao, data_nascimento, sexo, estado_civil, nacionalidade, naturalidade_cidade, naturalidade_uf, nome_mae, nome_pai, pis_pasep, ctps_numero, ctps_serie, ctps_uf, ctps_data_emissao, titulo_eleitor, titulo_zona, titulo_secao, certificado_reservista, cnh_numero, cnh_categoria, cnh_validade, email, telefone, celular, cep, logradouro, numero, complemento, bairro, cidade, uf, banco_codigo, banco_nome, agencia, conta, tipo_conta, pix_tipo, pix_chave, matricula, data_admissao, data_desligamento, tipo_contrato, cargo, departamento, centro_custo, local_trabalho, cbo, salario_base, tipo_salario, jornada_semanal, horario_entrada, horario_saida, intervalo_minutos, escolaridade, formacao, cursos_certificacoes, status, observacoes, foto_url, empresa_id, bitrix_id, bitrix_sync_status, bitrix_ultima_sync, supervisor_id, time_id, etnia, identidade_genero, tipo_admissao, tipo_estabilidade, primeiro_emprego, cargo_confianca, aposentado, cipa, email_corporativo, inscricao_orgao_classe, conselho_profissional, seguro_desemprego, data_exame_admissional, tipo_pagamento, categoria_trabalhador, nacionalidade_id, centro_custo_id, tipo_pagamento_id, tipo_salario_id, categoria_trabalhador_id, genero_documento_id, pronomes, pais_nascimento, data_senioridade, gestor_ferias_id, local_trabalho_id, nome_nascimento, rg_data_validade, identificador_tipo, identificador_validade, tipo_sanguineo, email_pessoal, telefone_residencial, whatsapp, instagram, facebook, linkedin, tiktok, conjuge_nome, conjuge_cpf, conjuge_data_nascimento, conjuge_telefone, uniforme_camiseta, uniforme_calca, uniforme_calcado, tipo_salario_descricao, jornada_horas_mensais, experiencia_tipo, experiencia_fim_1, experiencia_fim_2, cnh_data_emissao, titulo_eleitor_uf, reservista, reservista_ra, reservista_serie, codigo_firebird, unidade, timeman_ultimo_status, timeman_ultima_sync, expatriado, moeda_base, pais_origem, moeda, pais_residencia_fiscal, data_chegada_pais, data_saida_pais, regime_fiscal_especial, version, foto_referencia_url, face_id, cpf_hash, cpf_last4, cargo_id, user_id, metadata, insalubridade_grau, periculosidade, cadastro_incompleto, jornada_id);

-- 7. Permissoes da view --------------------------------------------------
GRANT SELECT ON public.v_colaboradores_pii_projetada TO authenticated;

-- Desfazer de 20261223120000_remove_residuo_bitrix24.sql
--
-- Devolve a estrutura removida: as 3 colunas bitrix_* de `colaboradores`
-- (com o indice unico por empresa), a view `v_colaboradores_pii_projetada`
-- com essas colunas, e as tabelas `bitrix24_config` e `bitrix24_sync_logs`
-- com chaves, gatilhos, regras de acesso e permissoes.
--
-- A view e recriada a partir do DROP + CREATE da propria migration, com as 3
-- colunas de volta na posicao original. Os GRANTs da view sao regravados no
-- fim. Roda inteiro dentro de uma transacao: qualquer erro desfaz tudo.
--
-- Nao devolve dado: a migration original apagou apenas a linha de
-- `config_retencao`; reconferir a configuracao do Bitrix e manual.

\set ON_ERROR_STOP on

COMMIT;
