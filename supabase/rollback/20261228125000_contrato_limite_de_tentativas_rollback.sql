-- Desfaz a 20261228125000: assinatura e leitura do contrato voltam ao corpo da 20261228120000, sem o limite de CPF errado.
-- A coluna erros_cpf fica: guarda a contagem de cada link. Link ja bloqueado volta a aceitar tentativa.
-- Transacao obrigatoria: a recusa (RAISE EXCEPTION) cancela tudo; sem isto o psql seguia
-- e executava os comandos seguintes. Rodar com: psql -v ON_ERROR_STOP=1 --single-transaction
\set ON_ERROR_STOP on
BEGIN;

CREATE OR REPLACE FUNCTION public.contrato_assinar_por_token(p_token text, p_cpf text, p_nome_completo text, p_ip inet DEFAULT NULL::inet, p_user_agent text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'extensions', 'pg_temp'
AS $function$
DECLARE
  v_hash TEXT;
  v_tok RECORD;
  v_assinatura_hash TEXT;
  v_cpf_limpo TEXT;
  v_ip INET;
  v_xff TEXT;
  v_jwt_role TEXT;
BEGIN
  IF p_token IS NULL OR length(p_token) < 16 THEN RAISE EXCEPTION 'Token inválido'; END IF;
  IF p_nome_completo IS NULL OR length(trim(p_nome_completo)) < 5 THEN
    RAISE EXCEPTION 'Nome completo obrigatório';
  END IF;

  v_cpf_limpo := regexp_replace(COALESCE(p_cpf,''), '\D', '', 'g');
  IF length(v_cpf_limpo) <> 11 THEN RAISE EXCEPTION 'CPF inválido'; END IF;

  -- IP confiável: p_ip só é honrado para service_role; demais callers usam o
  -- rightmost XFF do gateway (elemento que o gateway anexa — não forjável).
  BEGIN
    v_jwt_role := current_setting('request.jwt.claims', true)::jsonb ->> 'role';
  EXCEPTION WHEN OTHERS THEN
    v_jwt_role := NULL;
  END;
  IF current_user = 'service_role' OR v_jwt_role = 'service_role' THEN
    v_ip := p_ip;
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

  v_hash := encode(digest(p_token, 'sha256'), 'hex');

  SELECT * INTO v_tok FROM public.contrato_assinatura_tokens
  WHERE token_hash = v_hash FOR UPDATE;

  IF v_tok IS NULL THEN RAISE EXCEPTION 'Token não encontrado'; END IF;
  IF v_tok.revogado_em IS NOT NULL THEN RAISE EXCEPTION 'Token revogado'; END IF;
  IF v_tok.usado_em IS NOT NULL THEN RAISE EXCEPTION 'Token já utilizado'; END IF;
  IF v_tok.expira_em < now() THEN RAISE EXCEPTION 'Token expirado'; END IF;

  IF v_tok.cpf_esperado IS NOT NULL
    AND regexp_replace(v_tok.cpf_esperado, '\D', '', 'g') <> v_cpf_limpo THEN
    RAISE EXCEPTION 'CPF não confere com o destinatário';
  END IF;

  -- Hash de assinatura: contrato_sha256 + cpf + nome + timestamp + ip
  v_assinatura_hash := encode(digest(
    COALESCE((SELECT sha256 FROM public.contratos_gerados WHERE id = v_tok.contrato_id),'') ||
    v_cpf_limpo || upper(trim(p_nome_completo)) ||
    now()::text || COALESCE(v_ip::text,''),
    'sha256'
  ), 'hex');

  UPDATE public.contrato_assinatura_tokens
  SET usado_em = now(),
      assinado_ip = v_ip,
      assinado_ua = p_user_agent,
      assinatura_hash = v_assinatura_hash
  WHERE id = v_tok.id;

  UPDATE public.contratos_gerados
  SET status = 'assinado',
      assinado_em = now(),
      assinatura_metadata = jsonb_build_object(
        'cpf', v_cpf_limpo,
        'nome', upper(trim(p_nome_completo)),
        'ip', v_ip::text,
        'user_agent', p_user_agent,
        'assinatura_hash', v_assinatura_hash,
        'assinado_em', now()
      )
  WHERE id = v_tok.contrato_id;

  RETURN jsonb_build_object(
    'success', true,
    'contrato_id', v_tok.contrato_id,
    'assinatura_hash', v_assinatura_hash,
    'assinado_em', now()
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.contrato_preview_url_por_token(p_token text, p_cpf text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'extensions'
AS $function$
DECLARE
  v_token_hash text;
  v_tok record;
  v_contrato record;
BEGIN
  IF p_token IS NULL OR length(p_token) < 16 THEN
    RAISE EXCEPTION 'Token inválido';
  END IF;
  v_token_hash := encode(digest(p_token, 'sha256'), 'hex');

  SELECT * INTO v_tok
  FROM public.contrato_assinatura_tokens
  WHERE token_hash = v_token_hash
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Token não encontrado ou inválido';
  END IF;
  IF v_tok.revogado_em IS NOT NULL THEN
    RAISE EXCEPTION 'Token revogado';
  END IF;
  IF v_tok.usado_em IS NOT NULL THEN
    RAISE EXCEPTION 'Contrato já assinado';
  END IF;
  IF v_tok.expira_em < now() THEN
    RAISE EXCEPTION 'Token expirado';
  END IF;

  IF v_tok.tentativas > 20 THEN
    RAISE EXCEPTION 'Muitas tentativas';
  END IF;

  -- Com CPF informado pelo RH, a previa pede o mesmo CPF da assinatura. E resposta, e nao erro, para a contagem ficar gravada.
  IF v_tok.cpf_esperado IS NOT NULL
     AND regexp_replace(COALESCE(p_cpf, ''), '\D', '', 'g') <> regexp_replace(v_tok.cpf_esperado, '\D', '', 'g') THEN
    IF COALESCE(p_cpf, '') <> '' THEN
      UPDATE public.contrato_assinatura_tokens SET tentativas = tentativas + 1 WHERE id = v_tok.id;
    END IF;
    RETURN jsonb_build_object('requer_cpf', true);
  END IF;

  SELECT id, html_final, sha256 INTO v_contrato
  FROM public.contratos_gerados
  WHERE id = v_tok.contrato_id
  LIMIT 1;

  IF NOT FOUND OR COALESCE(v_contrato.html_final, '') = '' THEN
    RAISE EXCEPTION 'Documento indisponível';
  END IF;

  -- O texto vai para a propria pagina, em quadro isolado: nao se cria endereco do arquivo que possa circular.
  RETURN jsonb_build_object('html', v_contrato.html_final, 'sha256', v_contrato.sha256);
END;
$function$;

DROP FUNCTION IF EXISTS public.contrato_conferir_cpf(uuid, text, inet);
DROP FUNCTION IF EXISTS public.contrato_endereco_de_quem_chama(inet);

COMMIT;
