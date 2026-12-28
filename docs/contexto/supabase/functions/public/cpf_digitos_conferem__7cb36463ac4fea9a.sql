CREATE OR REPLACE FUNCTION public.cpf_digitos_conferem(_cpf text)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
  SELECT _cpf ~ '^[0-9]{11}$' AND _cpf !~ '^(.)\1{10}$' AND (
    SELECT bool_and(((s.soma * 10) % 11) % 10 = substr(_cpf, s.n, 1)::int)
      FROM (SELECT d.n, (SELECT sum(substr(_cpf, i, 1)::int * (d.n + 1 - i)) FROM generate_series(1, d.n - 1) i) AS soma
              FROM (VALUES (10), (11)) d(n)) s);
$function$
