-- 1. Colunas de colaboradores ---------------------------------------------
-- A view depende dessas colunas: ela sai primeiro (senao o banco le a coluna
-- como ambigua nos dois lados do DROP TABLE).
DROP VIEW IF EXISTS public.v_colaboradores_pii_projetada;
ALTER TABLE public.colaboradores ADD COLUMN IF NOT EXISTS bitrix_id VARCHAR(50);
ALTER TABLE public.colaboradores ADD COLUMN IF NOT EXISTS bitrix_sync_status VARCHAR(50);
ALTER TABLE public.colaboradores ADD COLUMN IF NOT EXISTS bitrix_ultima_sync TIMESTAMP WITH TIME ZONE;

CREATE UNIQUE INDEX IF NOT EXISTS colaboradores_empresa_bitrix_key
  ON public.colaboradores USING btree (empresa_id, bitrix_id) WHERE (bitrix_id IS NOT NULL);

-- 2. View de PII com as 3 colunas do Bitrix de volta ---------------------
-- DROP + CREATE, nunca CREATE OR REPLACE: a view nao recebe coluna no meio
-- da lista (erro 42P16). O texto abaixo e o pg_get_viewdef do banco, para a
-- definicao voltar identica.
DROP VIEW IF EXISTS public.v_colaboradores_pii_projetada;
CREATE VIEW public.v_colaboradores_pii_projetada
WITH (security_invoker = true, security_barrier = true) AS
 SELECT agencia,
    c.aposentado,
    c.bairro,
    c.banco_codigo,
    c.banco_nome,
    c.bitrix_id,
    c.bitrix_sync_status,
    c.bitrix_ultima_sync,
    c.cargo,
    c.cargo_confianca,
    c.cargo_id,
    c.categoria_trabalhador,
    c.categoria_trabalhador_id,
    c.cbo,
    c.celular,
    c.centro_custo,
    c.centro_custo_id,
    c.cep,
    c.certificado_reservista,
    c.cidade,
    c.cipa,
    c.cnh_categoria,
    c.cnh_data_emissao,
    c.cnh_numero,
    c.cnh_validade,
    c.codigo_firebird,
    c.complemento,
    c.conjuge_cpf,
    c.conjuge_data_nascimento,
    c.conjuge_nome,
    c.conjuge_telefone,
    c.conselho_profissional,
    c.conta,
        CASE
            WHEN auth.uid() IS NULL THEN cpf
            WHEN pode_gerir_rh(empresa_id) THEN cpf
            WHEN user_id = auth.uid() THEN cpf
            ELSE COALESCE('***.***.**-'::text || cpf_last4, '***.***.**-****'::text)
        END AS cpf_proj,
    c.cpf_hash,
    c.cpf_last4,
    c.created_at,
    c.created_by,
    c.ctps_data_emissao,
    c.ctps_numero,
    c.ctps_serie,
    c.ctps_uf,
    c.cursos_certificacoes,
    c.data_admissao,
    c.data_chegada_pais,
    c.data_desligamento,
    c.data_exame_admissional,
    c.data_nascimento,
    c.data_saida_pais,
    c.data_senioridade,
    c.departamento,
    c.email,
    c.email_corporativo,
    c.email_pessoal,
    c.empresa_id,
    c.escolaridade,
    c.estado_civil,
    c.etnia,
    c.expatriado,
    c.experiencia_fim_1,
    c.experiencia_fim_2,
    c.experiencia_tipo,
    c.face_id,
    c.facebook,
    c.formacao,
    c.foto_referencia_url,
    c.foto_url,
    c.genero_documento_id,
    c.gestor_ferias_id,
    c.horario_entrada,
    c.horario_saida,
    c.id,
    c.identidade_genero,
    c.identificador_tipo,
    c.identificador_validade,
    c.inscricao_orgao_classe,
    c.instagram,
    c.intervalo_minutos,
    c.jornada_horas_mensais,
    c.jornada_semanal,
    c.linkedin,
    c.local_trabalho,
    c.local_trabalho_id,
    c.logradouro,
    c.matricula,
    c.moeda,
    c.moeda_base,
    c.nacionalidade,
    c.nacionalidade_id,
    c.naturalidade_cidade,
    c.naturalidade_uf,
    c.nome_completo,
    c.nome_mae,
    c.nome_nascimento,
    c.nome_pai,
    c.nome_social,
    c.numero,
    c.observacoes,
    c.pais_nascimento,
    c.pais_origem,
    c.pais_residencia_fiscal,
        CASE
            WHEN auth.uid() IS NULL THEN pis_pasep
            WHEN pode_gerir_rh(empresa_id) THEN pis_pasep
            WHEN user_id = auth.uid() THEN pis_pasep
            ELSE COALESCE('******'::text || "right"(regexp_replace(pis_pasep, '\D'::text, ''::text, 'g'::text), 4), '***********'::text)
        END AS pis_proj,
    c.pix_chave,
    c.pix_tipo,
    c.primeiro_emprego,
    c.pronomes,
    c.regime_fiscal_especial,
    c.reservista,
    c.reservista_ra,
    c.reservista_serie,
    c.rg,
    c.rg_data_emissao,
    c.rg_data_validade,
    c.rg_orgao_emissor,
    c.rg_uf,
        CASE
            WHEN auth.uid() IS NULL THEN salario_base
            WHEN pode_gerir_rh(empresa_id) THEN salario_base
            WHEN user_id = auth.uid() THEN salario_base
            ELSE NULL::numeric
        END AS salario_proj,
    c.seguro_desemprego,
    c.sexo,
    c.status,
    c.supervisor_id,
    c.telefone,
    c.telefone_residencial,
    c.tiktok,
    c.time_id,
    c.timeman_ultima_sync,
    c.timeman_ultimo_status,
    c.tipo_admissao,
    c.tipo_conta,
    c.tipo_contrato,
    c.tipo_estabilidade,
    c.tipo_pagamento,
    c.tipo_pagamento_id,
    c.tipo_salario,
    c.tipo_salario_descricao,
    c.tipo_salario_id,
    c.tipo_sanguineo,
    c.titulo_eleitor,
    c.titulo_eleitor_uf,
    c.titulo_secao,
    c.titulo_zona,
    c.uf,
    c.unidade,
    c.uniforme_calca,
    c.uniforme_calcado,
    c.uniforme_camiseta,
    c.updated_at,
    c.user_id,
    c.version,
    whatsapp
   FROM colaboradores_visiveis() c(id, nome_completo, empresa_id, user_id, agencia, aposentado, bairro, banco_codigo, banco_nome, cargo, cargo_confianca, cargo_id, categoria_trabalhador, categoria_trabalhador_id, cbo, celular, centro_custo, centro_custo_id, cep, certificado_reservista, cidade, cipa, cnh_categoria, cnh_data_emissao, cnh_numero, cnh_validade, codigo_firebird, complemento, conjuge_cpf, conjuge_data_nascimento, conjuge_nome, conjuge_telefone, conselho_profissional, conta, cpf_hash, cpf_last4, created_at, created_by, ctps_data_emissao, ctps_numero, ctps_serie, ctps_uf, cursos_certificacoes, data_admissao, data_chegada_pais, data_desligamento, data_exame_admissional, data_nascimento, data_saida_pais, data_senioridade, departamento, email, email_corporativo, email_pessoal, escolaridade, estado_civil, etnia, expatriado, experiencia_fim_1, experiencia_fim_2, experiencia_tipo, face_id, facebook, formacao, foto_referencia_url, foto_url, genero_documento_id, gestor_ferias_id, horario_entrada, horario_saida, identidade_genero, identificador_tipo, identificador_validade, inscricao_orgao_classe, instagram, intervalo_minutos, jornada_horas_mensais, jornada_semanal, linkedin, local_trabalho, local_trabalho_id, logradouro, matricula, moeda, moeda_base, nacionalidade, nacionalidade_id, naturalidade_cidade, naturalidade_uf, nome_mae, nome_nascimento, nome_pai, nome_social, numero, observacoes, pais_nascimento, pais_origem, pais_residencia_fiscal, pix_chave, pix_tipo, primeiro_emprego, pronomes, regime_fiscal_especial, reservista, reservista_ra, reservista_serie, rg, rg_data_emissao, rg_data_validade, rg_orgao_emissor, rg_uf, seguro_desemprego, sexo, status, supervisor_id, telefone, telefone_residencial, tiktok, time_id, timeman_ultima_sync, timeman_ultimo_status, tipo_admissao, tipo_conta, tipo_contrato, tipo_estabilidade, tipo_pagamento, tipo_pagamento_id, tipo_salario, tipo_salario_descricao, tipo_salario_id, tipo_sanguineo, titulo_eleitor, titulo_eleitor_uf, titulo_secao, titulo_zona, uf, unidade, uniforme_calca, uniforme_calcado, uniforme_camiseta, updated_at, version, whatsapp, cpf, pis, salario_base, pis_pasep, bitrix_id, bitrix_sync_status, bitrix_ultima_sync, jornada_id);

