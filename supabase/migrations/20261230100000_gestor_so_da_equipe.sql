-- O gestor passa a ver e a decidir so sobre quem responde a ele (colaboradores.supervisor_id).
--
-- RH e administrador nao mudam; a propria pessoa tambem nao. A equipe e a de pode_editar_colaborador, que ja existia.
-- So entra depois de o cadastro ter o gestor de cada pessoa e o login de cada gestor: sem isso ela se recusa a rodar,
-- e por isso esta fora da lista de canonical-migrations.yml.
DO $cadastro$
BEGIN
  IF EXISTS (SELECT 1 FROM public.colaboradores WHERE status = 'ativo')
     AND NOT EXISTS (SELECT 1 FROM public.colaboradores c JOIN public.colaboradores g ON g.id = c.supervisor_id AND g.empresa_id = c.empresa_id
                      JOIN public.user_roles r ON r.user_id = g.user_id AND r.role = 'gestor') THEN
    RAISE EXCEPTION 'cadastro sem gestor: preencha quem responde a quem, e o login dos gestores, antes desta migration';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumtypid = 'public.status_colaborador'::regtype AND enumlabel = 'ausente') THEN
    RAISE EXCEPTION 'aplique antes a 20261229120000, que cria a situacao ausente';
  END IF;
END
$cadastro$;

-- 1. TABELAS COM A PESSOA NA LINHA -----------------------------------------------
DO $tabelas$
DECLARE
  v_tabela text;
  c_regra constant text := 'colaborador_id IS NULL
    OR (SELECT public.is_admin(auth.uid()) OR public.has_role(auth.uid(), ''rh''::public.app_role))
    OR public.sou_o_colaborador(colaborador_id) OR public.pode_editar_colaborador(colaborador_id)';
BEGIN
  FOREACH v_tabela IN ARRAY ARRAY[
    'ajustes_ponto', 'anotacoes_colaborador', 'banco_horas', 'batidas_ponto', 'colaborador_lotacoes',
    'controle_acesso', 'despesas', 'documentos_assinatura', 'epis_entregas', 'epis_fichas',
    'escalas_trabalho', 'ferias_programacao', 'ferias_solicitacoes', 'formacoes_academicas', 'inscricoes_cursos',
    'lgpd_consentimentos', 'lotacoes', 'metas_okrs', 'onboarding_colaborador', 'pdi_plano_desenvolvimento',
    'pdis', 'periodos_aquisitivos', 'periodos_experiencia', 'pesquisas_respostas', 'registros_ponto',
    'solicitacoes_ajuste_ponto', 'solicitacoes_hora_extra', 'sst_exposicao_riscos', 'sst_incidentes', 'transferencias',
    'treinamento_certificados', 'treinamento_participantes'] LOOP
    -- audit-migration-style: allow-silent-drop policy criada por esta propria migration, para reaplicar
    EXECUTE format('DROP POLICY IF EXISTS gestor_da_equipe ON public.%I', v_tabela);
    EXECUTE format('CREATE POLICY gestor_da_equipe ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING (%s) WITH CHECK (%s)', v_tabela, c_regra, c_regra);
  END LOOP;
END
$tabelas$;

-- 2. TABELAS QUE CHEGAM A PESSOA POR OUTRA ------------------------------------------
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS gestor_da_equipe ON public.despesas_aprovacoes_log;
CREATE POLICY gestor_da_equipe ON public.despesas_aprovacoes_log AS RESTRICTIVE FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.despesas d WHERE d.id = despesa_id));
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS gestor_da_equipe ON public.conformidade_ponto_logs;
CREATE POLICY gestor_da_equipe ON public.conformidade_ponto_logs AS RESTRICTIVE FOR SELECT TO authenticated
  USING (batida_id IS NULL OR EXISTS (SELECT 1 FROM public.batidas_ponto b WHERE b.id = batida_id));
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS gestor_da_equipe ON public.workflows_execucoes;
CREATE POLICY gestor_da_equipe ON public.workflows_execucoes AS RESTRICTIVE FOR ALL TO authenticated
  USING ((SELECT public.is_admin(auth.uid()) OR public.has_role(auth.uid(), 'rh'::public.app_role))
    OR solicitante_id = auth.uid() OR dados ->> 'colaborador_id' IS NULL
    OR EXISTS (SELECT 1 FROM public.colaboradores_publicos p WHERE p.id::text = dados ->> 'colaborador_id'));

