-- notificar_asos_vencendo() e notificar_backup_parado() gravavam em colunas
-- que logs_sistema nunca teve.
--
-- O QUE ACONTECIA
-- A 20261217100000 criou as duas funções com:
--
--   INSERT INTO public.logs_sistema (nivel, categoria, mensagem, metadata)
--
-- `logs_sistema` tem (id, nivel, mensagem, contexto, stack_trace, user_id,
-- url, user_agent, created_at, empresa_id) desde a 20260527125800. Não existe
-- `categoria` nem `metadata` — duas colunas erradas, não uma. O INSERT fica no
-- fim do corpo, depois do laço que grava as notificações: o plpgsql só resolve
-- o comando na execução, então a função percorria tudo e estourava no último
-- passo. O handler `EXCEPTION WHEN OTHERS` tentava registrar o erro com as
-- MESMAS colunas inexistentes e falhava de novo, e o RAISE abortava a
-- transação — nenhuma notificação era gravada.
--
-- Medido no canônico em 23/12/2026, 7 dias de cron.job_run_details:
--
--   notificar-backup-parado-diario   5/5 execuções falharam (schedule 20 6 * * *)
--   notificar-asos-vencendo-diario   5/5 execuções falharam (schedule 10 6 * * *)
--   ERROR: column "categoria" of relation "logs_sistema" does not exist
--
-- Efeito no negócio: desde 17/12 ninguém é avisado de ASO vencendo (NR-07,
-- exame vencido impede manter o colaborador em atividade de risco) e o alarme
-- de "backup sem execução há mais de 24h" está ele próprio parado — a falha de
-- backup passa a ser silenciosa.
--
-- POR QUE O SIDECAR NÃO PEGOU
-- A 20261217100000.verify.sql conferiu que as funções existem, que são
-- SECURITY DEFINER com search_path fixo e que anon/authenticated não executam.
-- Nenhuma dessas asserções EXECUTA a função, então o gate ficou verde sobre
-- código que falha em 100% das execuções. O sidecar desta migration roda as
-- duas funções de verdade, dentro de um bloco que desfaz as escritas.
--
-- O QUE MUDA
-- Só o INSERT de log das duas funções, para o mesmo formato que
-- notificar_ferias_pagamento_d5() já usa no canônico desde a 20261114000100:
-- a categoria vira chave do jsonb `contexto`. Nada do laço de notificações,
-- das assinaturas, dos grants ou dos cron.schedule é tocado.

-- Sem BEGIN;/COMMIT; de proposito: o lote canonico roda tudo numa transacao so
-- (scripts/audit-migration-style.mjs reprova transacao propria dentro de migration).

-- Guarda: se alguém adicionar `categoria`/`metadata` a logs_sistema no futuro,
-- esta migration deixa de ser necessária e não deve ser reaplicada por engano.
DO $guarda$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'logs_sistema'
       AND column_name IN ('categoria', 'metadata')
  ) THEN
    RAISE EXCEPTION
      'logs_sistema ganhou categoria/metadata — rever esta migration antes de aplicar';
  END IF;
END;
$guarda$;

-- A lista fechada de tipos nao conhecia os dois avisos: com um ASO a vencer, a
-- rotina voltaria a falhar na gravacao. Os 40 tipos anteriores continuam.
ALTER TABLE public.notificacoes
  DROP CONSTRAINT IF EXISTS chk_notificacoes_tipo,
  ADD CONSTRAINT chk_notificacoes_tipo CHECK (tipo IS NULL OR tipo = ANY (ARRAY[
    'info', 'sucesso', 'aviso', 'erro', 'sistema', 'ponto', 'ferias', 'folha', 'beneficio',
    'documento', 'avaliacao', 'treinamento', 'admissao', 'desligamento', 'alerta', 'aprovacao',
    'tarefa', 'notificacao', 'ciencia', 'nova_admissao', 'holerites', 'rescisao', 'pdi',
    'ferias_vencendo', 'ferias_aprovada', 'ferias_pagamento_d5', 'ferias_reconciliacao',
    'sla_reconciliacao_ferias', 'periodo_aquisitivo', 'contrato_vencendo', 'contrato_pendente',
    'contrato_gerado', 'contrato_assinatura_pendente', 'documento_vencendo', 'ponto_aprovado',
    'ponto_recusado', 'sem_batida', 'medida_aplicada', 'regimento_sst_pendente',
    'sst_regimento_pendente',
    'aso_vencendo', 'backup_parado'
  ]));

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
$function$;

CREATE OR REPLACE FUNCTION public.notificar_backup_parado()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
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
        JOIN auth.users au ON au.id = ur.user_id  -- papel de conta que nao existe mais nao recebe aviso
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

  INSERT INTO public.logs_sistema (nivel, mensagem, contexto)
  VALUES ('info', format('Notificações de backup parado geradas: %s', v_count),
          jsonb_build_object('categoria', 'backup_parado', 'executed_at', now(), 'count', v_count));

  RETURN v_count;
EXCEPTION WHEN OTHERS THEN
  INSERT INTO public.logs_sistema (nivel, mensagem, contexto)
  VALUES ('error', SQLERRM,
          jsonb_build_object('categoria', 'backup_parado', 'sqlstate', SQLSTATE));
  RAISE;
END;
$function$;

-- CREATE OR REPLACE preserva a ACL existente, entao o canonico (onde a
-- 20261217100000 ja revogou) nao regride. Repetido aqui assim mesmo para a
-- migration ser auto-contida: num banco reconstruido do zero, CREATE FUNCTION
-- concede EXECUTE a PUBLIC por padrao e as duas rotinas ficariam ao alcance de
-- anon/authenticated. Medido em Postgres descartavel: sem estas linhas a
-- asserção 1 do sidecar reprova.
REVOKE ALL ON FUNCTION public.notificar_asos_vencendo() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.notificar_asos_vencendo() TO service_role;
REVOKE ALL ON FUNCTION public.notificar_backup_parado() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.notificar_backup_parado() TO service_role;
