-- Desfaz a 20261227181000: a decisao volta a valer tambem para a propria linha.
DROP POLICY IF EXISTS decide_por_outro_inclui ON public.banco_horas;
DROP POLICY IF EXISTS decide_por_outro_altera ON public.banco_horas;
DROP POLICY IF EXISTS decide_por_outro_exclui ON public.banco_horas;
DROP POLICY IF EXISTS decide_por_outro_inclui ON public.solicitacoes_hora_extra;
DROP POLICY IF EXISTS decide_por_outro_altera ON public.solicitacoes_hora_extra;
DROP POLICY IF EXISTS decide_por_outro_exclui ON public.solicitacoes_hora_extra;
DROP POLICY IF EXISTS decide_por_outro_inclui ON public.despesas;
DROP POLICY IF EXISTS decide_por_outro_altera ON public.despesas;
DROP POLICY IF EXISTS decide_por_outro_exclui ON public.despesas;
DO $$ DECLARE f regprocedure; BEGIN
  FOREACH f IN ARRAY ARRAY['public.aprovar_despesa(uuid,text)'::regprocedure, 'public.rejeitar_despesa(uuid,text)'::regprocedure] LOOP
    EXECUTE replace(pg_get_functiondef(f), ' AND public.pode_decidir_ajuste_ponto(empresa_id, colaborador_id)', '');
  END LOOP;
END $$;
