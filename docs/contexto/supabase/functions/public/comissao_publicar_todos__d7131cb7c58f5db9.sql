CREATE OR REPLACE FUNCTION public.comissao_publicar_todos(_empresa_id uuid, _desde date)
 RETURNS integer
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
  SELECT COALESCE(sum(public.comissao_publicar_percentual(c.id, _desde)), 0)::integer
    FROM public.colaboradores c WHERE c.empresa_id = _empresa_id;
$function$
