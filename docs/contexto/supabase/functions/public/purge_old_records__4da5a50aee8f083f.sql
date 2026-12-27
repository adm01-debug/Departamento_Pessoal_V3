CREATE OR REPLACE FUNCTION public.purge_old_records(p_tabela text, p_dias integer DEFAULT NULL::integer, p_batch_size integer DEFAULT NULL::integer, p_dry_run boolean DEFAULT false)
 RETURNS TABLE(deleted_count bigint, batch_count integer, cutoff_date timestamp with time zone, dry_run boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_dias      INTEGER;
  v_batch     INTEGER;
  v_cutoff    TIMESTAMPTZ;
  v_total     BIGINT := 0;
  v_batches   INTEGER := 0;
  v_deleted   INTEGER;
  v_cfg_dias  INTEGER;
  v_cfg_batch INTEGER;
BEGIN
  IF p_dry_run IS NOT TRUE THEN
    RAISE EXCEPTION 'Expurgo desligado: os registros do sistema são guardados para sempre.' USING ERRCODE = '0A000';
  END IF;


    SELECT dias, batch_size INTO v_cfg_dias, v_cfg_batch
    FROM public.config_retencao
    WHERE tabela = p_tabela AND ativo = true AND legal_hold = false;

    IF NOT FOUND THEN
      RAISE NOTICE 'Tabela % sem retencao ativa ou em hold legal.', p_tabela;
      RETURN QUERY SELECT BIGINT '0', 0, NULL::TIMESTAMPTZ, p_dry_run;
      RETURN;
    END IF;

    v_dias   := COALESCE(p_dias, v_cfg_dias);
    v_batch  := COALESCE(p_batch_size, v_cfg_batch, 10000);
    v_cutoff := NOW() - (v_dias || ' days')::INTERVAL;

    RAISE NOTICE 'Purge: % | dias=% | batch=% | cutoff=% | dry_run=%',
      p_tabela, v_dias, v_batch, v_cutoff, p_dry_run;

    <<batch_loop>>
    LOOP
      IF p_dry_run THEN
        EXECUTE format('SELECT COUNT(*) FROM %I WHERE created_at < %L',
          p_tabela, v_cutoff)
          INTO v_deleted;
        v_total := v_total + v_deleted;
        EXIT batch_loop;
      END IF;

      EXECUTE format(
        'DELETE FROM %I WHERE ctid IN ('
        '  SELECT ctid FROM %I WHERE created_at < %L LIMIT %s'
        ')',
        p_tabela, p_tabela, v_cutoff, v_batch
      );
      GET DIAGNOSTICS v_deleted = ROW_COUNT;

      EXIT batch_loop WHEN v_deleted = 0;
      v_total   := v_total + v_deleted;
      v_batches := v_batches + 1;

      IF v_batches % 10 = 0 THEN
        RAISE NOTICE '  batch %: deletadas % (total: %)', v_batches, v_deleted, v_total;
      END IF;
    END LOOP batch_loop;

    RETURN QUERY SELECT v_total, v_batches, v_cutoff, p_dry_run;
END;
$function$
