CREATE OR REPLACE FUNCTION public.carga_valor_aceito(_tabela regclass, _campo text, _valor text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  v_tipo regtype := (SELECT a.atttypid FROM pg_attribute a
                      WHERE a.attrelid = _tabela AND a.attname = _campo AND a.attnum > 0 AND NOT a.attisdropped);
BEGIN
  IF v_tipo IS NULL
     OR (v_tipo = 'date'::regtype AND _valor !~ '^\d{4}-\d{2}-\d{2}$')
     OR (_campo = 'cpf' AND NOT public.cpf_digitos_conferem(_valor)) THEN
    RETURN false;
  END IF;
  EXECUTE format('SELECT jsonb_populate_record(NULL::%s, $1)', _tabela) USING jsonb_build_object(_campo, _valor);
  RETURN true;
EXCEPTION WHEN data_exception OR invalid_text_representation THEN
  RETURN false;
END
$function$
