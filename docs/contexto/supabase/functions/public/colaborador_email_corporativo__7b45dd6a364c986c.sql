CREATE OR REPLACE FUNCTION public.colaborador_email_corporativo(c colaboradores)
 RETURNS text
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
  SELECT COALESCE(NULLIF(lower(btrim(c.email_corporativo)), ''),
                  CASE WHEN lower(btrim(c.email)) LIKE '%@promobrindes.com.br' THEN lower(btrim(c.email)) END)
$function$
