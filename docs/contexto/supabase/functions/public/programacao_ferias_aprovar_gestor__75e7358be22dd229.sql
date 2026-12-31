CREATE OR REPLACE FUNCTION public.programacao_ferias_aprovar_gestor(_id uuid)
 RETURNS ferias_programacao
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE r public.ferias_programacao;
BEGIN
  SELECT * INTO r FROM public.ferias_programacao WHERE id = _id FOR UPDATE;
  IF r.id IS NULL THEN RAISE EXCEPTION 'Programação não encontrada' USING ERRCODE='P0002'; END IF;
  IF NOT public.user_belongs_to_empresa(auth.uid(), r.empresa_id) THEN
    RAISE EXCEPTION 'Sem permissão de escopo' USING ERRCODE='42501';
  END IF;
  IF NOT ((COALESCE(public.sou_gestor_direto(r.colaborador_id), false) AND r.status::text IN ('rascunho', 'sugerido_gestor')) OR public.has_role(auth.uid(),'rh') OR public.has_role(auth.uid(),'admin')) THEN
    RAISE EXCEPTION 'Apenas gestor/RH pode aprovar' USING ERRCODE='42501';
  END IF;
  IF r.status NOT IN ('sugerido_gestor','rascunho') THEN
    RAISE EXCEPTION 'Status atual não permite aprovação do gestor: %', r.status USING ERRCODE='22023';
  END IF;

  UPDATE public.ferias_programacao
     SET status = 'aprovado_gestor', aprovado_gestor_por = auth.uid(), aprovado_gestor_em = now()
   WHERE id = _id
  RETURNING * INTO r;

  INSERT INTO public.audit_log_unified(source_table, entity, entity_id, action, user_id, empresa_id, payload)
  VALUES ('ferias_programacao', 'ferias_programacao', _id, 'APROVAR_GESTOR', auth.uid(), r.empresa_id, to_jsonb(r));
  RETURN r;
END $function$
