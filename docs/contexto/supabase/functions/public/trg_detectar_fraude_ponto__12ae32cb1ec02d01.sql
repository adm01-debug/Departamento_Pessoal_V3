CREATE OR REPLACE FUNCTION public.trg_detectar_fraude_ponto()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  PERFORM public.detectar_fraude_ponto(NEW.id, NEW.colaborador_id, NEW.latitude, NEW.longitude, NEW.created_at);
  RETURN NEW;
END;
$function$
