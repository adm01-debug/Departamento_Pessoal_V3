CREATE OR REPLACE FUNCTION public.fn_ajuste_do_dia_decisao()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
BEGIN
  IF current_user <> 'authenticated' THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND (NEW.colaborador_id, NEW.registro_ponto_id) IS DISTINCT FROM (OLD.colaborador_id, OLD.registro_ponto_id) THEN
    RAISE EXCEPTION 'O ajuste não troca de pessoa nem de dia.' USING ERRCODE = '22023';
  END IF;
  IF TG_OP = 'INSERT' AND NOT EXISTS (SELECT 1 FROM public.registros_ponto r WHERE r.id = NEW.registro_ponto_id AND r.colaborador_id = NEW.colaborador_id) THEN
    RAISE EXCEPTION 'Este dia de ponto não é da pessoa do ajuste.' USING ERRCODE = '42501';
  END IF;
  IF (TG_OP = 'INSERT' AND NEW.status = 'pendente' AND NEW.aprovado_por IS NULL AND NEW.aprovado_em IS NULL)
     OR (TG_OP = 'UPDATE' AND (NEW.status, NEW.aprovado_por, NEW.aprovado_em) IS NOT DISTINCT FROM (OLD.status, OLD.aprovado_por, OLD.aprovado_em)) THEN
    RETURN NEW;
  END IF;
  IF NOT COALESCE(public.pode_decidir_ajuste_ponto((SELECT c.empresa_id FROM public.colaboradores c WHERE c.id = NEW.colaborador_id), NEW.colaborador_id), false) THEN
    RAISE EXCEPTION 'O ajuste é decidido por outra pessoa do RH ou pelo administrador.' USING ERRCODE = '42501';
  END IF;
  NEW.aprovado_por := CASE WHEN NEW.status = 'pendente' THEN NULL ELSE auth.uid() END;
  NEW.aprovado_em := CASE WHEN NEW.status = 'pendente' THEN NULL ELSE now() END;
  RETURN NEW;
END
$function$
