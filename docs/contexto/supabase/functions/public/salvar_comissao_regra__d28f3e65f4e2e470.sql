CREATE OR REPLACE FUNCTION public.salvar_comissao_regra(_empresa_id uuid, _escopo text, _alvo_id uuid, _percentual numeric, _inicio date, _motivo text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  v_id uuid := gen_random_uuid();
  v_email text;
BEGIN
  IF NOT coalesce(public.comissao_pode_ajustar(_empresa_id), false) THEN
    RAISE EXCEPTION 'sem permissao para ajustar comissao' USING ERRCODE = '42501';
  END IF;
  IF _percentual IS NULL OR _percentual < 0 OR _percentual > 100 THEN
    RAISE EXCEPTION 'percentual deve estar entre 0 e 100' USING ERRCODE = '22023';
  END IF;
  IF _inicio IS NULL OR _alvo_id IS NULL THEN
    RAISE EXCEPTION 'alvo e inicio da vigencia sao obrigatorios' USING ERRCODE = '22023';
  END IF;
  IF _inicio < public.comissao_primeiro_dia_ajustavel() THEN
    RAISE EXCEPTION 'a regra nao pode comecar antes do primeiro dia deste mes' USING ERRCODE = '22023';
  END IF;
  IF NOT coalesce(CASE _escopo
       WHEN 'cargo' THEN EXISTS (SELECT 1 FROM public.cargos c WHERE c.id = _alvo_id AND c.empresa_id = _empresa_id)
       WHEN 'colaborador' THEN EXISTS (SELECT 1 FROM public.colaboradores c WHERE c.id = _alvo_id AND c.empresa_id = _empresa_id)
     END, false) THEN
    RAISE EXCEPTION 'cargo ou colaborador nao encontrado nesta empresa' USING ERRCODE = '22023';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('comissao:' || _empresa_id::text || _alvo_id::text, 0));

  IF EXISTS (
    SELECT 1 FROM public.comissao_regras r
     WHERE r.empresa_id = _empresa_id AND COALESCE(r.colaborador_id, r.cargo_id) = _alvo_id
       AND r.arquivado_em IS NULL
       AND (r.vigencia_inicio >= _inicio OR r.vigencia_fim >= _inicio)
  ) THEN
    RAISE EXCEPTION 'ja existe regra para este periodo: escolha um inicio posterior ou cancele a regra'
      USING ERRCODE = '22023';
  END IF;

  SELECT u.email INTO v_email FROM auth.users u WHERE u.id = auth.uid();

  -- Encerra a regra em aberto na vespera da nova (vinculo conferido no commit).
  UPDATE public.comissao_regras r
     SET vigencia_fim = _inicio - 1, encerrado_por = auth.uid(), encerrado_por_email = v_email, encerrado_em = now(),
         encerrada_por_regra_id = v_id
   WHERE r.empresa_id = _empresa_id AND COALESCE(r.colaborador_id, r.cargo_id) = _alvo_id
     AND r.arquivado_em IS NULL AND r.vigencia_fim IS NULL;

  INSERT INTO public.comissao_regras
    (id, empresa_id, escopo, cargo_id, colaborador_id, percentual, vigencia_inicio, motivo, criado_por, criado_por_email)
  VALUES (v_id, _empresa_id, _escopo,
          CASE WHEN _escopo = 'cargo' THEN _alvo_id END,
          CASE WHEN _escopo = 'colaborador' THEN _alvo_id END,
          _percentual, _inicio, nullif(btrim(_motivo), ''), auth.uid(), v_email);

  RETURN v_id;
END
$function$
