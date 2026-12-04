-- Etapa 317 do plano de QA (docs/qa/04-PLANO.md, achado CEN-37).
--
-- A prova de que o colaborador tomou ciencia da advertencia podia ser forjada
-- por quem a assinava: a RPC publica aceitava `p_ip` do cliente, punha esse
-- valor no hash da assinatura e o gravava em `ip_address`. Como a funcao e
-- concedida a `anon`, qualquer script selava uma evidencia com o endereco que
-- escolhesse.
--
-- Correcao: mesma regra de `contrato_assinar_por_token`. `p_ip` so e honrado
-- quando o chamador e `service_role`; nos demais casos o IP vem do elemento
-- mais a direita do `x-forwarded-for`, que e o que o gateway anexa (e portanto
-- nao e forjavel pelo cliente).
--
-- A ASSINATURA NAO MUDA (mesma lista e ordem de parametros): mudar criaria
-- overload e quebraria o front e o cache de schema do PostgREST. O parametro
-- continua existindo, apenas ignorado para chamador nao privilegiado.
--
-- NOTA PARA A PR: o hash passa a ser composto com o IP do gateway. Assinaturas
-- antigas continuam validas pelo valor ja gravado em `assinatura_hash`; elas
-- nao sao recalculaveis com a regra nova, e recalcular seria falsificar
-- evidencia. Nada e recalculado por esta migration.
--
-- O corpo abaixo reproduz a definicao VIVA em producao (conferida por
-- pg_get_functiondef antes desta migration), trocando apenas p_ip por v_ip.

CREATE OR REPLACE FUNCTION public.medida_registrar_ciencia_publica(
  p_token text,
  p_acao text,
  p_motivo_recusa text DEFAULT NULL::text,
  p_ip text DEFAULT NULL::text,
  p_user_agent text DEFAULT NULL::text,
  p_geo jsonb DEFAULT NULL::jsonb
)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'extensions'
AS $function$
DECLARE
  v_tok RECORD;
  v_hash TEXT;
  v_ip INET;
  v_jwt_role TEXT;
  v_xff TEXT;
BEGIN
  IF p_acao NOT IN ('ciencia','recusa') THEN
    RAISE EXCEPTION 'Ação inválida';
  END IF;

  -- IP confiavel: p_ip so para service_role; os demais usam o rightmost XFF
  -- anexado pelo gateway. Sem cabecalho, fica NULL — evidencia sem IP e melhor
  -- que evidencia com IP escolhido pelo signatario.
  BEGIN
    v_jwt_role := current_setting('request.jwt.claims', true)::jsonb ->> 'role';
  EXCEPTION WHEN OTHERS THEN
    v_jwt_role := NULL;
  END;

  IF current_user = 'service_role' OR v_jwt_role = 'service_role' THEN
    v_ip := NULLIF(btrim(p_ip), '')::inet;
  ELSE
    BEGIN
      v_xff := current_setting('request.headers', true)::jsonb ->> 'x-forwarded-for';
    EXCEPTION WHEN OTHERS THEN
      v_xff := NULL;
    END;
    BEGIN
      v_ip := NULLIF(btrim(split_part(v_xff, ',', -1)), '')::inet;
    EXCEPTION WHEN OTHERS THEN
      v_ip := NULL;
    END;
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
    v_tok.token || '|' || p_acao || '|' || coalesce(p_motivo_recusa,'') || '|' || now()::text || '|' || coalesce(v_ip::text,''),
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
    jsonb_build_object('token_id', v_tok.id, 'ip', v_ip, 'user_agent', p_user_agent,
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
END;
$function$;
