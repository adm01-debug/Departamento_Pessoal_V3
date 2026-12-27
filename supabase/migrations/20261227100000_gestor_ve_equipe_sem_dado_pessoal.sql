-- O gestor ve nome, cargo, setor, jornada e ponto da equipe; CPF, salario, conta, documento e
-- atestado sao do RH (e da propria pessoa).
--   1. colaboradores: a tabela passa a ser lida so pelo RH e pela propria pessoa;
--   2. o gestor le a equipe por v_colaboradores_pii_projetada e colaboradores_publicos, que so
--      trazem para ele as colunas de trabalho;
--   3. visoes e tabelas do ponto continuam abertas ao gestor;
--   4. arquivos de pessoa: RH e a propria pessoa;
--   5. cargos (tem salario de referencia): RH e o ocupante; os nomes saem por cargos_publicos;
--   6. a matriz de permissoes acompanha;
--   7. a pessoa le as proprias ferias, afastamentos e dependentes;
--   8. avisos, resumo do ponto e funcoes de folha, admissao e aprovacao conferem o papel.

-- 1. TABELA --------------------------------------------------------------------
-- audit-migration-style: allow-silent-drop recriada logo abaixo, mais restrita
DROP POLICY IF EXISTS colaboradores_time_read ON public.colaboradores;
CREATE POLICY colaboradores_time_read ON public.colaboradores
  FOR SELECT TO authenticated
  USING (public.pode_gerir_rh(empresa_id));
COMMENT ON POLICY colaboradores_time_read ON public.colaboradores IS
  'So o RH le a tabela (a propria pessoa entra por colaboradores_self_read). O gestor le a equipe por v_colaboradores_pii_projetada ou colaboradores_publicos.';

-- 2. LEITURA DO GESTOR ---------------------------------------------------------
-- Lista do que o gestor recebe. Coluna nova na tabela nasce fechada para ele.
CREATE OR REPLACE FUNCTION public.colaboradores_visiveis()
RETURNS SETOF public.colaboradores
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
ROWS 200
AS $fn$
  -- Integracao (service_role), rotina do banco, RH da empresa ou a propria pessoa: inteiro.
  SELECT c.* FROM public.colaboradores c
   WHERE auth.role() = 'service_role'
      OR (auth.role() IS NULL AND session_user IN ('postgres', 'supabase_admin'))
      OR c.user_id = auth.uid()
      OR public.pode_gerir_rh(c.empresa_id)
  UNION ALL
  SELECT (jsonb_populate_record(NULL::public.colaboradores, jsonb_build_object(
            'id', c.id, 'empresa_id', c.empresa_id, 'user_id', c.user_id,
            'nome_completo', c.nome_completo, 'nome_social', c.nome_social, 'foto_url', c.foto_url,
            'matricula', c.matricula, 'email_corporativo', c.email_corporativo, 'status', c.status,
            'cargo', c.cargo, 'cargo_id', c.cargo_id, 'departamento', c.departamento,
            'supervisor_id', c.supervisor_id, 'gestor_ferias_id', c.gestor_ferias_id, 'time_id', c.time_id,
            'unidade', c.unidade, 'local_trabalho', c.local_trabalho, 'local_trabalho_id', c.local_trabalho_id,
            'data_admissao', c.data_admissao, 'data_desligamento', c.data_desligamento,
            'jornada_id', c.jornada_id, 'jornada_semanal', c.jornada_semanal,
            'jornada_horas_mensais', c.jornada_horas_mensais, 'horario_entrada', c.horario_entrada,
            'horario_saida', c.horario_saida, 'intervalo_minutos', c.intervalo_minutos,
            'created_at', c.created_at, 'updated_at', c.updated_at, 'version', c.version))).*
    FROM public.colaboradores c
   WHERE auth.role() = 'authenticated'
     AND c.user_id IS DISTINCT FROM auth.uid()
     AND public.pode_gerir_pessoas(c.empresa_id)
     AND NOT public.pode_gerir_rh(c.empresa_id);
