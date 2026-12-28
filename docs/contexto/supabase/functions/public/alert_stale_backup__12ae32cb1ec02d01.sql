CREATE OR REPLACE FUNCTION public.alert_stale_backup()
 RETURNS TABLE(empresa_id uuid, empresa_nome text, last_backup_at timestamp with time zone, hours_since integer, records_backup integer, tables_backup integer)
 LANGUAGE sql
 SET search_path TO 'public'
AS $function$
  SELECT e.id, COALESCE(e.nome_fantasia, e.razao_social)::text, u.started_at,
         (EXTRACT(EPOCH FROM (now() - u.started_at)) / 3600)::integer, u.records_count, u.tables_count
    FROM public.empresas e
    LEFT JOIN LATERAL (
      SELECT bl.started_at, bl.records_count, bl.tables_count
        FROM public.backup_logs bl
       WHERE bl.status IN ('success', 'partial') AND bl.empresa_id = e.id
       ORDER BY bl.started_at DESC
       LIMIT 1
    ) u ON true
   WHERE COALESCE(e.ativa, true) AND e.encerrada_em IS NULL
     AND (u.started_at IS NULL OR u.started_at < now() - interval '24 hours')
   ORDER BY u.started_at NULLS FIRST;
$function$
