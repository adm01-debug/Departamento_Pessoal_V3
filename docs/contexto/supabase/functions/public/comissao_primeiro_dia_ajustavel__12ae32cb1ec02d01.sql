CREATE OR REPLACE FUNCTION public.comissao_primeiro_dia_ajustavel()
 RETURNS date
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
  SELECT date_trunc('month', now() AT TIME ZONE 'America/Sao_Paulo')::date;
$function$
