-- Relogio da unidade no mesmo dia em que o RH lancou ou corrigiu batida. Entra antes de ligar o primeiro relogio.
--   1. o relogio manda um horario que o RH ja tinha lancado: vale a do relogio, que e a original, e o lancamento
--      continua guardado, sem contar. Vale tambem quando o relogio corrige a hora para uma ja lancada;
--   2. pessoa em duas sedes, com lancamento no dia: as batidas das duas entram;
--   3. batida criada pela conferencia do arquivo do relogio nao ocupa posicao do relogio;
--   4. horario repetido avisa em portugues, e a correcao traz de volta uma batida so;
--   5. numero de fabricacao do relogio, que o arquivo fiscal (AEJ) exige, e o codigo de acesso so para o servidor;
--   6. conferencia do AFD que o relogio emite: por CPF (formato atual) ou PIS (antigo), na hora de Brasilia.
-- Nenhum dado existente muda. Pode rodar mais de uma vez.

-- 1. A DO RELOGIO E A ORIGINAL ---------------------------------------------------
CREATE OR REPLACE FUNCTION public.fn_relogio_confirma_lancamento()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
DECLARE v_id uuid;
BEGIN
  UPDATE public.batidas_ponto b
     SET desconsiderada_em = now(), updated_at = now(),
         device_metadata = COALESCE(b.device_metadata, '{}'::jsonb) || jsonb_build_object('confirmada_pelo_relogio', NEW.id)
   WHERE b.colaborador_id = NEW.colaborador_id AND b.data = NEW.data AND b.hora = NEW.hora AND b.tipo = NEW.tipo AND b.id <> NEW.id
     AND b.desconsiderada_em IS NULL AND b.origem IS DISTINCT FROM 'relogio'
  RETURNING b.id INTO v_id;
  IF FOUND THEN
    INSERT INTO public.ponto_auditoria (tabela_nome, registro_id, acao, dados_anteriores, dados_novos, justificativa)
    VALUES ('batidas_ponto', v_id, 'UPDATE', jsonb_build_object('data', NEW.data, 'hora', NEW.hora, 'tipo', NEW.tipo, 'vale', true),
            jsonb_build_object('vale', false, 'confirmada_pelo_relogio', NEW.id), 'O relógio registrou o mesmo horário');
  END IF;
  RETURN NEW;
END
$fn$;
REVOKE ALL ON FUNCTION public.fn_relogio_confirma_lancamento() FROM PUBLIC, anon, authenticated;
-- audit-migration-style: allow-silent-drop recriado logo abaixo, agora tambem na correcao feita no relogio
DROP TRIGGER IF EXISTS trg_relogio_confirma_lancamento ON public.batidas_ponto;
CREATE TRIGGER trg_relogio_confirma_lancamento BEFORE INSERT OR UPDATE OF hora, tipo, data ON public.batidas_ponto
  FOR EACH ROW WHEN (NEW.origem = 'relogio') EXECUTE FUNCTION public.fn_relogio_confirma_lancamento();

-- 2. DUAS SEDES COM LANCAMENTO NO DIA ----------------------------------------------
CREATE OR REPLACE FUNCTION public.ponto_rep_juntar_sedes(_colaborador_id uuid, _empresa_id uuid, _data date)
RETURNS integer LANGUAGE plpgsql SET search_path = public, extensions, pg_temp AS $fn$
DECLARE
  v_batida record;
  v_troca record;
  v_ordem integer := 0;
  v_ids uuid[] := '{}';
  v_ordens integer[] := '{}';
  v_afetadas integer := 0;
