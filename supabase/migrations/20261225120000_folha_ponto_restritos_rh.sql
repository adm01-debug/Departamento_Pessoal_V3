-- Folha e ponto por papel: RH/admin, o proprio colaborador e, no ponto, tambem o gestor.

-- audit-migration-style: allow-silent-drop policy nova desta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS folhas_pagamento_restrito_select ON public.folhas_pagamento;
CREATE POLICY folhas_pagamento_restrito_select ON public.folhas_pagamento AS RESTRICTIVE FOR SELECT TO authenticated
  USING (public.pode_gerir_rh(empresa_id) OR public.is_admin(auth.uid()) OR public.folha_do_colaborador(id));

-- audit-migration-style: allow-silent-drop policy nova desta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS itens_folha_restrito_select ON public.itens_folha;
CREATE POLICY itens_folha_restrito_select ON public.itens_folha AS RESTRICTIVE FOR SELECT TO authenticated
  USING (public.pode_gerir_rh((SELECT f.empresa_id FROM public.folhas_pagamento f WHERE f.id = itens_folha.folha_id)) OR public.is_admin(auth.uid()) OR public.sou_o_colaborador(colaborador_id));

-- audit-migration-style: allow-silent-drop policy nova desta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS itens_folha_restrito_insert ON public.itens_folha;
CREATE POLICY itens_folha_restrito_insert ON public.itens_folha AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (public.pode_gerir_rh((SELECT f.empresa_id FROM public.folhas_pagamento f WHERE f.id = itens_folha.folha_id)) OR public.is_admin(auth.uid()));

-- audit-migration-style: allow-silent-drop policy nova desta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS itens_folha_restrito_update ON public.itens_folha;
CREATE POLICY itens_folha_restrito_update ON public.itens_folha AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (public.pode_gerir_rh((SELECT f.empresa_id FROM public.folhas_pagamento f WHERE f.id = itens_folha.folha_id)) OR public.is_admin(auth.uid()))
  WITH CHECK (public.pode_gerir_rh((SELECT f.empresa_id FROM public.folhas_pagamento f WHERE f.id = itens_folha.folha_id)) OR public.is_admin(auth.uid()));

-- audit-migration-style: allow-silent-drop policy nova desta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS itens_folha_restrito_delete ON public.itens_folha;
CREATE POLICY itens_folha_restrito_delete ON public.itens_folha AS RESTRICTIVE FOR DELETE TO authenticated
  USING (public.pode_gerir_rh((SELECT f.empresa_id FROM public.folhas_pagamento f WHERE f.id = itens_folha.folha_id)) OR public.is_admin(auth.uid()));

-- audit-migration-style: allow-silent-drop policy nova desta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS holerite_distribuicoes_restrito_select ON public.holerite_distribuicoes;
CREATE POLICY holerite_distribuicoes_restrito_select ON public.holerite_distribuicoes AS RESTRICTIVE FOR SELECT TO authenticated
  USING (public.pode_gerir_rh((SELECT f.empresa_id FROM public.folhas_pagamento f WHERE f.id = holerite_distribuicoes.folha_id)) OR public.is_admin(auth.uid()) OR public.sou_o_colaborador(colaborador_id));

-- audit-migration-style: allow-silent-drop policy nova desta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS historico_calculos_folha_restrito_select ON public.historico_calculos_folha;
CREATE POLICY historico_calculos_folha_restrito_select ON public.historico_calculos_folha AS RESTRICTIVE FOR SELECT TO authenticated
  USING (public.pode_gerir_rh(empresa_id) OR public.is_admin(auth.uid()));

-- audit-migration-style: allow-silent-drop policy nova desta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS historico_calculos_folha_restrito_insert ON public.historico_calculos_folha;
CREATE POLICY historico_calculos_folha_restrito_insert ON public.historico_calculos_folha AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (public.pode_gerir_rh(empresa_id) OR public.is_admin(auth.uid()));

-- audit-migration-style: allow-silent-drop policy nova desta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS provisoes_mensais_restrito_select ON public.provisoes_mensais;
CREATE POLICY provisoes_mensais_restrito_select ON public.provisoes_mensais AS RESTRICTIVE FOR SELECT TO authenticated
  USING (public.pode_gerir_rh(empresa_id) OR public.is_admin(auth.uid()));

