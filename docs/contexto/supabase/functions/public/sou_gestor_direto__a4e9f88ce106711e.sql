CREATE OR REPLACE FUNCTION public.sou_gestor_direto(_colaborador_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
  SELECT auth.uid() IS NOT NULL
     AND public.has_role(auth.uid(), 'gestor'::public.app_role)
     AND EXISTS (
       SELECT 1
         FROM public.colaboradores p
         JOIN public.colaboradores g ON g.id = p.supervisor_id AND g.empresa_id = p.empresa_id
        WHERE p.id = _colaborador_id
          AND g.user_id = auth.uid()
          AND g.id <> p.id
          AND p.user_id IS DISTINCT FROM auth.uid()
          AND g.status::text <> 'desligado'
          AND p.empresa_id IN (SELECT public.get_user_empresas(auth.uid())))
$function$
