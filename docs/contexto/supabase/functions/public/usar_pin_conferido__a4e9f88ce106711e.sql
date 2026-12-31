CREATE OR REPLACE FUNCTION public.usar_pin_conferido(_colaborador_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
BEGIN
  UPDATE public.colaboradores_pin SET conferido_por = NULL, conferido_em = NULL
   WHERE colaborador_id = _colaborador_id AND conferido_por = auth.uid() AND conferido_em > now() - interval '2 minutes';
  RETURN FOUND;
END
$function$
