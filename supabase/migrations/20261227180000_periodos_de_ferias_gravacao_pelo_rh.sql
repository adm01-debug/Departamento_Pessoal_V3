-- Periodos de ferias e regra de elegibilidade de beneficio: gravacao pelo RH da empresa.
--
-- A leitura nao muda. As regras existentes ficam; entram regras RESTRICTIVE por comando, somadas com AND.
-- O mesmo texto esta na 20261229101000: aplicar as duas, em qualquer ordem, da o mesmo resultado.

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
