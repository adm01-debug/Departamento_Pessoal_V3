-- O criterio da 20261229122000 nas tabelas de desenvolvimento, lotacao e pesquisa: a linha de uma pessoa e dela, do gestor direto
-- dela, do RH e do administrador. Resposta de pesquisa, opiniao sobre curso, consentimento e ordem de servico de uma pessoa: so dela e do RH.
-- Auditoria da folha: so do RH.
-- Linha sem pessoa (meta da empresa, local, ordem de servico por cargo) continua com as regras que ja tem.
-- Tabela nova com uma pessoa na linha: entra nesta lista ou na da 20261229122000.
DO $antes$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'despesas' AND policyname = 'porta_da_equipe_le') THEN
    RAISE EXCEPTION 'aplique antes a 20261229122000';
  END IF;
END
$antes$;

DO $tabelas$
DECLARE
  r record;
  c_rh constant text := '(SELECT COALESCE(public.is_admin(auth.uid()), false) OR COALESCE(public.has_role(auth.uid(), ''rh''::public.app_role), false))';
  c_eu constant text := 'public.sou_o_colaborador(colaborador_id)';
  v_gestor text;
  v_sem_pessoa text;
BEGIN
  FOR r IN
    SELECT * FROM (VALUES
      -- tabela, a pessoa inclui, a pessoa altera, vale o gestor direto, existe linha sem pessoa
      ('metas_okrs',                'false', 'false', true,  true),
      ('pdis',                      'false', 'false', true,  false),
      ('pdi_plano_desenvolvimento', 'false', 'true',  true,  true),
      ('inscricoes_cursos',         'true',  'true',  true,  false),
      ('treinamento_certificados',  'false', 'false', true,  false),
      ('lotacoes',                  'false', 'false', true,  true),
      ('colaborador_lotacoes',      'false', 'false', true,  false),
      ('lgpd_consentimentos',       'true',  'true',  false, false),
      ('sst_ordens_servico',        'false', 'false', false, true)
    ) t(tabela, propria_inclui, propria_altera, gestor_direto, sem_pessoa)
  LOOP
    v_gestor := CASE WHEN r.gestor_direto THEN ' OR public.sou_gestor_direto(colaborador_id)' ELSE '' END;
    v_sem_pessoa := CASE WHEN r.sem_pessoa THEN ' OR colaborador_id IS NULL' ELSE '' END;
    -- audit-migration-style: allow-silent-drop policies criadas por esta propria migration, para reaplicar
    EXECUTE format('DROP POLICY IF EXISTS porta_da_equipe_le ON public.%I', r.tabela);
    EXECUTE format('DROP POLICY IF EXISTS porta_da_equipe_inclui ON public.%I', r.tabela);
    EXECUTE format('DROP POLICY IF EXISTS porta_da_equipe_altera ON public.%I', r.tabela);
    EXECUTE format('DROP POLICY IF EXISTS porta_da_equipe_exclui ON public.%I', r.tabela);
    EXECUTE format('CREATE POLICY porta_da_equipe_le ON public.%I AS RESTRICTIVE FOR SELECT TO authenticated USING (%s OR %s%s%s)', r.tabela, c_rh, c_eu, v_gestor, v_sem_pessoa);
    EXECUTE format('CREATE POLICY porta_da_equipe_inclui ON public.%I AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (%s OR (%s AND %s)%s%s)',
                   r.tabela, c_rh, c_eu, r.propria_inclui, v_gestor, v_sem_pessoa);
    EXECUTE format('CREATE POLICY porta_da_equipe_altera ON public.%I AS RESTRICTIVE FOR UPDATE TO authenticated USING (%s OR (%s AND %s)%s%s) WITH CHECK (%s OR (%s AND %s)%s%s)',
                   r.tabela, c_rh, c_eu, r.propria_altera, v_gestor, v_sem_pessoa, c_rh, c_eu, r.propria_altera, v_gestor, v_sem_pessoa);
    EXECUTE format('CREATE POLICY porta_da_equipe_exclui ON public.%I AS RESTRICTIVE FOR DELETE TO authenticated USING (%s%s%s)', r.tabela, c_rh, v_gestor, v_sem_pessoa);
  END LOOP;
