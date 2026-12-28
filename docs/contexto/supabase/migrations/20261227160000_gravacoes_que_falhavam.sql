-- Gravacoes que falhavam em toda chamada, por usar coluna que nao existe ou deixar de preencher uma obrigatoria:
--   1. ponto: registrar_batida_ponto (bater ponto pela tela), com a hora do servidor; ajusta as permissoes de
--      gravacao do ponto e a correcao de batida, sempre com motivo e sem mudar a original;
--   2. ferias: programacao (mover, aprovar, rejeitar, converter), comunicado de ferias coletivas e trilha do
--      pagamento. Mover passa a conferir o papel. Converter cria as ferias com os valores obrigatorios;
--   3. promo_colaboradores_publicos: a ponte do Promo Gifts chama e a funcao nao existia.
--   4. medida disciplinar: registrar e aplicar suspensao ou justa causa, contestar, responder, abrir o link de
--      ciencia e dar ciencia;
--   5. pedido de ajuste de ponto: a regra de acesso so aceitava situacoes que a tabela recusa, entao ninguem
--      criava nem aprovava. Aprovar passa a criar a batida na mesma transacao, e estornar a retira;
--      5b. ficha de EPI: so o RH inclui e atualiza item, e nenhum se exclui;
--   6. avisos agendados de contrato (vencimento e assinatura);
--   7. alertas de tarefa que estourou o tempo e de login com erro.
-- Nenhum dado existente e alterado. As assinaturas das funcoes que ja existiam nao mudam. Pode rodar mais de uma vez.

-- 1. PONTO ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.ponto_periodo_fechado(_data date)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
  SELECT EXISTS (SELECT 1 FROM public.periodos_ponto pp
                  WHERE pp.status IN ('fechado', 'fechada', 'closed', 'homologado') AND _data BETWEEN pp.data_inicio AND pp.data_fim);
$fn$;
REVOKE ALL ON FUNCTION public.ponto_periodo_fechado(date) FROM PUBLIC, anon, authenticated;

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

-- 1b. QUEM GRAVA O PONTO --------------------------------------------------------
-- As batidas entram pelas funcoes do banco: registrar_batida_ponto, corrigir_batida_ponto e o pedido de ajuste
-- aprovado. A batida original nunca muda nem sai: a que foi corrigida fica marcada e deixa de contar.
ALTER TABLE public.batidas_ponto
  ADD COLUMN IF NOT EXISTS desconsiderada_em timestamptz,
  ADD COLUMN IF NOT EXISTS desconsiderada_por uuid,
  ADD COLUMN IF NOT EXISTS substituida_por uuid REFERENCES public.batidas_ponto(id);
COMMENT ON COLUMN public.batidas_ponto.desconsiderada_em IS 'Correcao: a batida continua guardada e deixa de contar no dia.';
COMMENT ON COLUMN public.batidas_ponto.desconsiderada_por IS 'Conta de quem corrigiu.';
COMMENT ON COLUMN public.batidas_ponto.substituida_por IS 'Batida que vale no lugar desta.';
CREATE INDEX IF NOT EXISTS idx_batidas_ponto_substituida_por ON public.batidas_ponto (substituida_por) WHERE substituida_por IS NOT NULL;

-- Horario repetido so e recusado entre as batidas que valem.
ALTER TABLE public.batidas_ponto DROP CONSTRAINT IF EXISTS batidas_ponto_no_duplicate_batida;
CREATE UNIQUE INDEX IF NOT EXISTS batidas_ponto_no_duplicate_batida ON public.batidas_ponto (colaborador_id, data, hora, tipo) WHERE desconsiderada_em IS NULL;

REVOKE INSERT, UPDATE, DELETE ON public.batidas_ponto, public.registros_ponto FROM authenticated;
-- audit-migration-style: allow-silent-drop a gravacao passou para as funcoes do banco
DROP POLICY IF EXISTS bp_ins_role_gate ON public.batidas_ponto;
-- audit-migration-style: allow-silent-drop a gravacao passou para as funcoes do banco
DROP POLICY IF EXISTS bp_upd_role_gate ON public.batidas_ponto;
-- audit-migration-style: allow-silent-drop batida nao se apaga
DROP POLICY IF EXISTS bp_del_role_gate ON public.batidas_ponto;

