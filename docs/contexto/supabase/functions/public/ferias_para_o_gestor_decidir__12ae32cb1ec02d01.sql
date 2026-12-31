CREATE OR REPLACE FUNCTION public.ferias_para_o_gestor_decidir()
 RETURNS TABLE(ferias_id uuid, nome_completo text, data_inicio date, data_fim date, dias integer, saldo_basta boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
  SELECT f.id, c.nome_completo::text, f.data_inicio, f.data_fim, f.dias_gozo,
         -- so se o saldo cobre o pedido: o numero, com pedido de 20 dias e saldo zero, diria que 10 foram vendidos
         (SELECT a.dias_direito - COALESCE(a.dias_descontados, 0) >= COALESCE(sum(u.dias_gozo + COALESCE(u.dias_abono, 0)), 0)
            FROM public.periodos_aquisitivos a
            LEFT JOIN public.ferias u ON u.periodo_aquisitivo_id = a.id AND u.colaborador_id = f.colaborador_id
                 AND NOT COALESCE(u.cancelado, false) AND u.status NOT IN ('rejeitada', 'cancelada')
           WHERE a.id = f.periodo_aquisitivo_id
           GROUP BY a.id, a.dias_direito, a.dias_descontados)
    FROM public.ferias f
    JOIN public.colaboradores c ON c.id = f.colaborador_id
   WHERE public.sou_gestor_direto(f.colaborador_id)
     AND NOT COALESCE(f.cancelado, false)
     AND NOT COALESCE(f.aprovado_gestor, false)
     AND f.status IN ('solicitada', 'em_analise', 'pendente_aprovacao')
   ORDER BY f.data_inicio, c.nome_completo
$function$
