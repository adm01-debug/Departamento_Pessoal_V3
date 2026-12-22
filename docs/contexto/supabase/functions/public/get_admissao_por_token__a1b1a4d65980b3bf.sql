CREATE OR REPLACE FUNCTION public.get_admissao_por_token(_token text)
 RETURNS TABLE(token_row jsonb, admissao jsonb)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT to_jsonb(t.*) || jsonb_build_object('token', NULL), to_jsonb(a.*)
  FROM public.admissao_tokens t
  JOIN public.admissoes a ON a.id = t.admissao_id
  WHERE (t.token_hash = encode(extensions.digest(_token, 'sha256'), 'hex') OR t.token = _token)
    AND _token IS NOT NULL
    AND length(_token) >= 16
    AND (t.data_expiracao IS NULL OR t.data_expiracao > now())
  LIMIT 1;
$function$