-- audit-migration-style: allow-silent-drop policy nova desta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS provisoes_mensais_restrito_insert ON public.provisoes_mensais;
CREATE POLICY provisoes_mensais_restrito_insert ON public.provisoes_mensais AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (public.pode_gerir_rh(empresa_id) OR public.is_admin(auth.uid()));

-- audit-migration-style: allow-silent-drop policy nova desta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS provisoes_mensais_restrito_update ON public.provisoes_mensais;
CREATE POLICY provisoes_mensais_restrito_update ON public.provisoes_mensais AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (public.pode_gerir_rh(empresa_id) OR public.is_admin(auth.uid()))
  WITH CHECK (public.pode_gerir_rh(empresa_id) OR public.is_admin(auth.uid()));

-- audit-migration-style: allow-silent-drop policy nova desta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS provisoes_mensais_restrito_delete ON public.provisoes_mensais;
CREATE POLICY provisoes_mensais_restrito_delete ON public.provisoes_mensais AS RESTRICTIVE FOR DELETE TO authenticated
  USING (public.pode_gerir_rh(empresa_id) OR public.is_admin(auth.uid()));

-- audit-migration-style: allow-silent-drop policy nova desta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS registros_ponto_restrito_select ON public.registros_ponto;
CREATE POLICY registros_ponto_restrito_select ON public.registros_ponto AS RESTRICTIVE FOR SELECT TO authenticated
  USING (public.pode_gerir_rh(COALESCE(empresa_id, (SELECT c.empresa_id FROM public.colaboradores c WHERE c.id = registros_ponto.colaborador_id))) OR public.is_admin(auth.uid()) OR public.pode_gerir_pessoas(COALESCE(empresa_id, (SELECT c.empresa_id FROM public.colaboradores c WHERE c.id = registros_ponto.colaborador_id))) OR public.sou_o_colaborador(colaborador_id));

-- audit-migration-style: allow-silent-drop policy nova desta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS batidas_ponto_restrito_select ON public.batidas_ponto;
CREATE POLICY batidas_ponto_restrito_select ON public.batidas_ponto AS RESTRICTIVE FOR SELECT TO authenticated
  USING (public.pode_gerir_rh(empresa_id) OR public.is_admin(auth.uid()) OR public.pode_gerir_pessoas(empresa_id) OR public.sou_o_colaborador(colaborador_id));

-- audit-migration-style: allow-silent-drop policy nova desta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS ajustes_ponto_restrito_select ON public.ajustes_ponto;
CREATE POLICY ajustes_ponto_restrito_select ON public.ajustes_ponto AS RESTRICTIVE FOR SELECT TO authenticated
  USING (public.pode_gerir_rh((SELECT c.empresa_id FROM public.colaboradores c WHERE c.id = ajustes_ponto.colaborador_id)) OR public.is_admin(auth.uid()) OR public.pode_gerir_pessoas((SELECT c.empresa_id FROM public.colaboradores c WHERE c.id = ajustes_ponto.colaborador_id)) OR public.sou_o_colaborador(colaborador_id));

-- audit-migration-style: allow-silent-drop policy nova desta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS ajustes_ponto_restrito_insert ON public.ajustes_ponto;
CREATE POLICY ajustes_ponto_restrito_insert ON public.ajustes_ponto AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (public.pode_gerir_rh((SELECT c.empresa_id FROM public.colaboradores c WHERE c.id = ajustes_ponto.colaborador_id)) OR public.is_admin(auth.uid()) OR public.pode_gerir_pessoas((SELECT c.empresa_id FROM public.colaboradores c WHERE c.id = ajustes_ponto.colaborador_id)) OR public.sou_o_colaborador(colaborador_id));

