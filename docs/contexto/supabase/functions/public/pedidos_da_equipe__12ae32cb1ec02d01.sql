CREATE OR REPLACE FUNCTION public.pedidos_da_equipe()
 RETURNS TABLE(tipo text, pedido_id uuid, nome_completo text, data date, detalhe text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
  SELECT q.tipo, q.id, c.nome_completo::text, q.data, q.detalhe
    FROM (SELECT 'programacao_ferias' AS tipo, r.id, r.colaborador_id, COALESCE(r.data_inicio_prevista, make_date(r.ano, r.mes_previsto, 1)) AS data,
                 r.dias_previstos || ' dias ' || CASE WHEN r.data_inicio_prevista IS NULL THEN 'em ' || to_char(make_date(r.ano, r.mes_previsto, 1), 'MM/YYYY')
                                                      ELSE 'a partir de ' || to_char(r.data_inicio_prevista, 'DD/MM/YYYY') END AS detalhe
            FROM public.ferias_programacao r
           WHERE r.status::text IN ('rascunho', 'sugerido_gestor')
          UNION ALL
          SELECT 'ajuste_ponto', a.id, a.colaborador_id, a.data_ponto,
                 replace(a.tipo_ponto, '_', ' ') || CASE WHEN a.hora_original IS NULL THEN ': incluir ' ELSE ': de ' || to_char(a.hora_original, 'HH24:MI') || ' para ' END
                   || to_char(a.hora_sugerida, 'HH24:MI')
            FROM public.solicitacoes_ajuste_ponto a
           WHERE COALESCE(a.status, 'pendente') IN ('pendente', 'em_analise') AND NOT COALESCE(a.rascunho, false)
          UNION ALL
          SELECT 'hora_extra', h.id, h.colaborador_id, h.data, replace(trim_scale(h.horas_solicitadas)::text, '.', ',') || ' h'
            FROM public.solicitacoes_hora_extra h
           WHERE h.status = 'pendente') q
    JOIN public.colaboradores c ON c.id = q.colaborador_id
   WHERE public.sou_gestor_direto(q.colaborador_id)
   ORDER BY q.data, c.nome_completo
$function$