END
$tabelas$;

-- Resposta de pesquisa: quem responde inclui a sua, ou a sem nome; so o RH le as sem nome e so ele muda ou exclui.
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS porta_da_equipe_le ON public.pesquisas_respostas;
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS porta_da_equipe_inclui ON public.pesquisas_respostas;
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS porta_da_equipe_altera ON public.pesquisas_respostas;
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS porta_da_equipe_exclui ON public.pesquisas_respostas;
CREATE POLICY porta_da_equipe_le ON public.pesquisas_respostas AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT COALESCE(public.is_admin(auth.uid()), false) OR COALESCE(public.has_role(auth.uid(), 'rh'::public.app_role), false)) OR public.sou_o_colaborador(colaborador_id));
CREATE POLICY porta_da_equipe_inclui ON public.pesquisas_respostas AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (colaborador_id IS NULL OR public.sou_o_colaborador(colaborador_id));
CREATE POLICY porta_da_equipe_altera ON public.pesquisas_respostas AS RESTRICTIVE FOR UPDATE TO authenticated
  USING ((SELECT COALESCE(public.is_admin(auth.uid()), false) OR COALESCE(public.has_role(auth.uid(), 'rh'::public.app_role), false)))
  WITH CHECK ((SELECT COALESCE(public.is_admin(auth.uid()), false) OR COALESCE(public.has_role(auth.uid(), 'rh'::public.app_role), false)));
CREATE POLICY porta_da_equipe_exclui ON public.pesquisas_respostas AS RESTRICTIVE FOR DELETE TO authenticated
  USING ((SELECT COALESCE(public.is_admin(auth.uid()), false) OR COALESCE(public.has_role(auth.uid(), 'rh'::public.app_role), false)));

-- Opiniao sobre o curso: chega a pessoa pela inscricao.
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS porta_da_equipe_le ON public.treinamento_feedback;
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS porta_da_equipe_inclui ON public.treinamento_feedback;
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS porta_da_equipe_altera ON public.treinamento_feedback;
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS porta_da_equipe_exclui ON public.treinamento_feedback;
CREATE POLICY porta_da_equipe_le ON public.treinamento_feedback AS RESTRICTIVE FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.inscricoes_cursos i WHERE i.id = inscricao_id AND (public.pode_gerir_rh(i.empresa_id) OR public.sou_o_colaborador(i.colaborador_id))));
CREATE POLICY porta_da_equipe_inclui ON public.treinamento_feedback AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.inscricoes_cursos i WHERE i.id = inscricao_id AND public.sou_o_colaborador(i.colaborador_id)));
CREATE POLICY porta_da_equipe_altera ON public.treinamento_feedback AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.inscricoes_cursos i WHERE i.id = inscricao_id AND public.pode_gerir_rh(i.empresa_id)));
CREATE POLICY porta_da_equipe_exclui ON public.treinamento_feedback AS RESTRICTIVE FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.inscricoes_cursos i WHERE i.id = inscricao_id AND public.pode_gerir_rh(i.empresa_id)));

-- Auditoria do calculo da folha: fala de cada pessoa da folha e e do RH.
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS porta_da_equipe_le ON public.folha_auditoria;
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS porta_da_equipe_inclui ON public.folha_auditoria;
CREATE POLICY porta_da_equipe_le ON public.folha_auditoria AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT COALESCE(public.is_admin(auth.uid()), false) OR COALESCE(public.has_role(auth.uid(), 'rh'::public.app_role), false)));
CREATE POLICY porta_da_equipe_inclui ON public.folha_auditoria AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK ((SELECT COALESCE(public.is_admin(auth.uid()), false) OR COALESCE(public.has_role(auth.uid(), 'rh'::public.app_role), false)));
