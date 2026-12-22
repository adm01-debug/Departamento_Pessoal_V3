CREATE OR REPLACE FUNCTION public.eventos_status()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_status jsonb;
  v_cron boolean := false;
BEGIN
  IF to_regclass('cron.job') IS NOT NULL THEN
    EXECUTE 'SELECT EXISTS (SELECT 1 FROM cron.job WHERE jobname = $1)'
      INTO v_cron USING 'eventos-despachante-1min';
  END IF;

  SELECT jsonb_build_object(
    'destinos_ativos', (SELECT count(*) FROM public.evento_destinos d WHERE d.ativo),
    'sem_destino', (
      SELECT count(*) FROM public.outbox o
       WHERE NOT EXISTS (SELECT 1 FROM public.outbox_entregas e WHERE e.evento_id = o.evento_id)
    ),
    'por_status', coalesce((
      SELECT jsonb_object_agg(s.status, s.qtd)
        FROM (SELECT e.status, count(*) AS qtd FROM public.outbox_entregas e GROUP BY e.status) s
    ), '{}'::jsonb),
    'mortos', (SELECT count(*) FROM public.outbox_entregas e WHERE e.status = 'morto'),
    'vault_url', EXISTS (SELECT 1 FROM vault.decrypted_secrets WHERE name = 'promo_eventos_despachante_url'),
    'vault_cron_secret', EXISTS (SELECT 1 FROM vault.decrypted_secrets WHERE name = 'promo_eventos_cron_secret'),
    'cron_agendado', v_cron,
    'pg_cron_instalado', EXISTS (SELECT 1 FROM pg_catalog.pg_extension WHERE extname = 'pg_cron')
  ) INTO v_status;

  RETURN v_status;
END;
$function$
