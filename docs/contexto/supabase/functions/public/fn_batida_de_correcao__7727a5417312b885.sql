CREATE OR REPLACE FUNCTION public.fn_batida_de_correcao(_colaborador_id uuid, _empresa_id uuid, _data date, _hora time without time zone, _tipo text, _motivo text, _detalhe jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  v_id uuid;
  v_detalhe jsonb := _detalhe || jsonb_build_object('ajustes', CASE WHEN _detalhe ? 'solicitacao_ajuste_id' THEN jsonb_build_array(_detalhe -> 'solicitacao_ajuste_id') ELSE '[]'::jsonb END);
BEGIN
  -- mesma trava de registrar_batida_ponto
  PERFORM pg_advisory_xact_lock(hashtext(_colaborador_id::text || _data::text));
  IF EXISTS (SELECT 1 FROM public.batidas_ponto b WHERE b.colaborador_id = _colaborador_id AND b.data = _data AND b.hora = _hora AND b.tipo = _tipo
                AND b.desconsiderada_em IS NULL) THEN
    RAISE EXCEPTION 'Já existe % às % neste dia.', CASE _tipo WHEN 'entrada' THEN 'entrada' ELSE 'saída' END, to_char(_hora, 'HH24:MI') USING ERRCODE = '23505';
  END IF;
  -- "ajustes" guarda todo pedido que ja passou por esta batida; "solicitacao_ajuste_id", so o que vale agora
  UPDATE public.batidas_ponto b SET desconsiderada_em = NULL, desconsiderada_por = NULL, substituida_por = NULL, ajustado = true,
         ajustado_por = auth.uid()::text, motivo_ajuste = _motivo, updated_at = now(),
         device_metadata = (COALESCE(b.device_metadata, '{}'::jsonb) - ARRAY['solicitacao_ajuste_id', 'corrige_batida', 'batidas_antes', 'hora_original'])
           || v_detalhe || jsonb_build_object('ajustes', COALESCE(b.device_metadata -> 'ajustes', '[]'::jsonb) || (v_detalhe -> 'ajustes'))
   WHERE b.id = (SELECT x.id FROM public.batidas_ponto x WHERE x.colaborador_id = _colaborador_id AND x.data = _data AND x.hora = _hora AND x.tipo = _tipo
                    AND x.desconsiderada_em IS NOT NULL AND x.origem IS DISTINCT FROM 'relogio' ORDER BY x.desconsiderada_em DESC, x.id LIMIT 1)
  RETURNING id INTO v_id;
  IF NOT FOUND THEN
    -- hash_integridade: o gatilho do banco sela o que foi gravado
    INSERT INTO public.batidas_ponto (colaborador_id, empresa_id, data, hora, ordem, tipo, origem, ajustado, ajustado_por, motivo_ajuste, device_metadata)
    SELECT _colaborador_id, _empresa_id, _data, _hora, GREATEST(COALESCE(MAX(b.ordem), 0), 12) + 1, _tipo, 'ajuste_manual', true, auth.uid()::text, _motivo, v_detalhe
      FROM public.batidas_ponto b WHERE b.colaborador_id = _colaborador_id AND b.data = _data
    RETURNING id INTO v_id;
  END IF;
  INSERT INTO public.ponto_auditoria (tabela_nome, registro_id, acao, dados_anteriores, dados_novos, usuario_id, justificativa)
  VALUES ('batidas_ponto', v_id, 'INSERT', _detalhe -> 'batidas_antes', jsonb_build_object('data', _data, 'hora', _hora, 'tipo', _tipo), auth.uid(), _motivo);
  RETURN v_id;
END
$function$
