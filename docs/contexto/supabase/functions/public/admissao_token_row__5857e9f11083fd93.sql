CREATE OR REPLACE FUNCTION public._admissao_token_row(_token text, _exigir_nao_consumido boolean)
 RETURNS admissao_tokens
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT t.*
  FROM public.admissao_tokens t
  WHERE (t.token_hash = encode(extensions.digest(_token, 'sha256'), 'hex') OR t.token = _token)
    AND _token IS NOT NULL
    AND length(_token) >= 16
    AND (NOT _exigir_nao_consumido OR t.consumido_em IS NULL)
    AND (t.data_expiracao IS NULL OR t.data_expiracao > now())
  LIMIT 1;
$function$
