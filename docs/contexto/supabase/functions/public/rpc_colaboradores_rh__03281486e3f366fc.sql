CREATE OR REPLACE FUNCTION public.rpc_colaboradores_rh(_empresa_id uuid)
 RETURNS SETOF colaboradores
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'SEM_SESSAO' USING ERRCODE = '42501';
  END IF;
  IF NOT public.pode_gerir_rh(_empresa_id) THEN
    RAISE EXCEPTION 'SEM_ACESSO_AO_RH' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
    SELECT c.* FROM public.colaboradores c
    WHERE c.empresa_id = _empresa_id
    ORDER BY c.nome_completo;
END;
$function$
