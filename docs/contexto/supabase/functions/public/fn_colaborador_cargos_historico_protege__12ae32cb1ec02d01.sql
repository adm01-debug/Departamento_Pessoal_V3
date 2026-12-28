CREATE OR REPLACE FUNCTION public.fn_colaborador_cargos_historico_protege()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
BEGIN
  RAISE EXCEPTION 'historico de cargo nao muda nem se apaga' USING ERRCODE = '42501';
END
$function$
