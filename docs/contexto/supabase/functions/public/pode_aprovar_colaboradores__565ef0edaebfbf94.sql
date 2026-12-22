CREATE OR REPLACE FUNCTION public.pode_aprovar_colaboradores(p_colaborador_ids uuid[])
 RETURNS TABLE(colaborador_id uuid, permitido boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT DISTINCT
         solicitado.id AS colaborador_id,
         public.pode_aprovar_colaborador(solicitado.id) AS permitido
    FROM unnest(COALESCE(p_colaborador_ids, ARRAY[]::uuid[])) AS solicitado(id)
   WHERE solicitado.id IS NOT NULL
   ORDER BY 1;
$function$
