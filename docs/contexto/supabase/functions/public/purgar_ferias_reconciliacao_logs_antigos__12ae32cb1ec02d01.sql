CREATE OR REPLACE FUNCTION public.purgar_ferias_reconciliacao_logs_antigos()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_deleted integer;
BEGIN
  RAISE EXCEPTION 'Expurgo desligado: os registros do sistema são guardados para sempre.' USING ERRCODE = '0A000';

  DELETE FROM public.ferias_reconciliacao_logs
  WHERE executado_em < now() - interval '90 days';
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted;
END;
$function$
