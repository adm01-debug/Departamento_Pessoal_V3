CREATE OR REPLACE FUNCTION public.barrar_exclusao_em_massa()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public'
AS $function$
BEGIN
  IF current_user NOT IN ('anon', 'authenticated') OR (TG_NARGS > 0 AND TG_ARGV[0] = 'lista_filha') THEN
    RETURN CASE WHEN TG_LEVEL = 'ROW' THEN OLD END;
  END IF;
  IF TG_LEVEL = 'STATEMENT' THEN
    PERFORM set_config('app.exclusao_linhas', '0', true);
    RETURN NULL;
  END IF;
  IF COALESCE(NULLIF(current_setting('app.exclusao_linhas', true), ''), '0')::integer >= 1 THEN
    RAISE EXCEPTION 'Exclusão em massa não é permitida: exclua um registro por vez' USING ERRCODE = '42501';
  END IF;
  PERFORM set_config('app.exclusao_linhas', '1', true);
  RETURN OLD;
END $function$
