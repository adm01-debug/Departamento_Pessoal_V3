CREATE OR REPLACE FUNCTION public.feriado_vale_em(_uf text, _cidade text, _local_uf text, _local_cidade text)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
  SELECT COALESCE(NULLIF(upper(btrim(_uf)), '') = NULLIF(upper(btrim(_local_uf)), ''), true)
     -- 'Sao Paulo' e 'São Paulo' sao a mesma cidade
     AND COALESCE(NULLIF(translate(lower(btrim(_cidade)), 'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc'), '') = NULLIF(translate(lower(btrim(_local_cidade)), 'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc'), ''), true)
$function$
