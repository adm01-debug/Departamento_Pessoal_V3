CREATE OR REPLACE FUNCTION public.qa154_encerrar_empresa(p_empresa_id uuid, p_motivo text, p_user_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  _uid uuid := COALESCE(p_user_id, auth.uid());
  _razao text;
  _ja_encerrada timestamptz;
  _ativas int;
  _revogados int;
  _agora timestamptz := now();
BEGIN
  IF _uid IS NOT NULL AND NOT public.is_admin(_uid) THEN
    RAISE EXCEPTION 'QA-154: apenas administradores podem encerrar empresas'
      USING ERRCODE = '42501';
  END IF;

  -- Trava a linha: dois encerramentos simultaneos da mesma empresa nao podem
  -- revogar vinculo duas vezes nem gravar auditoria em dobro.
  SELECT razao_social, encerrada_em
    INTO _razao, _ja_encerrada
    FROM public.empresas
   WHERE id = p_empresa_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'QA-154: empresa % nao encontrada', p_empresa_id
      USING ERRCODE = 'P0002';
  END IF;

  IF _ja_encerrada IS NOT NULL THEN
    RAISE EXCEPTION 'QA-154: empresa % ja encerrada em %', p_empresa_id, _ja_encerrada
      USING ERRCODE = 'P0001';
  END IF;

  SELECT count(*) INTO _ativas
    FROM public.empresas
   WHERE COALESCE(ativa, true)
     AND encerrada_em IS NULL
     AND id <> p_empresa_id;

  IF _ativas = 0 THEN
    RAISE EXCEPTION 'QA-154: % e a unica empresa ativa — encerrar deixaria o sistema sem empresa utilizavel', _razao
      USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.empresas
     SET ativa = false,
         encerrada_em = _agora,
         encerrada_motivo = NULLIF(btrim(COALESCE(p_motivo, '')), ''),
         encerrada_por = _uid,
         updated_at = _agora
   WHERE id = p_empresa_id;

  INSERT INTO public.user_empresas_arquivo
    (vinculo_id, user_id, empresa_id, is_default, vinculo_criado_em, motivo, arquivado_por, arquivado_em)
  SELECT ue.id, ue.user_id, ue.empresa_id, ue.is_default, ue.created_at, 'empresa encerrada', _uid, _agora
    FROM public.user_empresas AS ue
   WHERE ue.empresa_id = p_empresa_id;

  DELETE FROM public.user_empresas WHERE empresa_id = p_empresa_id;
  GET DIAGNOSTICS _revogados = ROW_COUNT;

  INSERT INTO public.audit_log (tabela, registro_id, acao, user_id, dados_novos)
  VALUES (
    'empresas',
    p_empresa_id,
    'STATUS_CHANGE',
    _uid,
    jsonb_build_object(
      'evento', 'EMPRESA_ENCERRADA',
      'razao_social', _razao,
      'motivo', NULLIF(btrim(COALESCE(p_motivo, '')), ''),
      'vinculos_revogados', _revogados,
      'qa154', 'encerramento_arquivamento'
    )
  );

  RETURN jsonb_build_object(
    'ok', true,
    'encerrada_em', _agora,
    'vinculos_revogados', _revogados
  );
END
$function$
