CREATE OR REPLACE FUNCTION public.fn_despesa_propria_so_comprovante()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
BEGIN
  IF auth.role() = 'authenticated' AND NOT COALESCE(public.pode_gerir_pessoas(OLD.empresa_id), false)
     AND to_jsonb(NEW) - ARRAY['comprovante_url', 'updated_at'] IS DISTINCT FROM to_jsonb(OLD) - ARRAY['comprovante_url', 'updated_at'] THEN
    RAISE EXCEPTION 'na propria despesa so o comprovante muda' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END
$function$
