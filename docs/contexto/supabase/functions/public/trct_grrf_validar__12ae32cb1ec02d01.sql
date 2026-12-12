CREATE OR REPLACE FUNCTION public.trct_grrf_validar()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.colaboradores c
     WHERE c.id = NEW.colaborador_id AND c.empresa_id = NEW.empresa_id
  ) THEN
    RAISE EXCEPTION 'colaborador % não pertence à empresa %', NEW.colaborador_id, NEW.empresa_id
      USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.desligamentos d
     WHERE d.id = NEW.desligamento_id
       AND d.empresa_id = NEW.empresa_id
       AND d.colaborador_id = NEW.colaborador_id
  ) THEN
    RAISE EXCEPTION 'desligamento % não corresponde ao colaborador/empresa informados', NEW.desligamento_id
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$function$
