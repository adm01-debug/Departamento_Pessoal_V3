CREATE OR REPLACE FUNCTION public.maintenance_archive_old_audit(_days integer DEFAULT 180, _batch integer DEFAULT 5000)
 RETURNS TABLE(archived bigint, purged bigint)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_cutoff TIMESTAMPTZ := now() - make_interval(days => _days);
  v_archived BIGINT := 0;
  v_lote BIGINT;
  v_ids UUID[];
BEGIN
  LOOP
    SELECT array_agg(id) INTO v_ids
    FROM (
      SELECT id FROM public.audit_log_unified
      WHERE occurred_at < v_cutoff
      ORDER BY occurred_at ASC
      LIMIT _batch
    ) s;

    EXIT WHEN v_ids IS NULL OR array_length(v_ids, 1) = 0;

    -- Muda de tabela num comando so: a linha que nao entrar no arquivo derruba tudo e continua onde estava.
    WITH movidas AS (
      DELETE FROM public.audit_log_unified WHERE id = ANY(v_ids)
      RETURNING id, source_table, source_id, empresa_id, user_id, action, entity, entity_id, payload,
        ip_address, user_agent, occurred_at, ingested_at
    ), arquivadas AS (
      INSERT INTO public.audit_log_unified_archive (id, source_table, source_id, empresa_id, user_id, action,
        entity, entity_id, payload, ip_address, user_agent, occurred_at, ingested_at)
      SELECT * FROM movidas
      RETURNING 1
    )
    SELECT count(*) INTO v_lote FROM arquivadas;
    v_archived := v_archived + v_lote;
  END LOOP;

  -- purged continua na resposta por contrato: nada e apagado sem estar no arquivo
  RETURN QUERY SELECT v_archived, 0::bigint;
END;
$function$
