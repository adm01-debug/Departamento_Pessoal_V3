CREATE OR REPLACE FUNCTION public.corrigir_batida_ponto(p_batida_id uuid, p_motivo text, p_hora time without time zone DEFAULT NULL::time without time zone, p_tipo text DEFAULT NULL::text)
 RETURNS batidas_ponto
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  v public.batidas_ponto;
  v_motivo text := btrim(COALESCE(p_motivo, ''));
  v_nova uuid;
BEGIN
  SELECT * INTO v FROM public.batidas_ponto WHERE id = p_batida_id FOR UPDATE;
  IF NOT FOUND OR NOT (COALESCE(public.pode_gerir_rh(v.empresa_id), false) AND public.pode_decidir_ajuste_ponto(v.empresa_id, v.colaborador_id)) THEN
    RAISE EXCEPTION 'Sem permissão para corrigir esta batida.' USING ERRCODE = '42501';
  END IF;
  IF length(v_motivo) < 5 THEN
    RAISE EXCEPTION 'Informe o motivo da correção.' USING ERRCODE = '22023';
  END IF;
  IF p_tipo IS NOT NULL AND p_tipo NOT IN ('entrada', 'saida') THEN
    RAISE EXCEPTION 'Tipo de batida inválido.' USING ERRCODE = '22023';
  END IF;
  IF v.desconsiderada_em IS NOT NULL THEN
    RAISE EXCEPTION 'Esta batida já foi corrigida.' USING ERRCODE = '22023';
  END IF;
  IF p_hora IS NOT NULL OR p_tipo IS NOT NULL THEN
    IF (COALESCE(p_hora, v.hora), COALESCE(p_tipo, v.tipo)) = (v.hora, v.tipo) THEN
      RAISE EXCEPTION 'A correção é igual à batida atual.' USING ERRCODE = '22023';
    END IF;
    v_nova := public.fn_batida_de_correcao(v.colaborador_id, v.empresa_id, v.data, COALESCE(p_hora, v.hora), COALESCE(p_tipo, v.tipo),
      v_motivo, jsonb_build_object('corrige_batida', v.id));
  END IF;
  PERFORM public.fn_batida_desconsiderar(v.id, v_nova, v_motivo);
  SELECT * INTO v FROM public.batidas_ponto WHERE id = COALESCE(v_nova, p_batida_id);
  RETURN v;
END
$function$
