CREATE OR REPLACE FUNCTION public.fn_cargos_substitutos_mesma_empresa()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
BEGIN
  IF (SELECT count(*) FROM public.cargos k WHERE k.id IN (NEW.cargo_id, NEW.substituto_id) AND k.empresa_id = NEW.empresa_id) <> 2 THEN
    RAISE EXCEPTION 'cargo e substituto precisam ser da mesma empresa' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END
$function$
