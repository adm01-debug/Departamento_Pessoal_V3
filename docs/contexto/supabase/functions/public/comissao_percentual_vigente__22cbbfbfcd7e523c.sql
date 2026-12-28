CREATE OR REPLACE FUNCTION public.comissao_percentual_vigente(_empresa_id uuid, _papel text DEFAULT 'padrao'::text)
 RETURNS TABLE(percentual numeric, origem text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  v_hoje date := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
BEGIN
  -- autorizacao: quem tem sessao so le se ve a comissao da empresa.
  IF auth.uid() IS NOT NULL AND NOT coalesce(public.comissao_pode_ver(_empresa_id), false) THEN
    RAISE EXCEPTION 'empresa fora do escopo do solicitante' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  WITH cargo AS (
    SELECT r.percentual AS v
      FROM public.comissao_regras r JOIN public.cargos k ON k.id = r.cargo_id
     WHERE r.empresa_id = _empresa_id AND r.arquivado_em IS NULL
       AND lower(btrim(k.nome)) = lower(btrim(coalesce(_papel, 'padrao')))
       AND r.vigencia_inicio <= v_hoje AND (r.vigencia_fim IS NULL OR r.vigencia_fim >= v_hoje)
     ORDER BY r.vigencia_inicio DESC
     LIMIT 1
  ), padrao AS (
    SELECT nullif(p.valor, '')::numeric AS v
      FROM public.parametros_sistema p
     WHERE p.empresa_id = _empresa_id AND p.nome = 'comissao.percentual_padrao'
  )
  SELECT coalesce((SELECT v FROM cargo), (SELECT v FROM padrao), 4)::numeric,
         CASE
           WHEN (SELECT v FROM cargo) IS NOT NULL THEN 'cargo'
           WHEN (SELECT v FROM padrao) IS NOT NULL THEN 'padrao_empresa'
           ELSE 'padrao_sistema'
         END;
END
$function$
