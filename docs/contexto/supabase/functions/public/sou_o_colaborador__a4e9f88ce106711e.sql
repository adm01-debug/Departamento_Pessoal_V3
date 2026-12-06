CREATE OR REPLACE FUNCTION public.sou_o_colaborador(_colaborador_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'extensions', 'pg_temp'
AS $function$
  SELECT auth.uid() IS NOT NULL
     AND _colaborador_id IS NOT NULL
     AND EXISTS (
       SELECT 1
       FROM public.colaboradores c
       WHERE c.id = _colaborador_id
         AND (c.user_id = auth.uid() OR c.id = auth.uid())
     );
$function$
