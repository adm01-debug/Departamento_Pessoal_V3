CREATE OR REPLACE FUNCTION public.dp_telemetria_purgar(_antes timestamp with time zone)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_removidas integer;
BEGIN
  RAISE EXCEPTION 'Expurgo desligado: os registros do sistema são guardados para sempre.' USING ERRCODE = '0A000';

  IF auth.uid() IS NULL OR NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'telemetria: somente admin' USING ERRCODE = '42501';
  END IF;

  IF _antes IS NULL OR _antes > now() - interval '24 hours' THEN
    RAISE EXCEPTION 'telemetria: o corte da purga precisa ser anterior a 24h' USING ERRCODE = '22023';
  END IF;

  DELETE FROM public.query_telemetry t
   WHERE t.created_at < _antes
     AND (t.empresa_id IS NULL OR public.pertence_a_empresa(t.empresa_id));

  GET DIAGNOSTICS v_removidas = ROW_COUNT;
  RETURN v_removidas;
END
$function$
