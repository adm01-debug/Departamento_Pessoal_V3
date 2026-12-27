CREATE OR REPLACE FUNCTION public.notificar_asos_vencendo()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_aso     RECORD;
  v_user    RECORD;
  v_titulo  TEXT;
  v_msg     TEXT;
  v_count   INT := 0;
BEGIN
  FOR v_aso IN
    SELECT a.id,
           a.empresa_id,
           a.colaborador_id,
           a.data_validade,
           a.tipo,
           c.nome_completo,
           (a.data_validade - CURRENT_DATE) AS dias
      FROM public.asos a
      JOIN public.colaboradores c ON c.id = a.colaborador_id
     WHERE a.data_validade IS NOT NULL
       -- exclui desligado: exame de quem saiu não gera ação de RH
       -- status e enum: comparar com '' reprova a consulta inteira
       AND c.status IS DISTINCT FROM 'desligado'
       AND a.data_validade <= CURRENT_DATE + 7
  LOOP
    IF v_aso.dias < 0 THEN
      v_titulo := '🚨 ASO vencido (NR-07)';
      v_msg := format(
        'O ASO de %s venceu em %s, há %s dia(s). Exame vencido impede manter o colaborador em atividade de risco.',
        COALESCE(v_aso.nome_completo, v_aso.colaborador_id::text),
        to_char(v_aso.data_validade, 'DD/MM/YYYY'),
        abs(v_aso.dias)
      );
    ELSE
      v_titulo := '⚠️ ASO vence em ≤7 dias (NR-07)';
      v_msg := format(
        'O ASO de %s vence em %s (%s dia(s)). Agende o exame periódico.',
        COALESCE(v_aso.nome_completo, v_aso.colaborador_id::text),
        to_char(v_aso.data_validade, 'DD/MM/YYYY'),
        v_aso.dias
      );
    END IF;

    FOR v_user IN
      SELECT DISTINCT ur.user_id
        FROM public.user_roles ur
        JOIN public.user_empresas ue ON ue.user_id = ur.user_id
        JOIN auth.users au ON au.id = ur.user_id  -- papel de conta que nao existe mais nao recebe aviso
       WHERE ue.empresa_id = v_aso.empresa_id
         AND ur.role IN ('admin', 'rh')
    LOOP
      INSERT INTO public.notificacoes (
        user_id, empresa_id, tipo, titulo, mensagem,
        entidade_tipo, entidade_id, data_referencia, lida
      )
      SELECT v_user.user_id, v_aso.empresa_id, 'aso_vencendo',
             v_titulo, v_msg, 'aso', v_aso.id, CURRENT_DATE, false
       WHERE NOT EXISTS (
         SELECT 1 FROM public.notificacoes n
          WHERE n.user_id = v_user.user_id
            AND n.tipo = 'aso_vencendo'
            AND n.entidade_id = v_aso.id
            AND n.data_referencia = CURRENT_DATE
       );
      IF FOUND THEN
        v_count := v_count + 1;
      END IF;
    END LOOP;
  END LOOP;

  -- Colunas reais de logs_sistema; categoria é chave do jsonb, como em
  -- notificar_ferias_pagamento_d5().
  INSERT INTO public.logs_sistema (nivel, mensagem, contexto)
  VALUES ('info', format('Notificações de ASO geradas: %s', v_count),
          jsonb_build_object('categoria', 'aso_vencendo', 'executed_at', now(), 'count', v_count));

  RETURN v_count;
EXCEPTION WHEN OTHERS THEN
  INSERT INTO public.logs_sistema (nivel, mensagem, contexto)
  VALUES ('error', SQLERRM,
          jsonb_build_object('categoria', 'aso_vencendo', 'sqlstate', SQLSTATE));
  RAISE;
END;
$function$
