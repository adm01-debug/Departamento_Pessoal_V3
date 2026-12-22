CREATE OR REPLACE FUNCTION public.admin_list_pii_access(_empresa_id uuid, _de timestamp with time zone DEFAULT NULL::timestamp with time zone, _ate timestamp with time zone DEFAULT NULL::timestamp with time zone, _acao text DEFAULT NULL::text, _tabela text DEFAULT NULL::text, _user_id uuid DEFAULT NULL::uuid, _limite integer DEFAULT 200)
 RETURNS TABLE(id uuid, user_id uuid, empresa_id uuid, tabela text, acao text, registro_id text, registro_count integer, ip text, user_agent text, created_at timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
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

  IF _acao IS NOT NULL AND _acao NOT IN ('select', 'export', 'print', 'download') THEN
    RAISE EXCEPTION 'INVALID_ACTION' USING ERRCODE = '22023';
  END IF;

  IF _tabela IS NOT NULL AND _tabela !~ '^[a-z][a-z0-9_]{0,62}$' THEN
    RAISE EXCEPTION 'INVALID_TABLE' USING ERRCODE = '22023';
  END IF;

  RETURN QUERY
  SELECT
    l.id,
    l.user_id,
    l.empresa_id,
    l.tabela,
    l.acao,
    l.registro_id,
    l.registro_count,
    l.ip,
    l.user_agent,
    l.created_at
  FROM public.pii_access_logs AS l
  WHERE l.empresa_id = _empresa_id
    AND (_de IS NULL OR l.created_at >= _de)
    AND (_ate IS NULL OR l.created_at <= _ate)
    AND (_acao IS NULL OR l.acao = _acao)
    AND (_tabela IS NULL OR l.tabela = _tabela)
    AND (_user_id IS NULL OR l.user_id = _user_id)
  ORDER BY l.created_at DESC
  LIMIT v_limite;
END;
$function$
