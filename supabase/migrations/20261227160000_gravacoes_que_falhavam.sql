-- Gravacoes que falhavam em toda chamada, por usar coluna que nao existe ou deixar de preencher uma obrigatoria:
--   1. ponto: registrar_batida_ponto (bater ponto pela tela);
--   2. ferias: programacao (mover, aprovar, rejeitar, converter), comunicado de ferias coletivas e a trilha do
--      pagamento. Mover passa a conferir o papel, como aprovar e rejeitar. Converter cria as ferias com os
--      valores obrigatorios e diz o que falta quando nao da;
--   3. promo_colaboradores_publicos: a ponte do Promo Gifts chama e a funcao nao existia.
-- Nenhum dado existente e alterado. Assinaturas e permissoes de execucao nao mudam. Pode rodar mais de uma vez.

-- 1. PONTO ---------------------------------------------------------------------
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
    hashtext(p_colaborador_id::text || p_data::text)
  );

  SELECT COALESCE(MAX(ordem), 0) + 1
    INTO v_ordem
    FROM public.batidas_ponto
   WHERE colaborador_id = p_colaborador_id
     AND data = p_data;

  INSERT INTO public.batidas_ponto (
    colaborador_id, empresa_id, data, hora, ordem, tipo, origem,
    latitude, longitude, precisao_metros, dispositivo_id,
    dentro_raio, timezone, foto_biometria_url, device_metadata
    -- hash_integridade fica de fora de proposito: trg_enforce_batida_ponto_hash sela o que foi gravado.
  ) VALUES (
    p_colaborador_id, p_empresa_id, p_data, p_hora, v_ordem, p_tipo, p_origem,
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
