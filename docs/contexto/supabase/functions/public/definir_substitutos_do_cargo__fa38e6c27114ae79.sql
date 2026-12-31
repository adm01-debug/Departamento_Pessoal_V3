CREATE OR REPLACE FUNCTION public.definir_substitutos_do_cargo(_cargo_id uuid, _substitutos uuid[], _juntos boolean DEFAULT false)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  v_empresa uuid;
  v_total int := COALESCE(cardinality(_substitutos), 0);
BEGIN
  SELECT k.empresa_id INTO v_empresa FROM public.cargos k WHERE k.id = _cargo_id;
  IF v_empresa IS NULL OR NOT COALESCE(public.pode_gerir_rh(v_empresa), false) THEN
    RAISE EXCEPTION 'Só o RH ou o administrador da empresa define quem substitui o cargo.' USING ERRCODE = '42501';
  END IF;
  IF COALESCE(_juntos, false) AND v_total < 2 THEN
    RAISE EXCEPTION 'Para valer só com todos juntos, escolha pelo menos dois substitutos.' USING ERRCODE = '22023';
  END IF;
  IF v_total <> (SELECT count(DISTINCT s) FROM unnest(_substitutos) s) THEN
    RAISE EXCEPTION 'O mesmo cargo aparece duas vezes na lista de substitutos.' USING ERRCODE = '22023';
  END IF;
  PERFORM 1 FROM public.cargos k WHERE k.id = _cargo_id FOR UPDATE;
  DELETE FROM public.cargos_substitutos s WHERE s.cargo_id = _cargo_id;
  INSERT INTO public.cargos_substitutos (cargo_id, substituto_id, empresa_id, ordem)
  SELECT _cargo_id, s.id, v_empresa, s.n FROM unnest(_substitutos) WITH ORDINALITY s(id, n);
  UPDATE public.cargos k SET substituicao = CASE WHEN COALESCE(_juntos, false) THEN 'juntos' ELSE 'um' END
   WHERE k.id = _cargo_id AND k.substituicao IS DISTINCT FROM CASE WHEN COALESCE(_juntos, false) THEN 'juntos' ELSE 'um' END;
END
$function$
