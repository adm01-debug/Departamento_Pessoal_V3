CREATE OR REPLACE FUNCTION public.verificar_pin_quiosque(p_colaborador_id uuid, p_pin text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'extensions', 'pg_temp'
AS $function$
DECLARE
  v_row public.colaboradores_pin%ROWTYPE;
  v_uid uuid := auth.uid();
  v_empresa_id uuid;
  v_origem text;
  v_tent public.colaboradores_pin_origem%ROWTYPE;
  v_origens_bloqueadas integer;
  v_ok boolean;
BEGIN
  -- Escopo por empresa: so quando ha sessao. Chamada sem sessao (bridge)
  -- segue protegida apenas pelo lockout por origem.
  IF v_uid IS NOT NULL THEN
    SELECT c.empresa_id INTO v_empresa_id FROM public.colaboradores c WHERE c.id = p_colaborador_id;
    IF v_empresa_id IS NULL
       OR NOT EXISTS (
         SELECT 1 FROM public.get_user_empresas(v_uid) ue WHERE ue = v_empresa_id
       ) THEN
      RAISE EXCEPTION 'SEM_ACESSO_AO_COLABORADOR' USING ERRCODE = 'P0001';
    END IF;
  END IF;

  SELECT * INTO v_row FROM public.colaboradores_pin WHERE colaborador_id = p_colaborador_id;
  IF NOT FOUND THEN
    RETURN false;
  END IF;

  IF v_row.locked_until IS NOT NULL AND v_row.locked_until > now() THEN
    RAISE EXCEPTION 'PIN_BLOQUEADO' USING ERRCODE = 'P0001';
  END IF;

  -- Identidade da origem. Sem sessao, o hash do PIN apresentado agrupa as
  -- tentativas da mesma "senha tentada" -- nunca da o PIN a quem le a tabela.
  v_origem := COALESCE(v_uid::text, 'anon:' || encode(digest(p_pin, 'sha256'), 'hex'));

  SELECT * INTO v_tent
    FROM public.colaboradores_pin_origem
   WHERE colaborador_id = p_colaborador_id AND origem = v_origem;

  IF FOUND AND v_tent.locked_until IS NOT NULL AND v_tent.locked_until > now() THEN
    RAISE EXCEPTION 'PIN_BLOQUEADO' USING ERRCODE = 'P0001';
  END IF;

  v_ok := (crypt(p_pin, v_row.pin_hash) = v_row.pin_hash);

  IF v_ok THEN
    UPDATE public.colaboradores_pin
      SET failed_attempts = 0, locked_until = NULL, conferido_por = v_uid, conferido_em = now()
      WHERE colaborador_id = p_colaborador_id;
    DELETE FROM public.colaboradores_pin_origem WHERE colaborador_id = p_colaborador_id;
    RETURN true;
  END IF;

  INSERT INTO public.colaboradores_pin_origem AS t (colaborador_id, origem, failed_attempts, locked_until)
  VALUES (
    p_colaborador_id,
    v_origem,
    1,
    CASE WHEN 1 >= 5 THEN now() + interval '5 minutes' ELSE NULL END
  )
  ON CONFLICT (colaborador_id, origem) DO UPDATE
    SET failed_attempts = t.failed_attempts + 1,
        locked_until = CASE WHEN t.failed_attempts + 1 >= 5
                            THEN now() + interval '5 minutes' ELSE NULL END,
        updated_at = now();

  -- Lockout global so quando varias origens distintas ja erraram 5 vezes:
  -- uma unica origem mal-intencionada nao consegue travar o colaborador.
  SELECT count(*) INTO v_origens_bloqueadas
    FROM public.colaboradores_pin_origem
   WHERE colaborador_id = p_colaborador_id
     AND failed_attempts >= 5;

  UPDATE public.colaboradores_pin
    SET failed_attempts = v_origens_bloqueadas,
        locked_until = CASE WHEN v_origens_bloqueadas >= 5
                            THEN now() + interval '5 minutes' ELSE NULL END
    WHERE colaborador_id = p_colaborador_id;

  RETURN false;
END;
$function$
