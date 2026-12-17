CREATE OR REPLACE FUNCTION public.rpc_colaboradores_rh(_empresa_id uuid)
 RETURNS SETOF colaboradores
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_total integer;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'SEM_SESSAO' USING ERRCODE = '42501';
  END IF;
  IF NOT public.pode_gerir_rh(_empresa_id) THEN
    RAISE EXCEPTION 'SEM_ACESSO_AO_RH' USING ERRCODE = '42501';
  END IF;

  -- QA-056(a): registro antes da entrega. `registro_count` respeita o CHECK da
  -- tabela (1..100000); empresa sem colaborador nao gera linha de trilha.
  SELECT count(*)::integer INTO v_total
  FROM public.colaboradores c
  WHERE c.empresa_id = _empresa_id;

  IF v_total > 0 THEN
    PERFORM public.record_pii_access(
      _empresa_id,
      'colaboradores',
      'select',
      'rpc_colaboradores_rh',
      LEAST(v_total, 100000)
    );
  END IF;

  RETURN QUERY
    SELECT c.* FROM public.colaboradores c
    WHERE c.empresa_id = _empresa_id
    ORDER BY c.nome_completo;
END;
$function$
