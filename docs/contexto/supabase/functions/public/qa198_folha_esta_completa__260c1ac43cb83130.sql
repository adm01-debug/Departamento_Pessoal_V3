CREATE OR REPLACE FUNCTION public.qa198_folha_esta_completa(p_folha_id uuid)
 RETURNS boolean
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
  SELECT COALESCE(
    (SELECT (metadata->>'qa198_gravacao_completa')::boolean
       FROM public.folhas_pagamento WHERE id = p_folha_id),
    false
  );
$function$
