CREATE OR REPLACE FUNCTION public.registrar_batida_ponto(p_colaborador_id uuid, p_empresa_id uuid, p_data date, p_hora time without time zone, p_tipo text, p_origem text DEFAULT 'web'::text, p_latitude numeric DEFAULT NULL::numeric, p_longitude numeric DEFAULT NULL::numeric, p_precisao_metros integer DEFAULT NULL::integer, p_dispositivo_id text DEFAULT 'web-browser'::text, p_dentro_raio boolean DEFAULT true, p_timezone text DEFAULT 'America/Sao_Paulo'::text, p_hash_integridade text DEFAULT NULL::text, p_foto_biometria_url text DEFAULT NULL::text, p_metadata jsonb DEFAULT NULL::jsonb)
 RETURNS batidas_ponto
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_ordem integer;
  v_batida public.batidas_ponto;
  v_real_empresa_id uuid;
  v_config public.configuracoes_ponto;
  v_local public.locais_trabalho;
  v_local_id uuid;
  v_dentro boolean := true;
  v_distancia numeric;
  v_data date := p_data;
  v_hora time := p_hora;
  v_motivo text := NULLIF(btrim(p_metadata ->> 'motivo_ajuste'), '');
BEGIN
  SELECT empresa_id, local_trabalho_id INTO v_real_empresa_id, v_local_id
    FROM public.colaboradores WHERE id = p_colaborador_id;
  IF v_real_empresa_id IS NULL OR v_real_empresa_id <> p_empresa_id THEN
    RAISE EXCEPTION 'Empresa informada nao corresponde ao colaborador';
  END IF;

  IF p_tipo IS NULL OR p_tipo NOT IN ('entrada', 'saida') THEN
    RAISE EXCEPTION 'Tipo de batida inválido.' USING ERRCODE = '22023';
  END IF;
  IF NOT (public.sou_o_colaborador(p_colaborador_id)
          OR (v_motivo IS NULL AND public.usar_pin_conferido(p_colaborador_id))
          OR (v_motivo IS NOT NULL AND COALESCE(public.pode_gerir_rh(p_empresa_id), false))) THEN
    RAISE EXCEPTION 'Só a própria pessoa bate o ponto. No quiosque, com o PIN dela.' USING ERRCODE = '42501';
  END IF;

  -- Vale o relógio do servidor. Data e hora informadas só entram como correção: com motivo, e por quem pode
  -- decidir o ajuste desta pessoa (RH, ou o gestor para a equipe). Para os demais, horário diferente é pedido de ajuste.
  IF v_motivo IS NOT NULL THEN
    IF NOT public.pode_decidir_ajuste_ponto(p_empresa_id, p_colaborador_id) THEN
      RAISE EXCEPTION 'Horário diferente do atual é pedido de ajuste de ponto.' USING ERRCODE = '42501';
    END IF;
    IF v_data IS NULL OR v_hora IS NULL OR (v_data + v_hora) > (now() AT TIME ZONE 'America/Sao_Paulo') + interval '5 minutes' THEN
      RAISE EXCEPTION 'Informe data e hora que já passaram.' USING ERRCODE = '22023';
    END IF;
  ELSE
    v_data := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
    v_hora := date_trunc('minute', now() AT TIME ZONE 'America/Sao_Paulo')::time;
  END IF;
  IF public.ponto_periodo_fechado(v_data) THEN
    RAISE EXCEPTION 'Período de ponto fechado: a batida não pode ser incluída.' USING ERRCODE = 'check_violation';
  END IF;

  -- Geofence conferido aqui, nunca confiando em p_dentro_raio.
  SELECT * INTO v_config FROM public.configuracoes_ponto WHERE empresa_id = p_empresa_id LIMIT 1;

  IF COALESCE(v_config.exige_geolocalizacao, false) THEN
    IF p_latitude IS NULL OR p_longitude IS NULL THEN
      v_dentro := false;
    ELSE
      SELECT * INTO v_local FROM public.locais_trabalho WHERE id = v_local_id;

      IF v_local.id IS NULL OR v_local.latitude IS NULL OR v_local.longitude IS NULL THEN
        INSERT INTO public.conformidade_ponto_logs (empresa_id, tipo_alerta, descricao, severidade)
        VALUES (p_empresa_id, 'geofencing',
                'Local de trabalho do colaborador sem coordenada cadastrada; geofence nao pode ser conferido.',
                'media');
      ELSE
        v_distancia := public.ponto_distancia_metros(
          v_local.latitude, v_local.longitude, p_latitude, p_longitude);
        v_dentro := v_distancia <= COALESCE(v_config.raio_maximo_metros, 200);
      END IF;
    END IF;
  END IF;

  PERFORM pg_advisory_xact_lock(
    hashtext(p_colaborador_id::text || v_data::text)
  );

  IF EXISTS (SELECT 1 FROM public.batidas_ponto b WHERE b.colaborador_id = p_colaborador_id AND b.data = v_data AND b.hora = v_hora AND b.tipo = p_tipo
                AND b.desconsiderada_em IS NULL) THEN
    RAISE EXCEPTION 'Já existe % às % neste dia.', CASE p_tipo WHEN 'entrada' THEN 'entrada' ELSE 'saída' END, to_char(v_hora, 'HH24:MI') USING ERRCODE = '23505';
  END IF;

  -- 1 a 12 sao as posicoes do relogio: o lancamento feito por pessoa vem depois delas
  SELECT GREATEST(COALESCE(MAX(ordem), 0), CASE WHEN v_motivo IS NOT NULL THEN 12 ELSE 0 END) + 1
    INTO v_ordem
    FROM public.batidas_ponto
   WHERE colaborador_id = p_colaborador_id
     AND data = v_data;

  INSERT INTO public.batidas_ponto (
    colaborador_id, empresa_id, data, hora, ordem, tipo, origem,
    latitude, longitude, precisao_metros, dispositivo_id,
    dentro_raio, timezone, foto_biometria_url, ajustado, ajustado_por, motivo_ajuste, device_metadata
    -- hash_integridade fica de fora de proposito: trg_enforce_batida_ponto_hash sela o que foi gravado.
  ) VALUES (
    p_colaborador_id, p_empresa_id, v_data, v_hora, v_ordem, p_tipo,
    CASE WHEN v_motivo IS NOT NULL THEN 'ajuste_manual' ELSE 'web' END,
    p_latitude, p_longitude, p_precisao_metros, p_dispositivo_id,
    v_dentro, p_timezone, p_foto_biometria_url,
    v_motivo IS NOT NULL, CASE WHEN v_motivo IS NOT NULL THEN auth.uid()::text END, v_motivo,
    -- as marcas de correcao sao do banco, nao de quem chama
    (COALESCE(p_metadata, '{}'::jsonb) - ARRAY['solicitacao_ajuste_id', 'ajustes', 'corrige_batida', 'batidas_antes', 'hora_original']) || jsonb_strip_nulls(jsonb_build_object('device_hash', p_hash_integridade))
  )
  RETURNING * INTO v_batida;

  IF v_motivo IS NOT NULL THEN
    INSERT INTO public.ponto_auditoria (tabela_nome, registro_id, acao, dados_novos, usuario_id, justificativa)
    VALUES ('batidas_ponto', v_batida.id, 'INSERT', jsonb_build_object('data', v_data, 'hora', v_hora, 'tipo', p_tipo), auth.uid(), v_motivo);
  END IF;

  RETURN v_batida;
END;
$function$