-- audit-migration-style: allow-silent-drop policy nova desta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS ajustes_ponto_restrito_update ON public.ajustes_ponto;
CREATE POLICY ajustes_ponto_restrito_update ON public.ajustes_ponto AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (public.pode_gerir_rh((SELECT c.empresa_id FROM public.colaboradores c WHERE c.id = ajustes_ponto.colaborador_id)) OR public.is_admin(auth.uid()) OR public.pode_gerir_pessoas((SELECT c.empresa_id FROM public.colaboradores c WHERE c.id = ajustes_ponto.colaborador_id)))
  WITH CHECK (public.pode_gerir_rh((SELECT c.empresa_id FROM public.colaboradores c WHERE c.id = ajustes_ponto.colaborador_id)) OR public.is_admin(auth.uid()) OR public.pode_gerir_pessoas((SELECT c.empresa_id FROM public.colaboradores c WHERE c.id = ajustes_ponto.colaborador_id)));

-- audit-migration-style: allow-silent-drop policy nova desta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS ajustes_ponto_restrito_delete ON public.ajustes_ponto;
CREATE POLICY ajustes_ponto_restrito_delete ON public.ajustes_ponto AS RESTRICTIVE FOR DELETE TO authenticated
  USING (public.pode_gerir_rh((SELECT c.empresa_id FROM public.colaboradores c WHERE c.id = ajustes_ponto.colaborador_id)) OR public.is_admin(auth.uid()) OR public.pode_gerir_pessoas((SELECT c.empresa_id FROM public.colaboradores c WHERE c.id = ajustes_ponto.colaborador_id)));

-- audit-migration-style: allow-silent-drop policy nova desta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS banco_horas_restrito_select ON public.banco_horas;
CREATE POLICY banco_horas_restrito_select ON public.banco_horas AS RESTRICTIVE FOR SELECT TO authenticated
  USING (public.pode_gerir_rh(COALESCE(empresa_id, (SELECT c.empresa_id FROM public.colaboradores c WHERE c.id = banco_horas.colaborador_id))) OR public.is_admin(auth.uid()) OR public.pode_gerir_pessoas(COALESCE(empresa_id, (SELECT c.empresa_id FROM public.colaboradores c WHERE c.id = banco_horas.colaborador_id))) OR public.sou_o_colaborador(colaborador_id));

-- audit-migration-style: allow-silent-drop policy nova desta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS banco_horas_restrito_insert ON public.banco_horas;
CREATE POLICY banco_horas_restrito_insert ON public.banco_horas AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (public.pode_gerir_rh(COALESCE(empresa_id, (SELECT c.empresa_id FROM public.colaboradores c WHERE c.id = banco_horas.colaborador_id))) OR public.is_admin(auth.uid()) OR public.pode_gerir_pessoas(COALESCE(empresa_id, (SELECT c.empresa_id FROM public.colaboradores c WHERE c.id = banco_horas.colaborador_id))));

-- audit-migration-style: allow-silent-drop policy nova desta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS banco_horas_restrito_update ON public.banco_horas;
CREATE POLICY banco_horas_restrito_update ON public.banco_horas AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (public.pode_gerir_rh(COALESCE(empresa_id, (SELECT c.empresa_id FROM public.colaboradores c WHERE c.id = banco_horas.colaborador_id))) OR public.is_admin(auth.uid()) OR public.pode_gerir_pessoas(COALESCE(empresa_id, (SELECT c.empresa_id FROM public.colaboradores c WHERE c.id = banco_horas.colaborador_id))))
  WITH CHECK (public.pode_gerir_rh(COALESCE(empresa_id, (SELECT c.empresa_id FROM public.colaboradores c WHERE c.id = banco_horas.colaborador_id))) OR public.is_admin(auth.uid()) OR public.pode_gerir_pessoas(COALESCE(empresa_id, (SELECT c.empresa_id FROM public.colaboradores c WHERE c.id = banco_horas.colaborador_id))));

-- audit-migration-style: allow-silent-drop policy nova desta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS banco_horas_restrito_delete ON public.banco_horas;
CREATE POLICY banco_horas_restrito_delete ON public.banco_horas AS RESTRICTIVE FOR DELETE TO authenticated
  USING (public.pode_gerir_rh(COALESCE(empresa_id, (SELECT c.empresa_id FROM public.colaboradores c WHERE c.id = banco_horas.colaborador_id))) OR public.is_admin(auth.uid()) OR public.pode_gerir_pessoas(COALESCE(empresa_id, (SELECT c.empresa_id FROM public.colaboradores c WHERE c.id = banco_horas.colaborador_id))));
