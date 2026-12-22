CREATE OR REPLACE FUNCTION public.autorizar_comissao_percentual(_empresa_id uuid, _email text, _autorizar boolean DEFAULT true)
 RETURNS TABLE(autorizado_user_id uuid, autorizado_user_email text, autorizado boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  v_uid    uuid := auth.uid();
  v_target uuid;
  v_email  text := lower(btrim(coalesce(_email, '')));
BEGIN
  IF _empresa_id IS NULL OR v_email = '' THEN
    RAISE EXCEPTION 'empresa e email obrigatorios' USING ERRCODE = '22023';
  END IF;
  IF NOT public.is_admin(v_uid) THEN
    RAISE EXCEPTION 'somente admin concede a permissao de ajuste de comissao'
      USING ERRCODE = '42501';
  END IF;

  SELECT u.id INTO v_target FROM auth.users u WHERE lower(u.email) = v_email;
  IF v_target IS NULL THEN
    RAISE EXCEPTION 'usuario nao encontrado: %', v_email USING ERRCODE = 'P0002';
  END IF;

  IF _autorizar THEN
    INSERT INTO public.comissao_percentual_autorizados
      (empresa_id, user_id, user_email, concedido_por, revogado_em)
    VALUES (_empresa_id, v_target, v_email, v_uid, NULL)
    ON CONFLICT (empresa_id, user_id)
    DO UPDATE SET revogado_em = NULL,
                  user_email = EXCLUDED.user_email,
                  concedido_por = EXCLUDED.concedido_por,
                  created_at = now();
  ELSE
    UPDATE public.comissao_percentual_autorizados a
       SET revogado_em = now()
     WHERE a.empresa_id = _empresa_id AND a.user_id = v_target;
  END IF;

  RETURN QUERY SELECT v_target, v_email, _autorizar;
END;
$function$
