CREATE OR REPLACE FUNCTION public.associar_pis_colaborador_afdt(_divergencia_id uuid, _colaborador_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  v_div public.afdt_divergencias%ROWTYPE;
  v_colab_empresa uuid;
  v_gravou int;
BEGIN
  SELECT * INTO v_div FROM public.afdt_divergencias WHERE id = _divergencia_id FOR UPDATE;
  IF v_div.id IS NULL THEN RAISE EXCEPTION 'Divergência não encontrada'; END IF;
  IF NOT coalesce(public.pode_gerir_rh(v_div.empresa_id), false) THEN
    RAISE EXCEPTION 'Sem permissão para esta empresa' USING ERRCODE = '42501';
  END IF;
  IF v_div.pis IS NULL THEN RAISE EXCEPTION 'Divergência sem PIS'; END IF;
  SELECT empresa_id INTO v_colab_empresa FROM public.colaboradores WHERE id = _colaborador_id;
  IF v_colab_empresa IS DISTINCT FROM v_div.empresa_id THEN
    RAISE EXCEPTION 'Colaborador não pertence à empresa da divergência';
  END IF;

  -- Preenche o PIS so quando esta vazio (nunca sobrescreve).
  UPDATE public.colaboradores SET pis_pasep = v_div.pis
   WHERE id = _colaborador_id AND (pis_pasep IS NULL OR pis_pasep = '');
  GET DIAGNOSTICS v_gravou = ROW_COUNT;

  UPDATE public.afdt_divergencias
     SET colaborador_id = _colaborador_id,
         observacao = COALESCE(observacao, '') || ' [PIS associado ao colaborador ' || _colaborador_id || ']'
   WHERE id = _divergencia_id;

  -- A trilha guarda o fato; o numero do PIS fica so no cadastro e na divergencia.
  INSERT INTO public.trilha_auditoria_ponto (ponto_id, usuario_id, acao, dados_anteriores, dados_novos, justificativa)
  VALUES (v_div.batida_id, auth.uid(), 'pis_associado_via_afdt',
          jsonb_build_object('colaborador_id', v_div.colaborador_id),
          jsonb_build_object('empresa_id', v_div.empresa_id, 'colaborador_id', _colaborador_id,
                             'divergencia_id', _divergencia_id, 'pis_preenchido', v_gravou = 1),
          'PIS associado a partir de AFDT');
END
$function$
