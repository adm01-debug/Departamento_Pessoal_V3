CREATE OR REPLACE FUNCTION public.comissao_por_colaborador(_empresa_id uuid)
 RETURNS TABLE(colaborador_id uuid, nome text, cargo text, percentual numeric, origem text, vigencia_inicio date)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
BEGIN
  IF NOT coalesce(public.comissao_pode_ajustar(_empresa_id), false) THEN
    RAISE EXCEPTION 'sem permissao para ler a comissao' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT c.id, c.nome_completo::text, c.cargo::text, e.percentual, e.origem, e.vigencia_inicio
    FROM public.colaboradores c
   CROSS JOIN LATERAL public.comissao_resolver(
     _empresa_id, c.id, (now() AT TIME ZONE 'America/Sao_Paulo')::date) e
   WHERE c.empresa_id = _empresa_id AND c.status <> 'desligado'
   ORDER BY c.nome_completo;
END;
$function$
