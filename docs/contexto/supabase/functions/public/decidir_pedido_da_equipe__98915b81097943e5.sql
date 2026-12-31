CREATE OR REPLACE FUNCTION public.decidir_pedido_da_equipe(p_tipo text, p_id uuid, p_aprovar boolean, p_motivo text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  v_pessoa uuid;
  v_empresa uuid;
  v_espera boolean;
  v_motivo text := NULLIF(btrim(COALESCE(p_motivo, '')), '');
BEGIN
  IF p_tipo = 'programacao_ferias' THEN
    SELECT r.colaborador_id, r.empresa_id, r.status::text IN ('rascunho', 'sugerido_gestor') INTO v_pessoa, v_empresa, v_espera
      FROM public.ferias_programacao r WHERE r.id = p_id FOR UPDATE;
  ELSIF p_tipo = 'ajuste_ponto' THEN
    SELECT a.colaborador_id, a.empresa_id, COALESCE(a.status, 'pendente') IN ('pendente', 'em_analise') AND NOT COALESCE(a.rascunho, false) INTO v_pessoa, v_empresa, v_espera
      FROM public.solicitacoes_ajuste_ponto a WHERE a.id = p_id FOR UPDATE;
  ELSIF p_tipo = 'hora_extra' THEN
    SELECT h.colaborador_id, h.empresa_id, h.status = 'pendente' INTO v_pessoa, v_empresa, v_espera
      FROM public.solicitacoes_hora_extra h WHERE h.id = p_id FOR UPDATE;
  END IF;
  -- a mesma resposta para pedido inexistente, de outra equipe e ja fora da etapa do gestor
  IF v_pessoa IS NULL OR NOT v_espera OR NOT COALESCE(public.sou_gestor_direto(v_pessoa), false) OR NOT COALESCE(public.pode_decidir_ajuste_ponto(v_empresa, v_pessoa), false) THEN
    RAISE EXCEPTION 'Este pedido não espera a sua decisão. Atualize a lista.' USING ERRCODE = '42501';
  END IF;
  IF p_aprovar IS NULL THEN
    RAISE EXCEPTION 'Informe se aprova ou recusa.' USING ERRCODE = '22023';
  END IF;
  IF NOT p_aprovar AND COALESCE(length(v_motivo), 0) NOT BETWEEN 10 AND 500 THEN
    RAISE EXCEPTION 'Escreva o motivo da recusa, de 10 a 500 letras.' USING ERRCODE = '22023';
  END IF;

  IF p_tipo = 'programacao_ferias' THEN
    IF p_aprovar THEN PERFORM public.programacao_ferias_aprovar_gestor(p_id);
    ELSE PERFORM public.programacao_ferias_rejeitar(p_id, v_motivo); END IF;
  ELSIF p_tipo = 'ajuste_ponto' THEN
    -- quem analisou, quando, e a batida corrigida saem dos gatilhos da tabela
    UPDATE public.solicitacoes_ajuste_ponto
       SET status = CASE WHEN p_aprovar THEN 'aprovada' ELSE 'rejeitada' END, observacoes_gestor = COALESCE(v_motivo, observacoes_gestor), updated_at = now()
     WHERE id = p_id;
  ELSE
    UPDATE public.solicitacoes_hora_extra
       SET status = CASE WHEN p_aprovar THEN 'aprovada' ELSE 'rejeitada' END, aprovado_por = auth.uid(), aprovado_em = now(),
           observacoes_aprovador = COALESCE(v_motivo, observacoes_aprovador)
     WHERE id = p_id;
  END IF;
END
$function$
