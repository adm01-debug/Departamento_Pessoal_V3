CREATE OR REPLACE FUNCTION public.barrar_exclusao_cadastro_principal()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public'
AS $function$
BEGIN
  IF current_user IN ('anon', 'authenticated') THEN
    RAISE EXCEPTION 'Este cadastro não pode ser excluído: use o desligamento ou o encerramento' USING ERRCODE = '42501';
  END IF;
  RETURN OLD;
END $function$