BEGIN
  -- Lancamento feito por pessoa fica na ordem 13 em diante e nao disputa posicao com o relogio. So vai para o RH
  -- decidir quando houver batida de outra origem numa posicao do relogio, ou marcacao demais para as 12 posicoes.
  IF EXISTS (SELECT 1 FROM public.batidas_ponto b
              WHERE b.colaborador_id = _colaborador_id AND b.data = _data AND b.origem IS DISTINCT FROM 'relogio'
                AND (b.ordem <= 12 OR (SELECT count(DISTINCT (m.hora, m.tipo)) FROM public.ponto_rep_marcacoes_do_dia(_colaborador_id, _data) m) > 6)) THEN
    RETURN NULL;
  END IF;

  -- Correcao feita no relogio: a batida que sumiu e a que apareceu, no mesmo relogio, sao a mesma.
  FOR v_troca IN
    WITH alvo AS (
      SELECT DISTINCT ON (m.hora, m.tipo) m.dispositivo_id, m.hora, m.tipo
        FROM public.ponto_rep_marcacoes_do_dia(_colaborador_id, _data) m ORDER BY m.hora, m.tipo, m.dispositivo_id
    ), sobra AS (
      SELECT b.id, b.hora, b.tipo, b.dispositivo_id,
             row_number() OVER (PARTITION BY b.dispositivo_id, b.tipo ORDER BY b.hora) AS n
        FROM public.batidas_ponto b
       WHERE b.colaborador_id = _colaborador_id AND b.data = _data AND b.origem = 'relogio'
         AND NOT EXISTS (SELECT 1 FROM alvo a WHERE a.hora = b.hora AND a.tipo = b.tipo)
    ), falta AS (
      SELECT a.*, row_number() OVER (PARTITION BY a.dispositivo_id, a.tipo ORDER BY a.hora) AS n
        FROM alvo a
       WHERE NOT EXISTS (SELECT 1 FROM public.batidas_ponto b
                          WHERE b.colaborador_id = _colaborador_id AND b.data = _data AND b.origem = 'relogio' AND b.hora = a.hora AND b.tipo = a.tipo)
    )
    SELECT s.id, s.hora AS hora_antiga, s.tipo, f.hora, f.dispositivo_id
      FROM sobra s JOIN falta f ON f.dispositivo_id::text = s.dispositivo_id AND f.tipo = s.tipo AND f.n = s.n
  LOOP
    UPDATE public.batidas_ponto
       SET hora = v_troca.hora,
           hash_digital = encode(digest(_colaborador_id::text || _data::text || v_troca.hora::text || v_troca.tipo ||
                                        v_troca.dispositivo_id::text || '', 'sha256'), 'hex'),
           hash_integridade = encode(digest(_colaborador_id::text || '|' || _data::text || '|' || v_troca.hora::text || '|' ||
                                            v_troca.tipo || '|' || v_troca.dispositivo_id::text, 'sha256'), 'hex'),
           updated_at = now()
     WHERE id = v_troca.id;
    INSERT INTO public.ponto_auditoria (tabela_nome, registro_id, acao, dados_anteriores, dados_novos, justificativa)
    VALUES ('batidas_ponto', v_troca.id, 'UPDATE',
            jsonb_build_object('hora', v_troca.hora_antiga, 'tipo', v_troca.tipo),
            jsonb_build_object('hora', v_troca.hora, 'tipo', v_troca.tipo),
            'correcao vinda do Ponto AtecSoft (duas sedes)');
    v_afetadas := v_afetadas + 1;
  END LOOP;

  -- Ordem do dia pelo horario: entrada ocupa posicao impar, saida ocupa par.
  FOR v_batida IN
    SELECT b.id, x.hora, x.tipo, x.dispositivo_id
      FROM (SELECT DISTINCT ON (u.hora, u.tipo) u.hora, u.tipo, u.dispositivo_id
              FROM (SELECT m.hora, m.tipo, m.dispositivo_id::text AS dispositivo_id
                      FROM public.ponto_rep_marcacoes_do_dia(_colaborador_id, _data) m
                    UNION ALL
                    SELECT b2.hora, b2.tipo, b2.dispositivo_id FROM public.batidas_ponto b2
                     WHERE b2.colaborador_id = _colaborador_id AND b2.data = _data AND b2.origem = 'relogio') u
             ORDER BY u.hora, u.tipo, u.dispositivo_id) x
      LEFT JOIN public.batidas_ponto b
        ON b.colaborador_id = _colaborador_id AND b.data = _data AND b.origem = 'relogio' AND b.hora = x.hora AND b.tipo = x.tipo
     ORDER BY x.hora, (x.tipo = 'entrada')
  LOOP
    v_ordem := v_ordem + CASE WHEN (v_ordem % 2 = 0) = (v_batida.tipo = 'entrada') THEN 1 ELSE 2 END;
    IF v_batida.id IS NULL THEN
      v_batida.id := gen_random_uuid();
      -- Entra numa posicao livre; a definitiva vem abaixo, com as outras.
      INSERT INTO public.batidas_ponto (
        id, colaborador_id, empresa_id, data, hora, ordem, tipo, origem, dispositivo_id, is_offline, ajustado)
      VALUES (v_batida.id, _colaborador_id, _empresa_id, _data, v_batida.hora, 1000 + v_ordem, v_batida.tipo, 'relogio',
              v_batida.dispositivo_id, false, false);
      v_afetadas := v_afetadas + 1;
    END IF;
    v_ids := v_ids || v_batida.id;
    v_ordens := v_ordens || v_ordem;
  END LOOP;

  -- Troca de posicao em dois passos: a numeracao e unica por pessoa e data.
  UPDATE public.batidas_ponto b SET ordem = 2000 + n.ordem, updated_at = now()
    FROM unnest(v_ids, v_ordens) AS n(id, ordem) WHERE b.id = n.id AND b.ordem <> n.ordem;
  UPDATE public.batidas_ponto b SET ordem = n.ordem, updated_at = now()
    FROM unnest(v_ids, v_ordens) AS n(id, ordem) WHERE b.id = n.id AND b.ordem <> n.ordem;

  RETURN v_afetadas;
