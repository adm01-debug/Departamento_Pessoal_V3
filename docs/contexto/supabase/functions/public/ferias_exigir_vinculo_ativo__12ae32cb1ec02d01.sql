CREATE OR REPLACE FUNCTION public.ferias_exigir_vinculo_ativo()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  v_status text;
BEGIN
  -- Cancelamento sempre permitido, mesmo com o colaborador desligado.
  IF NEW.cancelado IS TRUE OR NEW.status = 'cancelada' THEN
    RETURN NEW;
  END IF;

  SELECT c.status::text INTO v_status
    FROM public.colaboradores c
   WHERE c.id = NEW.colaborador_id;

  IF v_status = 'desligado' THEN
    RAISE EXCEPTION 'Colaborador desligado nao pode ter ferias criadas, aprovadas, agendadas ou calculadas'
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$function$
