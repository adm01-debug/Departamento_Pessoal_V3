CREATE OR REPLACE FUNCTION public.colaborador_trabalha(_status status_colaborador, _metadata jsonb)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
  SELECT _status IN ('ativo', 'ferias', 'afastado')
      OR (_status = 'pendente' AND COALESCE(_metadata ->> 'situacao_na_carga', '') IN ('ativo', 'ferias', 'afastado'));
$function$
