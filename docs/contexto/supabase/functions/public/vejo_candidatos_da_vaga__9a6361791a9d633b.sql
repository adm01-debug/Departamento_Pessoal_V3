CREATE OR REPLACE FUNCTION public.vejo_candidatos_da_vaga(_vaga_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.vagas v
     WHERE v.id = _vaga_id
       AND (public.is_admin(auth.uid()) OR COALESCE(public.pode_gerir_rh(v.empresa_id), false)
            OR (public.has_role(auth.uid(), 'gestor'::public.app_role) AND v.empresa_id IN (SELECT public.get_user_empresas(auth.uid()))
                AND (v.solicitada_por = auth.uid()
                     OR EXISTS (SELECT 1 FROM public.colaboradores g
                                 WHERE g.user_id = auth.uid() AND g.empresa_id = v.empresa_id AND g.status::text <> 'desligado'
                                   AND NULLIF(lower(btrim(g.departamento)), '') = lower(btrim(v.departamento)))))))
$function$
