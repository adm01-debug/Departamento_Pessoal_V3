CREATE OR REPLACE FUNCTION public.quem_pediu()
 RETURNS uuid
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
  SELECT COALESCE(auth.uid(), CASE WHEN auth.role() = 'service_role'
    THEN NULLIF(NULLIF(current_setting('request.headers', true), '')::json ->> 'x-solicitante', '')::uuid END)
$function$
