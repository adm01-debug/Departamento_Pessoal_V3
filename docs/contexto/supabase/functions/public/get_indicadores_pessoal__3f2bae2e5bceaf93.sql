CREATE OR REPLACE FUNCTION public.get_indicadores_pessoal(p_empresa_id uuid, p_dias integer DEFAULT 90, p_meses integer DEFAULT 12)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  -- Clamps: o payload não pode varrer 3 anos por um parâmetro errado da UI.
  v_dias         integer := LEAST(GREATEST(COALESCE(p_dias, 90), 7), 1095);
  v_meses        integer := LEAST(GREATEST(COALESCE(p_meses, 12), 1), 36);
  v_corte        date    := CURRENT_DATE - (v_dias - 1);
  v_primeiro_mes date    := (date_trunc('month', CURRENT_DATE) - make_interval(months => v_meses - 1))::date;
  v_rh           boolean;
  v_result       jsonb;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Indicadores de pessoal exigem usuário autenticado'
      USING ERRCODE = '42501';
  END IF;

  IF p_empresa_id IS NULL
     OR NOT COALESCE(public.pode_gerir_pessoas(p_empresa_id), false) THEN
    RAISE EXCEPTION 'Sem acesso aos indicadores da empresa %', p_empresa_id
      USING ERRCODE = '42501';
  END IF;

  v_rh := COALESCE(public.pode_gerir_rh(p_empresa_id), false);

  v_result := jsonb_build_object(
    'periodo', jsonb_build_object(
      'dias', v_dias,
      'meses', v_meses,
      'corte', v_corte,
      'primeiro_mes', to_char(v_primeiro_mes, 'YYYY-MM')
    ),

    -- Efetivo e movimentação mês a mês, calculados no banco a partir de
    -- data_admissao/data_desligamento (o front não precisa mais estimar).
    'turnover_mensal', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
               'mes', to_char(t.mes, 'YYYY-MM'),
               'admissoes', t.admissoes,
               'desligamentos', t.desligamentos,
               'movimentacao', t.total_movimentacao,
               'efetivo_inicio', t.headcount_inicio,
               'efetivo_fim', t.headcount_fim,
               'turnover_pct', t.turnover_rate_pct
             ) ORDER BY t.mes)
        FROM public.mv_turnover_rate t
       WHERE t.empresa_id = p_empresa_id
         AND t.mes >= v_primeiro_mes
    ), '[]'::jsonb),

    -- Cadastros por dia, quebrados por status atual e departamento. A MV
    -- agrupa por created_at do colaborador: é movimentação de entrada, NÃO o
    -- efetivo do dia (o efetivo real está em turnover_mensal). A tela rotula
    -- assim de propósito.
    'cadastros_diarios', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
               'data', h.snapshot_date,
               'departamento', COALESCE(h.departamento, 'Sem departamento'),
               'status', h.status,
               'total', h.headcount
             ) ORDER BY h.snapshot_date, h.departamento, h.ordem)
        FROM (
          SELECT m.snapshot_date, m.departamento, s.status, MIN(m.status) AS ordem, SUM(m.headcount) AS headcount
            FROM public.mv_headcount_daily m
            CROSS JOIN LATERAL (SELECT CASE WHEN NOT v_rh AND m.status::text IN ('ferias', 'afastado') THEN 'ausente'
                                            ELSE COALESCE(m.status::text, 'sem status') END AS status) s
           WHERE m.empresa_id = p_empresa_id
             AND m.snapshot_date >= v_corte
           GROUP BY m.snapshot_date, m.departamento, s.status
        ) h
    ), '[]'::jsonb),

    'cadastros_por_departamento', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
               'departamento', d.departamento,
               'total', d.total,
               'ativos', d.ativos,
               'em_ferias', CASE WHEN v_rh THEN d.em_ferias END,
               'afastados', CASE WHEN v_rh THEN d.afastados END,
               'ausentes', CASE WHEN NOT v_rh THEN d.em_ferias + d.afastados END,
               'desligados', d.desligados
             ) ORDER BY d.total DESC, d.departamento)
        FROM (
          SELECT COALESCE(h.departamento, 'Sem departamento') AS departamento,
                 SUM(h.headcount)   AS total,
                 SUM(h.ativos)      AS ativos,
                 SUM(h.em_ferias)   AS em_ferias,
                 SUM(h.afastados)   AS afastados,
                 SUM(h.desligados)  AS desligados
            FROM public.mv_headcount_daily h
           WHERE h.empresa_id = p_empresa_id
             AND h.snapshot_date >= v_corte
           GROUP BY 1
        ) d
    ), '[]'::jsonb),

    -- Afastamentos por mês e tipo: volume, dias corridos e média de duração.
    'absenteismo', CASE WHEN v_rh THEN COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
               'mes', to_char(a.mes, 'YYYY-MM'),
               'tipo', COALESCE(a.tipo_afastamento::text, 'Não informado'),
               'total', a.total_afastamentos,
               'dias_totais', a.dias_totais,
               'media_dias', ROUND(COALESCE(a.media_dias, 0)::numeric, 1),
               'em_andamento', a.em_andamento,
               'encerrados', a.encerrados
             ) ORDER BY a.mes DESC, a.total_afastamentos DESC)
        FROM public.mv_afastamento_summary a
       WHERE a.empresa_id = p_empresa_id
         AND a.mes >= v_primeiro_mes
    ), '[]'::jsonb)
    -- Quem não é do RH recebe, por mês, o total de ausencias_da_equipe: quantas e quantos dias.
    ELSE COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
               'mes', to_char(m.mes, 'YYYY-MM'),
               'tipo', NULL,
               'total', m.total,
               'dias_totais', m.dias,
               'media_dias', ROUND(m.dias::numeric / m.total, 1),
               'em_andamento', m.em_andamento,
               'encerrados', m.encerrados
             ) ORDER BY m.mes DESC)
        FROM (
          SELECT date_trunc('month', a.data_inicio)::date AS mes, COUNT(*) AS total,
                 SUM(GREATEST(COALESCE(a.data_fim, CURRENT_DATE) - a.data_inicio + 1, 1)) AS dias,
                 COUNT(*) FILTER (WHERE CURRENT_DATE BETWEEN a.data_inicio AND COALESCE(a.data_fim, CURRENT_DATE)) AS em_andamento,
                 COUNT(*) FILTER (WHERE a.data_fim < CURRENT_DATE) AS encerrados
            FROM public.ausencias_da_equipe a
           WHERE a.empresa_id = p_empresa_id
             AND a.data_inicio BETWEEN v_primeiro_mes AND CURRENT_DATE
           GROUP BY 1
        ) m
    ), '[]'::jsonb) END,

    -- Saldo de férias por colaborador, direto do banco (inclui anos
    -- trabalhados e gozos nos últimos 12 meses).
    'ferias_saldo', CASE WHEN v_rh THEN COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
               'colaborador_id', f.colaborador_id,
               'nome', f.colaborador_nome,
               'departamento', COALESCE(f.departamento, 'Sem departamento'),
               'admissao', f.data_admissao,
               'saldo_dias', f.saldo_dias,
               'anos_trabalhados', f.anos_trabalhados,
               'gozos_12m', f.gozos_12m
             ) ORDER BY f.saldo_dias DESC, f.colaborador_nome)
        FROM public.mv_ferias_balance f
       WHERE f.empresa_id = p_empresa_id
    ), '[]'::jsonb)
    -- Quem não é do RH: a mesma conta de mv_ferias_balance, na hora, só com quem está ativo e responde a ele.
    ELSE COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
               'colaborador_id', s.id,
               'nome', s.nome_completo,
               'departamento', COALESCE(s.departamento, 'Sem departamento'),
               'admissao', s.data_admissao,
               'saldo_dias', s.saldo_dias,
               'anos_trabalhados', s.anos,
               'gozos_12m', NULL
             ) ORDER BY s.saldo_dias DESC, s.nome_completo)
        FROM (
          SELECT c.id, c.nome_completo, c.departamento, c.data_admissao,
                 EXTRACT(year FROM age(now(), c.data_admissao)) AS anos,
                 GREATEST(0, EXTRACT(year FROM age(now(), c.data_admissao)) * 30 - COALESCE((
                   SELECT SUM(g.dias_gozo) FROM public.ferias g
                    WHERE g.colaborador_id = c.id
                      AND g.status IN ('aprovada', 'agendada', 'programada', 'em_gozo', 'concluida')), 0)) AS saldo_dias
            FROM public.colaboradores c
           WHERE c.empresa_id = p_empresa_id AND c.status = 'ativo' AND public.sou_gestor_direto(c.id)
        ) s
    ), '[]'::jsonb) END,

    'ferias_resumo', CASE WHEN v_rh THEN (
      SELECT jsonb_build_object(
               'colaboradores', COUNT(*),
               'saldo_total_dias', COALESCE(SUM(f.saldo_dias), 0),
               'saldo_medio_dias', COALESCE(ROUND(AVG(f.saldo_dias)::numeric, 1), 0),
               -- Acima de 30 dias = mais de um período aquisitivo em aberto.
               'acima_30_dias', COUNT(*) FILTER (WHERE f.saldo_dias > 30),
               'sem_gozo_12m', COUNT(*) FILTER (WHERE f.gozos_12m = 0)
             )
        FROM public.mv_ferias_balance f
       WHERE f.empresa_id = p_empresa_id
    ) ELSE (
      SELECT jsonb_build_object(
               'colaboradores', COUNT(*),
               'saldo_total_dias', COALESCE(SUM(s.saldo_dias), 0),
               'saldo_medio_dias', COALESCE(ROUND(AVG(s.saldo_dias)::numeric, 1), 0),
               'acima_30_dias', COUNT(*) FILTER (WHERE s.saldo_dias > 30),
               'sem_gozo_12m', NULL
             )
        FROM (
          SELECT c.id, c.nome_completo, c.departamento, c.data_admissao,
                 EXTRACT(year FROM age(now(), c.data_admissao)) AS anos,
                 GREATEST(0, EXTRACT(year FROM age(now(), c.data_admissao)) * 30 - COALESCE((
                   SELECT SUM(g.dias_gozo) FROM public.ferias g
                    WHERE g.colaborador_id = c.id
                      AND g.status IN ('aprovada', 'agendada', 'programada', 'em_gozo', 'concluida')), 0)) AS saldo_dias
            FROM public.colaboradores c
           WHERE c.empresa_id = p_empresa_id AND c.status = 'ativo' AND public.sou_gestor_direto(c.id)
        ) s
    ) END
  );

  -- Última execução do refresh diário (cron job 71). O schema cron não existe
  -- em todo ambiente local: quando falta, a tela mostra "sem informação" em
  -- vez de quebrar. Os guards são avaliados como expressão plpgsql, então o
  -- SQL que referencia cron.* só é planejado quando o schema existe.
  IF to_regclass('cron.job') IS NOT NULL
     AND to_regclass('cron.job_run_details') IS NOT NULL THEN
    v_result := v_result || jsonb_build_object(
      'atualizacao', COALESCE((
        SELECT jsonb_build_object(
                 'disponivel', true,
                 'agenda', j.schedule,
                 'ultima_execucao', (
                   SELECT MAX(d.start_time) FROM cron.job_run_details d WHERE d.jobid = j.jobid
                 ),
                 'ultimo_status', (
                   SELECT (ARRAY_AGG(d.status ORDER BY d.start_time DESC))[1]
                     FROM cron.job_run_details d
                    WHERE d.jobid = j.jobid
                 )
               )
          FROM cron.job j
         WHERE j.jobname = 'refresh-dashboard-mvs-daily'
      ), jsonb_build_object('disponivel', false))
    );
  ELSE
    v_result := v_result || jsonb_build_object(
      'atualizacao', jsonb_build_object('disponivel', false)
    );
  END IF;

  RETURN v_result;
END;
$function$
