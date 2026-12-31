CREATE OR REPLACE FUNCTION public.definir_numero_relogio(_dispositivo_id uuid, _numero text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  v public.ponto_rep_dispositivos;
  v_numero text := regexp_replace(COALESCE(_numero, ''), '\D', '', 'g');
BEGIN
  SELECT * INTO v FROM public.ponto_rep_dispositivos d WHERE d.id = _dispositivo_id FOR UPDATE;
  IF NOT FOUND OR NOT COALESCE(public.pode_gerir_rh(v.empresa_id), false) THEN
    RAISE EXCEPTION 'Só o RH ou o administrador da empresa informa o número do relógio.' USING ERRCODE = '42501';
  END IF;
  IF v_numero !~ '^[0-9]{17}$' THEN
    RAISE EXCEPTION 'O número de fabricação tem 17 dígitos.' USING ERRCODE = '22023';
  END IF;
  UPDATE public.ponto_rep_dispositivos SET numero_rep = v_numero, updated_at = now() WHERE id = v.id;
  INSERT INTO public.audit_log (tabela, registro_id, acao, user_id, empresa_id, dados_anteriores, dados_novos)
  VALUES ('ponto_rep_dispositivos', v.id, 'UPDATE', auth.uid(), v.empresa_id, jsonb_build_object('numero_rep', v.numero_rep), jsonb_build_object('numero_rep', v_numero));
END
$function$
