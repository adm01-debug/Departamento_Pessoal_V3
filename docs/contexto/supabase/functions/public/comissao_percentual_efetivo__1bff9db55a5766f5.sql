CREATE OR REPLACE FUNCTION public.comissao_percentual_efetivo(_empresa_id uuid, _colaborador_id uuid, _data date DEFAULT NULL::date)
 RETURNS TABLE(percentual numeric, origem text, regra_id uuid, vigencia_inicio date)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
BEGIN
  -- Com sessao: quem gere a comissao, ou a propria pessoa.
  IF auth.uid() IS NOT NULL
     AND NOT coalesce(public.comissao_pode_ajustar(_empresa_id), false)
     AND NOT EXISTS (SELECT 1 FROM public.colaboradores c
                      WHERE c.id = _colaborador_id AND c.empresa_id = _empresa_id AND c.user_id = auth.uid()) THEN
    RAISE EXCEPTION 'sem permissao para ler esta comissao' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY SELECT * FROM public.comissao_resolver(
    _empresa_id, _colaborador_id, coalesce(_data, (now() AT TIME ZONE 'America/Sao_Paulo')::date));
END;
$function$
