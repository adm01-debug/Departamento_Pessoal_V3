CREATE OR REPLACE FUNCTION public.folha_do_colaborador(_folha_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
  SELECT auth.uid() IS NOT NULL
     AND _folha_id IS NOT NULL
     AND EXISTS (
       SELECT 1
         FROM public.folha_itens fi
         JOIN public.colaboradores c ON c.id = fi.colaborador_id
        WHERE fi.folha_id = _folha_id
          AND (c.user_id = auth.uid() OR c.id = auth.uid())
     );
$function$
