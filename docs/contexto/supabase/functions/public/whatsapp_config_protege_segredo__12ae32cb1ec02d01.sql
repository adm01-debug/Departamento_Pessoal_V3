CREATE OR REPLACE FUNCTION public.whatsapp_config_protege_segredo()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  -- service_role e chamadas sem JWT (cron, migrations) passam direto.
  IF current_setting('request.jwt.claim.role', true) IN ('service_role')
     OR current_user IN ('postgres', 'supabase_admin', 'service_role') THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.api_key IS NOT NULL OR NEW.api_key_encrypted IS NOT NULL THEN
      RAISE EXCEPTION 'api_key de whatsapp_config so e gravavel por salvar_whatsapp_config()'
        USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.api_key IS DISTINCT FROM OLD.api_key
     OR NEW.api_key_encrypted IS DISTINCT FROM OLD.api_key_encrypted THEN
    RAISE EXCEPTION 'api_key de whatsapp_config so e gravavel por salvar_whatsapp_config()'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$function$