$fn$;
REVOKE ALL ON FUNCTION public.colaboradores_visiveis() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.colaboradores_visiveis() TO authenticated, service_role;
COMMENT ON FUNCTION public.colaboradores_visiveis() IS
  'Colaboradores que a sessao pode ver: RH e a propria pessoa inteiros; gestor so com as colunas de trabalho.';

-- Mesmas colunas de antes; muda so a origem das linhas.
CREATE OR REPLACE VIEW public.v_colaboradores_pii_projetada
WITH (security_invoker = true, security_barrier = true) AS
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
            WHEN (auth.uid() IS NULL) THEN cpf
            WHEN pode_gerir_rh(empresa_id) THEN cpf
            WHEN (user_id = auth.uid()) THEN cpf
            ELSE COALESCE(('***.***.**-'::text || cpf_last4), '***.***.**-****'::text)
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
            WHEN (auth.uid() IS NULL) THEN pis_pasep
            WHEN pode_gerir_rh(empresa_id) THEN pis_pasep
            WHEN (user_id = auth.uid()) THEN pis_pasep
            ELSE COALESCE(('******'::text || "right"(regexp_replace(pis_pasep, '\D'::text, ''::text, 'g'::text), 4)), '***********'::text)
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
            WHEN (auth.uid() IS NULL) THEN salario_base
            WHEN pode_gerir_rh(empresa_id) THEN salario_base
            WHEN (user_id = auth.uid()) THEN salario_base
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
   FROM public.colaboradores_visiveis() c;

-- Diretorio de trabalho, que as telas do ponto embutem pela chave da pessoa. Roda com o dono da
-- visao: as linhas saem do filtro abaixo e as colunas sao so estas oito. O filtro olha o papel que
-- consulta (current_user), para outro usuario do banco nao ganhar leitura por aqui.
CREATE OR REPLACE VIEW public.colaboradores_publicos
WITH (security_invoker = false, security_barrier = true) AS
SELECT c.id, c.empresa_id, c.nome_completo, c.cargo, c.departamento, c.status, c.foto_url, c.matricula
  FROM public.colaboradores c
 WHERE current_user IN ('postgres', 'service_role', 'supabase_admin')
    OR (current_user = 'authenticated'
        AND (c.user_id = auth.uid() OR public.pode_gerir_pessoas(c.empresa_id)));
COMMENT ON VIEW public.colaboradores_publicos IS
  'Diretorio de trabalho: id, nome, cargo, setor, situacao, foto e matricula. RH e gestor veem a empresa; os demais, a si mesmos. Nao acrescentar dado pessoal.';
REVOKE ALL ON public.colaboradores_publicos FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.colaboradores_publicos TO authenticated, service_role;

-- 3. PONTO DA EQUIPE -----------------------------------------------------------
-- As visoes do ponto usam so nome, setor, foto, situacao e empresa: passam a ler o diretorio.
DO $visoes$
DECLARE
  v_nome text;
  v_def text;
BEGIN
  FOREACH v_nome IN ARRAY ARRAY[
    'excecoes_ponto', 'pontos_abertos', 'vw_batidas_dia', 'vw_batidas_resumo', 'vw_espelho_ponto_mensal',
    'vw_folha_ponto_mensal', 'vw_kpi_ponto_resumo', 'vw_saldo_compensacao_mensal', 'vw_alertas_compensacao',
    'vw_banco_horas_saldo', 'vw_dashboard_time'] LOOP
    IF to_regclass('public.' || v_nome) IS NULL THEN
      RAISE EXCEPTION 'visao % nao existe', v_nome;
    END IF;
    v_def := regexp_replace(pg_get_viewdef(to_regclass('public.' || v_nome)), '\mcolaboradores\M', 'colaboradores_publicos', 'g');
    IF v_def NOT LIKE '%colaboradores_publicos%' THEN
      RAISE EXCEPTION 'visao % nao le colaboradores', v_nome;
    END IF;
    EXECUTE format('CREATE OR REPLACE VIEW public.%I WITH (security_invoker = true) AS %s', v_nome, v_def);
  END LOOP;
