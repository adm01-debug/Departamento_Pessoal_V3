CREATE OR REPLACE FUNCTION public.fn_comissao_padrao_publicar()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('comissao_publicar', 0));  -- antes de escolher as pessoas
  PERFORM public.comissao_publicar_todos(NEW.empresa_id, (NEW.alterado_em AT TIME ZONE 'America/Sao_Paulo')::date);
  RETURN NULL;
END
$function$
