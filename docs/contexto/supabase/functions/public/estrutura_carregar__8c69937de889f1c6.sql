CREATE OR REPLACE FUNCTION public.estrutura_carregar(p_empresa uuid, p_dados jsonb, p_gravar boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  v_cargos jsonb := COALESCE(p_dados -> 'cargos', '[]'::jsonb);
  v_deptos jsonb := COALESCE(p_dados -> 'departamentos', '[]'::jsonb);
  v_para jsonb := COALESCE(p_dados -> 'de_para', '[]'::jsonb);
  v_destinos jsonb := COALESCE(p_dados -> 'comissao_destinos', '{}'::jsonb);
  v_nomes_cargo text[];
  v_nomes_depto text[];
  v_prob jsonb;
  v_res jsonb := '{}'::jsonb;
  v_n integer;
BEGIN
  IF auth.uid() IS NOT NULL AND NOT COALESCE(public.pode_gerir_rh(p_empresa), false) THEN
    RAISE EXCEPTION 'Só o RH carrega a estrutura.' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.empresas e WHERE e.id = p_empresa) THEN
    RAISE EXCEPTION 'Empresa não encontrada.' USING ERRCODE = '22023';
  END IF;
  SELECT array_agg(lower(btrim(x ->> 'nome'))) INTO v_nomes_cargo FROM jsonb_array_elements(v_cargos) x;
  SELECT array_agg(lower(btrim(x ->> 'nome'))) INTO v_nomes_depto FROM jsonb_array_elements(v_deptos) x;

  SELECT COALESCE(jsonb_agg(jsonb_build_object('tipo', t, 'nome', n)), '[]'::jsonb) INTO v_prob FROM (
    SELECT 'lista_vazia' AS t, NULL::text AS n WHERE v_nomes_cargo IS NULL OR v_nomes_depto IS NULL
    UNION ALL SELECT 'sem_nome', NULL FROM jsonb_array_elements(v_cargos || v_deptos || v_para) x WHERE COALESCE(btrim(x ->> 'nome'), '') = ''
    UNION ALL SELECT 'cargo_repetido', n FROM unnest(v_nomes_cargo) n GROUP BY n HAVING count(*) > 1
    UNION ALL SELECT 'departamento_repetido', n FROM unnest(v_nomes_depto) n GROUP BY n HAVING count(*) > 1
    UNION ALL SELECT 'vinculo_desconhecido', x ->> 'nome' FROM jsonb_array_elements(v_cargos) x WHERE x ->> 'vinculo' IS NOT NULL
        AND x ->> 'vinculo' NOT IN ('clt', 'pj', 'estagiario', 'temporario', 'intermitente', 'aprendiz', 'representante')
    UNION ALL SELECT 'substituicao_desconhecida', x ->> 'nome' FROM jsonb_array_elements(v_cargos) x
        WHERE COALESCE(x ->> 'substituicao', 'um') NOT IN ('um', 'juntos')
    UNION ALL SELECT 'juntos_pede_dois', x ->> 'nome' FROM jsonb_array_elements(v_cargos) x
        WHERE x ->> 'substituicao' = 'juntos' AND jsonb_array_length(COALESCE(x -> 'substitutos', '[]'::jsonb)) < 2
    UNION ALL SELECT 'substituto_fora_da_lista', concat_ws(' -> ', x ->> 'nome', s)
        FROM jsonb_array_elements(v_cargos) x, jsonb_array_elements_text(COALESCE(x -> 'substitutos', '[]'::jsonb)) s
        WHERE lower(btrim(s)) = lower(btrim(x ->> 'nome')) OR lower(btrim(s)) <> ALL (v_nomes_cargo)
    UNION ALL SELECT 'destino_desconhecido', x.key FROM jsonb_each_text(v_destinos) x WHERE x.value NOT IN ('folha', 'conta_a_pagar')
        OR x.key NOT IN ('clt', 'pj', 'estagiario', 'temporario', 'intermitente', 'aprendiz', 'representante')
    UNION ALL SELECT 'uf_invalida', x ->> 'nome' FROM jsonb_array_elements(v_deptos) x WHERE x ->> 'uf' !~ '^[A-Z]{2}$'
    UNION ALL SELECT 'expediente_invalido', x ->> 'nome' FROM jsonb_array_elements(v_deptos) x WHERE x ? 'expediente' AND NOT (
        COALESCE(x #>> '{expediente,entrada}', '00:00') ~ '^([01]\d|2[0-3]):[0-5]\d$' AND COALESCE(x #>> '{expediente,saida}', '00:00') ~ '^([01]\d|2[0-3]):[0-5]\d$'
        AND COALESCE(x #>> '{expediente,intervalo}', '0') ~ '^(\d{1,2}|1\d\d|2[0-3]\d|240)$' AND COALESCE(x #>> '{expediente,dias}', '[1]') ~ '^\[[0-6](, [0-6]){0,6}\]$'
        AND NOT COALESCE(x #>> '{expediente,dias}', '') ~ '([0-6]).*\1')
    UNION ALL SELECT 'departamento_em_circulo', c.nome FROM (
        WITH RECURSIVE sobe AS (
          SELECT x ->> 'nome' AS nome, lower(btrim(x ->> 'nome')) AS inicio, lower(btrim(x ->> 'pai')) AS atual, 1 AS n FROM jsonb_array_elements(v_deptos) x WHERE x ->> 'pai' IS NOT NULL
          UNION ALL
          SELECT s.nome, s.inicio, lower(btrim(x ->> 'pai')), s.n + 1 FROM sobe s JOIN jsonb_array_elements(v_deptos) x ON lower(btrim(x ->> 'nome')) = s.atual
           WHERE x ->> 'pai' IS NOT NULL AND s.atual <> s.inicio AND s.n < 50)
        SELECT DISTINCT nome FROM sobe WHERE atual = inicio AND n > 1) c
    UNION ALL SELECT 'de_para_repetido', min(x ->> 'nome') FROM jsonb_array_elements(v_para) x
        GROUP BY lower(btrim(x ->> 'origem')), lower(btrim(x ->> 'nome')) HAVING count(*) > 1
    UNION ALL SELECT 'pai_fora_da_lista', x ->> 'nome' FROM jsonb_array_elements(v_deptos) x WHERE x ->> 'pai' IS NOT NULL
        AND (lower(btrim(x ->> 'pai')) = lower(btrim(x ->> 'nome')) OR lower(btrim(x ->> 'pai')) <> ALL (v_nomes_depto))
    UNION ALL SELECT 'chefe_fora_da_lista', x ->> 'nome' FROM jsonb_array_elements(v_deptos) x WHERE x ->> 'chefe' IS NOT NULL
        AND lower(btrim(x ->> 'chefe')) <> ALL (v_nomes_cargo)
    UNION ALL SELECT 'de_para_fora_da_lista', x ->> 'nome' FROM jsonb_array_elements(v_para) x
        WHERE COALESCE(btrim(x ->> 'origem'), '') = '' OR COALESCE(lower(btrim(x ->> 'departamento')) <> ALL (v_nomes_depto), true)
  ) z;
  IF v_prob <> '[]'::jsonb THEN
    RETURN jsonb_build_object('gravado', false, 'problemas', v_prob);
  END IF;

  BEGIN
    -- cargos: o da lista volta a valer; o novo entra
    UPDATE public.cargos k SET ativo = true, tipo_contrato_padrao = (x ->> 'vinculo')::public.tipo_contrato, substituicao = COALESCE(x ->> 'substituicao', 'um')
      FROM jsonb_array_elements(v_cargos) x
     WHERE k.id = (SELECT y.id FROM public.cargos y WHERE y.empresa_id = p_empresa AND lower(btrim(y.nome)) = lower(btrim(x ->> 'nome'))
                    ORDER BY y.ativo DESC NULLS LAST, y.created_at, y.id LIMIT 1);
    INSERT INTO public.cargos (nome, empresa_id, tipo_contrato_padrao, substituicao)
    SELECT btrim(x ->> 'nome'), p_empresa, (x ->> 'vinculo')::public.tipo_contrato, COALESCE(x ->> 'substituicao', 'um')
      FROM jsonb_array_elements(v_cargos) x
     WHERE NOT EXISTS (SELECT 1 FROM public.cargos y WHERE y.empresa_id = p_empresa AND y.ativo AND lower(btrim(y.nome)) = lower(btrim(x ->> 'nome')));
    GET DIAGNOSTICS v_n = ROW_COUNT;
    v_res := jsonb_build_object('cargos_na_lista', jsonb_array_length(v_cargos), 'cargos_novos', v_n);

    DELETE FROM public.cargos_substitutos s USING public.cargos k
     WHERE s.cargo_id = k.id AND k.empresa_id = p_empresa AND k.ativo AND lower(btrim(k.nome)) = ANY (v_nomes_cargo);
    INSERT INTO public.cargos_substitutos (cargo_id, substituto_id, empresa_id, ordem)
    SELECT k.id, z.id, p_empresa, s.n
      FROM jsonb_array_elements(v_cargos) x
      JOIN public.cargos k ON k.empresa_id = p_empresa AND k.ativo AND lower(btrim(k.nome)) = lower(btrim(x ->> 'nome'))
     CROSS JOIN LATERAL jsonb_array_elements_text(COALESCE(x -> 'substitutos', '[]'::jsonb)) WITH ORDINALITY s(nome, n)
      JOIN public.cargos z ON z.empresa_id = p_empresa AND z.ativo AND lower(btrim(z.nome)) = lower(btrim(s.nome));
    GET DIAGNOSTICS v_n = ROW_COUNT;
    v_res := v_res || jsonb_build_object('substitutos', v_n);

    -- departamentos: primeiro existem, depois ganham pai e chefe
    UPDATE public.departamentos d SET ativo = true, uf = x ->> 'uf', cidade = btrim(x ->> 'cidade') FROM jsonb_array_elements(v_deptos) x
     WHERE d.id = (SELECT y.id FROM public.departamentos y WHERE y.empresa_id = p_empresa AND lower(btrim(y.nome)) = lower(btrim(x ->> 'nome'))
                    ORDER BY y.ativo DESC NULLS LAST, y.created_at, y.id LIMIT 1);
    INSERT INTO public.departamentos (nome, empresa_id, uf, cidade)
    SELECT btrim(x ->> 'nome'), p_empresa, x ->> 'uf', btrim(x ->> 'cidade') FROM jsonb_array_elements(v_deptos) x
     WHERE NOT EXISTS (SELECT 1 FROM public.departamentos y WHERE y.empresa_id = p_empresa AND y.ativo AND lower(btrim(y.nome)) = lower(btrim(x ->> 'nome')));
    GET DIAGNOSTICS v_n = ROW_COUNT;
    UPDATE public.departamentos d SET
           departamento_pai_id = (SELECT p.id FROM public.departamentos p WHERE p.empresa_id = p_empresa AND p.ativo AND lower(btrim(p.nome)) = lower(btrim(x ->> 'pai')) LIMIT 1),
           cargo_chefe_id = (SELECT k.id FROM public.cargos k WHERE k.empresa_id = p_empresa AND k.ativo AND lower(btrim(k.nome)) = lower(btrim(x ->> 'chefe')) LIMIT 1)
      FROM jsonb_array_elements(v_deptos) x
     WHERE d.empresa_id = p_empresa AND d.ativo AND lower(btrim(d.nome)) = lower(btrim(x ->> 'nome'));
    -- horario: so mexe em quem a lista traz
    UPDATE public.departamentos d SET
           expediente_dias = (SELECT array_agg(y::smallint ORDER BY y::smallint) FROM jsonb_array_elements_text(x #> '{expediente,dias}') y),
           expediente_entrada = (x #>> '{expediente,entrada}')::time, expediente_saida = (x #>> '{expediente,saida}')::time,
           expediente_intervalo_minutos = (x #>> '{expediente,intervalo}')::smallint
      FROM jsonb_array_elements(v_deptos) x
     WHERE x ? 'expediente' AND d.empresa_id = p_empresa AND d.ativo AND lower(btrim(d.nome)) = lower(btrim(x ->> 'nome'));
    v_res := v_res || jsonb_build_object('departamentos_na_lista', jsonb_array_length(v_deptos), 'departamentos_novos', v_n,
      'sem_chefe', (SELECT COALESCE(jsonb_agg(d.nome ORDER BY d.nome), '[]'::jsonb) FROM public.departamentos d
                     WHERE d.empresa_id = p_empresa AND d.ativo AND d.cargo_chefe_id IS NULL AND lower(btrim(d.nome)) = ANY (v_nomes_depto)));

    -- fora da lista: sem ninguem, inativo; com alguem, continua e aparece no resultado
    UPDATE public.departamentos d SET ativo = false, cargo_chefe_id = NULL
     WHERE d.empresa_id = p_empresa AND d.ativo AND lower(btrim(d.nome)) <> ALL (v_nomes_depto)
       AND NOT EXISTS (SELECT 1 FROM public.colaboradores c WHERE c.empresa_id = p_empresa AND lower(btrim(c.departamento)) = lower(btrim(d.nome))
                          AND public.colaborador_trabalha(c.status, c.metadata));
    GET DIAGNOSTICS v_n = ROW_COUNT;
    v_res := v_res || jsonb_build_object('departamentos_inativos', v_n,
      'departamentos_fora_da_lista_em_uso', (SELECT COALESCE(jsonb_agg(d.nome ORDER BY d.nome), '[]'::jsonb) FROM public.departamentos d
        WHERE d.empresa_id = p_empresa AND d.ativo AND lower(btrim(d.nome)) <> ALL (v_nomes_depto)));
    UPDATE public.cargos k SET ativo = false
     WHERE k.empresa_id = p_empresa AND k.ativo AND lower(btrim(k.nome)) <> ALL (v_nomes_cargo)
       AND NOT EXISTS (SELECT 1 FROM public.colaboradores c WHERE c.empresa_id = p_empresa
                          AND (c.cargo_id = k.id OR (c.cargo_id IS NULL AND lower(btrim(c.cargo)) = lower(btrim(k.nome))))
                          AND public.colaborador_trabalha(c.status, c.metadata));
    GET DIAGNOSTICS v_n = ROW_COUNT;
    v_res := v_res || jsonb_build_object('cargos_inativos', v_n,
      'cargos_fora_da_lista_em_uso', (SELECT COALESCE(jsonb_agg(k.nome ORDER BY k.nome), '[]'::jsonb) FROM public.cargos k
        WHERE k.empresa_id = p_empresa AND k.ativo AND lower(btrim(k.nome)) <> ALL (v_nomes_cargo)));

    INSERT INTO public.departamentos_de_para (empresa_id, origem, nome_origem, departamento_id)
    SELECT p_empresa, btrim(x ->> 'origem'), btrim(x ->> 'nome'), d.id FROM jsonb_array_elements(v_para) x
      JOIN public.departamentos d ON d.empresa_id = p_empresa AND d.ativo AND lower(btrim(d.nome)) = lower(btrim(x ->> 'departamento'))
    ON CONFLICT (empresa_id, lower(origem), lower(btrim(nome_origem))) DO UPDATE SET departamento_id = EXCLUDED.departamento_id;
    GET DIAGNOSTICS v_n = ROW_COUNT;
    v_res := v_res || jsonb_build_object('de_para', v_n);

    INSERT INTO public.comissao_destinos (empresa_id, tipo_contrato, destino) SELECT p_empresa, x.key, x.value FROM jsonb_each_text(v_destinos) x
    ON CONFLICT (empresa_id, tipo_contrato) DO UPDATE SET destino = EXCLUDED.destino WHERE comissao_destinos.destino IS DISTINCT FROM EXCLUDED.destino;
    GET DIAGNOSTICS v_n = ROW_COUNT;
    v_res := v_res || jsonb_build_object('destinos_novos_ou_mudados', v_n);

    IF NOT COALESCE(p_gravar, false) THEN
      RAISE EXCEPTION USING ERRCODE = 'P0E01', MESSAGE = 'ensaio';
    END IF;
  EXCEPTION WHEN SQLSTATE 'P0E01' THEN
    NULL;  -- ensaio: o bloco inteiro foi desfeito; o resultado conta o que seria feito
  END;
  RETURN jsonb_build_object('gravado', COALESCE(p_gravar, false), 'problemas', '[]'::jsonb) || v_res;
END
$function$