-- O resumo do dia sai das batidas; pela tela, so a aprovacao.
GRANT UPDATE (aprovado, aprovado_por, aprovado_em) ON public.registros_ponto TO authenticated;
-- audit-migration-style: allow-silent-drop recriada logo abaixo so para a aprovacao
DROP POLICY IF EXISTS registros_ponto_write ON public.registros_ponto;
CREATE POLICY registros_ponto_write ON public.registros_ponto FOR UPDATE TO authenticated
  USING ((public.pode_gerir_rh(empresa_id) OR (public.pode_gerir_pessoas(empresa_id) AND NOT public.sou_o_colaborador(colaborador_id)))
    AND public.pode_decidir_ajuste_ponto(empresa_id, colaborador_id))
  WITH CHECK ((public.pode_gerir_rh(empresa_id) OR (public.pode_gerir_pessoas(empresa_id) AND NOT public.sou_o_colaborador(colaborador_id)))
    AND public.pode_decidir_ajuste_ponto(empresa_id, colaborador_id));

CREATE OR REPLACE FUNCTION public.bloquear_aprovacao_ponto_sem_rh()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
BEGIN
  IF current_user NOT IN ('authenticated', 'anon') THEN
    RETURN NEW;
  END IF;

  IF public.pode_gerir_pessoas(NEW.empresa_id) THEN
    -- quem aprovou e quando saem do banco, nao da tela
    IF TG_OP = 'UPDATE' AND (NEW.aprovado, NEW.aprovado_por, NEW.aprovado_em)
         IS DISTINCT FROM (OLD.aprovado, OLD.aprovado_por, OLD.aprovado_em) THEN
      NEW.aprovado_por := CASE WHEN NEW.aprovado THEN auth.uid() END;
      NEW.aprovado_em := CASE WHEN NEW.aprovado THEN now() END;
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF COALESCE(NEW.aprovado, false) OR NEW.aprovado_por IS NOT NULL OR NEW.aprovado_em IS NOT NULL THEN
      RAISE EXCEPTION 'Somente RH/admin pode aprovar registro de ponto'
        USING ERRCODE = '42501';
    END IF;
  ELSIF COALESCE(OLD.aprovado, false)
        AND (to_jsonb(NEW) - '{updated_at,version,hash_digital}'::text[])
            IS DISTINCT FROM (to_jsonb(OLD) - '{updated_at,version,hash_digital}'::text[]) THEN
    RAISE EXCEPTION 'registro aprovado: só RH/gestor altera'
      USING ERRCODE = '42501';
  ELSIF NEW.aprovado IS DISTINCT FROM OLD.aprovado
        OR NEW.aprovado_por IS DISTINCT FROM OLD.aprovado_por
        OR NEW.aprovado_em IS DISTINCT FROM OLD.aprovado_em THEN
    RAISE EXCEPTION 'Somente RH/admin pode aprovar registro de ponto'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$function$;

-- Periodo fechado tambem nao recebe batida nova.
CREATE OR REPLACE FUNCTION public.impedir_alteracao_batida_em_periodo_fechado()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE
  v_row RECORD;
  v_fechado BOOLEAN := false;
