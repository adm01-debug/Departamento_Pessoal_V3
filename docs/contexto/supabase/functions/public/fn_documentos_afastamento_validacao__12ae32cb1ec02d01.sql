CREATE OR REPLACE FUNCTION public.fn_documentos_afastamento_validacao()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.validado IS DISTINCT FROM OLD.validado THEN
    IF NEW.validado THEN
      NEW.validado_em := now();
      NEW.validado_por := auth.uid();
    ELSE
      NEW.validado_em := NULL;
      NEW.validado_por := NULL;
    END IF;
  END IF;
  RETURN NEW;
END;
$function$
