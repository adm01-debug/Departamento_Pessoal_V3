CREATE OR REPLACE FUNCTION public.criar_batida_da_divergencia_afdt(_divergencia_id uuid, _tipo text DEFAULT 'entrada'::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  v_div public.afdt_divergencias%ROWTYPE;
  v_batida_id uuid;
  v_data date;
  v_ordem int;
BEGIN
  SELECT * INTO v_div FROM public.afdt_divergencias WHERE id = _divergencia_id FOR UPDATE;
  IF v_div.id IS NULL THEN RAISE EXCEPTION 'Divergência não encontrada'; END IF;
  IF NOT coalesce(public.pode_gerir_rh(v_div.empresa_id), false) THEN
    RAISE EXCEPTION 'Sem permissão para esta empresa' USING ERRCODE = '42501';
  END IF;
  IF v_div.tipo <> 'sem_batida' THEN RAISE EXCEPTION 'Apenas divergências sem_batida podem gerar batida'; END IF;
  IF v_div.resolvido THEN RAISE EXCEPTION 'Divergência já resolvida'; END IF;
  IF _tipo IS NULL OR _tipo NOT IN ('entrada', 'saida') THEN RAISE EXCEPTION 'Tipo de batida inválido'; END IF;
  IF v_div.colaborador_id IS NULL OR v_div.data_hora_afdt IS NULL THEN
    RAISE EXCEPTION 'Divergência incompleta (colaborador ou timestamp ausente)';
  END IF;

  v_data := (v_div.data_hora_afdt AT TIME ZONE 'America/Sao_Paulo')::date;
  IF EXISTS (SELECT 1 FROM public.batidas_ponto b WHERE b.colaborador_id = v_div.colaborador_id AND b.data = v_data AND b.tipo = _tipo AND b.desconsiderada_em IS NULL
                AND b.hora = (v_div.data_hora_afdt AT TIME ZONE 'America/Sao_Paulo')::time) THEN
    RAISE EXCEPTION 'Já existe batida neste horário: marque a divergência como resolvida.' USING ERRCODE = '23505';
  END IF;
  -- 1 a 12 sao as posicoes do relogio
  SELECT GREATEST(COALESCE(MAX(ordem), 0), 12) + 1 INTO v_ordem
    FROM public.batidas_ponto WHERE colaborador_id = v_div.colaborador_id AND data = v_data;

  INSERT INTO public.batidas_ponto (
    colaborador_id, empresa_id, data, hora, ordem, tipo, origem, ajustado, ajustado_por, motivo_ajuste)
  VALUES (
    v_div.colaborador_id, v_div.empresa_id, v_data,
    (v_div.data_hora_afdt AT TIME ZONE 'America/Sao_Paulo')::time, v_ordem, _tipo, 'afdt_reconciliacao',
    true, auth.uid()::text, 'Criada a partir de AFDT (divergência ' || _divergencia_id || ')')
  RETURNING id INTO v_batida_id;

  UPDATE public.afdt_divergencias
     SET resolvido = true, batida_id = v_batida_id,
         observacao = COALESCE(observacao, '') || ' [batida criada: ' || v_batida_id || ']'
   WHERE id = _divergencia_id;

  INSERT INTO public.trilha_auditoria_ponto (ponto_id, usuario_id, acao, dados_novos, justificativa)
  VALUES (v_batida_id, auth.uid(), 'batida_criada_via_afdt',
          jsonb_build_object('empresa_id', v_div.empresa_id, 'colaborador_id', v_div.colaborador_id,
                             'divergencia_id', _divergencia_id, 'batida_id', v_batida_id, 'tipo', _tipo),
          'Criada a partir de AFDT');
  RETURN v_batida_id;
END
$function$
