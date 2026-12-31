CREATE OR REPLACE FUNCTION public.local_do_colaborador(_colaborador_id uuid)
 RETURNS TABLE(uf text, cidade text)
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
  SELECT CASE WHEN d.uf IS NULL THEN NULLIF(btrim(e.uf), '') ELSE d.uf END,
         CASE WHEN d.uf IS NULL THEN NULLIF(btrim(e.cidade), '') ELSE d.cidade END
    FROM public.colaboradores c
    LEFT JOIN public.empresas e ON e.id = c.empresa_id
    LEFT JOIN LATERAL (
      SELECT x.uf, x.cidade FROM public.departamentos x
       WHERE x.empresa_id = c.empresa_id AND lower(btrim(x.nome)) = lower(btrim(c.departamento)) AND x.ativo IS NOT FALSE
       ORDER BY x.created_at, x.id LIMIT 1) d ON true
   WHERE c.id = _colaborador_id
$function$
