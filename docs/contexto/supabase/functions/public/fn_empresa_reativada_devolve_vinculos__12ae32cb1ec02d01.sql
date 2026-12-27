CREATE OR REPLACE FUNCTION public.fn_empresa_reativada_devolve_vinculos()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
BEGIN
  PERFORM public.fn_devolver_vinculos_empresa(NEW.id, OLD.encerrada_em);
  RETURN NULL;
END
$function$
