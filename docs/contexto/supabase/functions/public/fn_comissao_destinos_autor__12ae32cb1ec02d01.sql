CREATE OR REPLACE FUNCTION public.fn_comissao_destinos_autor()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
BEGIN
  NEW.definido_por := auth.uid();
  NEW.updated_at := now();
  RETURN NEW;
END
$function$
