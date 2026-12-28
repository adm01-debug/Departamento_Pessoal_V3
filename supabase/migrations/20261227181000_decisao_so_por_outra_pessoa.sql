-- Banco de horas, hora extra e despesa: quem decide pela equipe nao decide pela propria linha.
--
-- Vale a regra do ajuste de ponto, public.pode_decidir_ajuste_ponto: o RH decide por todos; o gestor, pelos outros.
-- Quem pede para si continua podendo incluir pedido pendente. A leitura nao muda.

-- Banco de horas: linha antiga pode estar sem empresa; vale a da pessoa.
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS decide_por_outro_inclui ON public.banco_horas;
CREATE POLICY decide_por_outro_inclui ON public.banco_horas AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (public.pode_decidir_ajuste_ponto(COALESCE(empresa_id, (SELECT p.empresa_id FROM public.colaboradores_publicos p WHERE p.id = colaborador_id)), colaborador_id));
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS decide_por_outro_altera ON public.banco_horas;
CREATE POLICY decide_por_outro_altera ON public.banco_horas AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (public.pode_decidir_ajuste_ponto(COALESCE(empresa_id, (SELECT p.empresa_id FROM public.colaboradores_publicos p WHERE p.id = colaborador_id)), colaborador_id))
  WITH CHECK (public.pode_decidir_ajuste_ponto(COALESCE(empresa_id, (SELECT p.empresa_id FROM public.colaboradores_publicos p WHERE p.id = colaborador_id)), colaborador_id));
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS decide_por_outro_exclui ON public.banco_horas;
CREATE POLICY decide_por_outro_exclui ON public.banco_horas AS RESTRICTIVE FOR DELETE TO authenticated
  USING (public.pode_decidir_ajuste_ponto(COALESCE(empresa_id, (SELECT p.empresa_id FROM public.colaboradores_publicos p WHERE p.id = colaborador_id)), colaborador_id));

-- Hora extra.
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS decide_por_outro_inclui ON public.solicitacoes_hora_extra;
CREATE POLICY decide_por_outro_inclui ON public.solicitacoes_hora_extra AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (public.pode_decidir_ajuste_ponto(empresa_id, colaborador_id) OR status = 'pendente');
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS decide_por_outro_altera ON public.solicitacoes_hora_extra;
CREATE POLICY decide_por_outro_altera ON public.solicitacoes_hora_extra AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (public.pode_decidir_ajuste_ponto(empresa_id, colaborador_id))
  WITH CHECK (public.pode_decidir_ajuste_ponto(empresa_id, colaborador_id));
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS decide_por_outro_exclui ON public.solicitacoes_hora_extra;
CREATE POLICY decide_por_outro_exclui ON public.solicitacoes_hora_extra AS RESTRICTIVE FOR DELETE TO authenticated
  USING (public.pode_decidir_ajuste_ponto(empresa_id, colaborador_id));

-- Despesa: a propria pode ser corrigida enquanto pendente.
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS decide_por_outro_inclui ON public.despesas;
CREATE POLICY decide_por_outro_inclui ON public.despesas AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (public.pode_decidir_ajuste_ponto(empresa_id, colaborador_id) OR status = 'pendente');
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS decide_por_outro_altera ON public.despesas;
CREATE POLICY decide_por_outro_altera ON public.despesas AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (public.pode_decidir_ajuste_ponto(empresa_id, colaborador_id) OR status = 'pendente')
  WITH CHECK (public.pode_decidir_ajuste_ponto(empresa_id, colaborador_id) OR status = 'pendente');
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS decide_por_outro_exclui ON public.despesas;
CREATE POLICY decide_por_outro_exclui ON public.despesas AS RESTRICTIVE FOR DELETE TO authenticated
  USING (public.pode_decidir_ajuste_ponto(empresa_id, colaborador_id));

-- As duas funcoes de decisao da despesa rodam com o dono: a condicao entra nelas tambem. O resto do corpo fica igual.
DO $funcoes$
DECLARE
  f regprocedure;
  v_def text;
  c_de constant text := 'public.pode_gerir_pessoas(empresa_id)';
  c_mais constant text := ' AND public.pode_decidir_ajuste_ponto(empresa_id, colaborador_id)';
BEGIN
  FOREACH f IN ARRAY ARRAY['public.aprovar_despesa(uuid,text)'::regprocedure, 'public.rejeitar_despesa(uuid,text)'::regprocedure] LOOP
    v_def := pg_get_functiondef(f);
    CONTINUE WHEN strpos(v_def, 'public.pode_decidir_ajuste_ponto(') > 0;
    IF strpos(v_def, c_de) = 0 THEN RAISE EXCEPTION '% mudou: a condicao de acesso esperada nao foi encontrada', f; END IF;
    EXECUTE replace(v_def, c_de, c_de || c_mais);
  END LOOP;
END
$funcoes$;
