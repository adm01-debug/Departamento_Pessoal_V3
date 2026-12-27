CREATE OR REPLACE FUNCTION public.fn_departamento_mesma_empresa()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
BEGIN
  IF EXISTS (SELECT 1 FROM unnest(ARRAY[NEW.responsavel_id, NEW.gestor_id]) AS x(id)
              WHERE x.id IS NOT NULL AND NOT EXISTS (
                SELECT 1 FROM public.colaboradores c WHERE c.id = x.id AND c.empresa_id = NEW.empresa_id)) THEN
    RAISE EXCEPTION 'responsavel ou gestor nao e desta empresa' USING ERRCODE = '23514';
  END IF;
  IF NEW.departamento_pai_id IS NOT NULL AND NOT EXISTS (
       SELECT 1 FROM public.departamentos d WHERE d.id = NEW.departamento_pai_id AND d.empresa_id = NEW.empresa_id) THEN
    RAISE EXCEPTION 'departamento pai nao e desta empresa' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END
$function$
