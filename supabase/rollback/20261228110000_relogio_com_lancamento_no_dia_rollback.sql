-- Desfaz 20261228110000_relogio_com_lancamento_no_dia.sql: o relogio volta a aceitar marcacao
-- sem lancamento no dia e o AFDT volta ao comportamento anterior.
--
-- O QUE PERDE: a conferencia que confere se ja existe lancamento do dia antes de gravar batida do
-- relogio; o numero do REP no dispositivo (definir_numero_relogio); e o CPF lido do arquivo AFD em
-- afdt_divergencias.
--
-- O QUE NAO TOCA: nenhuma batida, divergencia ou dispositivo e apagado. As colunas acrescentadas
-- (afdt_divergencias.cpf, ponto_rep_dispositivos.numero_rep/tipo_rep) FICAM na tabela, com o que ja
-- foi gravado (nao se retira coluna); so deixam de ser escritas. Nenhum CPF ou numero de REP ja
-- registrado e perdido. Os grants de coluna tambem ficam: afdt_divergencias.cpf continua legivel so
-- por service_role (admin/RH), nunca por toda pessoa logada.
--
-- AS 7 FUNCOES VOLTAM AO CORPO DA MAIN, byte a byte (20261227160000, 20260717175440,
-- 20261227090000, 20261227093000). definir_numero_relogio e NOVA: e removida.
-- O gatilho trg_relogio_confirma_lancamento sai junto com a funcao que ele chama.
-- Transacao obrigatoria: a recusa (RAISE EXCEPTION) cancela tudo; sem isto o psql seguia
-- e executava os comandos seguintes. Rodar com: psql -v ON_ERROR_STOP=1 --single-transaction
\set ON_ERROR_STOP on
BEGIN;

CREATE OR REPLACE FUNCTION public.fn_relogio_confirma_lancamento()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
BEGIN
  IF EXISTS (SELECT 1 FROM public.batidas_ponto b WHERE b.colaborador_id = NEW.colaborador_id AND b.data = NEW.data AND b.hora = NEW.hora
                AND b.tipo = NEW.tipo AND b.desconsiderada_em IS NULL AND b.origem IS DISTINCT FROM 'relogio') THEN
    RETURN NULL;
  END IF;
  RETURN NEW;
END
$fn$;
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
  IF EXISTS (SELECT 1 FROM public.batidas_ponto b
              WHERE b.colaborador_id = _colaborador_id AND b.data = _data AND b.origem IS DISTINCT FROM 'relogio') THEN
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
       WHERE b.colaborador_id = _colaborador_id AND b.data = _data
         AND NOT EXISTS (SELECT 1 FROM alvo a WHERE a.hora = b.hora AND a.tipo = b.tipo)
    ), falta AS (
      SELECT a.*, row_number() OVER (PARTITION BY a.dispositivo_id, a.tipo ORDER BY a.hora) AS n
        FROM alvo a
       WHERE NOT EXISTS (SELECT 1 FROM public.batidas_ponto b
                          WHERE b.colaborador_id = _colaborador_id AND b.data = _data AND b.hora = a.hora AND b.tipo = a.tipo)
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
                     WHERE b2.colaborador_id = _colaborador_id AND b2.data = _data) u
             ORDER BY u.hora, u.tipo, u.dispositivo_id) x
      LEFT JOIN public.batidas_ponto b
        ON b.colaborador_id = _colaborador_id AND b.data = _data AND b.hora = x.hora AND b.tipo = x.tipo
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
  SELECT COALESCE(MAX(ordem), 0) + 1 INTO v_ordem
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
   WHERE colaborador_id = _colaborador_id AND data = _data AND hora = _hora AND tipo = _tipo AND desconsiderada_em IS NOT NULL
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
  UPDATE public.batidas_ponto SET desconsiderada_em = NULL, desconsiderada_por = NULL, substituida_por = NULL, updated_at = now() WHERE id = v_volta;
  RETURN NULL;
