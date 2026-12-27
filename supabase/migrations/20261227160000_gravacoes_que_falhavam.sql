-- Gravacoes que falhavam em toda chamada, por usar coluna que nao existe ou deixar de preencher uma obrigatoria:
--   1. ponto: registrar_batida_ponto (bater ponto pela tela). Fora do RH, vale a hora do servidor;
--   2. ferias: programacao (mover, aprovar, rejeitar, converter), comunicado de ferias coletivas, trilha do
--      pagamento e rubricas para a folha. Mover passa a conferir o papel, como aprovar e rejeitar. Converter cria as ferias com os
--      valores obrigatorios e diz o que falta quando nao da;
--   3. promo_colaboradores_publicos: a ponte do Promo Gifts chama e a funcao nao existia.
--   4. medida disciplinar: registrar e aplicar suspensao ou justa causa, contestar, responder, abrir o link de
--      ciencia e dar ciencia;
--   5. pedido de ajuste de ponto: a regra de acesso so aceitava situacoes que a tabela recusa, entao ninguem
--      criava nem aprovava. Aprovar passa a criar a batida na mesma transacao;
--   6. avisos agendados de contrato (vencimento e assinatura);
--   7. alertas de tarefa que estourou o tempo e de login com erro.
-- Nenhum dado existente e alterado. Assinaturas e permissoes de execucao nao mudam. Pode rodar mais de uma vez.

-- 1. PONTO ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.ponto_periodo_fechado(_data date)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
  SELECT EXISTS (SELECT 1 FROM public.periodos_ponto pp
                  WHERE pp.status IN ('fechado', 'fechada', 'closed', 'homologado') AND _data BETWEEN pp.data_inicio AND pp.data_fim);
$fn$;
REVOKE ALL ON FUNCTION public.ponto_periodo_fechado(date) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.registrar_batida_ponto(p_colaborador_id uuid, p_empresa_id uuid, p_data date, p_hora time without time zone, p_tipo text, p_origem text DEFAULT 'web'::text, p_latitude numeric DEFAULT NULL::numeric, p_longitude numeric DEFAULT NULL::numeric, p_precisao_metros integer DEFAULT NULL::integer, p_dispositivo_id text DEFAULT 'web-browser'::text, p_dentro_raio boolean DEFAULT true, p_timezone text DEFAULT 'America/Sao_Paulo'::text, p_hash_integridade text DEFAULT NULL::text, p_foto_biometria_url text DEFAULT NULL::text, p_metadata jsonb DEFAULT NULL::jsonb) RETURNS public.batidas_ponto
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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
BEGIN
  SELECT empresa_id, local_trabalho_id INTO v_real_empresa_id, v_local_id
    FROM public.colaboradores WHERE id = p_colaborador_id;
  IF v_real_empresa_id IS NULL OR v_real_empresa_id <> p_empresa_id THEN
    RAISE EXCEPTION 'Empresa informada nao corresponde ao colaborador';
  END IF;

  IF NOT (public.sou_o_colaborador(p_colaborador_id)
          OR public.pode_gerir_rh(p_empresa_id)
          OR public.pode_gerir_pessoas(p_empresa_id)) THEN
    RAISE EXCEPTION 'Sem permissao para registrar ponto deste colaborador';
  END IF;

  -- Só o RH informa data e hora (lançamento atrasado). Para os demais vale o relógio do servidor, como em
  -- p_dentro_raio: o que o navegador manda não decide. Horário diferente é pedido de ajuste.
  IF NOT COALESCE(public.pode_gerir_rh(p_empresa_id), false) THEN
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

  SELECT COALESCE(MAX(ordem), 0) + 1
    INTO v_ordem
    FROM public.batidas_ponto
   WHERE colaborador_id = p_colaborador_id
     AND data = v_data;

  INSERT INTO public.batidas_ponto (
    colaborador_id, empresa_id, data, hora, ordem, tipo, origem,
    latitude, longitude, precisao_metros, dispositivo_id,
    dentro_raio, timezone, foto_biometria_url, device_metadata
    -- hash_integridade fica de fora de proposito: trg_enforce_batida_ponto_hash sela o que foi gravado.
  ) VALUES (
    p_colaborador_id, p_empresa_id, v_data, v_hora, v_ordem, p_tipo, p_origem,
    p_latitude, p_longitude, p_precisao_metros, p_dispositivo_id,
    v_dentro, p_timezone, p_foto_biometria_url,
    COALESCE(p_metadata, '{}'::jsonb) || jsonb_strip_nulls(jsonb_build_object('device_hash', p_hash_integridade))
  )
  RETURNING * INTO v_batida;

  RETURN v_batida;
END;
$$;

