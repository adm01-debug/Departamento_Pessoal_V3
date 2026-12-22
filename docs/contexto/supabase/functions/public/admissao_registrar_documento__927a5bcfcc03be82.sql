CREATE OR REPLACE FUNCTION public.admissao_registrar_documento(_token text, _tipo text, _nome_arquivo text, _url text, _tamanho_bytes bigint DEFAULT NULL::bigint)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_token public.admissao_tokens;
  v_empresa uuid;
  v_prefixo_antigo text;
  v_prefixo_novo text;
BEGIN
  v_token := public._admissao_token_row(_token, false);
  IF v_token IS NULL THEN
    RAISE EXCEPTION 'token invalido ou expirado' USING ERRCODE = 'P0002';
  END IF;

  SELECT a.empresa_id INTO v_empresa FROM public.admissoes a WHERE a.id = v_token.admissao_id;
  IF v_empresa IS NULL THEN
    RAISE EXCEPTION 'admissao sem empresa vinculada' USING ERRCODE = '22023';
  END IF;

  v_prefixo_novo := v_empresa::text || '/admissao/' || v_token.admissao_id::text || '/';
  -- O path antigo continua aceito por uma janela: um candidato que tem o portal
  -- aberto desde antes do deploy ainda envia com o prefixo velho. O arquivo, no
  -- entanto, e gravado no prefixo novo pela edge, entao a aceitacao so existe
  -- para nao perder o registro do envio durante o deploy.
  v_prefixo_antigo := 'admissao_' || v_token.admissao_id::text || '/';

  IF _url IS NULL
     OR (_url NOT LIKE v_prefixo_novo || '%' AND _url NOT LIKE v_prefixo_antigo || '%') THEN
    RAISE EXCEPTION 'path de documento fora do escopo da admissao' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.documentos_admissao (admissao_id, tipo, nome_arquivo, url, tamanho_bytes, validado)
  VALUES (v_token.admissao_id, _tipo, _nome_arquivo, _url, _tamanho_bytes, false);

  PERFORM public._admissao_consumir_token(v_token.id);
END;
$function$
