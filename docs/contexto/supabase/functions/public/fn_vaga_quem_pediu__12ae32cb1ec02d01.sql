CREATE OR REPLACE FUNCTION public.fn_vaga_quem_pediu()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
BEGIN
  IF current_user = 'authenticated' AND NOT COALESCE(public.pode_gerir_rh(NEW.empresa_id), false) THEN
    NEW.solicitada_por := CASE WHEN TG_OP = 'INSERT' THEN auth.uid() ELSE OLD.solicitada_por END;
  END IF;
  RETURN NEW;
END
$function$
