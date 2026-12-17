CREATE OR REPLACE FUNCTION public.refresh_passivo_trabalhista()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  -- Chamador com sessao de usuario (JWT) precisa ser admin. A sessao que importa
  -- e a do token (auth.role(): 'authenticated'/'anon'); pg_cron e service_role,
  -- que chamam sem token ou como service, seguem o caminho original.
  IF auth.uid() IS NOT NULL
     AND coalesce(auth.role(), 'authenticated') <> 'service_role'
     AND NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'refresh_passivo_trabalhista: apenas administradores'
      USING ERRCODE = '42501';
  END IF;

  REFRESH MATERIALIZED VIEW CONCURRENTLY public.mv_saldo_ferias;
  REFRESH MATERIALIZED VIEW CONCURRENTLY public.mv_provisao_13;
  REFRESH MATERIALIZED VIEW CONCURRENTLY public.mv_fgts_passivo;
  REFRESH MATERIALIZED VIEW CONCURRENTLY public.mv_passivo_trabalhista;
END;
$function$