BEGIN
  -- a conversao do relogio ja confere o periodo e registra o motivo no proprio dia
  IF TG_OP = 'INSERT' AND NEW.origem = 'relogio' THEN
    RETURN NEW;
  END IF;
  v_row := CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;

  SELECT EXISTS (
    SELECT 1 FROM public.periodos_ponto pp
    WHERE pp.status IN ('fechado','fechada','closed','homologado')
      AND v_row.data BETWEEN pp.data_inicio AND pp.data_fim
  ) INTO v_fechado;

  IF v_fechado THEN
    IF TG_OP = 'DELETE' THEN
      RAISE EXCEPTION 'Batida de ponto em período fechado não pode ser deletada (Portaria 671 MTP).'
        USING ERRCODE = 'check_violation';
    ELSIF TG_OP = 'INSERT' THEN
      RAISE EXCEPTION 'Período de ponto fechado: a batida não pode ser incluída.'
        USING ERRCODE = 'check_violation';
    ELSE
      -- Só permitimos flags de conciliação/observação, jamais alterar essência da batida
      IF NEW.data           IS DISTINCT FROM OLD.data
         OR NEW.hora        IS DISTINCT FROM OLD.hora
         OR NEW.tipo        IS DISTINCT FROM OLD.tipo
         OR NEW.colaborador_id IS DISTINCT FROM OLD.colaborador_id
         OR NEW.dispositivo_id IS DISTINCT FROM OLD.dispositivo_id
         OR NEW.desconsiderada_em IS DISTINCT FROM OLD.desconsiderada_em
         OR NEW.hash_integridade IS DISTINCT FROM OLD.hash_integridade THEN
        RAISE EXCEPTION 'Batida de ponto em período fechado é imutável. Use ajuste oficial com aprovação e trilha de auditoria.'
          USING ERRCODE = 'check_violation';
      END IF;
    END IF;
  END IF;
  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END;
$function$;
-- audit-migration-style: allow-silent-drop gatilho criado nesta migration; o drop so permite reaplicar
DROP TRIGGER IF EXISTS trg_impedir_insert_batida_periodo_fechado ON public.batidas_ponto;
CREATE TRIGGER trg_impedir_insert_batida_periodo_fechado
  BEFORE INSERT ON public.batidas_ponto
  FOR EACH ROW EXECUTE FUNCTION public.impedir_alteracao_batida_em_periodo_fechado();

-- O relogio confirma um horario que o RH ja lancou: fica o lancamento, e o resto do dia entra.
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
REVOKE ALL ON FUNCTION public.fn_relogio_confirma_lancamento() FROM PUBLIC, anon, authenticated;
-- audit-migration-style: allow-silent-drop gatilho criado nesta migration; o drop so permite reaplicar
DROP TRIGGER IF EXISTS trg_relogio_confirma_lancamento ON public.batidas_ponto;
CREATE TRIGGER trg_relogio_confirma_lancamento BEFORE INSERT ON public.batidas_ponto
  FOR EACH ROW WHEN (NEW.origem = 'relogio') EXECUTE FUNCTION public.fn_relogio_confirma_lancamento();

-- O resumo do dia, o espelho e as consultas contam so a batida que vale.
-- As consultas leem o diretorio de trabalho, como a 20261227100000 deixou.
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
$function$;

CREATE OR REPLACE FUNCTION public.gerar_canonical_espelho_ponto(_colaborador_id uuid, _competencia text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_inicio date;
  v_fim date;
  v_colab record;
  v_batidas jsonb;
BEGIN
  v_inicio := to_date(_competencia || '-01', 'YYYY-MM-DD');
  v_fim := (v_inicio + interval '1 month' - interval '1 day')::date;

  SELECT c.id, c.nome_completo, c.cpf, c.pis_pasep, c.empresa_id, c.matricula
    INTO v_colab
    FROM public.colaboradores c
   WHERE c.id = _colaborador_id;

  IF v_colab.id IS NULL THEN
    RAISE EXCEPTION 'Colaborador não encontrado';
  END IF;

  IF NOT (public.sou_o_colaborador(_colaborador_id) OR public.pode_gerir_rh(v_colab.empresa_id)) THEN
    RAISE EXCEPTION 'Sem permissão para este espelho de ponto';
  END IF;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', b.id,
      -- data+hora já são horário local; monta o timestamp sem conversão de tz
      'data_hora', to_char(b.data + b.hora, 'YYYY-MM-DD"T"HH24:MI:SS'),
      'tipo', b.tipo,
      'origem', b.origem,
      'ordem', b.ordem
    ) ORDER BY b.data ASC, b.hora ASC, b.ordem ASC, b.id ASC
  ), '[]'::jsonb)
  INTO v_batidas
  FROM public.batidas_ponto b
  WHERE b.colaborador_id = _colaborador_id
    AND b.desconsiderada_em IS NULL
    AND b.data BETWEEN v_inicio AND v_fim;

  RETURN jsonb_build_object(
    'versao', '1.0',
    'colaborador', jsonb_build_object(
      'id', v_colab.id,
      'nome', v_colab.nome_completo,
      'cpf', v_colab.cpf,
      'pis', v_colab.pis_pasep,
      'matricula', v_colab.matricula
    ),
    'empresa_id', v_colab.empresa_id,
    'competencia', _competencia,
    'periodo', jsonb_build_object('inicio', v_inicio, 'fim', v_fim),
    'batidas', v_batidas,
    'total_batidas', jsonb_array_length(v_batidas)
  );
