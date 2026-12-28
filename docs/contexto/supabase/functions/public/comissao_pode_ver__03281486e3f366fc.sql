CREATE OR REPLACE FUNCTION public.comissao_pode_ver(_empresa_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
  SELECT coalesce(public.comissao_pode_ajustar(_empresa_id), false)
      OR coalesce(public.pode_gerir_rh(_empresa_id), false);
$function$
