CREATE OR REPLACE FUNCTION public.admin_list_pii_alerts(_empresa_id uuid, _dias integer DEFAULT 90, _limite integer DEFAULT 200)
 RETURNS TABLE(id uuid, user_id uuid, empresa_id uuid, tabela text, acao text, janela timestamp with time zone, total_registros bigint, created_at timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_dias integer := LEAST(GREATEST(COALESCE(_dias, 90), 1), 365);
  v_limite integer := LEAST(GREATEST(COALESCE(_limite, 200), 1), 1000);
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED' USING ERRCODE = '42501';
  END IF;

  IF _empresa_id IS NULL THEN
    RAISE EXCEPTION 'TENANT_REQUIRED' USING ERRCODE = '22023';
  END IF;

  IF NOT (
    public.has_role(v_uid, 'admin'::app_role)
    OR public.user_can_manage_tenant_storage(v_uid, _empresa_id)
  ) THEN
    RAISE EXCEPTION 'TENANT_FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    a.id,
    a.user_id,
    a.empresa_id,
    a.tabela,
    a.acao,
    a.janela,
    a.total_registros,
    a.created_at
  FROM public.pii_access_alerts AS a
  WHERE a.empresa_id = _empresa_id
    AND a.janela >= now() - make_interval(days => v_dias)
  ORDER BY a.janela DESC
  LIMIT v_limite;
END;
$function$
