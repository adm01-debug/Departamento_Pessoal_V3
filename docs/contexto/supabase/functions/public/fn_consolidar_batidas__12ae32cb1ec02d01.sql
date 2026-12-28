CREATE OR REPLACE FUNCTION public.fn_consolidar_batidas()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_total_batidas integer;
  v_so_relogio boolean;
  v_e time[] := array_fill(NULL::time, ARRAY[6]);
  v_s time[] := array_fill(NULL::time, ARRAY[6]);
  v_slot integer := 0;
  v_aberta boolean := false;
  r record;
BEGIN
  SELECT count(*), COALESCE(bool_and(origem = 'relogio'), false) INTO v_total_batidas, v_so_relogio
    FROM public.batidas_ponto
   WHERE colaborador_id = NEW.colaborador_id AND data = NEW.data AND desconsiderada_em IS NULL;

  FOR r IN SELECT hora, tipo, ordem FROM public.batidas_ponto
            WHERE colaborador_id = NEW.colaborador_id AND data = NEW.data AND desconsiderada_em IS NULL
            ORDER BY hora, ordem LOOP
    IF v_so_relogio THEN
      -- o relogio diz a posicao de cada marcacao: impar e entrada, par e saida
      CONTINUE WHEN r.ordem NOT BETWEEN 1 AND 12 OR (r.ordem % 2 = 1) <> (r.tipo = 'entrada');
      v_slot := (r.ordem + 1) / 2;
    ELSIF r.tipo = 'entrada' THEN
      v_slot := v_slot + 1; v_aberta := true;
    ELSE
      -- a batida incluida depois entra no lugar pela hora, nao pela ordem de chegada
      IF NOT v_aberta THEN v_slot := v_slot + 1; END IF;
      v_aberta := false;
    END IF;
    CONTINUE WHEN v_slot > 6;
    IF r.tipo = 'entrada' THEN v_e[v_slot] := r.hora; ELSE v_s[v_slot] := r.hora; END IF;
  END LOOP;

  INSERT INTO public.registros_ponto (
    colaborador_id, empresa_id, data,
    entrada_1, saida_1, entrada_2, saida_2, entrada_3, saida_3,
    entrada_4, saida_4, entrada_5, saida_5, entrada_6, saida_6,
    saida_intervalo, retorno_intervalo, total_batidas
  ) VALUES (
    NEW.colaborador_id, NEW.empresa_id, NEW.data,
    v_e[1], v_s[1], v_e[2], v_s[2], v_e[3], v_s[3],
    v_e[4], v_s[4], v_e[5], v_s[5], v_e[6], v_s[6],
    v_s[1], v_e[2], v_total_batidas
  )
  ON CONFLICT (colaborador_id, data)
  DO UPDATE SET
    entrada_1 = EXCLUDED.entrada_1, saida_1 = EXCLUDED.saida_1,
    entrada_2 = EXCLUDED.entrada_2, saida_2 = EXCLUDED.saida_2,
    entrada_3 = EXCLUDED.entrada_3, saida_3 = EXCLUDED.saida_3,
    entrada_4 = EXCLUDED.entrada_4, saida_4 = EXCLUDED.saida_4,
    entrada_5 = EXCLUDED.entrada_5, saida_5 = EXCLUDED.saida_5,
    entrada_6 = EXCLUDED.entrada_6, saida_6 = EXCLUDED.saida_6,
    saida_intervalo = EXCLUDED.saida_intervalo,
    retorno_intervalo = EXCLUDED.retorno_intervalo,
    total_batidas = EXCLUDED.total_batidas,
    updated_at = now();

  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  -- A consolidação é um resumo derivado. Uma falha aqui NUNCA pode impedir o
  -- registro da batida, que é o documento com valor legal (Portaria 671).
  INSERT INTO public.logs_sistema (nivel, mensagem, contexto)
  VALUES ('error',
          'Falha ao consolidar espelho do dia; batida preservada',
          jsonb_build_object(
            'origem', 'fn_consolidar_batidas',
            'colaborador_id', NEW.colaborador_id,
            'data', NEW.data,
            'erro', SQLERRM,
            'sqlstate', SQLSTATE));
  RETURN NEW;
END;
$function$
