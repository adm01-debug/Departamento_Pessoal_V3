CREATE OR REPLACE FUNCTION public.salvar_comissao_percentual(_empresa_id uuid, _papel text, _percentual numeric)
 RETURNS TABLE(papel text, percentual numeric, percentual_anterior numeric)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  v_papel text := lower(btrim(coalesce(_papel, 'padrao')));
  v_nome  text;
  v_antes numeric;
  v_email text;
  v_uid   uuid := auth.uid();
BEGIN
  IF _empresa_id IS NULL THEN
    RAISE EXCEPTION 'empresa obrigatoria' USING ERRCODE = '22023';
  END IF;
  IF v_papel !~ '^[a-z_]{2,40}$' THEN
    RAISE EXCEPTION 'papel invalido: %', _papel USING ERRCODE = '22023';
  END IF;
  IF v_papel <> 'padrao' THEN
    RAISE EXCEPTION 'percentual por cargo ou por pessoa e regra com vigencia: use salvar_comissao_regra'
      USING ERRCODE = '22023';
  END IF;
  IF _percentual IS NULL OR _percentual < 0 OR _percentual > 100 THEN
    RAISE EXCEPTION 'percentual deve estar entre 0 e 100' USING ERRCODE = '22023';
  END IF;
  IF NOT public.comissao_pode_ajustar(_empresa_id) THEN
    RAISE EXCEPTION 'somente a Diretora Financeira ajusta o percentual de comissao'
      USING ERRCODE = '42501';
  END IF;

  v_nome := CASE WHEN v_papel = 'padrao'
                 THEN 'comissao.percentual_padrao'
                 ELSE 'comissao.percentual.' || v_papel END;

  SELECT nullif(p.valor, '')::numeric
    INTO v_antes
    FROM public.parametros_sistema p
   WHERE p.empresa_id = _empresa_id AND p.nome = v_nome;

  IF v_antes IS NOT NULL AND v_antes = _percentual THEN
    RETURN QUERY SELECT v_papel, v_antes, v_antes;
    RETURN;
  END IF;

  INSERT INTO public.parametros_sistema (empresa_id, nome, valor, tipo_dado)
  VALUES (_empresa_id, v_nome, trim(to_char(_percentual, 'FM999990.999')), 'number')
  ON CONFLICT (empresa_id, nome)
  DO UPDATE SET valor = EXCLUDED.valor, updated_at = now();

  SELECT u.email INTO v_email FROM auth.users u WHERE u.id = v_uid;

  INSERT INTO public.comissao_percentual_historico
    (empresa_id, papel, percentual_anterior, percentual_novo, usuario_id, usuario_email)
  VALUES (_empresa_id, v_papel, v_antes, _percentual, v_uid, v_email);

  RETURN QUERY SELECT v_papel, _percentual, v_antes;
END;
$function$
