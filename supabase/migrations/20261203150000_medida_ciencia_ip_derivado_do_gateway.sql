-- Etapa 317 (docs/qa/04-PLANO.md) — derivar do gateway o IP da evidência de
-- ciência da medida disciplinar, em vez de aceitá-lo do cliente.
--
-- Antes: public.medida_registrar_ciencia_publica recebia p_ip do chamador,
-- entrava no hash da assinatura e virava ip_address — e a RPC é executável por
-- anon. Quem assinasse escolhia o próprio "endereço de prova". Mesmo bug que a
-- 20261005160000 corrigiu em contrato_assinar_por_token; aqui aplicamos o
-- mesmo padrão: honra p_ip só para service_role, senão deriva do elemento mais
-- à direita do x-forwarded-for que o gateway anexa.
--
-- O front (src/pages/CienciaMedidaPage.tsx:145-150) já não envia p_ip, então
-- nenhum chamador legítimo perde comportamento. A assinatura da função não
-- muda: só o valor efetivamente usado (IP derivado, hash e coluna) e o log.
--
-- Idempotente: CREATE OR REPLACE, sem DDL de estrutura e sem tocar dados.

CREATE OR REPLACE FUNCTION public.medida_registrar_ciencia_publica(
  p_token TEXT,
  p_acao TEXT,
  p_motivo_recusa TEXT DEFAULT NULL,
  p_ip TEXT DEFAULT NULL,
  p_user_agent TEXT DEFAULT NULL,
  p_geo JSONB DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  v_tok RECORD;
  v_hash TEXT;
  v_ip TEXT;
  v_xff TEXT;
  v_jwt_role TEXT;
BEGIN
  IF p_acao NOT IN ('ciencia','recusa') THEN
    RAISE EXCEPTION 'Ação inválida';
  END IF;

  -- IP confiável: p_ip só é honrado para service_role. Para anon/authenticated
  -- vale o rightmost XFF, que é o elemento anexado pelo gateway (o restante da
  -- cadeia pode ser forjado pelo cliente).
  BEGIN
    v_jwt_role := current_setting('request.jwt.claims', true)::jsonb ->> 'role';
  EXCEPTION WHEN OTHERS THEN
    v_jwt_role := NULL;
  END;
  IF current_user = 'service_role' OR v_jwt_role = 'service_role' THEN
    v_ip := NULLIF(btrim(p_ip), '');
  ELSE
    BEGIN
      v_xff := current_setting('request.headers', true)::jsonb ->> 'x-forwarded-for';
    EXCEPTION WHEN OTHERS THEN
      v_xff := NULL;
    END;
    v_ip := NULLIF(btrim(split_part(v_xff, ',', -1)), '');
    IF v_ip IS NOT NULL AND v_ip !~ '^[0-9A-Fa-f:.]+$' THEN
      -- Cabeçalho inesperado não pode virar texto livre dentro da evidência.
      v_ip := NULL;
    END IF;
  END IF;

  SELECT * INTO v_tok FROM public.medidas_ciencia_tokens
  WHERE token = p_token AND used_at IS NULL AND expires_at > now()
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Token inválido ou expirado');
  END IF;

  IF p_acao = 'recusa' AND (p_motivo_recusa IS NULL OR length(trim(p_motivo_recusa)) < 10) THEN
    RETURN jsonb_build_object('success', false, 'error', 'Motivo de recusa obrigatório (mín. 10 caracteres)');
  END IF;

  v_hash := encode(digest(
    v_tok.token || '|' || p_acao || '|' || coalesce(p_motivo_recusa,'') || '|' || now()::text || '|' || coalesce(v_ip,''),
    'sha256'
  ), 'hex');

  UPDATE public.medidas_ciencia_tokens
  SET used_at = now(),
      acao = p_acao,
      motivo_recusa = p_motivo_recusa,
      ip_address = v_ip,
      user_agent = p_user_agent,
      geolocation = p_geo,
      assinatura_hash = v_hash
  WHERE id = v_tok.id;

  UPDATE public.medidas_disciplinares
  SET colaborador_ciente = (p_acao = 'ciencia'),
      recusa_assinatura = (p_acao = 'recusa'),
      motivo_recusa = CASE WHEN p_acao = 'recusa' THEN p_motivo_recusa ELSE motivo_recusa END,
      data_ciencia = now(),
      assinado_em = CASE WHEN p_acao = 'ciencia' THEN now() ELSE assinado_em END,
      updated_at = now()
  WHERE id = v_tok.medida_id;

  INSERT INTO public.medidas_disciplinares_workflow_log
    (medida_id, empresa_id, acao, executado_por, detalhes)
  VALUES (
    v_tok.medida_id, v_tok.empresa_id,
    'ciencia_' || p_acao,
    NULL,
    jsonb_build_object('token_id', v_tok.id, 'ip', v_ip, 'ip_origem',
                       CASE WHEN current_user = 'service_role' OR v_jwt_role = 'service_role'
                            THEN 'parametro' ELSE 'gateway' END,
                       'user_agent', p_user_agent,
                       'hash', v_hash, 'motivo_recusa', p_motivo_recusa)
  );

  INSERT INTO public.notificacoes (user_id, empresa_id, titulo, mensagem, tipo, link)
  SELECT ue.user_id, v_tok.empresa_id,
         CASE WHEN p_acao='ciencia' THEN 'Ciência registrada' ELSE 'Recusa de assinatura registrada' END,
         'Colaborador ' || p_acao || ' via ciência digital.',
         CASE WHEN p_acao='ciencia' THEN 'info' ELSE 'warning' END,
         '/medidas-disciplinares?id=' || v_tok.medida_id
  FROM public.user_empresas ue
  JOIN public.user_roles ur ON ur.user_id = ue.user_id
  WHERE ue.empresa_id = v_tok.empresa_id AND ur.role IN ('admin','rh');

  RETURN jsonb_build_object('success', true, 'acao', p_acao, 'hash', v_hash, 'registrado_em', now());
END; $$;