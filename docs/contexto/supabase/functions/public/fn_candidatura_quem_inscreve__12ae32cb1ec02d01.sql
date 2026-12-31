CREATE OR REPLACE FUNCTION public.fn_candidatura_quem_inscreve()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
BEGIN
  IF current_user <> 'authenticated' OR COALESCE(public.is_admin(auth.uid()), false)
     OR COALESCE(public.has_role(auth.uid(), 'rh'::public.app_role), false) THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' OR (NEW.vaga_id, NEW.candidato_id, NEW.empresa_id) IS DISTINCT FROM (OLD.vaga_id, OLD.candidato_id, OLD.empresa_id) THEN
    RAISE EXCEPTION 'Quem inscreve candidato em vaga é o RH.' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END
$function$
