CREATE OR REPLACE FUNCTION public.colaborador_conferencia_resolver(_conferencia_id uuid, _origem text, _valor text DEFAULT NULL::text, _observacao text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  v_conf public.colaboradores_conferencia%ROWTYPE;
  v_valor text;
  v_aplicado boolean := false;
  v_situacao text;
  v_saida text;
BEGIN
  SELECT * INTO v_conf FROM public.colaboradores_conferencia WHERE id = _conferencia_id FOR UPDATE;
  IF NOT coalesce(public.pode_gerir_rh(v_conf.empresa_id), false) THEN
    RAISE EXCEPTION 'so o RH confere cadastro' USING ERRCODE = '42501';
  END IF;
  IF v_conf.situacao <> 'pendente' THEN
    RAISE EXCEPTION 'esta conferencia ja foi resolvida' USING ERRCODE = '22023';
  END IF;

  IF _origem = 'outro' THEN
    v_valor := NULLIF(btrim(_valor), '');
    IF v_valor IS NULL THEN
      RAISE EXCEPTION 'informe o valor escolhido' USING ERRCODE = '22023';
    END IF;
  ELSIF v_conf.valores ? _origem THEN
    v_valor := NULLIF(btrim(v_conf.valores ->> _origem), '');
    IF v_valor IS NULL THEN
      RAISE EXCEPTION 'esta origem nao tem valor: escolha outra' USING ERRCODE = '22023';
    END IF;
  ELSE
    RAISE EXCEPTION 'origem desconhecida nesta conferencia' USING ERRCODE = '22023';
  END IF;

  SELECT c.status::text, c.data_desligamento::text INTO v_situacao, v_saida
    FROM public.colaboradores c WHERE c.id = v_conf.colaborador_id FOR UPDATE;

  IF _origem <> 'dp' AND v_conf.campo = 'data_desligamento' AND v_situacao <> 'desligado' THEN
    RAISE EXCEPTION 'resolva antes a situacao desta pessoa' USING ERRCODE = '22023';

  ELSIF _origem <> 'dp' AND v_conf.campo = 'status' THEN
    IF v_situacao = 'desligado' THEN
      RAISE EXCEPTION 'pessoa desligada: use a recontratacao' USING ERRCODE = '22023';
    ELSIF v_valor = 'desligado' THEN
      v_saida := COALESCE((SELECT NULLIF(f.valores ->> _origem, '') FROM public.colaboradores_conferencia f
                            WHERE f.colaborador_id = v_conf.colaborador_id AND f.campo = 'data_desligamento'
                              AND f.situacao = 'pendente'), v_saida);
      IF v_saida IS NULL OR NOT public.carga_valor_aceito('public.colaboradores', 'data_desligamento', v_saida) THEN
        RAISE EXCEPTION 'sem data de desligamento: desligue pela tela de desligamentos' USING ERRCODE = '22023';
      END IF;
      UPDATE public.colaboradores SET status = 'desligado', data_desligamento = v_saida::date WHERE id = v_conf.colaborador_id;
      UPDATE public.colaboradores_conferencia
         SET situacao = 'resolvida', origem_escolhida = _origem, valor_escolhido = v_saida,
             escolhido_por = auth.uid(), escolhido_em = now(),
             escolhido_por_email = (SELECT u.email FROM auth.users u WHERE u.id = auth.uid())
       WHERE colaborador_id = v_conf.colaborador_id AND campo = 'data_desligamento' AND situacao = 'pendente';
    ELSIF v_valor IN ('ativo', 'ferias', 'afastado') THEN
      UPDATE public.colaboradores SET status = v_valor::public.status_colaborador WHERE id = v_conf.colaborador_id;
    ELSE
      RAISE EXCEPTION 'valor invalido para este campo' USING ERRCODE = '22023';
    END IF;
    v_aplicado := true;

  ELSIF _origem <> 'dp' AND v_conf.campo = 'supervisor_id' THEN
    IF v_valor = v_conf.colaborador_id::text OR NOT EXISTS (
         SELECT 1 FROM public.colaboradores g WHERE g.id::text = v_valor AND g.empresa_id = v_conf.empresa_id) THEN
      RAISE EXCEPTION 'gestor invalido' USING ERRCODE = '22023';
    END IF;
    UPDATE public.colaboradores SET supervisor_id = v_valor::uuid WHERE id = v_conf.colaborador_id;
    v_aplicado := true;

  ELSIF _origem <> 'dp' AND public.colaborador_campo_preenchivel(v_conf.campo) THEN
    IF v_conf.campo IN ('cpf', 'pis_pasep') THEN
      v_valor := regexp_replace(v_valor, '\D', '', 'g');
    END IF;
    IF NOT public.carga_valor_aceito('public.colaboradores', v_conf.campo, v_valor) THEN
      RAISE EXCEPTION 'valor invalido para este campo' USING ERRCODE = '22023';
    END IF;
    EXECUTE format(
      'UPDATE public.colaboradores c SET %1$I = r.%1$I
         FROM jsonb_populate_record(NULL::public.colaboradores, $1) r
        WHERE c.id = $2 AND c.%1$I IS DISTINCT FROM r.%1$I', v_conf.campo)
      USING jsonb_build_object(v_conf.campo, v_valor), v_conf.colaborador_id;
    v_aplicado := true;
  END IF;

  UPDATE public.colaboradores_conferencia
     SET situacao = 'resolvida', origem_escolhida = _origem, valor_escolhido = v_valor,
         escolhido_por = auth.uid(), escolhido_em = now(),
         escolhido_por_email = (SELECT u.email FROM auth.users u WHERE u.id = auth.uid()),
         observacao = NULLIF(btrim(_observacao), '')
   WHERE id = _conferencia_id;

  RETURN jsonb_build_object('campo', v_conf.campo, 'aplicado_no_cadastro', v_aplicado);
END
$function$
