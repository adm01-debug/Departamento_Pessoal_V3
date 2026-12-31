CREATE OR REPLACE FUNCTION public.calendario_lugar(p_empresa_id uuid, p_uf text, p_cidade text)
 RETURNS TABLE(uf text, cidade text)
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
  SELECT CASE WHEN p_uf IS NULL AND p_cidade IS NULL THEN e.prazo_uf ELSE p_uf END,
         CASE WHEN p_uf IS NULL AND p_cidade IS NULL THEN e.prazo_cidade ELSE p_cidade END
    FROM (VALUES (1)) x(n) LEFT JOIN public.empresas e ON e.id = p_empresa_id
$function$
