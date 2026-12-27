CREATE OR REPLACE FUNCTION public.comissao_regras_listar(_empresa_id uuid)
 RETURNS TABLE(id uuid, escopo text, alvo_id uuid, alvo_nome text, percentual numeric, vigencia_inicio date, vigencia_fim date, situacao text, motivo text, criado_por_email text, criado_em timestamp with time zone, encerrado_por_email text, arquivado_por_email text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
BEGIN
  IF NOT coalesce(public.comissao_pode_ajustar(_empresa_id), false) THEN
    RAISE EXCEPTION 'sem permissao para ler a comissao' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT r.id, r.escopo, COALESCE(r.colaborador_id, r.cargo_id),
         COALESCE(c.nome_completo, k.nome)::text, r.percentual, r.vigencia_inicio, r.vigencia_fim,
         CASE
           WHEN r.arquivado_em IS NOT NULL THEN 'cancelada'
           WHEN r.vigencia_inicio > h.hoje THEN 'futura'
           WHEN r.vigencia_fim < h.hoje THEN 'encerrada'
           ELSE 'vigente'
         END,
         r.motivo, r.criado_por_email, r.criado_em, r.encerrado_por_email, r.arquivado_por_email
    FROM public.comissao_regras r
    LEFT JOIN public.colaboradores c ON c.id = r.colaborador_id
    LEFT JOIN public.cargos k ON k.id = r.cargo_id
   CROSS JOIN (SELECT (now() AT TIME ZONE 'America/Sao_Paulo')::date AS hoje) h
   WHERE r.empresa_id = _empresa_id
   ORDER BY r.criado_em DESC;
END;
$function$
