CREATE OR REPLACE FUNCTION public.comissao_publicar_percentual(_colaborador_id uuid, _desde date)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  v_pessoa record;
  v_data date;
  v_vale record;
  v_anterior text;
  v_definido timestamptz := '-infinity';
  v_marca text := _colaborador_id::text || '@' || _desde::text || ';';
  v_total integer := 0;
BEGIN
  -- Uma publicacao por vez: quem chega depois le o que a outra sessao gravou.
  PERFORM pg_advisory_xact_lock(hashtextextended('comissao_publicar', 0));
  -- Os gatilhos rodam no fim da transacao: a mesma pessoa e data so sai uma vez.
  IF pg_trigger_depth() > 0 THEN
    IF strpos(COALESCE(current_setting('dp.comissao_publicada', true), ''), v_marca) > 0 THEN
      RETURN 0;
    END IF;
    PERFORM set_config('dp.comissao_publicada', COALESCE(current_setting('dp.comissao_publicada', true), '') || v_marca, true);
  END IF;

  SELECT c.id, c.empresa_id INTO v_pessoa
    FROM public.colaboradores c
   WHERE c.id = _colaborador_id
     -- Quem saiu ainda recebe o que muda ate a data da saida: vale para o acerto das vendas dele.
     AND (c.status <> 'desligado' OR c.data_desligamento IS NULL OR _desde <= c.data_desligamento);
  IF NOT FOUND THEN
    RETURN 0;
  END IF;

  FOR v_data IN
    WITH cargos_da_pessoa AS (
      SELECT h.cargo_id, h.cargo, h.desde FROM public.colaborador_cargos_historico h
       WHERE h.colaborador_id = v_pessoa.id AND h.empresa_id = v_pessoa.empresa_id
    ), regras AS (
      SELECT r.vigencia_inicio, r.vigencia_fim
        FROM public.comissao_regras r
        LEFT JOIN public.cargos k ON k.id = r.cargo_id
       WHERE r.empresa_id = v_pessoa.empresa_id AND r.arquivado_em IS NULL
         AND (r.colaborador_id = v_pessoa.id
              OR EXISTS (SELECT 1 FROM cargos_da_pessoa p
                          WHERE p.cargo_id = r.cargo_id
                             OR (p.cargo_id IS NULL AND lower(btrim(p.cargo)) = lower(btrim(k.nome)))))
    )
    SELECT _desde UNION
    SELECT vigencia_inicio FROM regras WHERE vigencia_inicio > _desde UNION
    SELECT vigencia_fim + 1 FROM regras WHERE vigencia_fim >= _desde UNION
    SELECT desde FROM cargos_da_pessoa WHERE desde > _desde UNION
    SELECT (h.alterado_em AT TIME ZONE 'America/Sao_Paulo')::date FROM public.comissao_percentual_historico h
     WHERE h.empresa_id = v_pessoa.empresa_id AND h.papel = 'padrao'
       AND (h.alterado_em AT TIME ZONE 'America/Sao_Paulo')::date > _desde
    ORDER BY 1
  LOOP
    SELECT * INTO v_vale FROM public.comissao_resolver(v_pessoa.empresa_id, v_pessoa.id, v_data);
    CONTINUE WHEN v_vale.percentual IS NULL
      OR v_anterior = concat_ws('|', v_vale.percentual, v_vale.origem, v_vale.regra_id);
    v_anterior := concat_ws('|', v_vale.percentual, v_vale.origem, v_vale.regra_id);
    v_definido := GREATEST(clock_timestamp(), v_definido + interval '1 microsecond');

    PERFORM public.eventos_publicar(
      'comissao.percentual.definido', 'dp',
      jsonb_build_object(
        'percentual', v_vale.percentual,
        'vigencia_inicio', v_data,
        'origem', v_vale.origem,
        'definido_em', to_char(v_definido AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')),
      jsonb_strip_nulls(jsonb_build_object(
        'dp_colaborador_id', v_pessoa.id::text,
        'dp_empresa_id', v_pessoa.empresa_id::text,
        'dp_comissao_regra_id', v_vale.regra_id::text)),
      'colaborador:' || v_pessoa.id || ':comissao:' || to_char(v_definido AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'));
    v_total := v_total + 1;
  END LOOP;
  RETURN v_total;
END
$function$