END;
$function$;

CREATE OR REPLACE VIEW public.excecoes_ponto WITH (security_invoker = true) AS
SELECT b.colaborador_id, c.nome_completo AS colaborador_nome, b.data, count(*) AS total_batidas,
       CASE WHEN count(*) % 2 <> 0 THEN 'Batida Ímpar (Possível esquecimento)'::text
            WHEN count(*) < 4 AND count(*) > 0 THEN 'Batidas Insuficientes'::text
            ELSE 'Ok'::text END AS status_alerta
  FROM public.batidas_ponto b JOIN public.colaboradores_publicos c ON b.colaborador_id = c.id
 WHERE b.desconsiderada_em IS NULL
 GROUP BY b.colaborador_id, c.nome_completo, b.data
HAVING count(*) % 2 <> 0 OR count(*) < 4;

CREATE OR REPLACE VIEW public.vw_batidas_dia WITH (security_invoker = true) AS
SELECT bp.id, bp.colaborador_id, bp.data, bp.hora, bp.ordem, bp.tipo, bp.origem, bp.ajustado, bp.latitude, bp.longitude,
       bp.dentro_raio, bp.empresa_id, c.nome_completo, c.foto_url, c.departamento
  FROM public.batidas_ponto bp JOIN public.colaboradores_publicos c ON c.id = bp.colaborador_id
 WHERE bp.desconsiderada_em IS NULL;

CREATE OR REPLACE VIEW public.vw_batidas_resumo WITH (security_invoker = true) AS
SELECT bp.colaborador_id, c.nome_completo, bp.data, bp.empresa_id,
       jsonb_agg(jsonb_build_object('ordem', bp.ordem, 'hora', bp.hora::text, 'tipo', bp.tipo) ORDER BY bp.hora, bp.ordem) AS batidas,
       count(*) AS total_batidas,
       min(CASE WHEN bp.tipo = 'entrada' THEN bp.hora ELSE NULL::time END)::text AS primeira_entrada,
       max(CASE WHEN bp.tipo = 'saida' THEN bp.hora ELSE NULL::time END)::text AS ultima_saida
  FROM public.batidas_ponto bp JOIN public.colaboradores_publicos c ON c.id = bp.colaborador_id
 WHERE bp.desconsiderada_em IS NULL
 GROUP BY bp.colaborador_id, c.nome_completo, bp.data, bp.empresa_id;

CREATE OR REPLACE VIEW public.vw_espelho_ponto_mensal WITH (security_invoker = true) AS
SELECT bp.colaborador_id, bp.data, min(bp.hora) FILTER (WHERE bp.tipo = 'entrada') AS entrada_1,
       max(bp.hora) FILTER (WHERE bp.tipo = 'saida') AS saida_1, count(bp.id) AS total_batidas, c.empresa_id
  FROM public.batidas_ponto bp JOIN public.colaboradores_publicos c ON bp.colaborador_id = c.id
 WHERE bp.desconsiderada_em IS NULL
 GROUP BY bp.colaborador_id, bp.data, c.empresa_id;

