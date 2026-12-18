-- Cron de exames ocupacionais (ASO) e de backup parado.
--
-- O QUE ACONTECIA SEM ISSO
-- Dois buracos que o levantamento de 29/11 apontou e ninguém fechou:
--
--   1. ASO (NR-07). A regra de "vencendo em 7 dias / já vencido" existe em
--      supabase/functions/alertas-dp/index.ts, mas a função só roda quando um
--      usuário abre o painel (MorningBriefing, SystemHealthTab). Não há
--      cron.schedule de alertas-dp em nenhuma migration. Exame vencido é
--      risco de autuação e de afastamento sem base legal: não pode depender
--      de alguém abrir uma tela.
--
--   2. Backup parado. public.alert_stale_backup() existe desde a P3-060 mas
--      nunca foi agendada, e ela só devolve linhas — nada grava notificação.
--      Empresa com backup parado há semanas continuava sem aviso.
--
-- O que esta migration faz: duas funções que só escrevem notificação para
-- quem tem papel de RH/admin da empresa, um dedup diário explícito (a tabela
-- não tem índice único em (user_id, tipo, entidade_id), então ON CONFLICT
-- não segura nada — o anti-join abaixo é o que impede repetir o mesmo aviso
-- todo dia) e o agendamento idempotente no pg_cron.

-- ---------------------------------------------------------------------------
-- 1) ASO: vencendo em 7 dias e já vencido.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.notificar_asos_vencendo()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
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
       AND COALESCE(c.status, '') <> 'desligado'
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

  INSERT INTO public.logs_sistema (nivel, categoria, mensagem, metadata)
  VALUES ('info', 'aso_vencendo', format('Notificações de ASO geradas: %s', v_count),
          jsonb_build_object('executed_at', now(), 'count', v_count));

  RETURN v_count;
EXCEPTION WHEN OTHERS THEN
  INSERT INTO public.logs_sistema (nivel, categoria, mensagem, metadata)
  VALUES ('error', 'aso_vencendo', SQLERRM, jsonb_build_object('sqlstate', SQLSTATE));
  RAISE;
END;
$$;

REVOKE ALL ON FUNCTION public.notificar_asos_vencendo() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.notificar_asos_vencendo() TO service_role;

-- ---------------------------------------------------------------------------
-- 2) Backup parado: usa a função que já existia (P3-060) e só avisa.
--    alert_stale_backup() devolve apenas empresas cujo ÚLTIMO backup tem mais
--    de 24h, então é ela mesma o recorte.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.notificar_backup_parado()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_alerta RECORD;
  v_user   RECORD;
  v_count  INT := 0;
BEGIN
  FOR v_alerta IN
    SELECT empresa_id, empresa_nome, last_backup_at, hours_since
      FROM public.alert_stale_backup()
     WHERE empresa_id IS NOT NULL
  LOOP
    FOR v_user IN
      SELECT DISTINCT ur.user_id
        FROM public.user_roles ur
        JOIN public.user_empresas ue ON ue.user_id = ur.user_id
       WHERE ue.empresa_id = v_alerta.empresa_id
         AND ur.role IN ('admin', 'rh')
    LOOP
      INSERT INTO public.notificacoes (
        user_id, empresa_id, tipo, titulo, mensagem,
        entidade_tipo, entidade_id, data_referencia, lida
      )
      SELECT v_user.user_id, v_alerta.empresa_id, 'backup_parado',
             '💾 Backup sem execução há mais de 24h',
             format(
               'O último backup de %s terminou em %s (%s h atrás). Sem backup recente não há restauração confiável.',
               COALESCE(v_alerta.empresa_nome, 'empresa'),
               to_char(v_alerta.last_backup_at, 'DD/MM/YYYY HH24:MI'),
               v_alerta.hours_since
             ),
             'empresa', v_alerta.empresa_id, CURRENT_DATE, false
       WHERE NOT EXISTS (
         SELECT 1 FROM public.notificacoes n
          WHERE n.user_id = v_user.user_id
            AND n.tipo = 'backup_parado'
            AND n.entidade_id = v_alerta.empresa_id
            AND n.data_referencia = CURRENT_DATE
       );
      IF FOUND THEN
        v_count := v_count + 1;
      END IF;
    END LOOP;
  END LOOP;

  INSERT INTO public.logs_sistema (nivel, categoria, mensagem, metadata)
  VALUES ('info', 'backup_parado', format('Notificações de backup parado geradas: %s', v_count),
          jsonb_build_object('executed_at', now(), 'count', v_count));

  RETURN v_count;
EXCEPTION WHEN OTHERS THEN
  INSERT INTO public.logs_sistema (nivel, categoria, mensagem, metadata)
  VALUES ('error', 'backup_parado', SQLERRM, jsonb_build_object('sqlstate', SQLSTATE));
  RAISE;
END;
$$;

REVOKE ALL ON FUNCTION public.notificar_backup_parado() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.notificar_backup_parado() TO service_role;

-- ---------------------------------------------------------------------------
-- 3) Agendamento idempotente (IF NOT EXISTS), no padrão da onda 3b.
--    ASO às 06:10 UTC (03:10 BRT), backup às 06:20 UTC — antes do expediente
--    e depois da janela de backups madrugada.
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  v_jobs CONSTANT text[][] := ARRAY[
    ['notificar-asos-vencendo-diario', '10 6 * * *',  'SELECT public.notificar_asos_vencendo();'],
    ['notificar-backup-parado-diario', '20 6 * * *',  'SELECT public.notificar_backup_parado();']
  ];
  v_job text[];
BEGIN
  IF to_regnamespace('cron') IS NULL THEN RETURN; END IF;
  FOREACH v_job SLICE 1 IN ARRAY v_jobs LOOP
    IF NOT EXISTS (SELECT 1 FROM cron.job WHERE jobname = v_job[1]) THEN
      PERFORM cron.schedule(v_job[1], v_job[2], v_job[3]);
    END IF;
  END LOOP;
END $$;
