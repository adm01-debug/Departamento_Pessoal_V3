CREATE OR REPLACE FUNCTION public.fn_responsavel_pelo_cargo(_cargos uuid[])
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
  UPDATE public.departamentos d SET responsavel_id = x.pessoa
    FROM (SELECT e.id, CASE WHEN count(c.id) = 1 THEN (array_agg(c.id))[1] END AS pessoa
            FROM public.departamentos e
            LEFT JOIN public.colaboradores c ON c.cargo_id = e.cargo_chefe_id AND c.empresa_id = e.empresa_id
                 AND public.colaborador_trabalha(c.status, c.metadata)
           WHERE e.cargo_chefe_id = ANY (_cargos) GROUP BY e.id) x
   WHERE d.id = x.id AND d.responsavel_id IS DISTINCT FROM x.pessoa;
$function$
