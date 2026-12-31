CREATE OR REPLACE FUNCTION public.reconciliar_afdt(_importacao_id uuid, _janela_seg integer DEFAULT 300)
 RETURNS TABLE(total integer, ok integer, sem_colaborador integer, sem_batida integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  v_empresa uuid;
BEGIN
  SELECT i.empresa_id INTO v_empresa FROM public.afdt_importacoes i WHERE i.id = _importacao_id FOR UPDATE;
  IF v_empresa IS NULL THEN RAISE EXCEPTION 'Importação não encontrada'; END IF;
  IF NOT COALESCE(public.pode_gerir_rh(v_empresa), false) THEN
    RAISE EXCEPTION 'Sem permissão nesta empresa' USING ERRCODE = '42501';
  END IF;

  -- Refaz so o que esta em aberto: o que o RH ja resolveu fica como esta.
  DELETE FROM public.afdt_divergencias d WHERE d.importacao_id = _importacao_id AND NOT d.resolvido;

  INSERT INTO public.afdt_divergencias
    (importacao_id, empresa_id, registro_raw_id, colaborador_id, batida_id, cpf, pis, data_hora_afdt, tipo, delta_segundos)
  SELECT _importacao_id, v_empresa, r.id, c.id, b.id, r.cpf, r.pis, r.data_hora_marcacao,
         CASE WHEN c.id IS NULL THEN 'sem_colaborador' WHEN b.id IS NULL THEN 'sem_batida' ELSE 'ok' END,
         extract(epoch FROM l.local - b.quando)::int
    FROM public.afdt_registros_raw r
   -- batidas_ponto guarda a hora de parede; o arquivo traz o instante.
   CROSS JOIN LATERAL (SELECT r.data_hora_marcacao AT TIME ZONE 'America/Sao_Paulo' AS local) l
    LEFT JOIN LATERAL (
      SELECT p.id FROM public.colaboradores p
       WHERE p.empresa_id = v_empresa
         AND (regexp_replace(p.cpf, '\D', '', 'g') = r.cpf OR regexp_replace(p.pis_pasep, '\D', '', 'g') = r.pis)
       -- recontratado tem dois cadastros: vale o que estava em vigor no dia
       ORDER BY (p.data_admissao <= l.local::date AND COALESCE(p.data_desligamento, l.local::date) >= l.local::date) DESC NULLS LAST,
                p.data_admissao DESC NULLS LAST
       LIMIT 1) c ON true
    LEFT JOIN LATERAL (
      SELECT x.id, x.data + x.hora AS quando FROM public.batidas_ponto x
       WHERE x.colaborador_id = c.id AND x.desconsiderada_em IS NULL
         AND x.data BETWEEN l.local::date - 1 AND l.local::date + 1
         AND x.data + x.hora BETWEEN l.local - make_interval(secs => _janela_seg) AND l.local + make_interval(secs => _janela_seg)
       ORDER BY abs(extract(epoch FROM x.data + x.hora - l.local))
       LIMIT 1) b ON true
   WHERE r.importacao_id = _importacao_id
     AND r.tipo_registro IN ('3', '7')
     AND r.data_hora_marcacao IS NOT NULL
     AND COALESCE(r.cpf, r.pis) IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM public.afdt_divergencias d WHERE d.registro_raw_id = r.id);

  RETURN QUERY
  SELECT count(*)::int, count(*) FILTER (WHERE d.tipo = 'ok' OR d.resolvido)::int,
         count(*) FILTER (WHERE d.tipo = 'sem_colaborador' AND NOT d.resolvido)::int,
         count(*) FILTER (WHERE d.tipo = 'sem_batida' AND NOT d.resolvido)::int
    FROM public.afdt_divergencias d WHERE d.importacao_id = _importacao_id;
END
$function$
