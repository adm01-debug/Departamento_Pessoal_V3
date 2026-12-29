CREATE OR REPLACE FUNCTION public.contrato_endereco_de_quem_chama(p_ip inet)
 RETURNS inet
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
DECLARE
  v_cab jsonb := COALESCE(NULLIF(current_setting('request.headers', true), ''), '{}')::jsonb;
  v_servidor boolean := COALESCE(COALESCE(NULLIF(current_setting('request.jwt.claims', true), ''), '{}')::jsonb ->> 'role', '') = 'service_role';
BEGIN
  IF v_servidor AND COALESCE(v_cab ->> 'x-dp-ip', '') = '' THEN
    RETURN p_ip;
  END IF;
  RETURN CASE WHEN v_servidor THEN v_cab ->> 'x-dp-ip'
              ELSE COALESCE(NULLIF(btrim(v_cab ->> 'cf-connecting-ip'), ''), NULLIF(btrim(split_part(v_cab ->> 'x-forwarded-for', ',', 1)), '')) END::inet;
EXCEPTION WHEN OTHERS THEN
  RETURN NULL;
END
$function$