END
$fn$;

-- 3. CONFERENCIA DO ARQUIVO DO RELOGIO ---------------------------------------------
CREATE OR REPLACE FUNCTION public.criar_batida_da_divergencia_afdt(_divergencia_id uuid, _tipo text DEFAULT 'entrada')
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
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
$fn$;

-- 4. HORARIO REPETIDO ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.fn_batida_de_correcao(_colaborador_id uuid, _empresa_id uuid, _data date, _hora time, _tipo text, _motivo text, _detalhe jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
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
$fn$;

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
          OR public.pode_gerir_rh(p_empresa_id)
          OR public.pode_gerir_pessoas(p_empresa_id)) THEN
    RAISE EXCEPTION 'Sem permissao para registrar ponto deste colaborador';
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
$$;

CREATE OR REPLACE FUNCTION public.fn_ajuste_aprovado_vira_batida()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
DECLARE
  v_batida uuid;
  v_volta uuid;
BEGIN
  IF NEW.status = 'aprovada' THEN
    PERFORM public.processar_ajuste_aprovado(NEW.id);
    RETURN NULL;
  END IF;
  -- estornar desfaz o efeito: a batida do ajuste deixa de valer e a que ela corrigiu volta
  SELECT b.id, (b.device_metadata ->> 'corrige_batida')::uuid INTO v_batida, v_volta FROM public.batidas_ponto b
   WHERE b.colaborador_id = NEW.colaborador_id AND b.data = NEW.data_ponto AND b.desconsiderada_em IS NULL
     AND b.device_metadata ->> 'solicitacao_ajuste_id' = NEW.id::text;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'A batida deste ajuste foi corrigida depois. Desfaça primeiro a correção mais nova.' USING ERRCODE = '22023';
  END IF;
  PERFORM public.fn_batida_desconsiderar(v_batida, NULL, 'Ajuste estornado');
  UPDATE public.batidas_ponto SET desconsiderada_em = NULL, desconsiderada_por = NULL, substituida_por = NULL, updated_at = now()
   WHERE id = v_volta
     -- se o horario ja foi lancado de novo, a original continua so guardada: o dia nao fica com ele em dobro
     AND NOT EXISTS (SELECT 1 FROM public.batidas_ponto o JOIN public.batidas_ponto n ON n.colaborador_id = o.colaborador_id AND n.data = o.data
                      AND n.hora = o.hora AND n.tipo = o.tipo AND n.id <> o.id AND n.desconsiderada_em IS NULL WHERE o.id = v_volta);
  RETURN NULL;
END
$fn$;

