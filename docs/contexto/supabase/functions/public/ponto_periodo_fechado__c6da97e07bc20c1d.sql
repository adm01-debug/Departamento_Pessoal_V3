CREATE OR REPLACE FUNCTION public.ponto_periodo_fechado(_data date)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
  SELECT EXISTS (SELECT 1 FROM public.periodos_ponto pp
                  WHERE pp.status IN ('fechado', 'fechada', 'closed', 'homologado') AND _data BETWEEN pp.data_inicio AND pp.data_fim);
$function$