-- Uso interno das duas funcoes de correcao: marca a batida e registra o antes.
CREATE OR REPLACE FUNCTION public.fn_batida_desconsiderar(_batida_id uuid, _substituta uuid, _motivo text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
DECLARE v public.batidas_ponto;
BEGIN
  UPDATE public.batidas_ponto SET desconsiderada_em = now(), desconsiderada_por = auth.uid(), substituida_por = _substituta, updated_at = now()
   WHERE id = _batida_id AND desconsiderada_em IS NULL RETURNING * INTO v;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Esta batida já foi corrigida.' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.ponto_auditoria (tabela_nome, registro_id, acao, dados_anteriores, dados_novos, usuario_id, justificativa)
  VALUES ('batidas_ponto', v.id, 'UPDATE', jsonb_build_object('data', v.data, 'hora', v.hora, 'tipo', v.tipo, 'vale', true),
          jsonb_build_object('vale', false, 'substituida_por', _substituta), auth.uid(), _motivo);
END
$fn$;
REVOKE ALL ON FUNCTION public.fn_batida_desconsiderar(uuid, uuid, text) FROM PUBLIC, anon, authenticated;

-- Uso interno: a batida que passa a valer. Voltar para um horario ja marcado traz de volta a mesma batida.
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
REVOKE ALL ON FUNCTION public.fn_batida_de_correcao(uuid, uuid, date, time, text, text, jsonb) FROM PUBLIC, anon, authenticated;

-- RH corrige qualquer batida; o gestor, as da equipe, menos a propria. Sem hora nem tipo, a batida so deixa de valer.
CREATE OR REPLACE FUNCTION public.corrigir_batida_ponto(p_batida_id uuid, p_motivo text, p_hora time DEFAULT NULL, p_tipo text DEFAULT NULL)
RETURNS public.batidas_ponto LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
DECLARE
  v public.batidas_ponto;
  v_motivo text := btrim(COALESCE(p_motivo, ''));
  v_nova uuid;
BEGIN
  SELECT * INTO v FROM public.batidas_ponto WHERE id = p_batida_id FOR UPDATE;
  IF NOT FOUND OR NOT public.pode_decidir_ajuste_ponto(v.empresa_id, v.colaborador_id) THEN
    RAISE EXCEPTION 'Sem permissão para corrigir esta batida.' USING ERRCODE = '42501';
  END IF;
  IF length(v_motivo) < 5 THEN
    RAISE EXCEPTION 'Informe o motivo da correção.' USING ERRCODE = '22023';
  END IF;
  IF p_tipo IS NOT NULL AND p_tipo NOT IN ('entrada', 'saida') THEN
    RAISE EXCEPTION 'Tipo de batida inválido.' USING ERRCODE = '22023';
  END IF;
  IF v.desconsiderada_em IS NOT NULL THEN
    RAISE EXCEPTION 'Esta batida já foi corrigida.' USING ERRCODE = '22023';
  END IF;
  IF p_hora IS NOT NULL OR p_tipo IS NOT NULL THEN
    IF (COALESCE(p_hora, v.hora), COALESCE(p_tipo, v.tipo)) = (v.hora, v.tipo) THEN
      RAISE EXCEPTION 'A correção é igual à batida atual.' USING ERRCODE = '22023';
    END IF;
    v_nova := public.fn_batida_de_correcao(v.colaborador_id, v.empresa_id, v.data, COALESCE(p_hora, v.hora), COALESCE(p_tipo, v.tipo),
      v_motivo, jsonb_build_object('corrige_batida', v.id));
  END IF;
  PERFORM public.fn_batida_desconsiderar(v.id, v_nova, v_motivo);
  SELECT * INTO v FROM public.batidas_ponto WHERE id = COALESCE(v_nova, p_batida_id);
  RETURN v;
END
$fn$;
REVOKE ALL ON FUNCTION public.corrigir_batida_ponto(uuid, text, time, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.corrigir_batida_ponto(uuid, text, time, text) TO authenticated, service_role;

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
-- 3. DIRETORIO PARA O PROMO GIFTS ------------------------------------------------
-- So a chave de servico executa. Sem CPF, salario, banco, endereco nem telefone.
CREATE OR REPLACE FUNCTION public.promo_colaboradores_publicos()
RETURNS TABLE (nome text, email text, cargo text, departamento text, status text, data_admissao date, gestor_nome text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
  SELECT COALESCE(NULLIF(btrim(c.nome_social), ''), c.nome_completo), 
         -- so e-mail da empresa: o pessoal nao sai
         (SELECT e FROM unnest(ARRAY[lower(btrim(c.email_corporativo)), lower(btrim(c.email))]) WITH ORDINALITY x(e, n)
           WHERE e LIKE '%@promobrindes.com.br' ORDER BY n LIMIT 1), c.cargo, c.departamento,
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
  -- So o RH pede o evento. Quando a medida e aplicada, quem chama e o gatilho dela, que ja conferiu o papel.
  IF auth.uid() IS NOT NULL AND pg_trigger_depth() = 0 AND NOT COALESCE(public.pode_gerir_rh(v_medida.empresa_id), false) THEN
    RETURN jsonb_build_object('ok', false, 'erro', 'sem_permissao');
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

-- Aprovar cria a batida na mesma transacao, e estornar a retira: ou as duas coisas acontecem, ou nenhuma.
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
REVOKE ALL ON FUNCTION public.fn_ajuste_aprovado_vira_batida() FROM PUBLIC, anon, authenticated;
-- audit-migration-style: allow-silent-drop gatilho criado nesta migration; o drop so permite reaplicar
DROP TRIGGER IF EXISTS trg_ajuste_aprovado_vira_batida ON public.solicitacoes_ajuste_ponto;
CREATE TRIGGER trg_ajuste_aprovado_vira_batida
  AFTER UPDATE OF status ON public.solicitacoes_ajuste_ponto
  FOR EACH ROW WHEN (NEW.status IN ('aprovada', 'estornada') AND NEW.status IS DISTINCT FROM OLD.status)
  EXECUTE FUNCTION public.fn_ajuste_aprovado_vira_batida();

-- 5b. FICHA DE EPI --------------------------------------------------------------
-- Item entregue e prova da ficha: a empresa le, o RH inclui e atualiza, ninguem exclui (a devolucao tem campo proprio).
REVOKE DELETE ON public.epis_fichas_itens FROM authenticated;
-- audit-migration-style: allow-silent-drop separada logo abaixo em ler, incluir e atualizar
DROP POLICY IF EXISTS "Itens EPI seguem ficha" ON public.epis_fichas_itens;
-- audit-migration-style: allow-silent-drop criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS epis_fichas_itens_empresa_le ON public.epis_fichas_itens;
CREATE POLICY epis_fichas_itens_empresa_le ON public.epis_fichas_itens FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.epis_fichas f JOIN public.user_empresas ue ON ue.empresa_id = f.empresa_id
                  WHERE f.id = epis_fichas_itens.ficha_id AND ue.user_id = auth.uid()));
-- audit-migration-style: allow-silent-drop criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS epis_fichas_itens_rh_inclui ON public.epis_fichas_itens;
CREATE POLICY epis_fichas_itens_rh_inclui ON public.epis_fichas_itens FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.epis_fichas f WHERE f.id = epis_fichas_itens.ficha_id AND public.pode_gerir_rh(f.empresa_id)));
-- audit-migration-style: allow-silent-drop criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS epis_fichas_itens_rh_atualiza ON public.epis_fichas_itens;
CREATE POLICY epis_fichas_itens_rh_atualiza ON public.epis_fichas_itens FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.epis_fichas f WHERE f.id = epis_fichas_itens.ficha_id AND public.pode_gerir_rh(f.empresa_id)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.epis_fichas f WHERE f.id = epis_fichas_itens.ficha_id AND public.pode_gerir_rh(f.empresa_id)));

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
