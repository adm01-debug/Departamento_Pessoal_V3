CREATE OR REPLACE FUNCTION public.fn_comissao_cargo_publicar()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('comissao_publicar', 0));  -- antes de escolher as pessoas
  PERFORM public.comissao_publicar_percentual(c.id, (now() AT TIME ZONE 'America/Sao_Paulo')::date)
     FROM public.colaboradores c
    WHERE c.empresa_id = NEW.empresa_id AND c.cargo_id IS NULL
      AND lower(btrim(c.cargo)) IN (lower(btrim(OLD.nome)), lower(btrim(NEW.nome)));
  RETURN NULL;
END
$function$
