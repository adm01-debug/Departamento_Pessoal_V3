-- Contrato por link: a leitura e a assinatura usam a mesma conferencia de CPF, com limite por link e por endereco.
SET lock_timeout = '10s';

ALTER TABLE public.contrato_assinatura_tokens ADD COLUMN IF NOT EXISTS erros_cpf integer NOT NULL DEFAULT 0;
COMMENT ON COLUMN public.contrato_assinatura_tokens.erros_cpf IS 'CPFs errados neste link, na leitura e na assinatura. Com 5, o link para e o RH gera outro.';

-- Endereco de quem esta na pagina. A ponte (external-db-bridge) chama com a chave do servidor e informa o endereco em
-- x-dp-ip; sem ela, vale o cabecalho que a rede preenche. Mesma ordem de supabase/functions/_shared/clientIp.ts.
CREATE OR REPLACE FUNCTION public.contrato_endereco_de_quem_chama(p_ip inet)
RETURNS inet LANGUAGE plpgsql STABLE SET search_path = pg_catalog, pg_temp AS $fn$
DECLARE
  v_cab jsonb := COALESCE(NULLIF(current_setting('request.headers', true), ''), '{}')::jsonb;
  v_servidor boolean := COALESCE(COALESCE(NULLIF(current_setting('request.jwt.claims', true), ''), '{}')::jsonb ->> 'role', '') = 'service_role';
BEGIN
  IF v_servidor AND COALESCE(v_cab ->> 'x-dp-ip', '') = '' THEN
    RETURN p_ip;
  END IF;
  RETURN CASE WHEN v_servidor THEN v_cab ->> 'x-dp-ip'
              ELSE COALESCE(NULLIF(btrim(v_cab ->> 'cf-connecting-ip'), ''), NULLIF(btrim(split_part(v_cab ->> 'x-forwarded-for', ',', 1)), '')) END::inet;
EXCEPTION WHEN OTHERS THEN
  RETURN NULL;
END
$fn$;
REVOKE ALL ON FUNCTION public.contrato_endereco_de_quem_chama(inet) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.contrato_endereco_de_quem_chama(inet) TO service_role;

-- Nulo = pode seguir. Texto = recusa, pronta para mostrar. So o CPF errado conta.
CREATE OR REPLACE FUNCTION public.contrato_conferir_cpf(p_token_id uuid, p_cpf text, p_ip inet)
RETURNS text LANGUAGE plpgsql SET search_path = pg_catalog, public, pg_temp AS $fn$
DECLARE
  v_tok record;
  -- endereco desconhecido divide um limite so
  v_ip inet := COALESCE(p_ip, '0.0.0.0'::inet);
BEGIN
  SELECT t.cpf_esperado, t.erros_cpf INTO v_tok FROM public.contrato_assinatura_tokens t WHERE t.id = p_token_id FOR UPDATE;
  IF v_tok.cpf_esperado IS NULL THEN
    RETURN NULL;
  END IF;
  IF v_tok.erros_cpf >= 5 THEN
    RETURN 'Este link foi bloqueado por excesso de tentativas. Peça um novo ao RH.';
  END IF;
  IF (SELECT count(*) FROM public.ciencia_rate_limits l
       WHERE l.ip_address = v_ip AND l.rpc_name = 'contrato_cpf_errado' AND l.created_at > now() - interval '1 hour') >= 20 THEN
    RETURN 'Muitas tentativas. Tente de novo em uma hora.';
  END IF;
  IF regexp_replace(COALESCE(p_cpf, ''), '\D', '', 'g') = regexp_replace(v_tok.cpf_esperado, '\D', '', 'g') THEN
    RETURN NULL;
  END IF;
  UPDATE public.contrato_assinatura_tokens SET erros_cpf = erros_cpf + 1 WHERE id = p_token_id;
  INSERT INTO public.ciencia_rate_limits (ip_address, rpc_name, identifier, success) VALUES (v_ip, 'contrato_cpf_errado', p_token_id::text, false);
  RETURN 'Este CPF não é o do contrato. Confira o número ou fale com o RH.';
END
$fn$;
REVOKE ALL ON FUNCTION public.contrato_conferir_cpf(uuid, text, inet) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.contrato_conferir_cpf(uuid, text, inet) TO service_role;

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
  v_ip INET := public.contrato_endereco_de_quem_chama(p_ip);
  v_recusa TEXT;
BEGIN
  IF p_token IS NULL OR length(p_token) < 16 THEN RAISE EXCEPTION 'Token inválido'; END IF;
  IF p_nome_completo IS NULL OR length(trim(p_nome_completo)) < 5 THEN
    RAISE EXCEPTION 'Nome completo obrigatório';
  END IF;

  v_cpf_limpo := regexp_replace(COALESCE(p_cpf,''), '\D', '', 'g');
  IF length(v_cpf_limpo) <> 11 THEN RAISE EXCEPTION 'CPF inválido'; END IF;

  v_hash := encode(digest(p_token, 'sha256'), 'hex');

  SELECT * INTO v_tok FROM public.contrato_assinatura_tokens
  WHERE token_hash = v_hash FOR UPDATE;

  IF v_tok IS NULL THEN RAISE EXCEPTION 'Token não encontrado'; END IF;
  IF v_tok.revogado_em IS NOT NULL THEN RAISE EXCEPTION 'Token revogado'; END IF;
  IF v_tok.usado_em IS NOT NULL THEN RAISE EXCEPTION 'Token já utilizado'; END IF;
  IF v_tok.expira_em < now() THEN RAISE EXCEPTION 'Token expirado'; END IF;

  -- Resposta, e nao erro: erro desfaria a contagem.
  v_recusa := public.contrato_conferir_cpf(v_tok.id, v_cpf_limpo, v_ip);
  IF v_recusa IS NOT NULL THEN
    RETURN jsonb_build_object('success', false, 'message', v_recusa);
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
  v_recusa text;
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

  -- Com CPF informado pelo RH, a previa pede o mesmo CPF da assinatura. Resposta, e nao erro: erro desfaria a contagem.
  IF v_tok.cpf_esperado IS NOT NULL THEN
    IF COALESCE(btrim(p_cpf), '') = '' THEN
      RETURN jsonb_build_object('requer_cpf', true);
    END IF;
    v_recusa := public.contrato_conferir_cpf(v_tok.id, p_cpf, public.contrato_endereco_de_quem_chama(NULL));
    IF v_recusa IS NOT NULL THEN
      RETURN jsonb_build_object('requer_cpf', true, 'message', v_recusa);
    END IF;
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
