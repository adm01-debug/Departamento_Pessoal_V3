CREATE OR REPLACE FUNCTION public.fn_banco_horas_pessoa_da_empresa()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  v_empresa uuid;
BEGIN
  SELECT c.empresa_id INTO v_empresa FROM public.colaboradores c WHERE c.id = NEW.colaborador_id;
  IF NEW.empresa_id IS NULL THEN NEW.empresa_id := v_empresa; END IF;
  IF NEW.empresa_id IS DISTINCT FROM v_empresa THEN
    RAISE EXCEPTION 'Esta pessoa não é da empresa do lançamento.' USING ERRCODE = '22023';
  END IF;
  -- mudou as horas, o dia ou o sentido: o lancamento passa a ser de quem mudou, e o anterior fica na trilha
  IF auth.uid() IS NOT NULL THEN
    NEW.created_by := CASE WHEN TG_OP = 'INSERT' OR (NEW.horas, NEW.data, NEW.tipo, NEW.percentual_adicional, NEW.colaborador_id)
                                IS DISTINCT FROM (OLD.horas, OLD.data, OLD.tipo, OLD.percentual_adicional, OLD.colaborador_id)
                           THEN auth.uid() ELSE OLD.created_by END;
  END IF;
  RETURN NEW;
END
$function$
