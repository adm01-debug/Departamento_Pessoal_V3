-- Pessoa que bate ponto em duas sedes: um codigo por relogio (sede), batidas somadas no mesmo dia.
--   1. o vinculo passa a ser unico por relogio + pessoa (era por empresa + pessoa);
--   2. no dia com marcacao de mais de um relogio, as batidas sao juntadas em ordem de horario, sem
--      que uma sede escreva sobre a outra. Dia com um relogio so continua exatamente como era.

-- 1. Um vinculo por relogio.
DROP INDEX IF EXISTS public.ux_ponto_rep_funcionarios_colaborador_por_empresa;
CREATE UNIQUE INDEX IF NOT EXISTS ux_ponto_rep_funcionarios_colaborador_por_relogio
  ON public.ponto_rep_funcionarios (dispositivo_id, colaborador_id)
  WHERE colaborador_id IS NOT NULL;

-- 2. Marcacoes de todos os relogios da pessoa que caem numa data.
CREATE OR REPLACE FUNCTION public.ponto_rep_marcacoes_do_dia(_colaborador_id uuid, _data date)
RETURNS TABLE (dispositivo_id uuid, hora time, tipo text, ordem integer)
LANGUAGE sql STABLE SET search_path = pg_catalog, public, pg_temp AS $fn$
  SELECT d.dispositivo_id, NULLIF(m.value ->> 'hora', '')::time, p.tipo, p.ordem
    FROM public.ponto_rep_funcionarios f
    JOIN public.ponto_rep_dias d
      ON d.dispositivo_id = f.dispositivo_id AND d.funcionario_codigo = f.codigo
     AND d.data BETWEEN _data - 1 AND _data + 1
   CROSS JOIN LATERAL jsonb_array_elements(d.marcacoes) m
   CROSS JOIN LATERAL public.ponto_rep_posicao_para_batida(m.value ->> 'pos') p
   WHERE f.colaborador_id = _colaborador_id
     AND NULLIF(m.value ->> 'hora', '') IS NOT NULL
     AND COALESCE(NULLIF(m.value ->> 'data', '')::date, d.data) = _data;