END
$visoes$;

-- Tabelas de trabalho cuja regra consultava colaboradores com a permissao de quem le.
DO $equipe$
DECLARE
  v_tabela text;
BEGIN
  FOREACH v_tabela IN ARRAY ARRAY[
    'ajustes_ponto', 'periodos_aquisitivos', 'periodos_experiencia', 'transferencias', 'anotacoes_colaborador',
    'onboarding_colaborador', 'treinamento_participantes', 'formacoes_academicas', 'sst_exposicao_riscos'] LOOP
    -- audit-migration-style: allow-silent-drop policy criada por esta propria migration, para reaplicar
    EXECUTE format('DROP POLICY IF EXISTS equipe_do_gestor ON public.%I', v_tabela);
    EXECUTE format('CREATE POLICY equipe_do_gestor ON public.%I FOR ALL TO authenticated
                      USING (colaborador_id IN (SELECT p.id FROM public.colaboradores_publicos p WHERE public.pode_gerir_pessoas(p.empresa_id)))
                      WITH CHECK (colaborador_id IN (SELECT p.id FROM public.colaboradores_publicos p WHERE public.pode_gerir_pessoas(p.empresa_id)))', v_tabela);
  END LOOP;
END
$equipe$;

-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS equipe_do_gestor ON public.onboarding_tarefas;
CREATE POLICY equipe_do_gestor ON public.onboarding_tarefas FOR ALL TO authenticated
  USING (onboarding_id IN (SELECT o.id FROM public.onboarding_colaborador o JOIN public.colaboradores_publicos p ON p.id = o.colaborador_id
                            WHERE public.pode_gerir_pessoas(p.empresa_id)))
  WITH CHECK (onboarding_id IN (SELECT o.id FROM public.onboarding_colaborador o JOIN public.colaboradores_publicos p ON p.id = o.colaborador_id
                            WHERE public.pode_gerir_pessoas(p.empresa_id)));

-- O gatilho confere a empresa da pessoa lendo colaboradores: precisa ler com o dono da funcao.
ALTER FUNCTION public.colaborador_lotacoes_valida_tenant() SECURITY DEFINER;
REVOKE ALL ON FUNCTION public.colaborador_lotacoes_valida_tenant() FROM PUBLIC, anon, authenticated;

-- Mesma regra da 20261225120000, sem depender de o gestor ler a tabela de colaboradores.
-- audit-migration-style: allow-silent-drop recriadas logo abaixo com a mesma regra
DROP POLICY IF EXISTS ajustes_ponto_restrito_select ON public.ajustes_ponto;
CREATE POLICY ajustes_ponto_restrito_select ON public.ajustes_ponto AS RESTRICTIVE FOR SELECT TO authenticated
  USING (colaborador_id IN (SELECT p.id FROM public.colaboradores_publicos p WHERE public.pode_gerir_pessoas(p.empresa_id)) OR public.is_admin(auth.uid()) OR public.sou_o_colaborador(colaborador_id));
-- audit-migration-style: allow-silent-drop recriada logo abaixo com a mesma regra
DROP POLICY IF EXISTS ajustes_ponto_restrito_insert ON public.ajustes_ponto;
CREATE POLICY ajustes_ponto_restrito_insert ON public.ajustes_ponto AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (colaborador_id IN (SELECT p.id FROM public.colaboradores_publicos p WHERE public.pode_gerir_pessoas(p.empresa_id)) OR public.is_admin(auth.uid()) OR public.sou_o_colaborador(colaborador_id));
-- audit-migration-style: allow-silent-drop recriada logo abaixo com a mesma regra
DROP POLICY IF EXISTS ajustes_ponto_restrito_update ON public.ajustes_ponto;
CREATE POLICY ajustes_ponto_restrito_update ON public.ajustes_ponto AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (colaborador_id IN (SELECT p.id FROM public.colaboradores_publicos p WHERE public.pode_gerir_pessoas(p.empresa_id)) OR public.is_admin(auth.uid()))
  WITH CHECK (colaborador_id IN (SELECT p.id FROM public.colaboradores_publicos p WHERE public.pode_gerir_pessoas(p.empresa_id)) OR public.is_admin(auth.uid()));
-- audit-migration-style: allow-silent-drop recriada logo abaixo com a mesma regra
DROP POLICY IF EXISTS ajustes_ponto_restrito_delete ON public.ajustes_ponto;
CREATE POLICY ajustes_ponto_restrito_delete ON public.ajustes_ponto AS RESTRICTIVE FOR DELETE TO authenticated
  USING (colaborador_id IN (SELECT p.id FROM public.colaboradores_publicos p WHERE public.pode_gerir_pessoas(p.empresa_id)) OR public.is_admin(auth.uid()));

-- A programacao de ferias consultava auth.users, que o usuario logado nao le: a leitura falhava.
-- audit-migration-style: allow-silent-drop recriada logo abaixo com a mesma regra
DROP POLICY IF EXISTS fprog_select ON public.ferias_programacao;
CREATE POLICY fprog_select ON public.ferias_programacao FOR SELECT TO authenticated
  USING (public.user_belongs_to_empresa(auth.uid(), empresa_id) OR public.sou_o_colaborador(colaborador_id));

-- 4. ARQUIVOS ------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.pode_ver_arquivo_de_pessoa(_bucket text, _nome text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
  SELECT COALESCE(public.pode_gerir_rh(public.storage_path_empresa_id(_nome)), false)
      OR EXISTS (SELECT 1 FROM public.admissoes a
                  WHERE a.id = public.storage_path_admissao_id(_nome) AND public.pode_gerir_rh(a.empresa_id))
      -- {empresa}/{colaborador}/...
      OR EXISTS (SELECT 1 FROM public.colaboradores c
                  WHERE c.id::text = split_part(_nome, '/', 2) AND c.user_id = auth.uid())
      -- {empresa}/{ferias}.pdf: a pessoa assina o proprio aviso
      OR (_bucket = 'ferias-avisos' AND EXISTS (
            SELECT 1 FROM public.ferias f
             WHERE f.id::text = split_part(split_part(_nome, '/', 2), '.', 1) AND public.sou_o_colaborador(f.colaborador_id)))
      -- {empresa}/{medida}/... e {empresa}/{medida}.pdf
      OR (_bucket IN ('medidas-contestacoes', 'medidas-disciplinares') AND EXISTS (
            SELECT 1 FROM public.medidas_disciplinares m
             WHERE m.id::text = split_part(split_part(_nome, '/', 2), '.', 1) AND public.sou_o_colaborador(m.colaborador_id)))
      -- {empresa}/{despesa}/...: quem aprova (gestor) e quem pediu
      OR (_bucket = 'comprovantes-despesas' AND (
            COALESCE(public.pode_gerir_pessoas(public.storage_path_empresa_id(_nome)), false)
            OR EXISTS (SELECT 1 FROM public.despesas d
                        WHERE d.id::text = split_part(_nome, '/', 2) AND public.sou_o_colaborador(d.colaborador_id))));
$fn$;
REVOKE ALL ON FUNCTION public.pode_ver_arquivo_de_pessoa(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pode_ver_arquivo_de_pessoa(text, text) TO authenticated, service_role;

-- RESTRICTIVE: soma-se as policies de cada pasta, que continuam conferindo a empresa.
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS arquivos_de_pessoa_rh_ou_dono ON storage.objects;
CREATE POLICY arquivos_de_pessoa_rh_ou_dono ON storage.objects AS RESTRICTIVE FOR ALL TO authenticated
  USING (bucket_id <> ALL (ARRAY['documentos', 'documentos-admissao', 'documentos-colaboradores', 'afastamentos',
           'contratacao', 'contratos-trabalho', 'medidas-disciplinares', 'medidas-contestacoes', 'ferias-avisos',
           'recrutamento-curriculos', 'relatorios-privados', 'contabilidade-anexos', 'assinaturas',
           'comprovantes-despesas'])
         OR public.pode_ver_arquivo_de_pessoa(bucket_id, name))
  WITH CHECK (bucket_id <> ALL (ARRAY['documentos', 'documentos-admissao', 'documentos-colaboradores', 'afastamentos',
           'contratacao', 'contratos-trabalho', 'medidas-disciplinares', 'medidas-contestacoes', 'ferias-avisos',
           'recrutamento-curriculos', 'relatorios-privados', 'contabilidade-anexos', 'assinaturas',
           'comprovantes-despesas'])
         OR public.pode_ver_arquivo_de_pessoa(bucket_id, name));

-- Anexo de contestacao: RH ou quem enviou.
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS contestacao_anexos_rh_ou_autor ON public.medidas_disciplinares_contestacao_anexos;
CREATE POLICY contestacao_anexos_rh_ou_autor ON public.medidas_disciplinares_contestacao_anexos
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (public.pode_gerir_rh(empresa_id) OR uploaded_by = auth.uid())
  WITH CHECK (public.pode_gerir_rh(empresa_id) OR uploaded_by = auth.uid());

-- 5. CARGOS --------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.sou_ocupante_do_cargo(_cargo_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
  SELECT EXISTS (SELECT 1 FROM public.colaboradores c WHERE c.cargo_id = _cargo_id AND c.user_id = auth.uid());
$fn$;
REVOKE ALL ON FUNCTION public.sou_ocupante_do_cargo(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sou_ocupante_do_cargo(uuid) TO authenticated, service_role;

-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS cargos_salario_so_rh ON public.cargos;
CREATE POLICY cargos_salario_so_rh ON public.cargos AS RESTRICTIVE FOR SELECT TO authenticated
  USING (public.pode_gerir_rh(empresa_id) OR public.sou_ocupante_do_cargo(id));

CREATE OR REPLACE VIEW public.cargos_publicos
WITH (security_invoker = false, security_barrier = true) AS
SELECT g.id, g.empresa_id, g.nome, g.departamento_id, g.cbo, g.nivel_hierarquico, g.ativo
  FROM public.cargos g
 WHERE current_user IN ('postgres', 'service_role', 'supabase_admin')
    OR (current_user = 'authenticated' AND public.pertence_a_empresa(g.empresa_id));
COMMENT ON VIEW public.cargos_publicos IS 'Cargos da empresa sem o salario de referencia, para quem nao e do RH.';
REVOKE ALL ON public.cargos_publicos FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.cargos_publicos TO authenticated, service_role;

-- 6. MATRIZ DE PERMISSOES ------------------------------------------------------
UPDATE public.permissions
   SET allowed = false
 WHERE role = 'gestor' AND allowed
   AND (resource, action) IN (('folha', 'read'), ('colaboradores', 'update'), ('admissoes', 'read'),
                              ('admissoes', 'update'), ('desligamentos', 'read'));

-- 7. A PROPRIA PESSOA -----------------------------------------------------------
DO $propria$
DECLARE
  v_tabela text;
BEGIN
  FOREACH v_tabela IN ARRAY ARRAY['ferias', 'afastamentos', 'dependentes'] LOOP
    -- audit-migration-style: allow-silent-drop policy criada por esta propria migration, para reaplicar
    EXECUTE format('DROP POLICY IF EXISTS leitura_da_propria_pessoa ON public.%I', v_tabela);
    EXECUTE format('CREATE POLICY leitura_da_propria_pessoa ON public.%I FOR SELECT TO authenticated
                      USING (public.sou_o_colaborador(colaborador_id))', v_tabela);
  END LOOP;
END
$propria$;

-- 8. AVISOS, RESUMO DO PONTO E FUNCOES -------------------------------------------
-- Aviso e de quem recebe. Incluir para outra pessoa continua como antes.
-- audit-migration-style: allow-silent-drop policies criadas nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS notificacoes_do_destinatario_select ON public.notificacoes;
CREATE POLICY notificacoes_do_destinatario_select ON public.notificacoes AS RESTRICTIVE FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_admin(auth.uid()));
-- audit-migration-style: allow-silent-drop recriada logo abaixo nesta migration
DROP POLICY IF EXISTS notificacoes_do_destinatario_update ON public.notificacoes;
CREATE POLICY notificacoes_do_destinatario_update ON public.notificacoes AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (user_id = auth.uid() OR public.is_admin(auth.uid()))
  WITH CHECK (user_id = auth.uid() OR public.is_admin(auth.uid()));
-- audit-migration-style: allow-silent-drop recriada logo abaixo nesta migration
DROP POLICY IF EXISTS notificacoes_do_destinatario_delete ON public.notificacoes;
CREATE POLICY notificacoes_do_destinatario_delete ON public.notificacoes AS RESTRICTIVE FOR DELETE TO authenticated
  USING (user_id = auth.uid() OR public.is_admin(auth.uid()));

-- O resumo do dia nasce das batidas: quem gere pessoas ajusta, so o RH exclui.
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS registros_ponto_restrito_update ON public.registros_ponto;
CREATE POLICY registros_ponto_restrito_update ON public.registros_ponto AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (public.pode_gerir_pessoas(empresa_id)) WITH CHECK (public.pode_gerir_pessoas(empresa_id));
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS registros_ponto_restrito_delete ON public.registros_ponto;
CREATE POLICY registros_ponto_restrito_delete ON public.registros_ponto AS RESTRICTIVE FOR DELETE TO authenticated
  USING (public.pode_gerir_rh(empresa_id));

-- Na propria despesa pendente a pessoa so anexa o comprovante; valor e aprovacao sao de quem gere.
CREATE OR REPLACE FUNCTION public.fn_despesa_propria_so_comprovante()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public, pg_temp AS $fn$
BEGIN
  IF auth.role() = 'authenticated' AND NOT COALESCE(public.pode_gerir_pessoas(OLD.empresa_id), false)
     AND to_jsonb(NEW) - ARRAY['comprovante_url', 'updated_at'] IS DISTINCT FROM to_jsonb(OLD) - ARRAY['comprovante_url', 'updated_at'] THEN
    RAISE EXCEPTION 'na propria despesa so o comprovante muda' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END
$fn$;
REVOKE ALL ON FUNCTION public.fn_despesa_propria_so_comprovante() FROM PUBLIC, anon, authenticated;
-- audit-migration-style: allow-silent-drop gatilho criado nesta migration; o drop so permite reaplicar
DROP TRIGGER IF EXISTS trg_despesa_propria_so_comprovante ON public.despesas;
CREATE TRIGGER trg_despesa_propria_so_comprovante BEFORE UPDATE ON public.despesas
  FOR EACH ROW EXECUTE FUNCTION public.fn_despesa_propria_so_comprovante();

-- Faixas salariais do plano de cargos: so quem gere o plano.
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS pcs_grades_so_quem_gere ON public.pcs_grades;
CREATE POLICY pcs_grades_so_quem_gere ON public.pcs_grades AS RESTRICTIVE FOR SELECT TO authenticated
  USING (public.pcs_pode_gerir_plano(plano_id));

-- Desligar pelo cadastro falhava para o RH: o gatilho grava numa fila que so a integracao escreve.
ALTER FUNCTION public.agendar_limpeza_pos_desligamento() SECURITY DEFINER;
REVOKE ALL ON FUNCTION public.agendar_limpeza_pos_desligamento() FROM PUBLIC, anon, authenticated;

-- Troca so a condicao de acesso de cada funcao; o resto do corpo fica igual ao que esta no banco.
-- Em get_indicadores_pessoal, tambem a situacao e o tipo de afastamento viram texto: sem isso a funcao falhava para todos.
DO $funcoes$
DECLARE
  f record;
  v_def text;
BEGIN
  FOR f IN
    SELECT * FROM (VALUES
      ('public.pcs_simular_impacto(uuid,numeric)', 'public.pcs_pode_ver_plano(', 'public.pcs_pode_gerir_plano('),
      ('public.pcs_grades_mercado(uuid)', 'public.pcs_pode_ver_plano(', 'public.pcs_pode_gerir_plano('),
      ('public.contrato_montar_variaveis(uuid)',
       'public.user_belongs_to_empresa(auth.uid(), (v->''admissao''->>''empresa_id'')::uuid)',
       'COALESCE(public.pode_gerir_rh((v->''admissao''->>''empresa_id'')::uuid), false)'),
      ('public.get_indicadores_pessoal(uuid,integer,integer)',
       'public.user_belongs_to_empresa(auth.uid(), p_empresa_id)',
       'COALESCE(public.pode_gerir_pessoas(p_empresa_id), false)'),
      ('public.get_indicadores_pessoal(uuid,integer,integer)',
       'COALESCE(h.status, ''sem status'')', 'COALESCE(h.status::text, ''sem status'')'),
      ('public.get_indicadores_pessoal(uuid,integer,integer)',
       'COALESCE(a.tipo_afastamento, ''Não informado'')', 'COALESCE(a.tipo_afastamento::text, ''Não informado'')'),
      ('public.aprovar_despesa(uuid,text)',
       'empresa_id IN (SELECT get_user_empresas(auth.uid()))', 'public.pode_gerir_pessoas(empresa_id)'),
      ('public.rejeitar_despesa(uuid,text)',
       'empresa_id IN (SELECT get_user_empresas(auth.uid()))', 'public.pode_gerir_pessoas(empresa_id)'),
      ('public.medida_aprovar(uuid,text)',
       'public.user_belongs_to_empresa(v_uid, v_medida.empresa_id)',
       '(COALESCE(public.pode_gerir_rh(v_medida.empresa_id), false) OR (v_medida.status_workflow = ''aguardando_gestor'''
       || ' AND COALESCE(public.pode_gerir_pessoas(v_medida.empresa_id), false)))'),
      ('public.medida_rejeitar(uuid,text)',
       'public.user_belongs_to_empresa(v_uid, v_medida.empresa_id)',
       '(COALESCE(public.pode_gerir_rh(v_medida.empresa_id), false) OR (v_medida.status_workflow = ''aguardando_gestor'''
       || ' AND COALESCE(public.pode_gerir_pessoas(v_medida.empresa_id), false)))'),
      ('public.medida_arquivar(uuid,text)',
       'public.user_belongs_to_empresa(v_uid, v_medida.empresa_id)', 'COALESCE(public.pode_gerir_rh(v_medida.empresa_id), false)'),
      ('public.aplicar_medida_folha_ponto(uuid)',
       'v_medida.empresa_id = ANY (SELECT get_user_empresas(auth.uid()))', 'COALESCE(public.pode_gerir_rh(v_medida.empresa_id), false)'),
      ('public.medida_enviar_aprovacao(uuid)',
       'public.user_belongs_to_empresa(v_uid, v_medida.empresa_id)', 'COALESCE(public.pode_gerir_rh(v_medida.empresa_id), false)')
    ) t(funcao, de, para)
  LOOP
    v_def := pg_get_functiondef(f.funcao::regprocedure);
    CONTINUE WHEN strpos(v_def, f.para) > 0 AND strpos(v_def, f.de) = 0;
    IF strpos(v_def, f.de) = 0 THEN
      RAISE EXCEPTION '% mudou: a condicao de acesso esperada nao foi encontrada', f.funcao;
    END IF;
    EXECUTE replace(v_def, f.de, f.para);
  END LOOP;
END
$funcoes$;
