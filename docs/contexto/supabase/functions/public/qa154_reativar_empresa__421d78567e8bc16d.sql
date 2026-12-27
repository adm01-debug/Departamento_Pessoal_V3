CREATE OR REPLACE FUNCTION public.qa154_reativar_empresa(p_empresa_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_encerrada timestamptz;
  v_arquivado timestamptz;
  v_antes integer;
  v_pendentes integer;
BEGIN
  IF NOT coalesce(public.is_admin(v_uid), false) THEN
    RAISE EXCEPTION 'QA-154: apenas administradores podem reativar empresas' USING ERRCODE = '42501';
  END IF;

  SELECT encerrada_em INTO v_encerrada FROM public.empresas WHERE id = p_empresa_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'QA-154: empresa % nao encontrada', p_empresa_id USING ERRCODE = 'P0002';
  END IF;

  v_arquivado := coalesce(v_encerrada,
    (SELECT max(a.arquivado_em) FROM public.user_empresas_arquivo a WHERE a.empresa_id = p_empresa_id));
  SELECT count(*) INTO v_antes FROM public.user_empresas_arquivo a
   WHERE a.empresa_id = p_empresa_id AND a.arquivado_em = v_arquivado AND a.devolvido_em IS NULL;

  IF v_encerrada IS NOT NULL THEN
    -- o gatilho acima devolve os vinculos
    UPDATE public.empresas
       SET ativa = true, encerrada_em = NULL, encerrada_motivo = NULL, encerrada_por = NULL, updated_at = now()
     WHERE id = p_empresa_id;
  ELSIF v_antes = 0 THEN
    RAISE EXCEPTION 'QA-154: empresa % nao esta encerrada', p_empresa_id USING ERRCODE = 'P0001';
  ELSE
    PERFORM public.fn_devolver_vinculos_empresa(p_empresa_id, v_arquivado);
  END IF;

  SELECT count(*) INTO v_pendentes FROM public.user_empresas_arquivo a
   WHERE a.empresa_id = p_empresa_id AND a.arquivado_em = v_arquivado AND a.devolvido_em IS NULL;

  INSERT INTO public.audit_log (tabela, registro_id, acao, user_id, empresa_id, dados_novos)
  VALUES ('empresas', p_empresa_id, 'STATUS_CHANGE', v_uid, p_empresa_id, jsonb_build_object(
    'evento', 'EMPRESA_REATIVADA', 'encerrada_em', v_arquivado,
    'vinculos_devolvidos', v_antes - v_pendentes, 'vinculos_no_arquivo', v_pendentes));

  RETURN jsonb_build_object('ok', true, 'vinculos_devolvidos', v_antes - v_pendentes, 'vinculos_no_arquivo', v_pendentes);
END
$function$
