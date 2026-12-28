CREATE OR REPLACE FUNCTION public.fn_comissao_historico_publicar()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
BEGIN
  PERFORM public.comissao_publicar_percentual(NEW.colaborador_id, NEW.desde);
  RETURN NULL;
END
$function$