END
$fn$;
CREATE OR REPLACE FUNCTION public.reconciliar_afdt(_importacao_id UUID, _janela_seg INTEGER DEFAULT 300)
RETURNS TABLE (total INTEGER, ok INTEGER, sem_colaborador INTEGER, sem_batida INTEGER)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_empresa UUID;
  v_total INT := 0; v_ok INT := 0; v_sc INT := 0; v_sb INT := 0;
BEGIN
  SELECT empresa_id INTO v_empresa FROM public.afdt_importacoes WHERE id = _importacao_id;
  IF v_empresa IS NULL THEN
    RAISE EXCEPTION 'Importação não encontrada';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.user_empresas WHERE user_id = auth.uid() AND empresa_id = v_empresa) THEN
    RAISE EXCEPTION 'Sem permissão nesta empresa';
  END IF;

  DELETE FROM public.afdt_divergencias WHERE importacao_id = _importacao_id;

  WITH raw AS (
    SELECT r.id AS raw_id, r.pis, r.data_hora_marcacao
      FROM public.afdt_registros_raw r
     WHERE r.importacao_id = _importacao_id
       AND r.tipo_registro = '3'
       AND r.data_hora_marcacao IS NOT NULL
       AND r.pis IS NOT NULL
  ),
  matched AS (
    SELECT
      raw.raw_id,
      raw.pis,
      raw.data_hora_marcacao,
      c.id AS colaborador_id,
      b.id AS batida_id,
      CASE WHEN b.id IS NOT NULL THEN
        EXTRACT(EPOCH FROM (raw.data_hora_marcacao - ((b.data::timestamp + b.hora))))::int
      END AS delta
    FROM raw
    LEFT JOIN public.colaboradores c
      ON c.empresa_id = v_empresa AND regexp_replace(coalesce(c.pis_pasep,''), '\D', '', 'g') = raw.pis
    LEFT JOIN LATERAL (
      SELECT bp.id, bp.data, bp.hora
        FROM public.batidas_ponto bp
       WHERE bp.empresa_id = v_empresa
         AND bp.colaborador_id = c.id
         AND (bp.data::timestamp + bp.hora)
             BETWEEN raw.data_hora_marcacao - make_interval(secs => _janela_seg)
                 AND raw.data_hora_marcacao + make_interval(secs => _janela_seg)
       ORDER BY abs(extract(epoch from ((bp.data::timestamp + bp.hora) - raw.data_hora_marcacao)))
       LIMIT 1
    ) b ON c.id IS NOT NULL
  ),
  ins AS (
    INSERT INTO public.afdt_divergencias
      (importacao_id, empresa_id, registro_raw_id, colaborador_id, batida_id, pis, data_hora_afdt, tipo, delta_segundos)
    SELECT
      _importacao_id, v_empresa, m.raw_id, m.colaborador_id, m.batida_id, m.pis, m.data_hora_marcacao,
      CASE
        WHEN m.colaborador_id IS NULL THEN 'sem_colaborador'
        WHEN m.batida_id      IS NULL THEN 'sem_batida'
        ELSE 'ok'
      END,
      m.delta
    FROM matched m
    RETURNING tipo
  )
  SELECT
    count(*)::int,
    count(*) FILTER (WHERE tipo = 'ok')::int,
    count(*) FILTER (WHERE tipo = 'sem_colaborador')::int,
    count(*) FILTER (WHERE tipo = 'sem_batida')::int
  INTO v_total, v_ok, v_sc, v_sb
  FROM ins;

  RETURN QUERY SELECT v_total, v_ok, v_sc, v_sb;
END;
$$;
DROP TRIGGER IF EXISTS trg_relogio_confirma_lancamento ON public.batidas_ponto;
DROP FUNCTION IF EXISTS public.definir_numero_relogio(uuid, text);

COMMIT;