-- 3. Permissoes da view --------------------------------------------------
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

BEGIN;

-- 4. Tabelas -----------------------------------------------------------------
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

-- 5. Gatilhos de trilha (append-only) ----------------------------------------
DROP TRIGGER IF EXISTS "trg_bitrix24_sync_logs_no_delete" ON public.bitrix24_sync_logs;
CREATE TRIGGER trg_bitrix24_sync_logs_no_delete BEFORE DELETE ON public.bitrix24_sync_logs FOR EACH ROW EXECUTE FUNCTION audit_log_append_only();
DROP TRIGGER IF EXISTS "trg_bitrix24_sync_logs_no_update" ON public.bitrix24_sync_logs;
CREATE TRIGGER trg_bitrix24_sync_logs_no_update BEFORE UPDATE ON public.bitrix24_sync_logs FOR EACH ROW EXECUTE FUNCTION audit_log_append_only();

-- 6. Regras de acesso --------------------------------------------------------
DROP POLICY IF EXISTS "Admins can manage bitrix24_config" ON public.bitrix24_config;
CREATE POLICY "Admins can manage bitrix24_config" ON public.bitrix24_config AS PERMISSIVE FOR ALL TO authenticated USING (is_admin(auth.uid())) WITH CHECK (is_admin(auth.uid()));

