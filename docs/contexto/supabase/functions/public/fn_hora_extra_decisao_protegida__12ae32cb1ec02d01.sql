CREATE OR REPLACE FUNCTION public.fn_hora_extra_decisao_protegida()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
BEGIN
  IF TG_OP = 'UPDATE' AND (NEW.colaborador_id IS DISTINCT FROM OLD.colaborador_id OR NEW.empresa_id IS DISTINCT FROM OLD.empresa_id) THEN
    RAISE EXCEPTION 'A hora extra não troca de pessoa nem de empresa. Exclua esta e faça outra.' USING ERRCODE = '22023';
  END IF;
  -- quem escreveu as horas e o dia que valem e quem lancou; o anterior fica na trilha
  IF auth.uid() IS NOT NULL THEN
    NEW.created_by := CASE WHEN TG_OP = 'INSERT' OR (NEW.horas_solicitadas, NEW.data) IS DISTINCT FROM (OLD.horas_solicitadas, OLD.data)
                           THEN auth.uid() ELSE OLD.created_by END;
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.status <> 'pendente' AND (NEW.horas_solicitadas, NEW.data) IS DISTINCT FROM (OLD.horas_solicitadas, OLD.data) THEN
    -- a decisao vale para as horas e o dia que foram decididos; a anterior fica na trilha
    NEW.status := 'pendente';
    NEW.aprovado_por := NULL;
    NEW.aprovado_em := NULL;
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' AND NEW.status IS DISTINCT FROM OLD.status AND NEW.status IN ('aprovada', 'aprovado')
     AND NEW.created_by = auth.uid() AND NOT COALESCE(public.is_admin(auth.uid()), false) THEN
    RAISE EXCEPTION 'Quem lançou a hora extra não aprova. Decide outra pessoa do RH ou o administrador.' USING ERRCODE = '42501';
  END IF;
  IF current_user <> 'authenticated' THEN RETURN NEW; END IF;

  IF TG_OP = 'INSERT' THEN
    IF COALESCE(NEW.status, 'pendente') <> 'pendente' OR NEW.aprovado_por IS NOT NULL OR NEW.aprovado_em IS NOT NULL THEN
      RAISE EXCEPTION 'A hora extra começa pendente e sem aprovação.' USING ERRCODE = '22023';
    END IF;
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
    NEW.aprovado_por := CASE WHEN NEW.status = 'pendente' THEN NULL ELSE auth.uid() END;
    NEW.aprovado_em := CASE WHEN NEW.status = 'pendente' THEN NULL ELSE now() END;
  ELSIF NEW.aprovado_por IS DISTINCT FROM OLD.aprovado_por OR NEW.aprovado_em IS DISTINCT FROM OLD.aprovado_em THEN
    RAISE EXCEPTION 'Quem aprovou a hora extra só muda com uma nova decisão.' USING ERRCODE = '22023';
  END IF;
  RETURN NEW;
END
$function$