-- 2. FERIAS --------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.programacao_ferias_mover(_id uuid, _novo_mes integer, _nova_data_inicio date DEFAULT NULL::date)
 RETURNS TABLE(programacao ferias_programacao, aviso text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  r public.ferias_programacao;
  v_aviso TEXT := NULL;
  v_limite DATE;
BEGIN
  IF _novo_mes < 1 OR _novo_mes > 12 THEN
    RAISE EXCEPTION 'mês inválido' USING ERRCODE='22023';
  END IF;

  SELECT * INTO r FROM public.ferias_programacao WHERE id = _id FOR UPDATE;
  IF r.id IS NULL THEN RAISE EXCEPTION 'Programação não encontrada' USING ERRCODE='P0002'; END IF;
  IF NOT public.user_belongs_to_empresa(auth.uid(), r.empresa_id) THEN
    RAISE EXCEPTION 'Sem permissão de escopo' USING ERRCODE='42501';
  END IF;
  IF NOT (public.has_role(auth.uid(),'gestor') OR public.has_role(auth.uid(),'rh') OR public.has_role(auth.uid(),'admin')) THEN
    RAISE EXCEPTION 'Apenas gestor/RH pode mover' USING ERRCODE='42501';
  END IF;
  IF r.status IN ('convertido','cancelado','rejeitado') THEN
    RAISE EXCEPTION 'Não é possível mover programação no status %', r.status USING ERRCODE='22023';
  END IF;

  -- Aviso: Art. 137 CLT (dobra) — se período aquisitivo tem data_limite_concessao anterior ao fim do novo mês
  IF r.periodo_aquisitivo_id IS NOT NULL THEN
    SELECT data_limite_concessao INTO v_limite
      FROM public.periodos_aquisitivos WHERE id = r.periodo_aquisitivo_id;
    IF v_limite IS NOT NULL AND make_date(r.ano, _novo_mes, 1) > v_limite THEN
      v_aviso := 'Atenção: mês selecionado ultrapassa a data limite de concessão (Art. 137 CLT — férias em dobra).';
    END IF;
  END IF;

  UPDATE public.ferias_programacao
     SET mes_previsto = _novo_mes,
         data_inicio_prevista = COALESCE(_nova_data_inicio, NULL),
         data_fim_prevista = CASE
           WHEN _nova_data_inicio IS NOT NULL THEN (_nova_data_inicio + (r.dias_previstos - 1) * INTERVAL '1 day')::date
           ELSE NULL END
   WHERE id = _id
  RETURNING * INTO r;

  INSERT INTO public.audit_log_unified(source_table, entity, entity_id, action, user_id, empresa_id, payload)
  VALUES ('ferias_programacao', 'ferias_programacao', _id, 'MOVER', auth.uid(), r.empresa_id,
          jsonb_build_object('novo_mes', _novo_mes, 'nova_data_inicio', _nova_data_inicio, 'aviso', v_aviso));

  programacao := r; aviso := v_aviso; RETURN NEXT;
END $function$;

CREATE OR REPLACE FUNCTION public.programacao_ferias_aprovar_gestor(_id uuid)
 RETURNS ferias_programacao
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE r public.ferias_programacao;
BEGIN
  SELECT * INTO r FROM public.ferias_programacao WHERE id = _id FOR UPDATE;
  IF r.id IS NULL THEN RAISE EXCEPTION 'Programação não encontrada' USING ERRCODE='P0002'; END IF;
  IF NOT public.user_belongs_to_empresa(auth.uid(), r.empresa_id) THEN
    RAISE EXCEPTION 'Sem permissão de escopo' USING ERRCODE='42501';
  END IF;
  IF NOT (public.has_role(auth.uid(),'gestor') OR public.has_role(auth.uid(),'rh') OR public.has_role(auth.uid(),'admin')) THEN
    RAISE EXCEPTION 'Apenas gestor/RH pode aprovar' USING ERRCODE='42501';
  END IF;
  IF r.status NOT IN ('sugerido_gestor','rascunho') THEN
    RAISE EXCEPTION 'Status atual não permite aprovação do gestor: %', r.status USING ERRCODE='22023';
  END IF;

  UPDATE public.ferias_programacao
     SET status = 'aprovado_gestor', aprovado_gestor_por = auth.uid(), aprovado_gestor_em = now()
   WHERE id = _id
  RETURNING * INTO r;

  INSERT INTO public.audit_log_unified(source_table, entity, entity_id, action, user_id, empresa_id, payload)
  VALUES ('ferias_programacao', 'ferias_programacao', _id, 'APROVAR_GESTOR', auth.uid(), r.empresa_id, to_jsonb(r));
  RETURN r;
END $function$;

CREATE OR REPLACE FUNCTION public.programacao_ferias_aprovar_rh(_id uuid)
 RETURNS ferias_programacao
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE r public.ferias_programacao;
BEGIN
  SELECT * INTO r FROM public.ferias_programacao WHERE id = _id FOR UPDATE;
  IF r.id IS NULL THEN RAISE EXCEPTION 'Programação não encontrada' USING ERRCODE='P0002'; END IF;
  IF NOT public.user_belongs_to_empresa(auth.uid(), r.empresa_id) THEN
    RAISE EXCEPTION 'Sem permissão de escopo' USING ERRCODE='42501';
  END IF;
  IF NOT (public.has_role(auth.uid(),'rh') OR public.has_role(auth.uid(),'admin')) THEN
    RAISE EXCEPTION 'Apenas RH/Admin pode aprovar' USING ERRCODE='42501';
  END IF;
  IF r.status <> 'aprovado_gestor' THEN
    RAISE EXCEPTION 'Programação precisa estar aprovada pelo gestor. Status atual: %', r.status USING ERRCODE='22023';
  END IF;

  UPDATE public.ferias_programacao
     SET status = 'aprovado_rh', aprovado_rh_por = auth.uid(), aprovado_rh_em = now()
   WHERE id = _id
  RETURNING * INTO r;

  INSERT INTO public.audit_log_unified(source_table, entity, entity_id, action, user_id, empresa_id, payload)
  VALUES ('ferias_programacao', 'ferias_programacao', _id, 'APROVAR_RH', auth.uid(), r.empresa_id, to_jsonb(r));
  RETURN r;
END $function$;

CREATE OR REPLACE FUNCTION public.programacao_ferias_rejeitar(_id uuid, _motivo text)
 RETURNS ferias_programacao
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE r public.ferias_programacao;
BEGIN
  SELECT * INTO r FROM public.ferias_programacao WHERE id = _id FOR UPDATE;
  IF r.id IS NULL THEN RAISE EXCEPTION 'Programação não encontrada' USING ERRCODE='P0002'; END IF;
  IF NOT public.user_belongs_to_empresa(auth.uid(), r.empresa_id) THEN
    RAISE EXCEPTION 'Sem permissão de escopo' USING ERRCODE='42501';
  END IF;
  IF NOT (public.has_role(auth.uid(),'gestor') OR public.has_role(auth.uid(),'rh') OR public.has_role(auth.uid(),'admin')) THEN
    RAISE EXCEPTION 'Sem permissão' USING ERRCODE='42501';
  END IF;
  IF r.status IN ('convertido','cancelado') THEN
    RAISE EXCEPTION 'Programação já finalizada: %', r.status USING ERRCODE='22023';
  END IF;

  UPDATE public.ferias_programacao
     SET status = 'rejeitado', rejeitado_por = auth.uid(), rejeitado_em = now(), rejeitado_motivo = _motivo
   WHERE id = _id
  RETURNING * INTO r;

  INSERT INTO public.audit_log_unified(source_table, entity, entity_id, action, user_id, empresa_id, payload)
  VALUES ('ferias_programacao', 'ferias_programacao', _id, 'REJEITAR', auth.uid(), r.empresa_id, jsonb_build_object('motivo', _motivo));
  RETURN r;
END $function$;

CREATE OR REPLACE FUNCTION public.programacao_ferias_converter(_id uuid)
 RETURNS ferias
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  r public.ferias_programacao;
  v_ferias public.ferias;
  v_inicio DATE;
  v_fim DATE;
  v_salario NUMERIC;
  v_em_dobra BOOLEAN;
  v_ferias_pagas NUMERIC(12,2);
  v_terco NUMERIC(12,2);
BEGIN
  SELECT * INTO r FROM public.ferias_programacao WHERE id = _id FOR UPDATE;
  IF r.id IS NULL THEN RAISE EXCEPTION 'Programação não encontrada' USING ERRCODE='P0002'; END IF;
  IF NOT public.user_belongs_to_empresa(auth.uid(), r.empresa_id) THEN
    RAISE EXCEPTION 'Sem permissão de escopo' USING ERRCODE='42501';
  END IF;
  IF NOT (public.has_role(auth.uid(),'rh') OR public.has_role(auth.uid(),'admin')) THEN
    RAISE EXCEPTION 'Apenas RH/Admin pode converter' USING ERRCODE='42501';
  END IF;
  IF r.status <> 'aprovado_rh' THEN
    RAISE EXCEPTION 'Só é possível converter após aprovação do RH (status atual: %)', r.status USING ERRCODE='22023';
  END IF;
  IF r.ferias_id IS NOT NULL THEN
    RAISE EXCEPTION 'Programação já convertida' USING ERRCODE='22023';
  END IF;

  v_inicio := COALESCE(r.data_inicio_prevista, make_date(r.ano, r.mes_previsto, 1));
  v_fim    := COALESCE(r.data_fim_prevista, (v_inicio + (r.dias_previstos - 1) * INTERVAL '1 day')::date);

  SELECT salario_base INTO v_salario FROM public.colaboradores WHERE id = r.colaborador_id;
  IF NOT coalesce(v_salario > 0, false) THEN
    RAISE EXCEPTION 'Colaborador sem salário base cadastrado. Atualize o cadastro antes de converter.' USING ERRCODE='22023';
  END IF;
  SELECT coalesce(em_dobra, false) INTO v_em_dobra FROM public.periodos_aquisitivos WHERE id = r.periodo_aquisitivo_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Informe o período aquisitivo da programação antes de converter.' USING ERRCODE='22023';
  END IF;

  -- Valor bruto, com a mesma conta da função calcular-ferias (dobra do art. 137 incluída). A tela chama
  -- calcular-ferias em seguida, que grava médias, INSS e IRRF na mesma linha.
  v_ferias_pagas := round(v_salario / 30 * r.dias_previstos, 2);
  v_terco := round(v_ferias_pagas / 3, 2);
  IF v_em_dobra THEN
    v_ferias_pagas := v_ferias_pagas * 2;
    v_terco := v_terco * 2;
  END IF;

  INSERT INTO public.ferias (empresa_id, colaborador_id, periodo_aquisitivo_id, data_inicio, data_fim, dias_gozo, dias_abono, status,
                             salario_base, valor_ferias, valor_terco, valor_total, valor_liquido, created_by)
  VALUES (r.empresa_id, r.colaborador_id, r.periodo_aquisitivo_id, v_inicio, v_fim, r.dias_previstos, 0, 'solicitada',
          v_salario, v_ferias_pagas, v_terco, v_ferias_pagas + v_terco, v_ferias_pagas + v_terco, auth.uid())
  RETURNING * INTO v_ferias;

  UPDATE public.ferias_programacao
     SET status = 'convertido', ferias_id = v_ferias.id
   WHERE id = _id;

  INSERT INTO public.audit_log_unified(source_table, entity, entity_id, action, user_id, empresa_id, payload)
  VALUES ('ferias_programacao', 'ferias_programacao', _id, 'CONVERTER', auth.uid(), r.empresa_id,
          jsonb_build_object('ferias_id', v_ferias.id));

  RETURN v_ferias;
END $function$;

CREATE OR REPLACE FUNCTION public.registrar_pagamento_ferias(p_ferias_id uuid, p_valor numeric, p_comprovante_path text DEFAULT NULL::text)
 RETURNS ferias
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_row public.ferias;
  v_uid UUID := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_row FROM public.ferias WHERE id = p_ferias_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'FERIAS_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  -- Isolamento multi-tenant + role
  IF NOT public.user_belongs_to_empresa(v_uid, v_row.empresa_id)
     OR NOT (public.has_role(v_uid,'admin') OR public.has_role(v_uid,'rh')) THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  IF v_row.pagamento_confirmado_em IS NOT NULL THEN
    RAISE EXCEPTION 'PAGAMENTO_JA_CONFIRMADO' USING ERRCODE = '23505';
  END IF;

  IF p_valor IS NULL OR p_valor <= 0 THEN
    RAISE EXCEPTION 'VALOR_INVALIDO' USING ERRCODE = '22023';
  END IF;

  UPDATE public.ferias
     SET pagamento_confirmado_em  = now(),
         pagamento_confirmado_por = v_uid,
         pagamento_valor          = p_valor,
         pagamento_comprovante_path = p_comprovante_path,
         data_pagamento           = COALESCE(data_pagamento, CURRENT_DATE)
   WHERE id = p_ferias_id
   RETURNING * INTO v_row;

  -- Sem engolir erro: era isso que escondia a trilha que nunca foi gravada.
  INSERT INTO public.audit_log_unified (source_table, empresa_id, user_id, action, entity, entity_id, payload)
  VALUES ('ferias', v_row.empresa_id, v_uid, 'FERIAS_PAGAMENTO_CONFIRMADO', 'ferias', v_row.id,
    jsonb_build_object('valor', p_valor, 'data_inicio', v_row.data_inicio,
                       'dias_antecedencia', (v_row.data_inicio - CURRENT_DATE)));

  RETURN v_row;
END;
$function$;

CREATE OR REPLACE FUNCTION public.registrar_comunicado_ferias_coletivas(_coletiva_id uuid, _mte_path text, _mte_hash text, _sindicato_path text, _sindicato_hash text, _sindicato_nome text)
 RETURNS ferias_coletivas
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_row public.ferias_coletivas;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Autenticação obrigatória' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_row FROM public.ferias_coletivas WHERE id = _coletiva_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Férias coletivas não encontradas' USING ERRCODE = 'P0002';
  END IF;

  IF NOT public.user_belongs_to_empresa(auth.uid(), v_row.empresa_id) THEN
    RAISE EXCEPTION 'Sem acesso a essa empresa' USING ERRCODE = '42501';
  END IF;

  IF NOT (public.has_role(auth.uid(), 'admin'::app_role)
       OR public.has_role(auth.uid(), 'rh'::app_role)) THEN
    RAISE EXCEPTION 'Apenas RH ou Admin podem gerar comunicados' USING ERRCODE = '42501';
  END IF;

  UPDATE public.ferias_coletivas SET
    comunicado_mte_path       = _mte_path,
    comunicado_mte_hash       = _mte_hash,
    comunicado_sindicato_path = _sindicato_path,
    comunicado_sindicato_hash = _sindicato_hash,
    comunicado_sindicato_nome = _sindicato_nome,
    comunicado_gerado_em      = now(),
    comunicado_gerado_por     = auth.uid(),
    updated_at                = now()
  WHERE id = _coletiva_id
  RETURNING * INTO v_row;

  INSERT INTO public.audit_log_unified (
    source_table, empresa_id, entity, entity_id, action, user_id, payload
  ) VALUES (
    'ferias_coletivas', v_row.empresa_id, 'ferias_coletivas', v_row.id, 'comunicado_gerado', auth.uid(),
    jsonb_build_object('mte_hash', _mte_hash, 'sindicato_hash', _sindicato_hash, 'sindicato_nome', _sindicato_nome)
  );

  RETURN v_row;
END $function$;

-- Rubricas das ferias aprovadas, ao enviar para a contabilidade: tipo, chave e competencia certos.
CREATE OR REPLACE FUNCTION public.gerar_rubricas_ferias(p_ferias_id uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_ferias public.ferias;  -- com tipo: de um record solto nao da para ler a coluna pelo nome
  v_competencia text;  -- AAAA-MM, como a folha le
  v_inseridos integer := 0;
  v_rid uuid;
  v_rubricas jsonb := jsonb_build_array(
    jsonb_build_object('codigo','1050','descricao','Férias','tipo','provento','campo','valor_ferias'),
    jsonb_build_object('codigo','1051','descricao','1/3 Constitucional Férias','tipo','provento','campo','valor_terco'),
    jsonb_build_object('codigo','1052','descricao','Abono Pecuniário','tipo','provento','campo','valor_abono'),
    jsonb_build_object('codigo','1053','descricao','1/3 sobre Abono','tipo','provento','campo','valor_terco_abono'),
    jsonb_build_object('codigo','1054','descricao','INSS Férias','tipo','desconto','campo','descontos_inss'),
    jsonb_build_object('codigo','1055','descricao','IRRF Férias','tipo','desconto','campo','descontos_irrf'),
    jsonb_build_object('codigo','1056','descricao','Adiantamento 13º nas Férias (Lei 4.749/65)','tipo','provento','campo','valor_adiantamento_13')
  );
  v_rubrica jsonb;
  v_valor numeric;
BEGIN
  SELECT * INTO v_ferias FROM public.ferias WHERE id = p_ferias_id;
  IF NOT FOUND THEN RETURN 0; END IF;

  IF NOT public.pode_gerir_rh(v_ferias.empresa_id) THEN
    RAISE EXCEPTION 'Sem permissão para esta operação';
  END IF;

  v_competencia := to_char(v_ferias.data_inicio, 'YYYY-MM');

  FOR v_rubrica IN SELECT * FROM jsonb_array_elements(v_rubricas) LOOP
    EXECUTE format('SELECT ($1).%I', v_rubrica->>'campo') INTO v_valor USING v_ferias;
    IF COALESCE(v_valor, 0) <= 0 THEN CONTINUE; END IF;

    SELECT id INTO v_rid FROM public.rubricas_folha
      WHERE codigo = v_rubrica->>'codigo'
        AND (empresa_id = v_ferias.empresa_id OR empresa_id IS NULL)
      ORDER BY empresa_id NULLS LAST LIMIT 1;

    INSERT INTO public.eventos_variaveis (
      competencia, colaborador_id, rubrica_id, referencia, valor, observacao,
      origem_ferias_id, empresa_id
    ) VALUES (
      v_competencia, v_ferias.colaborador_id, v_rid,
      COALESCE(v_ferias.dias_gozo, 0),
      v_valor,
      format('Gerado automaticamente das férias %s (%s)', p_ferias_id, v_rubrica->>'descricao'),
      p_ferias_id, v_ferias.empresa_id
    )
    ON CONFLICT (origem_ferias_id, rubrica_id) WHERE origem_ferias_id IS NOT NULL DO UPDATE
      SET valor = EXCLUDED.valor,
          referencia = EXCLUDED.referencia,
          observacao = EXCLUDED.observacao;
    v_inseridos := v_inseridos + 1;
  END LOOP;

  RETURN v_inseridos;
END;
$function$;

-- 3. DIRETORIO PARA O PROMO GIFTS ------------------------------------------------
-- So a chave de servico executa. Sem CPF, salario, banco, endereco nem telefone.
CREATE OR REPLACE FUNCTION public.promo_colaboradores_publicos()
RETURNS TABLE (nome text, email text, cargo text, departamento text, status text, data_admissao date, gestor_nome text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
  SELECT COALESCE(NULLIF(btrim(c.nome_social), ''), c.nome_completo), COALESCE(NULLIF(btrim(c.email_corporativo), ''), c.email), c.cargo, c.departamento,
         c.status::text, c.data_admissao, COALESCE(NULLIF(btrim(g.nome_social), ''), g.nome_completo)
    FROM public.colaboradores c
    LEFT JOIN public.colaboradores g ON g.id = c.supervisor_id
   WHERE c.status <> 'desligado';
$fn$;
REVOKE ALL ON FUNCTION public.promo_colaboradores_publicos() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.promo_colaboradores_publicos() TO service_role;
COMMENT ON FUNCTION public.promo_colaboradores_publicos() IS
  'Quem trabalha na empresa, para o Promo Gifts (dp-colaboradores-bridge). Nao acrescentar dado pessoal.';

-- 4. MEDIDA DISCIPLINAR -------------------------------------------------------
CREATE OR REPLACE FUNCTION public.medida_contestar(_medida_id uuid, _texto text)
 RETURNS medidas_disciplinares
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_row public.medidas_disciplinares;
  v_user uuid := auth.uid();
  v_colab_user uuid;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  IF _texto IS NULL OR length(btrim(_texto)) < 10 THEN
    RAISE EXCEPTION 'contestacao_texto_minimo_10_chars';
  END IF;

  SELECT * INTO v_row FROM public.medidas_disciplinares WHERE id = _medida_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'medida_nao_encontrada'; END IF;

  SELECT c.user_id INTO v_colab_user FROM public.colaboradores c WHERE c.id = v_row.colaborador_id;
  IF v_colab_user IS DISTINCT FROM v_user THEN
    RAISE EXCEPTION 'apenas_o_colaborador_pode_contestar';
  END IF;

  IF v_row.status_workflow <> 'aplicada' THEN
    RAISE EXCEPTION 'medida_nao_esta_aplicada';
  END IF;

  IF v_row.contestacao_prazo_ate IS NOT NULL AND now() > v_row.contestacao_prazo_ate THEN
    RAISE EXCEPTION 'prazo_contestacao_expirado';
  END IF;

  UPDATE public.medidas_disciplinares SET
    status_workflow = 'contestada',
    contestacao_texto = _texto,
    contestacao_data = now()
  WHERE id = _medida_id
  RETURNING * INTO v_row;

  INSERT INTO public.medidas_disciplinares_workflow_log(medida_id, empresa_id, ator_id, de_status, para_status, acao, observacao)
  VALUES (_medida_id, v_row.empresa_id, v_user, 'aplicada', 'contestada', 'contestar', left(_texto, 500));

  RETURN v_row;
END;
$function$;

CREATE OR REPLACE FUNCTION public.medida_responder_contestacao(_medida_id uuid, _resposta text, _aceita boolean)
 RETURNS medidas_disciplinares
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_row public.medidas_disciplinares;
  v_user uuid := auth.uid();
  v_is_admin boolean;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  IF _resposta IS NULL OR length(btrim(_resposta)) < 10 THEN
    RAISE EXCEPTION 'resposta_minimo_10_chars';
  END IF;

  SELECT * INTO v_row FROM public.medidas_disciplinares WHERE id = _medida_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'medida_nao_encontrada'; END IF;

  SELECT EXISTS(
    SELECT 1 FROM public.user_roles ur
    JOIN public.user_empresas ue ON ue.user_id = ur.user_id AND ue.empresa_id = v_row.empresa_id
    WHERE ur.user_id = v_user AND ur.role IN ('admin','rh')
  ) INTO v_is_admin;

  IF NOT v_is_admin THEN
    RAISE EXCEPTION 'apenas_rh_ou_admin_pode_responder';
  END IF;

  IF v_row.status_workflow <> 'contestada' THEN
    RAISE EXCEPTION 'medida_nao_esta_contestada';
  END IF;

  UPDATE public.medidas_disciplinares SET
    contestacao_resposta = _resposta,
    contestacao_respondida_em = now(),
    contestacao_respondida_por = v_user,
    contestacao_aceita = _aceita,
    status_workflow = CASE WHEN _aceita THEN 'arquivada' ELSE 'aplicada' END
  WHERE id = _medida_id
  RETURNING * INTO v_row;

  INSERT INTO public.medidas_disciplinares_workflow_log(medida_id, empresa_id, ator_id, de_status, para_status, acao, observacao)
  VALUES (_medida_id, v_row.empresa_id, v_user, 'contestada', v_row.status_workflow,
    CASE WHEN _aceita THEN 'contestacao_aceita' ELSE 'contestacao_rejeitada' END,
    left(_resposta, 500));

  RETURN v_row;
END;
$function$;

CREATE OR REPLACE FUNCTION public.medida_registrar_ciencia_publica(p_token text, p_acao text, p_motivo_recusa text DEFAULT NULL::text, p_ip text DEFAULT NULL::text, p_user_agent text DEFAULT NULL::text, p_geo jsonb DEFAULT NULL::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'extensions'
AS $function$
DECLARE
  v_tok RECORD;
  v_hash TEXT;
  v_ip INET;
  v_jwt_role TEXT;
  v_xff TEXT;
BEGIN
  IF p_acao NOT IN ('ciencia','recusa') THEN
    RAISE EXCEPTION 'Ação inválida';
  END IF;

  -- IP confiavel: p_ip so para service_role; os demais usam o rightmost XFF
  -- anexado pelo gateway. Sem cabecalho, fica NULL — evidencia sem IP e melhor
  -- que evidencia com IP escolhido pelo signatario.
  BEGIN
    v_jwt_role := current_setting('request.jwt.claims', true)::jsonb ->> 'role';
  EXCEPTION WHEN OTHERS THEN
    v_jwt_role := NULL;
  END;

  IF current_user = 'service_role' OR v_jwt_role = 'service_role' THEN
    v_ip := NULLIF(btrim(p_ip), '')::inet;
  ELSE
    BEGIN
      v_xff := current_setting('request.headers', true)::jsonb ->> 'x-forwarded-for';
    EXCEPTION WHEN OTHERS THEN
      v_xff := NULL;
    END;
    BEGIN
      v_ip := NULLIF(btrim(split_part(v_xff, ',', -1)), '')::inet;
    EXCEPTION WHEN OTHERS THEN
      v_ip := NULL;
    END;
  END IF;

  SELECT * INTO v_tok FROM public.medidas_ciencia_tokens
  WHERE token = p_token AND used_at IS NULL AND expires_at > now()
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Token inválido ou expirado');
  END IF;

  IF p_acao = 'recusa' AND (p_motivo_recusa IS NULL OR length(trim(p_motivo_recusa)) < 10) THEN
    RETURN jsonb_build_object('success', false, 'error', 'Motivo de recusa obrigatório (mín. 10 caracteres)');
  END IF;

  v_hash := encode(digest(
    v_tok.token || '|' || p_acao || '|' || coalesce(p_motivo_recusa,'') || '|' || now()::text || '|' || coalesce(v_ip::text,''),
    'sha256'
  ), 'hex');

  UPDATE public.medidas_ciencia_tokens
  SET used_at = now(),
      acao = p_acao,
      motivo_recusa = p_motivo_recusa,
      ip_address = v_ip,
      user_agent = p_user_agent,
      geolocation = p_geo,
      assinatura_hash = v_hash
  WHERE id = v_tok.id;

  UPDATE public.medidas_disciplinares
  SET colaborador_ciente = (p_acao = 'ciencia'),
      recusa_assinatura = (p_acao = 'recusa'),
      motivo_recusa = CASE WHEN p_acao = 'recusa' THEN p_motivo_recusa ELSE motivo_recusa END,
      data_ciencia = now(),
      assinado_em = CASE WHEN p_acao = 'ciencia' THEN now() ELSE assinado_em END,
      updated_at = now()
  WHERE id = v_tok.medida_id;

  INSERT INTO public.medidas_disciplinares_workflow_log
    (medida_id, empresa_id, acao, de_status, para_status, observacao)
  -- A ciencia nao muda a etapa da medida. IP, aparelho e motivo ficam no token, com o mesmo selo.
  SELECT m.id, v_tok.empresa_id, 'ciencia_' || p_acao, m.status_workflow, m.status_workflow,
         'Pelo link. Selo ' || v_hash
    FROM public.medidas_disciplinares m WHERE m.id = v_tok.medida_id;

  INSERT INTO public.notificacoes (user_id, empresa_id, titulo, mensagem, tipo, entidade_tipo, entidade_id)
  SELECT DISTINCT ue.user_id, v_tok.empresa_id,
         CASE WHEN p_acao='ciencia' THEN 'Ciência registrada' ELSE 'Recusa de assinatura registrada' END,
         'Colaborador ' || p_acao || ' via ciência digital.',
         CASE WHEN p_acao='ciencia' THEN 'info' ELSE 'aviso' END,
         'medida_disciplinar', v_tok.medida_id
  FROM public.user_empresas ue
  JOIN public.user_roles ur ON ur.user_id = ue.user_id
  WHERE ue.empresa_id = v_tok.empresa_id AND ur.role IN ('admin','rh');

  RETURN jsonb_build_object('success', true, 'acao', p_acao, 'hash', v_hash, 'registrado_em', now());
END;
$function$;

-- Abrir o link de ciencia e aplicar suspensao ou justa causa (o aviso ao eSocial derrubava a aplicacao).
CREATE OR REPLACE FUNCTION public.medida_consultar_por_token(p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_result JSONB;
  v_medida_id UUID;
BEGIN
  IF NOT public.check_ciencia_rate_limit('medida_consultar_por_token', left(p_token, 8)) THEN
    RAISE EXCEPTION 'rate_limit_exceeded'
      USING HINT = 'Muitas tentativas. Aguarde 10 minutos.';
  END IF;

  SELECT medida_id INTO v_medida_id
  FROM public.medidas_ciencia_tokens
  WHERE token = p_token
    AND expires_at > now()
    AND used_at IS NULL;

  IF v_medida_id IS NULL THEN
    RETURN jsonb_build_object('valid', false, 'reason', 'token_invalid_or_expired');
  END IF;

  SELECT jsonb_build_object(
    'valid', true,
    'medida_id', md.id,
    'tipo', md.tipo,
    'motivo', 'Art. ' || md.artigo_clt || ' da CLT',
    'descricao', md.descricao,
    'data_ocorrencia', md.data_ocorrencia,
    'empresa_nome', e.nome_fantasia,
    'colaborador_nome', c.nome_completo
  ) INTO v_result
  FROM public.medidas_disciplinares md
  JOIN public.colaboradores c ON c.id = md.colaborador_id
  JOIN public.empresas e ON e.id = md.empresa_id
  WHERE md.id = v_medida_id;

  RETURN v_result;
END;
$function$;

CREATE OR REPLACE FUNCTION public.enfileirar_esocial_medida_disciplinar(p_medida_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_medida record;
  v_colab record;
  v_evento_id uuid;
  v_tipo_evento text;
  v_dados jsonb;
  v_competencia text;
BEGIN
  SELECT * INTO v_medida FROM medidas_disciplinares WHERE id = p_medida_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'erro', 'medida_nao_encontrada');
  END IF;

  -- Autorização por tenant
  IF v_medida.empresa_id IS NULL OR v_medida.empresa_id NOT IN (SELECT get_user_empresas(auth.uid())) THEN
    -- permitir trigger interna (auth.uid() null)
    IF auth.uid() IS NOT NULL THEN
      RETURN jsonb_build_object('ok', false, 'erro', 'sem_permissao');
    END IF;
  END IF;

  SELECT id, nome_completo AS nome, cpf, matricula, cargo, salario_base
    INTO v_colab
  FROM colaboradores WHERE id = v_medida.colaborador_id;

  v_competencia := to_char(coalesce(v_medida.data_ocorrencia, current_date), 'YYYY-MM');

  IF v_medida.tipo = 'justa_causa' THEN
    v_tipo_evento := 'S-2299';
    v_dados := jsonb_build_object(
      'medida_id', v_medida.id,
      'colaborador', jsonb_build_object(
        'id', v_colab.id, 'nome', v_colab.nome, 'cpf', v_colab.cpf, 'matricula', v_colab.matricula
      ),
      'desligamento', jsonb_build_object(
        'motivo', 'justa_causa',
        'artigo_clt', coalesce(v_medida.artigo_clt, '482'),
        'data', v_medida.data_ocorrencia,
        'descricao', v_medida.descricao
      ),
      'origem', 'medida_disciplinar'
    );
  ELSIF v_medida.tipo = 'suspensao' THEN
    v_tipo_evento := 'S-2206';
    v_dados := jsonb_build_object(
      'medida_id', v_medida.id,
      'colaborador', jsonb_build_object(
        'id', v_colab.id, 'nome', v_colab.nome, 'cpf', v_colab.cpf, 'matricula', v_colab.matricula
      ),
      'alteracao', jsonb_build_object(
        'motivo', 'suspensao_disciplinar',
        'artigo_clt', coalesce(v_medida.artigo_clt, '474'),
        'data_inicio', v_medida.data_ocorrencia,
        'dias', v_medida.dias_suspensao
      ),
      'origem', 'medida_disciplinar'
    );
  ELSE
    RETURN jsonb_build_object('ok', false, 'erro', 'tipo_nao_gera_esocial', 'tipo', v_medida.tipo);
  END IF;

  -- Idempotência: evita duplicidade para a mesma medida
  SELECT id INTO v_evento_id
  FROM esocial_eventos
  WHERE empresa_id = v_medida.empresa_id
    AND tipo_evento = v_tipo_evento
    AND (dados->>'medida_id')::uuid = v_medida.id
  LIMIT 1;

  IF v_evento_id IS NOT NULL THEN
    RETURN jsonb_build_object('ok', true, 'evento_id', v_evento_id, 'reused', true);
  END IF;

  INSERT INTO esocial_eventos (empresa_id, tipo_evento, dados, competencia, status)
  VALUES (v_medida.empresa_id, v_tipo_evento, v_dados, v_competencia, 'rascunho')
  RETURNING id INTO v_evento_id;

  RETURN jsonb_build_object('ok', true, 'evento_id', v_evento_id, 'tipo', v_tipo_evento);
END;
$function$;

-- Avisos de medida grave e de contestacao: o tipo gravado nao era aceito e derrubava o registro da medida.
CREATE OR REPLACE FUNCTION public.fn_alert_severe_disciplinary_measure()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
    IF (NEW.tipo = 'justa_causa' OR NEW.tipo = 'suspensao') THEN
        -- so quem e do RH ou administrador da empresa da medida
        INSERT INTO public.notificacoes (user_id, empresa_id, titulo, mensagem, tipo, lida, entidade_tipo, entidade_id)
        SELECT DISTINCT ur.user_id, NEW.empresa_id,
            'ALERTA CRÍTICO: Medida Disciplinar Grave',
            'O colaborador ' || (SELECT nome_completo FROM public.colaboradores WHERE id = NEW.colaborador_id) || ' recebeu uma ' || NEW.tipo || '.',
            'alerta', false, 'medida_disciplinar', NEW.id
        FROM public.user_roles ur
        JOIN public.user_empresas ue ON ue.user_id = ur.user_id AND ue.empresa_id = NEW.empresa_id
        WHERE ur.role IN ('admin', 'rh');
    END IF;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.trg_medida_contestacao_notify_after()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_colab_user uuid;
  v_colab_nome text;
  v_admin_ids uuid[];
BEGIN
  SELECT c.user_id, c.nome_completo INTO v_colab_user, v_colab_nome
  FROM public.colaboradores c WHERE c.id = NEW.colaborador_id;

  -- Aplicada -> notificar colaborador com prazo
  IF NEW.status_workflow = 'aplicada' AND OLD.status_workflow IS DISTINCT FROM 'aplicada' AND v_colab_user IS NOT NULL THEN
    INSERT INTO public.notificacoes (user_id, empresa_id, tipo, titulo, mensagem, entidade_tipo, entidade_id)
    VALUES (v_colab_user, NEW.empresa_id, 'medida_aplicada',
      'Medida disciplinar registrada',
      'Você tem até ' || to_char(NEW.contestacao_prazo_ate AT TIME ZONE 'America/Sao_Paulo', 'DD/MM/YYYY HH24:MI') || ' para contestar.',
      'medida_disciplinar', NEW.id);
  END IF;

  -- Contestada -> notificar admins/rh da empresa
  IF NEW.status_workflow = 'contestada' AND OLD.status_workflow IS DISTINCT FROM 'contestada' THEN
    SELECT COALESCE(array_agg(DISTINCT ur.user_id), '{}') INTO v_admin_ids
    FROM public.user_roles ur
    JOIN public.user_empresas ue ON ue.user_id = ur.user_id AND ue.empresa_id = NEW.empresa_id
    WHERE ur.role IN ('admin','rh');

    INSERT INTO public.notificacoes (user_id, empresa_id, tipo, titulo, mensagem, entidade_tipo, entidade_id)
    SELECT uid, NEW.empresa_id, 'aviso',
      'Nova contestação de medida disciplinar',
      COALESCE(v_colab_nome,'Colaborador') || ' contestou a medida. Prazo de resposta em análise.',
      'medida_disciplinar', NEW.id
    FROM unnest(v_admin_ids) uid;
  END IF;

  -- Resposta -> notificar colaborador
  IF NEW.contestacao_respondida_em IS NOT NULL AND OLD.contestacao_respondida_em IS NULL AND v_colab_user IS NOT NULL THEN
    INSERT INTO public.notificacoes (user_id, empresa_id, tipo, titulo, mensagem, entidade_tipo, entidade_id)
    VALUES (v_colab_user, NEW.empresa_id, 'aviso',
      CASE WHEN NEW.contestacao_aceita THEN 'Contestação aceita' ELSE 'Contestação analisada' END,
      COALESCE(NEW.contestacao_resposta, 'Sua contestação foi analisada pelo RH.'),
      'medida_disciplinar', NEW.id);
  END IF;

  RETURN NEW;
END;
$function$;

-- 5. PEDIDO DE AJUSTE DE PONTO --------------------------------------------------
-- Quem decide: RH e administrador; o gestor, menos o proprio pedido.
CREATE OR REPLACE FUNCTION public.pode_decidir_ajuste_ponto(_empresa_id uuid, _colaborador_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
  SELECT COALESCE(public.pode_gerir_rh(_empresa_id), false)
      OR (COALESCE(public.pode_gerir_pessoas(_empresa_id), false)
          AND NOT COALESCE(public.sou_o_colaborador(_colaborador_id), false)
          -- cadastro ainda nao ligado ao login: reconhece pelo e-mail
          AND NOT EXISTS (SELECT 1 FROM public.colaboradores c JOIN auth.users u ON u.id = auth.uid()
                           WHERE c.id = _colaborador_id AND lower(btrim(u.email)) IN (lower(btrim(c.email)), lower(btrim(c.email_corporativo)))));
$fn$;
REVOKE ALL ON FUNCTION public.pode_decidir_ajuste_ponto(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pode_decidir_ajuste_ponto(uuid, uuid) TO authenticated, service_role;

-- audit-migration-style: allow-silent-drop recriada logo abaixo com as situacoes que a tabela aceita
DROP POLICY IF EXISTS "Colaboradores criam rascunho ou enviada" ON public.solicitacoes_ajuste_ponto;
-- audit-migration-style: allow-silent-drop criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS ajuste_ponto_pessoa_cria ON public.solicitacoes_ajuste_ponto;
CREATE POLICY ajuste_ponto_pessoa_cria ON public.solicitacoes_ajuste_ponto FOR INSERT TO authenticated
  WITH CHECK (public.sou_o_colaborador(colaborador_id) AND status = 'pendente' AND public.pertence_a_empresa(empresa_id)
              AND aprovado_por IS NULL AND analisado_por IS NULL AND data_analise IS NULL);

-- audit-migration-style: allow-silent-drop recriada logo abaixo com as situacoes que a tabela aceita
DROP POLICY IF EXISTS "Colaboradores editam seus rascunhos" ON public.solicitacoes_ajuste_ponto;
-- audit-migration-style: allow-silent-drop criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS ajuste_ponto_pessoa_edita_pendente ON public.solicitacoes_ajuste_ponto;
CREATE POLICY ajuste_ponto_pessoa_edita_pendente ON public.solicitacoes_ajuste_ponto FOR UPDATE TO authenticated
  USING (public.sou_o_colaborador(colaborador_id) AND status = 'pendente')
  WITH CHECK (public.sou_o_colaborador(colaborador_id) AND status IN ('pendente', 'cancelada') AND public.pertence_a_empresa(empresa_id));

-- audit-migration-style: allow-silent-drop recriada logo abaixo com as situacoes que a tabela aceita
DROP POLICY IF EXISTS "Colaboradores deletam seus rascunhos" ON public.solicitacoes_ajuste_ponto;
-- audit-migration-style: allow-silent-drop criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS ajuste_ponto_pessoa_apaga_rascunho ON public.solicitacoes_ajuste_ponto;
CREATE POLICY ajuste_ponto_pessoa_apaga_rascunho ON public.solicitacoes_ajuste_ponto FOR DELETE TO authenticated
  USING (public.sou_o_colaborador(colaborador_id) AND status = 'pendente' AND rascunho IS TRUE);

-- audit-migration-style: allow-silent-drop recriada logo abaixo com as situacoes que a tabela aceita
DROP POLICY IF EXISTS "Gestores e RH aprovam solicitações" ON public.solicitacoes_ajuste_ponto;
-- audit-migration-style: allow-silent-drop criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS ajuste_ponto_decisao ON public.solicitacoes_ajuste_ponto;
CREATE POLICY ajuste_ponto_decisao ON public.solicitacoes_ajuste_ponto FOR UPDATE TO authenticated
  -- o papel por extenso e o que a auditoria de tabelas por empresa reconhece; a funcao tira o proprio pedido
  USING ((public.pode_gerir_rh(empresa_id) OR public.pode_gerir_pessoas(empresa_id))
    AND public.pode_decidir_ajuste_ponto(empresa_id, colaborador_id))
  WITH CHECK ((public.pode_gerir_rh(empresa_id) OR public.pode_gerir_pessoas(empresa_id))
    AND public.pode_decidir_ajuste_ponto(empresa_id, colaborador_id));

CREATE OR REPLACE FUNCTION public.processar_ajuste_aprovado(p_solicitacao_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
DECLARE
    v_solicitacao RECORD;
    v_ordem integer;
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

    -- mesma trava e mesma conta de registrar_batida_ponto
    PERFORM pg_advisory_xact_lock(hashtext(v_solicitacao.colaborador_id::text || v_solicitacao.data_ponto::text));
    -- a aprovacao ja criou a batida: quem chamar de novo nao duplica
    IF EXISTS (SELECT 1 FROM public.batidas_ponto b
                WHERE b.colaborador_id = v_solicitacao.colaborador_id AND b.data = v_solicitacao.data_ponto
                  AND b.device_metadata ->> 'solicitacao_ajuste_id' = v_solicitacao.id::text) THEN
        RETURN;
    END IF;
    SELECT COALESCE(MAX(ordem), 0) + 1 INTO v_ordem FROM public.batidas_ponto
     WHERE colaborador_id = v_solicitacao.colaborador_id AND data = v_solicitacao.data_ponto;

    INSERT INTO public.batidas_ponto (
        colaborador_id,
        empresa_id,
        data,
        hora,
        ordem,
        tipo,
        origem,
        ajustado,
        ajustado_por,
        motivo_ajuste,
        device_metadata
        -- hash_integridade: o gatilho do banco sela o que foi gravado
    ) VALUES (
        v_solicitacao.colaborador_id,
        v_solicitacao.empresa_id,
        v_solicitacao.data_ponto,
        v_solicitacao.hora_sugerida,
        v_ordem,
        v_solicitacao.tipo_ponto,
        'ajuste_manual',
        true,
        auth.uid()::text,
        v_solicitacao.motivo,
        -- o dia como estava antes do ajuste fica guardado na propria batida
        jsonb_build_object('solicitacao_ajuste_id', v_solicitacao.id, 'hora_original', v_solicitacao.hora_original,
          'batidas_antes', (SELECT COALESCE(jsonb_agg(to_char(b.hora, 'HH24:MI') || ' ' || b.tipo ORDER BY b.ordem), '[]'::jsonb)
                              FROM public.batidas_ponto b
                             WHERE b.colaborador_id = v_solicitacao.colaborador_id AND b.data = v_solicitacao.data_ponto))
    );
END;
$function$;

-- Quem decidiu e quando saem do banco, nao da tela; e quem decide nao muda o que foi pedido.
CREATE OR REPLACE FUNCTION public.fn_ajuste_ponto_decisao()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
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
$fn$;
REVOKE ALL ON FUNCTION public.fn_ajuste_ponto_decisao() FROM PUBLIC, anon, authenticated;
-- audit-migration-style: allow-silent-drop gatilho criado nesta migration; o drop so permite reaplicar
DROP TRIGGER IF EXISTS trg_ajuste_ponto_decisao ON public.solicitacoes_ajuste_ponto;
CREATE TRIGGER trg_ajuste_ponto_decisao
  BEFORE UPDATE ON public.solicitacoes_ajuste_ponto
  FOR EACH ROW EXECUTE FUNCTION public.fn_ajuste_ponto_decisao();

-- Aprovar cria a batida na mesma transacao: ou as duas coisas acontecem, ou nenhuma.
CREATE OR REPLACE FUNCTION public.fn_ajuste_aprovado_vira_batida()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
BEGIN
  PERFORM public.processar_ajuste_aprovado(NEW.id);
  RETURN NULL;
END
$fn$;
REVOKE ALL ON FUNCTION public.fn_ajuste_aprovado_vira_batida() FROM PUBLIC, anon, authenticated;
-- audit-migration-style: allow-silent-drop gatilho criado nesta migration; o drop so permite reaplicar
DROP TRIGGER IF EXISTS trg_ajuste_aprovado_vira_batida ON public.solicitacoes_ajuste_ponto;
CREATE TRIGGER trg_ajuste_aprovado_vira_batida
  AFTER UPDATE OF status ON public.solicitacoes_ajuste_ponto
  FOR EACH ROW WHEN (NEW.status = 'aprovada' AND OLD.status IS DISTINCT FROM 'aprovada')
  EXECUTE FUNCTION public.fn_ajuste_aprovado_vira_batida();

-- 6. AVISOS DE CONTRATO -------------------------------------------------------
CREATE OR REPLACE FUNCTION public.contratos_alertar_vencimentos()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  r RECORD;
  v_count INTEGER := 0;
BEGIN
  FOR r IN
    SELECT cg.id, cg.empresa_id, cg.data_fim, (cg.data_fim - CURRENT_DATE) AS dias,
           ct.tipo_contrato, ct.nome AS tnome
    FROM public.contratos_gerados cg
    JOIN public.contrato_templates ct ON ct.id = cg.template_id
    WHERE cg.data_fim IS NOT NULL
      AND cg.status IN ('gerado','enviado','assinado')
      AND (cg.data_fim - CURRENT_DATE) BETWEEN 0 AND 7
      AND (cg.alerta_vencimento_enviado_em IS NULL
           OR cg.alerta_vencimento_enviado_em < now() - interval '3 days')
  LOOP
    INSERT INTO public.notificacoes(empresa_id, user_id, tipo, titulo, mensagem, entidade_tipo, entidade_id)
    SELECT DISTINCT r.empresa_id, ur.user_id, 'contrato_vencendo',
           'Contrato próximo ao vencimento',
           format('Contrato "%s" vence em %s dia(s) — %s. Prorrogue ou converta antes do prazo para evitar conversão automática em prazo indeterminado (CLT Art. 451).',
                  r.tnome, r.dias, to_char(r.data_fim,'DD/MM/YYYY')),
           'contrato_gerado', r.id
    FROM public.user_roles ur
    JOIN public.user_empresas ue ON ue.user_id = ur.user_id AND ue.empresa_id = r.empresa_id
    WHERE ur.role IN ('admin','rh');

    UPDATE public.contratos_gerados SET alerta_vencimento_enviado_em = now() WHERE id = r.id;
    v_count := v_count + 1;
  END LOOP;

  RETURN v_count;
END;
$function$;

CREATE OR REPLACE FUNCTION public.contratos_enviar_lembretes_assinatura()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_count int := 0;
  r record;
BEGIN
  FOR r IN
    SELECT t.id, t.empresa_id, t.contrato_id, t.expira_em, t.created_at, t.reminders_enviados,
           col.nome_completo
    FROM public.contrato_assinatura_tokens t
    JOIN public.contratos_gerados c ON c.id = t.contrato_id
    LEFT JOIN public.colaboradores col ON col.id = c.colaborador_id
    WHERE t.usado_em IS NULL
      AND t.expira_em > now()
      AND (
        (t.reminders_enviados = 0 AND t.created_at <= now() - interval '2 days')
        OR (t.reminders_enviados = 1 AND t.created_at <= now() - interval '5 days')
        OR (t.reminders_enviados <= 2 AND t.expira_em <= now() + interval '1 day')
      )
      AND (t.ultimo_reminder_at IS NULL OR t.ultimo_reminder_at <= now() - interval '12 hours')
  LOOP
    INSERT INTO public.notificacoes (user_id, empresa_id, tipo, titulo, mensagem, entidade_tipo, entidade_id, created_at)
    SELECT DISTINCT
      ur.user_id,
      r.empresa_id,
      'contrato_assinatura_pendente',
      'Contrato aguardando assinatura',
      format('O contrato de %s está sem assinatura há %s dias. Expira em %s.',
             COALESCE(r.nome_completo, 'colaborador'),
             EXTRACT(DAY FROM (now() - r.created_at))::int,
             to_char(r.expira_em, 'DD/MM/YYYY HH24:MI')),
      'contrato_gerado',
      r.contrato_id,
      now()
    FROM public.user_roles ur
    JOIN public.user_empresas ue ON ue.user_id = ur.user_id
    WHERE ue.empresa_id = r.empresa_id
      AND ur.role IN ('admin','rh');

    UPDATE public.contrato_assinatura_tokens
    SET reminders_enviados = reminders_enviados + 1,
        ultimo_reminder_at = now()
    WHERE id = r.id;

    v_count := v_count + 1;
  END LOOP;

  RETURN v_count;
END;
$function$;

CREATE OR REPLACE FUNCTION public.contrato_lembretes_pendentes()
 RETURNS TABLE(processados integer, notificados integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_proc int := 0;
  v_notif int := 0;
  r RECORD;
  v_gestor uuid;
  v_dias_restantes int;
BEGIN
  FOR r IN
    SELECT t.id, t.contrato_id, t.empresa_id, t.email_destinatario, t.expira_em,
           t.reminders_enviados, cg.colaborador_id
    FROM public.contrato_assinatura_tokens t
    JOIN public.contratos_gerados cg ON cg.id = t.contrato_id
    WHERE t.usado_em IS NULL
      AND t.revogado_em IS NULL
      AND t.expira_em > now()
      AND t.expira_em <= now() + interval '3 days'
      AND (t.ultimo_reminder_at IS NULL OR t.ultimo_reminder_at < now() - interval '20 hours')
      AND COALESCE(t.reminders_enviados, 0) < 3
    LIMIT 200
  LOOP
    v_proc := v_proc + 1;
    v_dias_restantes := GREATEST(0, EXTRACT(DAY FROM r.expira_em - now())::int);

    -- a trilha do lembrete e do gatilho trg_contrato_token_auditar, quando o contador sobe la embaixo

    SELECT ur.user_id INTO v_gestor
    FROM public.user_empresas ue
    JOIN public.user_roles ur ON ur.user_id = ue.user_id
    WHERE ue.empresa_id = r.empresa_id
      AND ur.role IN ('admin','rh','gestor')
    LIMIT 1;

    IF v_gestor IS NOT NULL THEN
      INSERT INTO public.notificacoes (user_id, empresa_id, tipo, titulo, mensagem, entidade_tipo, entidade_id)
      VALUES (v_gestor, r.empresa_id, 'contrato_pendente',
              'Contrato aguardando assinatura',
              format('Contrato expira em %s dia(s). Destinatário: %s', v_dias_restantes, COALESCE(r.email_destinatario,'—')),
              'contrato_gerado', r.contrato_id);
      v_notif := v_notif + 1;
    END IF;

    UPDATE public.contrato_assinatura_tokens
       SET reminders_enviados = COALESCE(reminders_enviados, 0) + 1,
           ultimo_reminder_at = now()
     WHERE id = r.id;
  END LOOP;

  RETURN QUERY SELECT v_proc, v_notif;
END;
$function$;

-- 7. ALERTAS DO SISTEMA -------------------------------------------------------
CREATE OR REPLACE FUNCTION public.check_processamento_timeout()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
    -- Se o status for alterado para 'failed' e o erro contiver 'timeout'
    IF NEW.status = 'failed' AND NEW.erro_log ILIKE '%timeout%' THEN
        INSERT INTO public.security_alerts (
            type,
            severity,
            details
        ) VALUES (
            'timeout_fila',
            'medium',
            jsonb_build_object('message', 'A tarefa do tipo ' || NEW.tipo_tarefa || ' falhou por timeout.',
                               'task_id', NEW.id, 'task_type', NEW.tipo_tarefa)
        );
    END IF;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.record_failed_login()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
    INSERT INTO public.login_rate_limits AS l (identifier, identifier_type, failed_attempts)
    VALUES (NEW.ip_address, 'ip', 1)
    ON CONFLICT (identifier, identifier_type) DO UPDATE
      SET failed_attempts = l.failed_attempts + 1, last_attempt_at = now(), updated_at = now();
    RETURN NEW;
END;
$function$;
