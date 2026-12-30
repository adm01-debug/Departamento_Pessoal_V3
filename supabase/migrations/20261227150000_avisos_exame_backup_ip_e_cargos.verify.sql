-- =============================================================================
-- Sidecar de verificacao da 20261227150000_avisos_exame_backup_ip_e_cargos.sql
-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.
-- =============================================================================
SELECT CASE WHEN count(*) = 3 THEN 'ok' ELSE 'FALHOU: indice unico ausente ou invalido' END
  FROM pg_index i JOIN pg_class c ON c.oid = i.indexrelid
 WHERE i.indisunique AND i.indisvalid
   AND c.relname IN ('uq_notif_aso_prazo', 'uq_notif_backup_semana', 'uq_cargos_empresa_nome_ativo');

SELECT CASE WHEN count(*) = 2 THEN 'ok' ELSE 'FALHOU: gatilho de cargo ou de bloqueio de IP ausente' END
  FROM pg_trigger WHERE tgenabled = 'O' AND tgname IN ('trg_colaborador_liga_cargo', 'audit_blocked_ips');

-- Toda empresa ativa sem copia boa nas ultimas 24 h aparece no alerta.
SELECT CASE WHEN count(*) = 0 THEN 'ok' ELSE 'FALHOU: alerta de backup deixa empresa de fora' END
  FROM public.empresas e
 WHERE COALESCE(e.ativa, true) AND e.encerrada_em IS NULL
   AND NOT EXISTS (SELECT 1 FROM public.backup_logs b WHERE b.empresa_id = e.id
                    AND b.status IN ('success', 'partial') AND b.started_at >= now() - interval '24 hours')
   AND NOT EXISTS (SELECT 1 FROM public.alert_stale_backup() a WHERE a.empresa_id = e.id);

-- As duas rotinas rodam de verdade; o que gravam e desfeito.
DO $sonda$
BEGIN
  IF current_setting('transaction_read_only') = 'on' THEN
    RETURN;
  END IF;
  BEGIN
    PERFORM public.notificar_asos_vencendo();
    PERFORM public.notificar_backup_parado();
    IF public.notificar_asos_vencendo() <> 0 OR public.notificar_backup_parado() <> 0 THEN
      RAISE EXCEPTION 'FALHOU: aviso repetido na segunda execucao';
    END IF;
    RAISE EXCEPTION USING ERRCODE = 'P0E03', MESSAGE = 'desfaz';
  EXCEPTION WHEN SQLSTATE 'P0E03' THEN NULL;
  END;
END
$sonda$;
SELECT 'ok';
