CREATE OR REPLACE FUNCTION public.registrar_liquido_negativo(p_folha_id uuid, p_colaborador_id uuid, p_decisao text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  v_folha record;
  v_negativo record;
  v_id uuid;
BEGIN
  SELECT f.id, f.empresa_id, f.status INTO v_folha FROM public.folhas_pagamento AS f WHERE f.id = p_folha_id;
  IF v_folha.id IS NULL OR NOT public.pode_gerir_rh(v_folha.empresa_id) THEN
    RAISE EXCEPTION 'Sem permissão para esta folha.' USING ERRCODE = '42501';
  END IF;
  IF v_folha.status IN ('fechada', 'paga') THEN
    RAISE EXCEPTION 'Esta folha já foi encerrada.' USING ERRCODE = 'P0001';
  END IF;
  IF length(btrim(coalesce(p_decisao, ''))) < 10 THEN
    RAISE EXCEPTION 'Escreva o que foi decidido (pelo menos 10 letras).' USING ERRCODE = '22023';
  END IF;
  SELECT n.* INTO v_negativo FROM public.folha_liquidos_negativos(p_folha_id) AS n
   WHERE n.colaborador_id = p_colaborador_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Esta pessoa não está com líquido negativo nesta folha.' USING ERRCODE = 'P0002';
  END IF;

  INSERT INTO public.folha_liquido_negativo
    (folha_id, colaborador_id, empresa_id, valor_liquido, causas, decisao, decidido_por)
  VALUES (p_folha_id, p_colaborador_id, v_folha.empresa_id, round(v_negativo.valor_liquido, 2),
          v_negativo.causas, btrim(p_decisao), auth.uid())
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$function$
