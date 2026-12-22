CREATE OR REPLACE FUNCTION public.dp_telemetria_listar(_de timestamp with time zone, _ate timestamp with time zone, _severidade text DEFAULT NULL::text, _limite integer DEFAULT 500)
 RETURNS TABLE(id uuid, operation text, table_name text, rpc_name text, duration_ms integer, record_count integer, query_limit integer, query_offset integer, count_mode text, severity text, error_message text, user_id uuid, created_at timestamp with time zone, trace_id text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'telemetria: somente admin' USING ERRCODE = '42501';
  END IF;

  IF _de IS NULL OR _ate IS NULL OR _ate < _de THEN
    RAISE EXCEPTION 'telemetria: intervalo invalido' USING ERRCODE = '22023';
  END IF;

  RETURN QUERY
  SELECT t.id,
         t.operation,
         t.table_name,
         t.rpc_name,
         t.duration_ms,
         t.record_count,
         t.query_limit,
         t.query_offset,
         t.count_mode,
         t.severity,
         t.error_message,
         CASE WHEN t.empresa_id IS NULL THEN NULL::uuid ELSE t.user_id END,
         t.created_at,
         t.trace_id
    FROM public.query_telemetry t
   WHERE (t.empresa_id IS NULL OR public.pertence_a_empresa(t.empresa_id))
     AND t.created_at >= _de
     AND t.created_at <= _ate
     AND (_severidade IS NULL OR t.severity = _severidade)
   ORDER BY t.created_at DESC
   LIMIT LEAST(GREATEST(COALESCE(_limite, 500), 1), 2000);
END
$function$