-- 5. NUMERO DE FABRICACAO DO RELOGIO ---------------------------------------------
ALTER TABLE public.ponto_rep_dispositivos
  ADD COLUMN IF NOT EXISTS numero_rep text,
  ADD COLUMN IF NOT EXISTS tipo_rep smallint NOT NULL DEFAULT 1,
  DROP CONSTRAINT IF EXISTS ponto_rep_dispositivos_numero_rep_chk,
  ADD CONSTRAINT ponto_rep_dispositivos_numero_rep_chk CHECK (numero_rep ~ '^[0-9]{17}$'),
  DROP CONSTRAINT IF EXISTS ponto_rep_dispositivos_tipo_rep_chk,
  ADD CONSTRAINT ponto_rep_dispositivos_tipo_rep_chk CHECK (tipo_rep IN (1, 2, 3));
COMMENT ON COLUMN public.ponto_rep_dispositivos.numero_rep IS 'Numero de fabricacao, 17 digitos. O AEJ da Portaria 671 exige quando ha marcacao original do relogio.';
COMMENT ON COLUMN public.ponto_rep_dispositivos.tipo_rep IS '1 REP-C (relogio de parede), 2 REP-A, 3 REP-P.';

-- O navegador le o relogio, menos o codigo de acesso.
REVOKE SELECT ON public.ponto_rep_dispositivos FROM authenticated;
GRANT SELECT (id, empresa_id, nome, unidade, token_prefixo, ativo, revogado_em, ultimo_contato_em, ultima_marcacao_em, versao_coletor,
  created_at, updated_at, numero_rep, tipo_rep) ON public.ponto_rep_dispositivos TO authenticated;

