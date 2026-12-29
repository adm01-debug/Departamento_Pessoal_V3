CREATE OR REPLACE FUNCTION public.folha_negativa_nao_fecha()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  v_quantos integer;
BEGIN
  IF NEW.status IN ('fechada', 'paga') AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM NEW.status) THEN
    SELECT count(*) INTO v_quantos FROM public.folha_itens AS i
     WHERE i.folha_id = NEW.id AND round(i.total_liquido, 2) < 0
       AND NOT EXISTS (SELECT 1 FROM public.folha_liquido_negativo AS n
                        WHERE n.folha_id = i.folha_id AND n.colaborador_id = i.colaborador_id
                          AND n.valor_liquido = round(i.total_liquido, 2));
    IF v_quantos > 0 THEN
      RAISE EXCEPTION 'Folha não encerrada: % pessoa(s) com líquido negativo sem decisão do RH.', v_quantos
        USING ERRCODE = 'check_violation', HINT = 'FOLHA_LIQUIDO_NEGATIVO';
    END IF;
  END IF;
  RETURN NEW;
END;
$function$
