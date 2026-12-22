CREATE OR REPLACE FUNCTION public._admissao_token_row(_token text)
 RETURNS admissao_tokens
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  RETURN public._admissao_token_row(_token, false);
END;
$function$
