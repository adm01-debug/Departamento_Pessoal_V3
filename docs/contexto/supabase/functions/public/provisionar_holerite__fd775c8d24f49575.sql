CREATE OR REPLACE FUNCTION public.provisionar_holerite(p_holerite_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_empresa_id       uuid;
  v_colaborador_id   uuid;
  v_competencia      text;
  v_base             numeric;
  v_13               numeric;
  v_ferias           numeric;
  v_encargos         numeric;
BEGIN
  SELECT f.empresa_id, h.colaborador_id, f.competencia, h.total_proventos
    INTO v_empresa_id, v_colaborador_id, v_competencia, v_base
    FROM public.holerites h
    JOIN public.folhas_pagamento f ON f.id = h.folha_id
   WHERE h.id = p_holerite_id;

  IF v_empresa_id IS NULL THEN
    RETURN;
  END IF;

  v_base := GREATEST(COALESCE(v_base, 0), 0);

  -- 13º: 1/12 do total de proventos por mês trabalhado (Lei 4.090/62).
  v_13     := ROUND(v_base / 12, 2);
  -- Férias: 1/12 + 1/3 constitucional (CF art. 7º, XVII).
  v_ferias := ROUND((v_base / 12) * (1 + 1.0 / 3.0), 2);
  -- Encargos: INSS patronal 20% + Terceiros 5,8% + RAT 1% + FGTS 8% = 34,8%.
  v_encargos := ROUND((v_13 + v_ferias) * 0.348, 2);

  IF v_13 = 0 AND v_ferias = 0 THEN
    RETURN;
  END IF;

  INSERT INTO public.provisoes_folha (
    empresa_id, colaborador_id, competencia,
    valor_13_salario, valor_ferias, encargos_provisao
  ) VALUES (
    v_empresa_id, v_colaborador_id, v_competencia,
    v_13, v_ferias, v_encargos
  )
  ON CONFLICT (empresa_id, colaborador_id, competencia) DO UPDATE
    SET valor_13_salario = EXCLUDED.valor_13_salario,
        valor_ferias     = EXCLUDED.valor_ferias,
        encargos_provisao = EXCLUDED.encargos_provisao;
END;
$function$
