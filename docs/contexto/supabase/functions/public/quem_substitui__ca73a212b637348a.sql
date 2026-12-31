CREATE OR REPLACE FUNCTION public.quem_substitui(_colaborador_id uuid, _data date DEFAULT NULL::date)
 RETURNS TABLE(cargo_id uuid, cargo text, colaborador_id uuid, ordem smallint, juntos boolean, presente boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  v_pessoa public.colaboradores;
  v_data date := COALESCE(_data, (now() AT TIME ZONE 'America/Sao_Paulo')::date);
BEGIN
  SELECT * INTO v_pessoa FROM public.colaboradores c WHERE c.id = _colaborador_id;
  IF NOT FOUND OR (auth.uid() IS NOT NULL AND NOT (COALESCE(public.pode_gerir_rh(v_pessoa.empresa_id), false) OR COALESCE(public.sou_gestor_direto(v_pessoa.id), false))) THEN
    RAISE EXCEPTION 'Sem permissão para ver os substitutos desta pessoa.' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT k.id, k.nome, c.id, s.ordem, titular.substituicao = 'juntos',
         c.id IS NOT NULL
         AND NOT EXISTS (SELECT 1 FROM public.ferias f WHERE f.colaborador_id = c.id AND NOT COALESCE(f.cancelado, false)
                            -- pedido ainda em analise nao tira ninguem do posto
                            AND f.status IN ('aprovada', 'agendada', 'em_gozo', 'concluida') AND v_data BETWEEN f.data_inicio AND f.data_fim)
         AND NOT EXISTS (SELECT 1 FROM public.afastamentos a WHERE a.colaborador_id = c.id AND a.status IN ('ativo', 'prorrogado')
                            AND v_data BETWEEN a.data_inicio AND COALESCE(a.data_fim_real, a.data_fim_prevista))
    FROM public.cargos titular
    JOIN public.cargos_substitutos s ON s.cargo_id = titular.id
    JOIN public.cargos k ON k.id = s.substituto_id
    LEFT JOIN public.colaboradores c ON c.cargo_id = k.id AND c.empresa_id = titular.empresa_id AND c.id <> _colaborador_id
         AND public.colaborador_trabalha(c.status, c.metadata)
   WHERE titular.id = v_pessoa.cargo_id
   ORDER BY s.ordem, c.id;
END
$function$
