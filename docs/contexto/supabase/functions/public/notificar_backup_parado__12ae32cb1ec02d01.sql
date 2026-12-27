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
$function$
