CREATE OR REPLACE FUNCTION public.registros_excluidos_imutavel()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public'
AS $function$
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.restaurado_em IS NULL AND NEW.restaurado_em IS NOT NULL
     AND (to_jsonb(NEW) - 'restaurado_em' - 'restaurado_por')
       = (to_jsonb(OLD) - 'restaurado_em' - 'restaurado_por') THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'A trilha de exclusões não pode ser alterada nem apagada' USING ERRCODE = '42501';
END $function$
