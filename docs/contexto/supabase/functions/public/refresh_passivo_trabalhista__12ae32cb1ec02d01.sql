CREATE OR REPLACE FUNCTION public.refresh_passivo_trabalhista()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  REFRESH MATERIALIZED VIEW CONCURRENTLY public.mv_saldo_ferias;
  REFRESH MATERIALIZED VIEW CONCURRENTLY public.mv_provisao_13;
  REFRESH MATERIALIZED VIEW CONCURRENTLY public.mv_fgts_passivo;
  REFRESH MATERIALIZED VIEW CONCURRENTLY public.mv_passivo_trabalhista;
END;
$function$
