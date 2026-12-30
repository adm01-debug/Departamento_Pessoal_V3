-- O aviso de pagamento de férias se repetia todo dia útil para as mesmas férias.
--
-- Causa: a única trava contra repetição inclui a data do dia, então cada rodada da
-- agenda gravava tudo de novo. Em 27/12/2026 eram 468 avisos para 16 situações.
--
-- Mudança: cada pessoa recebe UM aviso por férias nas fases de 5 e de 2 dias. Férias
-- iniciadas sem pagamento voltam a avisar a cada 7 dias, até o pagamento ser
-- confirmado. Também volta a avisar se a fase ou a data de início mudar. O aviso
-- mostra o nome do colaborador, e a contagem do registro passa a ser a real.
--
-- Não apaga nem altera os avisos já enviados. Idempotente.
-- Volta: supabase/rollback/20261228170000_aviso_pagamento_ferias_sem_repetir_rollback.sql

CREATE OR REPLACE FUNCTION public.notificar_ferias_pagamento_d5()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_alerta RECORD;
  v_user RECORD;
  v_count INT := 0;
  v_novas INT;
  v_titulo TEXT;
  v_msg TEXT;
BEGIN
  FOR v_alerta IN
    SELECT id, empresa_id, colaborador_id, data_inicio, dias_ate_inicio, severidade
      FROM public.v_ferias_alerta_pagamento_d2
     WHERE severidade IN ('atencao','critico','violacao_grave')
  LOOP
    v_titulo := CASE v_alerta.severidade
      WHEN 'violacao_grave' THEN '🚨 Férias iniciada SEM pagamento (Art. 145 CLT)'
      WHEN 'critico'        THEN '⚠️ Pagamento de férias vence em ≤2 dias (Art. 145)'
      ELSE                       'ℹ️ Pagamento de férias vence em ≤5 dias'
    END;
    v_msg := format(
      'Colaborador %s — início %s (em %s dia(s)). Confirme o pagamento no painel de Férias.',
      coalesce((SELECT c.nome_completo FROM public.colaboradores c WHERE c.id = v_alerta.colaborador_id), 'sem nome'),
      to_char(v_alerta.data_inicio, 'DD/MM/YYYY'), v_alerta.dias_ate_inicio
    );

    FOR v_user IN
      SELECT DISTINCT ur.user_id
        FROM public.user_roles ur
        JOIN public.user_empresas ue ON ue.user_id = ur.user_id
        JOIN auth.users au ON au.id = ur.user_id  -- ignora papéis de usuário apagado do Auth (FK notificacoes_user_id_fkey)
       WHERE ue.empresa_id = v_alerta.empresa_id
         AND ur.role IN ('admin','rh')
    LOOP
      INSERT INTO public.notificacoes (
        user_id, empresa_id, tipo, titulo, mensagem,
        entidade_tipo, entidade_id, data_referencia, lida
      )
      SELECT v_user.user_id, v_alerta.empresa_id, 'ferias_pagamento_d5',
             v_titulo, v_msg, 'ferias', v_alerta.id, CURRENT_DATE, false
       WHERE NOT EXISTS (
         SELECT 1 FROM public.notificacoes n
          WHERE n.user_id = v_user.user_id
            AND n.tipo = 'ferias_pagamento_d5'
            AND n.entidade_id = v_alerta.id
            AND n.titulo = v_titulo
            AND position('início ' || to_char(v_alerta.data_inicio, 'DD/MM/YYYY') IN n.mensagem) > 0
            AND (v_alerta.severidade <> 'violacao_grave' OR n.data_referencia > CURRENT_DATE - 7)
       )
      ON CONFLICT DO NOTHING;
      GET DIAGNOSTICS v_novas = ROW_COUNT;
      v_count := v_count + v_novas;
    END LOOP;
  END LOOP;

  INSERT INTO public.logs_sistema (nivel, mensagem, contexto)
  VALUES ('info', format('Notificações Art.145 geradas: %s', v_count),
          jsonb_build_object('categoria', 'ferias_d5', 'executed_at', now(), 'count', v_count));

  RETURN v_count;
EXCEPTION WHEN OTHERS THEN
  INSERT INTO public.logs_sistema (nivel, mensagem, contexto)
  VALUES ('error', SQLERRM, jsonb_build_object('categoria', 'ferias_d5', 'sqlstate', SQLSTATE));
  RAISE;
END;
$$;

REVOKE ALL ON FUNCTION public.notificar_ferias_pagamento_d5() FROM PUBLIC, anon, authenticated;
