CREATE OR REPLACE FUNCTION public.contrato_conferir_cpf(p_token_id uuid, p_cpf text, p_ip inet)
 RETURNS text
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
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
$function$
