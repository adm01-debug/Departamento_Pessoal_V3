CREATE OR REPLACE FUNCTION public.notificar_asos_vencendo()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_aso    record;
  v_titulo text;
  v_msg    text;
  v_prazo  date;
  v_linhas integer;
  v_count  integer := 0;
BEGIN
  FOR v_aso IN
    SELECT a.id, a.empresa_id, a.colaborador_id, a.data_validade, c.nome_completo,
           (a.data_validade - CURRENT_DATE) AS dias
      FROM public.asos a
      JOIN public.colaboradores c ON c.id = a.colaborador_id
     WHERE a.data_validade <= CURRENT_DATE + 7
       AND c.status IS DISTINCT FROM 'desligado'
       -- arquivado e a etapa final do exame bom (validado, depois arquivado): continua valendo e vencendo
       AND COALESCE(a.status, '') NOT IN ('cancelado', 'rascunho')
       -- quem ja tem exame valido com vencimento posterior nao precisa de aviso do antigo
       AND NOT EXISTS (
         SELECT 1 FROM public.asos b
          WHERE b.colaborador_id = a.colaborador_id
            AND b.data_validade IS NOT NULL
            AND COALESCE(b.status, '') NOT IN ('cancelado', 'rascunho')
            AND (b.data_validade, b.data_exame, b.id) > (a.data_validade, a.data_exame, a.id))
  LOOP
    IF v_aso.dias < 0 THEN
      v_prazo := v_aso.data_validade;
      v_titulo := '🚨 ASO vencido (NR-07)';
      v_msg := format(
        'O ASO de %s venceu em %s. Exame vencido impede manter o colaborador em atividade de risco.',
        COALESCE(v_aso.nome_completo, v_aso.colaborador_id::text), to_char(v_aso.data_validade, 'DD/MM/YYYY'));
    ELSE
      v_prazo := v_aso.data_validade - 7;
      v_titulo := '⚠️ ASO vence em ≤7 dias (NR-07)';
      v_msg := format('O ASO de %s vence em %s. Agende o exame periódico.',
        COALESCE(v_aso.nome_completo, v_aso.colaborador_id::text), to_char(v_aso.data_validade, 'DD/MM/YYYY'));
    END IF;

    INSERT INTO public.notificacoes (
      user_id, empresa_id, tipo, titulo, mensagem, entidade_tipo, entidade_id, data_referencia, lida)
    SELECT DISTINCT ur.user_id, v_aso.empresa_id, 'aso_vencendo', v_titulo, v_msg, 'aso', v_aso.id, v_prazo, false
      FROM public.user_roles ur
      JOIN public.user_empresas ue ON ue.user_id = ur.user_id
      JOIN auth.users au ON au.id = ur.user_id  -- papel de conta que nao existe mais nao recebe aviso
     WHERE ue.empresa_id = v_aso.empresa_id
       AND ur.role IN ('admin', 'rh')
       -- aviso do mesmo prazo ja dado pela versao diaria, que gravava o dia em data_referencia
       AND NOT EXISTS (
         SELECT 1 FROM public.notificacoes n
          WHERE n.user_id = ur.user_id AND n.tipo = 'aso_vencendo' AND n.entidade_id = v_aso.id
            AND n.titulo = v_titulo AND n.created_at >= v_prazo)
    ON CONFLICT DO NOTHING;
    GET DIAGNOSTICS v_linhas = ROW_COUNT;
    v_count := v_count + v_linhas;
  END LOOP;

  INSERT INTO public.logs_sistema (nivel, mensagem, contexto)
  VALUES ('info', format('Notificações de ASO geradas: %s', v_count),
          jsonb_build_object('categoria', 'aso_vencendo', 'executed_at', now(), 'count', v_count));
  RETURN v_count;
EXCEPTION WHEN OTHERS THEN
  INSERT INTO public.logs_sistema (nivel, mensagem, contexto)
  VALUES ('error', SQLERRM, jsonb_build_object('categoria', 'aso_vencendo', 'sqlstate', SQLSTATE));
  RAISE;
END;
$function$
