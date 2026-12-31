CREATE OR REPLACE FUNCTION public.fn_chefia_acompanha_cargo()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
BEGIN
  IF TG_TABLE_NAME = 'departamentos' THEN
    PERFORM public.fn_responsavel_pelo_cargo(ARRAY[NEW.cargo_chefe_id]);
  ELSIF TG_OP = 'INSERT' THEN
    PERFORM public.fn_responsavel_pelo_cargo(ARRAY[NEW.cargo_id]);
  ELSIF TG_OP = 'DELETE' THEN
    PERFORM public.fn_responsavel_pelo_cargo(ARRAY[OLD.cargo_id]);
  ELSE
    PERFORM public.fn_responsavel_pelo_cargo(ARRAY[OLD.cargo_id, NEW.cargo_id]);
  END IF;
  RETURN NULL;
END
$function$
