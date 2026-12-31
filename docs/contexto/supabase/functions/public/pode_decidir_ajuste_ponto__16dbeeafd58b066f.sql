CREATE OR REPLACE FUNCTION public.pode_decidir_ajuste_ponto(_empresa_id uuid, _colaborador_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
  SELECT COALESCE(public.is_admin(auth.uid()), false)
      OR ((COALESCE(public.pode_gerir_rh(_empresa_id), false) OR COALESCE(public.sou_gestor_direto(_colaborador_id), false))
          AND EXISTS (SELECT 1 FROM public.colaboradores eu WHERE eu.user_id = auth.uid() AND eu.status::text <> 'desligado')
          AND NOT public.sou_esta_pessoa(_colaborador_id));
$function$