-- 3. DIRETORIO: as regras que listam a equipe por ele acompanham --------------------------
CREATE OR REPLACE VIEW public.colaboradores_publicos
WITH (security_invoker = false, security_barrier = true) AS
SELECT c.id, c.empresa_id, c.nome_completo, c.cargo, c.departamento,
       CASE WHEN c.status::text IN ('ferias', 'afastado') AND current_user = 'authenticated'
                 AND c.user_id IS DISTINCT FROM auth.uid() AND NOT COALESCE(public.pode_gerir_rh(c.empresa_id), false)
            THEN ('ausente'::text)::public.status_colaborador ELSE c.status END AS status,
       c.foto_url, c.matricula
  FROM public.colaboradores c
 WHERE current_user IN ('postgres', 'service_role', 'supabase_admin')
    OR (current_user = 'authenticated'
        AND (c.user_id = auth.uid() OR public.pode_gerir_rh(c.empresa_id) OR public.pode_editar_colaborador(c.id)));
COMMENT ON VIEW public.colaboradores_publicos IS
  'Diretorio de trabalho: id, nome, cargo, setor, situacao, foto e matricula. RH ve a empresa; gestor, quem responde a ele; os demais, a si mesmos. Para quem nao e do RH, ferias e afastado aparecem como ausente. Nao acrescentar dado pessoal.';

-- 4. FUNCOES: troca so a condicao de acesso; o resto do corpo fica igual ao que esta no banco.
-- registrar_batida_ponto nao muda: a batida do totem vale o relogio do servidor, e corrigir ja passa por pode_decidir_ajuste_ponto.
DO $funcoes$
DECLARE
  f record;
  v_def text;
BEGIN
  FOR f IN
    SELECT * FROM (VALUES
      ('public.colaboradores_visiveis()', 'public.pode_gerir_pessoas(c.empresa_id)', 'public.pode_editar_colaborador(c.id)'),
      ('public.pode_decidir_ajuste_ponto(uuid,uuid)', 'public.pode_gerir_pessoas(_empresa_id)', 'public.pode_editar_colaborador(_colaborador_id)'),
      ('public.aprovar_despesa(uuid,text)', 'public.pode_gerir_pessoas(empresa_id)', '(public.pode_gerir_rh(empresa_id) OR public.pode_editar_colaborador(colaborador_id))'),
      ('public.rejeitar_despesa(uuid,text)', 'public.pode_gerir_pessoas(empresa_id)', '(public.pode_gerir_rh(empresa_id) OR public.pode_editar_colaborador(colaborador_id))'),
      ('public.programacao_ferias_aprovar_gestor(uuid)', 'public.has_role(auth.uid(),''gestor'')', 'COALESCE(public.pode_editar_colaborador(r.colaborador_id), false)'),
      ('public.programacao_ferias_mover(uuid,integer,date)', 'public.has_role(auth.uid(),''gestor'')', 'COALESCE(public.pode_editar_colaborador(r.colaborador_id), false)'),
      ('public.programacao_ferias_rejeitar(uuid,text)', 'public.has_role(auth.uid(),''gestor'')', 'COALESCE(public.pode_editar_colaborador(r.colaborador_id), false)'),
      ('public.medida_aprovar(uuid,text)', 'public.pode_gerir_pessoas(v_medida.empresa_id)', 'public.pode_editar_colaborador(v_medida.colaborador_id)'),
      ('public.medida_rejeitar(uuid,text)', 'public.pode_gerir_pessoas(v_medida.empresa_id)', 'public.pode_editar_colaborador(v_medida.colaborador_id)'),
      ('public.solicitar_adiantamento_13_ferias(uuid)', 'public.pode_gerir_pessoas(v_ferias.empresa_id)', 'public.pode_gerir_rh(v_ferias.empresa_id) OR public.pode_editar_colaborador(v_ferias.colaborador_id)'),
      ('public.quem_substitui(uuid,date)', 'public.pode_gerir_pessoas(v_pessoa.empresa_id)', 'public.pode_gerir_rh(v_pessoa.empresa_id) OR public.pode_editar_colaborador(v_pessoa.id)'),
      ('public.get_colaborador_banco_horas(uuid)', 'public.pode_gerir_pessoas(v_empresa_id)', 'public.pode_editar_colaborador(p_colaborador_id)'),
      ('public.colaborador_usa_relogio_por_id(uuid)', 'public.pode_gerir_pessoas(v_empresa_id)', 'public.pode_editar_colaborador(_colaborador_id)'),
      ('public.pode_ver_arquivo_de_pessoa(text,text)', 'COALESCE(public.pode_gerir_pessoas(public.storage_path_empresa_id(_nome)), false)',
       'EXISTS (SELECT 1 FROM public.despesas e WHERE e.id::text = split_part(_nome, ''/'', 2) AND public.pode_editar_colaborador(e.colaborador_id))')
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