DROP POLICY IF EXISTS "Admins can view bitrix24_sync_logs" ON public.bitrix24_sync_logs;
CREATE POLICY "Admins can view bitrix24_sync_logs" ON public.bitrix24_sync_logs AS PERMISSIVE FOR SELECT TO authenticated USING (is_admin(auth.uid()));

DROP POLICY IF EXISTS "administrador_inclui" ON public.bitrix24_sync_logs;
CREATE POLICY administrador_inclui ON public.bitrix24_sync_logs AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (is_admin(auth.uid()));

DROP POLICY IF EXISTS "bitrix24_sync_logs_insert" ON public.bitrix24_sync_logs;
CREATE POLICY bitrix24_sync_logs_insert ON public.bitrix24_sync_logs AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((auth.uid() IS NOT NULL));

-- 7. Permissoes --------------------------------------------------------------
GRANT DELETE ON public.bitrix24_config TO authenticated;
GRANT DELETE ON public.bitrix24_sync_logs TO authenticated;
GRANT INSERT ON public.bitrix24_config TO authenticated;
GRANT INSERT ON public.bitrix24_sync_logs TO authenticated;
GRANT SELECT ON public.bitrix24_config TO authenticated;
GRANT SELECT ON public.bitrix24_sync_logs TO authenticated;
GRANT UPDATE ON public.bitrix24_config TO authenticated;
GRANT UPDATE ON public.bitrix24_sync_logs TO authenticated;

COMMIT;
