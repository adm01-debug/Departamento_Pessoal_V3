CREATE OR REPLACE FUNCTION public.decidir_ferias_da_equipe(p_ferias_id uuid, p_aprovar boolean, p_motivo text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  v_ferias public.ferias;
  v_motivo text := NULLIF(btrim(COALESCE(p_motivo, '')), '');
BEGIN
  SELECT * INTO v_ferias FROM public.ferias WHERE id = p_ferias_id FOR UPDATE;
  -- a mesma resposta para pedido inexistente e pedido de outra equipe
  IF v_ferias.id IS NULL OR NOT public.sou_gestor_direto(v_ferias.colaborador_id) THEN
    RAISE EXCEPTION 'Este pedido de férias não está na sua equipe.' USING ERRCODE = '42501';
  END IF;
  IF p_aprovar IS NULL THEN
    RAISE EXCEPTION 'Informe se aprova ou recusa.' USING ERRCODE = '22023';
  END IF;
  IF COALESCE(v_ferias.cancelado, false) OR COALESCE(v_ferias.aprovado_gestor, false)
     OR v_ferias.status NOT IN ('solicitada', 'em_analise', 'pendente_aprovacao') THEN
    RAISE EXCEPTION 'Este pedido já foi decidido. Atualize a lista.' USING ERRCODE = '22023';
  END IF;
  IF NOT p_aprovar AND COALESCE(length(v_motivo), 0) NOT BETWEEN 10 AND 500 THEN
    RAISE EXCEPTION 'Escreva o motivo da recusa, de 10 a 500 letras.' USING ERRCODE = '22023';
  END IF;

  IF p_aprovar THEN
    UPDATE public.ferias
       SET aprovado_gestor = true, aprovado_gestor_em = now(), aprovado_gestor_por = auth.uid(), status_aprovacao_gestor = 'aprovado'
     WHERE id = v_ferias.id;
  ELSE
    UPDATE public.ferias
       SET status = 'rejeitada', aprovado_gestor_em = now(), aprovado_gestor_por = auth.uid(), status_aprovacao_gestor = 'rejeitado'
     WHERE id = v_ferias.id;
  END IF;

  INSERT INTO public.ferias_aprovacoes_log (ferias_id, nivel, aprovador_id, status, observacao)
  VALUES (v_ferias.id, 'gestor', auth.uid(), CASE WHEN p_aprovar THEN 'aprovado' ELSE 'rejeitado' END, v_motivo);

  -- Aprovou: o RH da empresa recebe, porque a segunda etapa e dele. Recusou: a pessoa recebe o motivo.
  INSERT INTO public.notificacoes (user_id, empresa_id, tipo, titulo, mensagem, entidade_tipo, entidade_id, data_referencia, lida)
  SELECT r.user_id, v_ferias.empresa_id, 'ferias', 'Férias esperando o RH',
         format('O gestor aprovou as férias de %s, de %s a %s.', c.nome_completo, to_char(v_ferias.data_inicio, 'DD/MM/YYYY'), to_char(v_ferias.data_fim, 'DD/MM/YYYY')),
         'ferias', v_ferias.id, CURRENT_DATE, false
    FROM public.user_roles r
    JOIN public.user_empresas e ON e.user_id = r.user_id AND e.empresa_id = v_ferias.empresa_id
    JOIN public.colaboradores c ON c.id = v_ferias.colaborador_id
   WHERE p_aprovar AND r.role = 'rh'::public.app_role
  UNION ALL
  SELECT c.user_id, v_ferias.empresa_id, 'ferias', 'Pedido de férias recusado',
         format('O gestor recusou suas férias de %s a %s. Motivo: %s', to_char(v_ferias.data_inicio, 'DD/MM/YYYY'), to_char(v_ferias.data_fim, 'DD/MM/YYYY'), v_motivo),
         'ferias', v_ferias.id, CURRENT_DATE, false
    FROM public.colaboradores c
   WHERE NOT p_aprovar AND c.id = v_ferias.colaborador_id AND c.user_id IS NOT NULL;
END
$function$
