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
$function$
