CREATE OR REPLACE FUNCTION public.processar_ajuste_aprovado(p_solicitacao_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
DECLARE
    v_solicitacao RECORD;
    v_original uuid;
    v_nova uuid;
BEGIN
    SELECT * INTO v_solicitacao FROM public.solicitacoes_ajuste_ponto WHERE id = p_solicitacao_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Solicitação não encontrada';
    END IF;

    IF NOT public.pode_decidir_ajuste_ponto(v_solicitacao.empresa_id, v_solicitacao.colaborador_id) THEN
        RAISE EXCEPTION 'Sem permissão para processar este ajuste';
    END IF;

    -- a tabela so aceita 'aprovada'
    IF v_solicitacao.status IS DISTINCT FROM 'aprovada' THEN
        RAISE EXCEPTION 'Apenas solicitações aprovadas podem ser processadas';
    END IF;

    IF public.ponto_periodo_fechado(v_solicitacao.data_ponto) THEN
        RAISE EXCEPTION 'Período de ponto fechado: o ajuste não pode mais virar batida.' USING ERRCODE = 'check_violation';
    END IF;

    PERFORM pg_advisory_xact_lock(hashtext(v_solicitacao.colaborador_id::text || v_solicitacao.data_ponto::text));
    -- a aprovacao ja criou a batida: quem chamar de novo nao duplica
    IF EXISTS (SELECT 1 FROM public.batidas_ponto b
                WHERE b.colaborador_id = v_solicitacao.colaborador_id AND b.data = v_solicitacao.data_ponto
                  AND b.device_metadata -> 'ajustes' ? v_solicitacao.id::text) THEN
        RETURN;
    END IF;

    IF v_solicitacao.hora_original IS NOT NULL THEN
        SELECT b.id INTO v_original FROM public.batidas_ponto b
         WHERE b.colaborador_id = v_solicitacao.colaborador_id AND b.data = v_solicitacao.data_ponto AND b.desconsiderada_em IS NULL
           AND date_trunc('minute', b.hora) = date_trunc('minute', v_solicitacao.hora_original)
         ORDER BY (b.tipo = v_solicitacao.tipo_ponto) DESC, b.ordem LIMIT 1;
        IF v_original IS NULL THEN
            RAISE EXCEPTION 'Não há batida às % neste dia para corrigir.', to_char(v_solicitacao.hora_original, 'HH24:MI') USING ERRCODE = '22023';
        END IF;
    END IF;

    -- o dia como estava antes do ajuste fica guardado na propria batida
    v_nova := public.fn_batida_de_correcao(v_solicitacao.colaborador_id, v_solicitacao.empresa_id, v_solicitacao.data_ponto,
      v_solicitacao.hora_sugerida, v_solicitacao.tipo_ponto, v_solicitacao.motivo,
      jsonb_build_object('solicitacao_ajuste_id', v_solicitacao.id, 'hora_original', v_solicitacao.hora_original, 'corrige_batida', v_original,
        'batidas_antes', (SELECT COALESCE(jsonb_agg(to_char(b.hora, 'HH24:MI') || ' ' || b.tipo ORDER BY b.hora, b.ordem), '[]'::jsonb)
                            FROM public.batidas_ponto b
                           WHERE b.colaborador_id = v_solicitacao.colaborador_id AND b.data = v_solicitacao.data_ponto AND b.desconsiderada_em IS NULL)));
    IF v_original IS NOT NULL THEN
        PERFORM public.fn_batida_desconsiderar(v_original, v_nova, v_solicitacao.motivo);
    END IF;
END;
$function$