CREATE OR REPLACE FUNCTION public.definir_numero_relogio(_dispositivo_id uuid, _numero text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
DECLARE
  v public.ponto_rep_dispositivos;
  v_numero text := regexp_replace(COALESCE(_numero, ''), '\D', '', 'g');
BEGIN
  SELECT * INTO v FROM public.ponto_rep_dispositivos d WHERE d.id = _dispositivo_id FOR UPDATE;
  IF NOT FOUND OR NOT COALESCE(public.pode_gerir_rh(v.empresa_id), false) THEN
    RAISE EXCEPTION 'Só o RH ou o administrador da empresa informa o número do relógio.' USING ERRCODE = '42501';
  END IF;
  IF v_numero !~ '^[0-9]{17}$' THEN
    RAISE EXCEPTION 'O número de fabricação tem 17 dígitos.' USING ERRCODE = '22023';
  END IF;
  UPDATE public.ponto_rep_dispositivos SET numero_rep = v_numero, updated_at = now() WHERE id = v.id;
  INSERT INTO public.audit_log (tabela, registro_id, acao, user_id, empresa_id, dados_anteriores, dados_novos)
  VALUES ('ponto_rep_dispositivos', v.id, 'UPDATE', auth.uid(), v.empresa_id, jsonb_build_object('numero_rep', v.numero_rep), jsonb_build_object('numero_rep', v_numero));
END
$fn$;
REVOKE ALL ON FUNCTION public.definir_numero_relogio(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.definir_numero_relogio(uuid, text) TO authenticated, service_role;

-- 6. CONFERENCIA DO ARQUIVO DO RELOGIO (AFD) ----------------------------------------
ALTER TABLE public.afdt_importacoes
  DROP CONSTRAINT IF EXISTS afdt_importacoes_tipo_check,
  ADD CONSTRAINT afdt_importacoes_tipo_check CHECK (tipo IN ('AFD', 'AFDT', 'ACJEF', 'AEJ'));
ALTER TABLE public.afdt_divergencias ADD COLUMN IF NOT EXISTS cpf text;
COMMENT ON COLUMN public.afdt_divergencias.cpf IS 'CPF lido no arquivo: e o que o AFD da Portaria 671 traz. O antigo trazia PIS. Dado pessoal: so admin e RH leem (ver grants de coluna abaixo).';

-- O CPF e dado pessoal. Sem isto, o grant de tabela a authenticated mais a
-- policy afdt_div_tenant_all deixariam qualquer pessoa logada da empresa ler o
-- CPF de todos os colegas. Revogar so a coluna nao resolve: o grant da tabela
-- continua valendo para ela. Entao revoga a tabela e devolve coluna por coluna,
-- sem o cpf. Funciona igual ao PIS, que ja estava fechado assim.
REVOKE SELECT ON public.afdt_divergencias FROM authenticated, anon;
GRANT SELECT (id, importacao_id, empresa_id, registro_raw_id, colaborador_id, batida_id, pis, data_hora_afdt, tipo, delta_segundos, resolvido, observacao, created_at)
  ON public.afdt_divergencias TO authenticated;

CREATE OR REPLACE FUNCTION public.reconciliar_afdt(_importacao_id uuid, _janela_seg integer DEFAULT 300)
RETURNS TABLE(total integer, ok integer, sem_colaborador integer, sem_batida integer)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
DECLARE
  v_empresa uuid;
BEGIN
  SELECT i.empresa_id INTO v_empresa FROM public.afdt_importacoes i WHERE i.id = _importacao_id FOR UPDATE;
  IF v_empresa IS NULL THEN RAISE EXCEPTION 'Importação não encontrada'; END IF;
  IF NOT COALESCE(public.pode_gerir_rh(v_empresa), false) THEN
    RAISE EXCEPTION 'Sem permissão nesta empresa' USING ERRCODE = '42501';
  END IF;

  -- Refaz so o que esta em aberto: o que o RH ja resolveu fica como esta.
  DELETE FROM public.afdt_divergencias d WHERE d.importacao_id = _importacao_id AND NOT d.resolvido;

  INSERT INTO public.afdt_divergencias
    (importacao_id, empresa_id, registro_raw_id, colaborador_id, batida_id, cpf, pis, data_hora_afdt, tipo, delta_segundos)
  SELECT _importacao_id, v_empresa, r.id, c.id, b.id, r.cpf, r.pis, r.data_hora_marcacao,
         CASE WHEN c.id IS NULL THEN 'sem_colaborador' WHEN b.id IS NULL THEN 'sem_batida' ELSE 'ok' END,
         extract(epoch FROM l.local - b.quando)::int
    FROM public.afdt_registros_raw r
   -- batidas_ponto guarda a hora de parede; o arquivo traz o instante.
   CROSS JOIN LATERAL (SELECT r.data_hora_marcacao AT TIME ZONE 'America/Sao_Paulo' AS local) l
    LEFT JOIN LATERAL (
      SELECT p.id FROM public.colaboradores p
       WHERE p.empresa_id = v_empresa
         AND (regexp_replace(p.cpf, '\D', '', 'g') = r.cpf OR regexp_replace(p.pis_pasep, '\D', '', 'g') = r.pis)
       -- recontratado tem dois cadastros: vale o que estava em vigor no dia
       ORDER BY (p.data_admissao <= l.local::date AND COALESCE(p.data_desligamento, l.local::date) >= l.local::date) DESC NULLS LAST,
                p.data_admissao DESC NULLS LAST
       LIMIT 1) c ON true
    LEFT JOIN LATERAL (
      SELECT x.id, x.data + x.hora AS quando FROM public.batidas_ponto x
       WHERE x.colaborador_id = c.id AND x.desconsiderada_em IS NULL
         AND x.data BETWEEN l.local::date - 1 AND l.local::date + 1
         AND x.data + x.hora BETWEEN l.local - make_interval(secs => _janela_seg) AND l.local + make_interval(secs => _janela_seg)
       ORDER BY abs(extract(epoch FROM x.data + x.hora - l.local))
       LIMIT 1) b ON true
   WHERE r.importacao_id = _importacao_id
     AND r.tipo_registro IN ('3', '7')
     AND r.data_hora_marcacao IS NOT NULL
     AND COALESCE(r.cpf, r.pis) IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM public.afdt_divergencias d WHERE d.registro_raw_id = r.id);

  RETURN QUERY
  SELECT count(*)::int, count(*) FILTER (WHERE d.tipo = 'ok' OR d.resolvido)::int,
         count(*) FILTER (WHERE d.tipo = 'sem_colaborador' AND NOT d.resolvido)::int,
         count(*) FILTER (WHERE d.tipo = 'sem_batida' AND NOT d.resolvido)::int
    FROM public.afdt_divergencias d WHERE d.importacao_id = _importacao_id;
END
$fn$;
REVOKE ALL ON FUNCTION public.reconciliar_afdt(uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reconciliar_afdt(uuid, integer) TO authenticated, service_role;
