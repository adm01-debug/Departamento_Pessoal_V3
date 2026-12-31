CREATE OR REPLACE FUNCTION public.barrar_truncate()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public'
AS $function$
BEGIN
  RAISE EXCEPTION 'TRUNCATE não é permitido em %: nada é apagado sem trilha', TG_TABLE_NAME USING ERRCODE = '42501';
END $function$
