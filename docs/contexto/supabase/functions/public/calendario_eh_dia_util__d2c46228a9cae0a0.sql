CREATE OR REPLACE FUNCTION public.calendario_eh_dia_util(p_empresa_id uuid, p_data date, p_uf text DEFAULT NULL::text, p_cidade text DEFAULT NULL::text)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_catalog'
AS $function$
  SELECT public.eh_dia_util_br(p_data)
     AND NOT EXISTS (
       SELECT 1
       FROM public.feriados AS f
       WHERE f.data = p_data
         AND (f.empresa_id IS NULL OR f.empresa_id = p_empresa_id)
         AND (SELECT public.feriado_vale_em(f.uf, f.cidade, l.uf, l.cidade) FROM public.calendario_lugar(p_empresa_id, p_uf, p_cidade) l)
     );
$function$
