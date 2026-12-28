CREATE OR REPLACE FUNCTION public.resolver_divergencia_afdt(_divergencia_id uuid, _observacao text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  v_div public.afdt_divergencias%ROWTYPE;
BEGIN
  SELECT * INTO v_div FROM public.afdt_divergencias WHERE id = _divergencia_id FOR UPDATE;
  IF v_div.id IS NULL THEN
    RAISE EXCEPTION 'Divergência não encontrada';
  END IF;
  IF NOT coalesce(public.pode_gerir_rh(v_div.empresa_id), false) THEN
    RAISE EXCEPTION 'Sem permissão para esta empresa' USING ERRCODE = '42501';
  END IF;

  UPDATE public.afdt_divergencias
     SET resolvido = true, observacao = COALESCE(_observacao, observacao)
   WHERE id = _divergencia_id;

  INSERT INTO public.trilha_auditoria_ponto (ponto_id, usuario_id, acao, dados_anteriores, dados_novos, justificativa)
  VALUES (v_div.batida_id, auth.uid(), 'divergencia_afdt_resolvida',
          jsonb_build_object('resolvido', v_div.resolvido),
          jsonb_build_object('empresa_id', v_div.empresa_id, 'colaborador_id', v_div.colaborador_id,
                             'divergencia_id', _divergencia_id, 'resolvido', true),
          _observacao);
END
$function$
