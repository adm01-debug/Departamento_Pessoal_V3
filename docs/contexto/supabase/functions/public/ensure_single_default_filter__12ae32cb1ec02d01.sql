CREATE OR REPLACE FUNCTION public.ensure_single_default_filter()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  -- SECURITY INVOKER de proposito: o UPDATE abaixo passa pela policy
  -- `Users manage own filters`, entao esta funcao nunca derruba o padrao de
  -- outro usuario. DEFINER daria esse poder de graca.
  UPDATE public.saved_filters
     SET is_default = false
   WHERE user_id = NEW.user_id
     AND entity_type = NEW.entity_type
     AND is_default IS TRUE
     AND id <> NEW.id;
  RETURN NEW;
END;
$function$
