CREATE OR REPLACE FUNCTION public.fn_ajuste_ponto_decisao()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NEW;  -- chave de servico
  END IF;
  IF (NEW.colaborador_id, NEW.empresa_id) IS DISTINCT FROM (OLD.colaborador_id, OLD.empresa_id) THEN
    RAISE EXCEPTION 'O pedido de ajuste nao muda de pessoa nem de empresa' USING ERRCODE = '42501';
  END IF;
  IF (NEW.data_ponto, NEW.hora_original, NEW.hora_sugerida, NEW.tipo_ponto, NEW.motivo)
       IS DISTINCT FROM (OLD.data_ponto, OLD.hora_original, OLD.hora_sugerida, OLD.tipo_ponto, OLD.motivo)
     AND NOT (OLD.status = 'pendente' AND NEW.status = 'pendente' AND public.sou_o_colaborador(OLD.colaborador_id)) THEN
    RAISE EXCEPTION 'So a pessoa muda o proprio pedido, e enquanto ele esta pendente' USING ERRCODE = '42501';
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status AND NEW.status IN ('em_analise', 'aprovada', 'rejeitada', 'estornada') THEN
    NEW.analisado_por := auth.uid();
    NEW.data_analise := now();
    -- aprovado_por aponta para profiles; analisado_por guarda a conta em todos os casos
    NEW.aprovado_por := CASE WHEN NEW.status = 'aprovada'
      THEN (SELECT p.id FROM public.profiles p WHERE p.user_id = auth.uid() LIMIT 1)
      ELSE OLD.aprovado_por END;
  ELSE
    NEW.analisado_por := OLD.analisado_por;
    NEW.data_analise := OLD.data_analise;
    NEW.aprovado_por := OLD.aprovado_por;
  END IF;
  RETURN NEW;
END
$function$
