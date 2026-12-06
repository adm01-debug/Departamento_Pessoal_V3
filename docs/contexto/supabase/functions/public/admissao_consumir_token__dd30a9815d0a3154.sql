CREATE OR REPLACE FUNCTION public._admissao_consumir_token(_token_row_id uuid)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  UPDATE public.admissao_tokens
     SET consumido_em = COALESCE(consumido_em, now())
   WHERE id = _token_row_id;
$function$
