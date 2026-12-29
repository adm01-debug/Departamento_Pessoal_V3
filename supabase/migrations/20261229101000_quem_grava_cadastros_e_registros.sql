-- Quem grava em cadastros de apoio e em registros que a pessoa abre para si.
--
-- A leitura nao muda. As regras existentes ficam; entram regras RESTRICTIVE por comando, somadas com AND.

-- Regra de elegibilidade de beneficio: RH.
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS rh_inclui ON public.beneficio_regras_elegibilidade;
CREATE POLICY rh_inclui ON public.beneficio_regras_elegibilidade AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (public.is_admin(auth.uid()) OR public.pode_gerir_rh(empresa_id));
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS rh_altera ON public.beneficio_regras_elegibilidade;
CREATE POLICY rh_altera ON public.beneficio_regras_elegibilidade AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (public.is_admin(auth.uid()) OR public.pode_gerir_rh(empresa_id))
  WITH CHECK (public.is_admin(auth.uid()) OR public.pode_gerir_rh(empresa_id));
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS rh_exclui ON public.beneficio_regras_elegibilidade;
CREATE POLICY rh_exclui ON public.beneficio_regras_elegibilidade AS RESTRICTIVE FOR DELETE TO authenticated
  USING (public.is_admin(auth.uid()) OR public.pode_gerir_rh(empresa_id));

-- Catalogo de competencias: quem gere pessoas, como a matriz de competencias.
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS gestao_inclui ON public.competencias_config;
CREATE POLICY gestao_inclui ON public.competencias_config AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (public.is_admin(auth.uid()) OR public.pode_gerir_pessoas(empresa_id));
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS gestao_altera ON public.competencias_config;
CREATE POLICY gestao_altera ON public.competencias_config AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (public.is_admin(auth.uid()) OR public.pode_gerir_pessoas(empresa_id))
  WITH CHECK (public.is_admin(auth.uid()) OR public.pode_gerir_pessoas(empresa_id));
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS gestao_exclui ON public.competencias_config;
CREATE POLICY gestao_exclui ON public.competencias_config AS RESTRICTIVE FOR DELETE TO authenticated
  USING (public.is_admin(auth.uid()) OR public.pode_gerir_pessoas(empresa_id));

-- Servicos e horarios da clinica parceira: RH da empresa da clinica (a inclusao ja era assim).
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS rh_altera ON public.clinicas_partners_servicos;
CREATE POLICY rh_altera ON public.clinicas_partners_servicos AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.clinicas_partners c WHERE c.id = clinica_id AND public.pode_gerir_rh(c.empresa_id)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.clinicas_partners c WHERE c.id = clinica_id AND public.pode_gerir_rh(c.empresa_id)));
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS rh_exclui ON public.clinicas_partners_servicos;
CREATE POLICY rh_exclui ON public.clinicas_partners_servicos AS RESTRICTIVE FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.clinicas_partners c WHERE c.id = clinica_id AND public.pode_gerir_rh(c.empresa_id)));
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS rh_altera ON public.clinicas_partners_horarios;
CREATE POLICY rh_altera ON public.clinicas_partners_horarios AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.clinicas_partners c WHERE c.id = clinica_id AND public.pode_gerir_rh(c.empresa_id)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.clinicas_partners c WHERE c.id = clinica_id AND public.pode_gerir_rh(c.empresa_id)));
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS rh_exclui ON public.clinicas_partners_horarios;
CREATE POLICY rh_exclui ON public.clinicas_partners_horarios AS RESTRICTIVE FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.clinicas_partners c WHERE c.id = clinica_id AND public.pode_gerir_rh(c.empresa_id)));

-- Periodo aquisitivo de ferias: RH, como a tabela de ferias. As rotinas do banco continuam calculando.
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS rh_inclui ON public.periodos_aquisitivos;
CREATE POLICY rh_inclui ON public.periodos_aquisitivos AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.colaboradores c WHERE c.id = colaborador_id AND public.pode_gerir_rh(c.empresa_id)));
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS rh_altera ON public.periodos_aquisitivos;
CREATE POLICY rh_altera ON public.periodos_aquisitivos AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.colaboradores c WHERE c.id = colaborador_id AND public.pode_gerir_rh(c.empresa_id)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.colaboradores c WHERE c.id = colaborador_id AND public.pode_gerir_rh(c.empresa_id)));
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS rh_exclui ON public.periodos_aquisitivos;
CREATE POLICY rh_exclui ON public.periodos_aquisitivos AS RESTRICTIVE FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.colaboradores c WHERE c.id = colaborador_id AND public.pode_gerir_rh(c.empresa_id)));

-- Registro da integracao antiga: administrador.
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS administrador_inclui ON public.bitrix24_sync_logs;
CREATE POLICY administrador_inclui ON public.bitrix24_sync_logs AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (public.is_admin(auth.uid()));

-- Assinatura do regimento: em nome proprio, ou pelo RH.
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS assina_em_nome_proprio ON public.sst_regimento_assinaturas;
CREATE POLICY assina_em_nome_proprio ON public.sst_regimento_assinaturas AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (public.pode_gerir_rh(empresa_id) OR public.sou_o_colaborador(colaborador_id));

-- Resposta de pesquisa: anonima, em nome proprio, ou por quem gere pessoas.
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS responde_em_nome_proprio ON public.pesquisas_respostas;
CREATE POLICY responde_em_nome_proprio ON public.pesquisas_respostas AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_admin(auth.uid()) OR public.has_role(auth.uid(), 'rh'::public.app_role) OR public.has_role(auth.uid(), 'gestor'::public.app_role))
    OR colaborador_id IS NULL OR public.sou_o_colaborador(colaborador_id));

-- Documento enviado pela propria pessoa entra sem validacao; depois de validado, so o RH exclui.
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS proprio_entra_sem_validacao ON public.documentos;
CREATE POLICY proprio_entra_sem_validacao ON public.documentos AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_admin(auth.uid()) OR public.has_role(auth.uid(), 'rh'::public.app_role))
    OR (validado IS NOT TRUE AND validado_por IS NULL));
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS validado_so_rh_exclui ON public.documentos;
CREATE POLICY validado_so_rh_exclui ON public.documentos AS RESTRICTIVE FOR DELETE TO authenticated
  USING ((SELECT public.is_admin(auth.uid()) OR public.has_role(auth.uid(), 'rh'::public.app_role)) OR validado IS NOT TRUE);

-- Ajuste de ponto aberto pela propria pessoa entra pendente.
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS proprio_entra_pendente ON public.ajustes_ponto;
CREATE POLICY proprio_entra_pendente ON public.ajustes_ponto AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_admin(auth.uid()) OR public.has_role(auth.uid(), 'rh'::public.app_role) OR public.has_role(auth.uid(), 'gestor'::public.app_role))
    OR (status = 'pendente' AND aprovado_por IS NULL AND aprovado_em IS NULL));
