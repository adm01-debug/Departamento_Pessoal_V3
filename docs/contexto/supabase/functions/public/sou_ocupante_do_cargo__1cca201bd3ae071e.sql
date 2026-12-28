CREATE OR REPLACE FUNCTION public.sou_ocupante_do_cargo(_cargo_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
  SELECT EXISTS (SELECT 1 FROM public.colaboradores c WHERE c.cargo_id = _cargo_id AND c.user_id = auth.uid());
$function$
