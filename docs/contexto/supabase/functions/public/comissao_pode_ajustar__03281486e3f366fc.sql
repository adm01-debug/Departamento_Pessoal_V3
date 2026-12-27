CREATE OR REPLACE FUNCTION public.comissao_pode_ajustar(_empresa_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
  SELECT _empresa_id IS NOT NULL
     AND (
       public.is_admin(auth.uid())
       OR public.pode_gerir_rh(_empresa_id)
       OR EXISTS (
         SELECT 1 FROM public.comissao_percentual_autorizados a
          WHERE a.empresa_id = _empresa_id
            AND a.user_id = auth.uid()
            AND a.revogado_em IS NULL
       )
     );
$function$
