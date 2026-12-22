CREATE OR REPLACE FUNCTION public.calcular_provisao_do_holerite()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  BEGIN
    PERFORM public.provisionar_holerite(NEW.id);
  EXCEPTION WHEN OTHERS THEN
    -- Mantém a política da P1-026: não bloquear a folha principal.
    RAISE WARNING '[folha] provisão falhou para holerite_id=%: %', NEW.id, SQLERRM;
  END;
  RETURN NEW;
END;
$function$