$fn$;
REVOKE ALL ON FUNCTION public.ponto_rep_marcacoes_do_dia(uuid, date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ponto_rep_marcacoes_do_dia(uuid, date) TO service_role;

-- Junta as sedes de uma pessoa numa data. Devolve quantas batidas mudaram, ou NULL quando ha batida
-- de outra origem no dia (fica para o RH decidir).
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
REVOKE ALL ON FUNCTION public.ponto_rep_juntar_sedes(uuid, uuid, date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ponto_rep_juntar_sedes(uuid, uuid, date) TO service_role;

-- 3. Conversor do dia: igual a 20261123090000, mais o caso de duas sedes.
CREATE OR REPLACE FUNCTION public.ponto_rep_converter_dia(_dia_id uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
DECLARE
  v_dia          public.ponto_rep_dias%ROWTYPE;
  v_colaborador  uuid;
  v_marcacao     jsonb;
  v_tipo         text;
  v_ordem        integer;
  v_hora         time;
  v_data         date;
  v_afetadas     integer := 0;
  v_anterior     record;
  v_fechado      boolean;
  v_conflitos    text[] := ARRAY[]::text[];
  v_hash_digital text;
  v_hash_integ   text;
  v_varias_sedes boolean;
  v_datas_juntar date[] := ARRAY[]::date[];
  v_avisos       text[] := ARRAY[]::text[];
BEGIN
  SELECT * INTO v_dia FROM public.ponto_rep_dias WHERE id = _dia_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'ponto_rep_dias % nao existe', _dia_id USING ERRCODE = '22023';
  END IF;

  SELECT f.colaborador_id INTO v_colaborador
  FROM public.ponto_rep_funcionarios f
  WHERE f.dispositivo_id = v_dia.dispositivo_id
    AND f.codigo = v_dia.funcionario_codigo;

  IF v_colaborador IS NULL THEN
    UPDATE public.ponto_rep_dias
       SET erro_processamento = 'funcionario sem vinculo com colaborador', updated_at = now()
     WHERE id = _dia_id;
    RETURN 0;
  END IF;

  -- Uma conversao por vez na empresa: dois relogios nao se cruzam na mesma pessoa.
  PERFORM pg_advisory_xact_lock(hashtextextended('ponto_rep_empresa:' || v_dia.empresa_id::text, 0));
  v_varias_sedes := EXISTS (
    SELECT 1 FROM public.ponto_rep_funcionarios f
     WHERE f.colaborador_id = v_colaborador AND f.dispositivo_id <> v_dia.dispositivo_id);

  -- Etapa 43: competência fechada não é reprocessada. Mesma lista de status
  -- usada por impedir_alteracao_batida_em_periodo_fechado.
  SELECT EXISTS (
    SELECT 1 FROM public.periodos_ponto pp
    WHERE pp.status IN ('fechado', 'fechada', 'closed', 'homologado')
      AND v_dia.data BETWEEN pp.data_inicio AND pp.data_fim
  ) INTO v_fechado;

  IF v_fechado THEN
    UPDATE public.ponto_rep_dias
       SET erro_processamento = 'periodo fechado: ' || v_dia.data::text, updated_at = now()
     WHERE id = _dia_id;
    RETURN 0;
  END IF;

  FOR v_marcacao IN
    SELECT e.value FROM jsonb_array_elements(v_dia.marcacoes) AS e(value)
  LOOP
    -- Entrada/saída pela posição (etapa 63); posição desconhecida é ignorada.
    SELECT p.tipo, p.ordem INTO v_tipo, v_ordem
    FROM public.ponto_rep_posicao_para_batida(v_marcacao ->> 'pos') AS p;

    CONTINUE WHEN v_ordem IS NULL;

    -- Marcação sem hora (só justificativa) não é batida: é ocorrência do dia,
    -- tratada na etapa 68, não aqui.
    v_hora := NULLIF(v_marcacao ->> 'hora', '')::time;
    CONTINUE WHEN v_hora IS NULL;

    -- Etapa 64: a data da própria batida manda. O AtecSoft grava `DATA_S*` no
    -- dia seguinte quando o turno vira a meia-noite; sem esse campo, vale o dia
    -- do cartão ponto.
    v_data := COALESCE(NULLIF(v_marcacao ->> 'data', '')::date, v_dia.data);

    -- Outra sede tem marcacao ou batida desta pessoa na mesma data: o dia e juntado no fim, por
    -- horario. Vale tambem depois de a outra sede apagar a marcacao ou perder o vinculo: o dia ja
    -- foi renumerado, e gravar por posicao trocaria a batida de uma sede pela da outra.
    IF (v_varias_sedes AND EXISTS (
          SELECT 1 FROM public.ponto_rep_marcacoes_do_dia(v_colaborador, v_data) m
           WHERE m.dispositivo_id <> v_dia.dispositivo_id))
       OR EXISTS (
          SELECT 1 FROM public.batidas_ponto b
           WHERE b.colaborador_id = v_colaborador AND b.data = v_data AND b.origem = 'relogio'
             AND b.dispositivo_id <> v_dia.dispositivo_id::text) THEN
      IF v_data <> ALL (v_datas_juntar) THEN
        v_datas_juntar := v_datas_juntar || v_data;
      END IF;
      CONTINUE;
    END IF;

    SELECT b.id, b.hora, b.tipo, b.origem INTO v_anterior
    FROM public.batidas_ponto b
    WHERE b.colaborador_id = v_colaborador
      AND b.data = v_data
      AND b.ordem = v_ordem;

    IF FOUND THEN
      -- Etapa 42: batida de outra origem sobrevive ao reprocessamento.
      IF v_anterior.origem IS DISTINCT FROM 'relogio' THEN
        v_conflitos := v_conflitos || (v_marcacao ->> 'pos');
        CONTINUE;
      END IF;

      -- Mesma batida: nada a fazer (idempotência).
      CONTINUE WHEN v_anterior.hora = v_hora AND v_anterior.tipo = v_tipo;

      -- Etapa 41: correção vinda do AtecSoft reflete na batida do relógio por
      -- UPDATE. Os dois hashes são recalculados aqui porque os gatilhos que os
      -- geram são BEFORE INSERT (gerar_hash_batida_ponto) e só preenchem o
      -- hash de integridade quando o campo vem vazio.
      v_hash_digital := encode(digest(
        COALESCE(v_colaborador::text, '') || COALESCE(v_data::text, '') ||
        COALESCE(v_hora::text, '') || COALESCE(v_tipo, '') ||
        COALESCE(v_dia.dispositivo_id::text, '') || '',
        'sha256'), 'hex');
      v_hash_integ := encode(digest(
        COALESCE(v_colaborador::text, '') || '|' || COALESCE(v_data::text, '') || '|' ||
        COALESCE(v_hora::text, '') || '|' || COALESCE(v_tipo, '') || '|' ||
        COALESCE(v_dia.dispositivo_id::text, ''),
        'sha256'), 'hex');

      UPDATE public.batidas_ponto
         SET hora = v_hora,
             tipo = v_tipo,
             hash_digital = v_hash_digital,
             hash_integridade = v_hash_integ,
             updated_at = now()
       WHERE id = v_anterior.id;

      INSERT INTO public.ponto_auditoria (
        tabela_nome, registro_id, acao, dados_anteriores, dados_novos, justificativa
      ) VALUES (
        'batidas_ponto', v_anterior.id, 'UPDATE',
        jsonb_build_object('hora', v_anterior.hora, 'tipo', v_anterior.tipo),
        jsonb_build_object('hora', v_hora, 'tipo', v_tipo),
        'correcao vinda do Ponto AtecSoft (etapa 41)'
      );

      v_afetadas := v_afetadas + 1;
      CONTINUE;
    END IF;

    -- ON CONFLICT cobre a corrida de duas execuções simultâneas do mesmo dia:
    -- quem chega depois não duplica.
    INSERT INTO public.batidas_ponto (
      colaborador_id, empresa_id, data, hora, ordem, tipo, origem,
      dispositivo_id, is_offline, ajustado
    ) VALUES (
      v_colaborador, v_dia.empresa_id, v_data, v_hora, v_ordem, v_tipo, 'relogio',
      v_dia.dispositivo_id::text, false, false
    )
    ON CONFLICT (colaborador_id, data, ordem) DO NOTHING;

    IF FOUND THEN
      v_afetadas := v_afetadas + 1;
    END IF;
  END LOOP;

  FOREACH v_data IN ARRAY v_datas_juntar LOOP
    v_ordem := public.ponto_rep_juntar_sedes(v_colaborador, v_dia.empresa_id, v_data);
    IF v_ordem IS NULL THEN
      v_avisos := v_avisos || ('duas sedes com batida de outra origem em ' || v_data::text);
    ELSE
      v_afetadas := v_afetadas + v_ordem;
    END IF;
  END LOOP;

  -- Batida nunca se apaga. A que perdeu a marcacao num dia de mais de uma sede fica, com aviso ao RH.
  FOR v_data IN
    SELECT DISTINCT b.data FROM public.batidas_ponto b
     WHERE b.colaborador_id = v_colaborador AND b.origem = 'relogio'
       AND (b.data = ANY (v_datas_juntar)
            OR (v_varias_sedes AND b.data = v_dia.data AND b.dispositivo_id = v_dia.dispositivo_id::text))
       AND NOT EXISTS (SELECT 1 FROM public.ponto_rep_marcacoes_do_dia(v_colaborador, b.data) m
                        WHERE m.hora = b.hora AND m.tipo = b.tipo)
  LOOP
    v_avisos := v_avisos || ('batida sem marcacao no relogio em ' || v_data::text);
  END LOOP;

  UPDATE public.ponto_rep_dias
     SET processado_em = now(),
         erro_processamento = NULLIF(concat_ws('; ',
           CASE WHEN coalesce(array_length(v_conflitos, 1), 0) > 0
             THEN 'conflito com batida de outra origem nas posicoes: ' || array_to_string(v_conflitos, ',') END,
           NULLIF(array_to_string(v_avisos, '; '), '')), ''),
         updated_at = now()
   WHERE id = _dia_id;

  RETURN v_afetadas;
END;
$function$;
REVOKE ALL ON FUNCTION public.ponto_rep_converter_dia(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ponto_rep_converter_dia(uuid) TO service_role;

-- 4. Fila: uma empresa por vez, e um dia com problema nao desfaz os outros.
CREATE OR REPLACE FUNCTION public.ponto_rep_processar_dias(_empresa_id uuid, _limite integer DEFAULT 200)
RETURNS TABLE(processados integer, batidas integer, com_erro integer)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $function$
DECLARE
  v_id          uuid;
  v_batidas     integer;
  v_processados integer := 0;
  v_total       integer := 0;
  v_erros       integer := 0;
BEGIN
  IF _empresa_id IS NULL THEN
    RAISE EXCEPTION 'empresa obrigatoria' USING ERRCODE = '22023';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('ponto_rep_empresa:' || _empresa_id::text, 0));

  FOR v_id IN
    SELECT d.id FROM public.ponto_rep_dias d
    WHERE d.empresa_id = _empresa_id
      AND d.processado_em IS NULL
    ORDER BY d.data, d.id
    LIMIT GREATEST(COALESCE(_limite, 200), 1)
  LOOP
    BEGIN
      v_batidas := public.ponto_rep_converter_dia(v_id);
    EXCEPTION WHEN OTHERS THEN
      -- O dia continua pendente, com o motivo, e os demais seguem.
      v_batidas := 0;
      UPDATE public.ponto_rep_dias
         SET erro_processamento = 'nao convertido: ' || SQLSTATE, updated_at = now()
       WHERE id = v_id;
    END;
    v_processados := v_processados + 1;
    v_total := v_total + COALESCE(v_batidas, 0);
    IF v_batidas = 0 AND EXISTS (
      SELECT 1 FROM public.ponto_rep_dias d
      WHERE d.id = v_id AND d.empresa_id = _empresa_id AND d.processado_em IS NULL
    ) THEN
      v_erros := v_erros + 1;
    END IF;
  END LOOP;

  RETURN QUERY SELECT v_processados, v_total, v_erros;
END;
$function$;

-- 5. Trocar o vinculo revisa tambem os dias da pessoa que perdeu o codigo.
CREATE OR REPLACE FUNCTION public.vincular_funcionario_relogio(_funcionario_id uuid, _colaborador_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_func public.ponto_rep_funcionarios%ROWTYPE;
  v_colab_empresa uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sessao obrigatoria' USING ERRCODE = '42501';
  END IF;
  IF _funcionario_id IS NULL OR _colaborador_id IS NULL THEN
    RAISE EXCEPTION 'Funcionario e colaborador sao obrigatorios' USING ERRCODE = '22004';
  END IF;

  SELECT * INTO v_func FROM public.ponto_rep_funcionarios WHERE id = _funcionario_id FOR UPDATE;
  IF NOT FOUND
     OR NOT public.pertence_a_empresa(v_func.empresa_id)
     OR NOT (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'rh')) THEN
    RAISE EXCEPTION 'Sem permissao para vincular este funcionario do relogio' USING ERRCODE = '42501';
  END IF;

  SELECT c.empresa_id INTO v_colab_empresa FROM public.colaboradores c WHERE c.id = _colaborador_id;
  IF v_colab_empresa IS NULL OR v_colab_empresa <> v_func.empresa_id THEN
    RAISE EXCEPTION 'Colaborador nao pertence a empresa deste relogio' USING ERRCODE = '22023';
  END IF;

  -- Serializa vínculos do mesmo dispositivo para a checagem de duplicidade valer.
  PERFORM pg_advisory_xact_lock(hashtextextended('ponto_rep_vinculo:' || v_func.dispositivo_id::text, 0));
  IF EXISTS (
    SELECT 1 FROM public.ponto_rep_funcionarios f
    WHERE f.dispositivo_id = v_func.dispositivo_id
      AND f.colaborador_id = _colaborador_id
      AND f.id <> v_func.id
  ) THEN
    RAISE EXCEPTION 'Colaborador ja vinculado a outro funcionario deste relogio' USING ERRCODE = '23505';
  END IF;

  UPDATE public.ponto_rep_funcionarios
     SET colaborador_id = _colaborador_id,
         vinculo_metodo = 'manual',
         vinculado_em = now(),
         updated_at = now()
   WHERE id = v_func.id;

  -- Os dias desse funcionário voltam para a fila do processador.
  UPDATE public.ponto_rep_dias
     SET processado_em = NULL,
         updated_at = now()
   WHERE dispositivo_id = v_func.dispositivo_id
     AND funcionario_codigo = v_func.codigo;

  -- Quem tinha este codigo antes: os dias dele nas outras sedes sao revistos, para o RH ser avisado
  -- das batidas que ficaram sem marcacao.
  IF v_func.colaborador_id IS DISTINCT FROM _colaborador_id THEN
    UPDATE public.ponto_rep_dias o
       SET processado_em = NULL, updated_at = now()
      FROM public.ponto_rep_funcionarios f, public.ponto_rep_dias d
     WHERE f.colaborador_id = v_func.colaborador_id AND f.dispositivo_id <> v_func.dispositivo_id
       AND o.dispositivo_id = f.dispositivo_id AND o.funcionario_codigo = f.codigo
       AND d.dispositivo_id = v_func.dispositivo_id AND d.funcionario_codigo = v_func.codigo
       AND o.data BETWEEN d.data - 1 AND d.data + 1;
  END IF;
END
$function$;
